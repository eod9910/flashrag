/**
 * Symbol-Level Learning Service
 * Learns individual symbol patterns from user corrections
 * Maps stroke groups to mathematical symbols/tokens
 */

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { extractFeatures, euclideanDistance, cosineSimilarity } = require('./strokeFeatureExtractor');

const DATA_DIR = path.join(__dirname, '../../data');
const SYMBOLS_FILE = path.join(DATA_DIR, 'learned_symbols.json');

/**
 * Initialize the symbols file if it doesn't exist
 */
function initializeStorage() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  
  if (!fs.existsSync(SYMBOLS_FILE)) {
    const initialData = {
      version: "1.0",
      created: new Date().toISOString(),
      symbols: []  // Each entry: { id, label, strokes, features, count }
    };
    fs.writeFileSync(SYMBOLS_FILE, JSON.stringify(initialData, null, 2));
    console.log('[SymbolLearning] Initialized learned_symbols.json');
  }
}

/**
 * Load all learned symbols
 */
function loadSymbols() {
  initializeStorage();
  
  try {
    const data = fs.readFileSync(SYMBOLS_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('[SymbolLearning] Error loading symbols:', error);
    return { version: "1.0", symbols: [] };
  }
}

/**
 * Save the symbols data
 */
function saveSymbols(data) {
  data.lastUpdated = new Date().toISOString();
  fs.writeFileSync(SYMBOLS_FILE, JSON.stringify(data, null, 2));
}

/**
 * Parse an expression into tokens
 * Returns array of { token, type } objects
 */
function tokenizeExpression(expression) {
  const tokens = [];
  let i = 0;
  
  while (i < expression.length) {
    const char = expression[i];
    
    // Skip whitespace
    if (/\s/.test(char)) {
      i++;
      continue;
    }
    
    // Check for functions like sqrt, sin, cos
    const funcMatch = expression.slice(i).match(/^(sqrt|sin|cos|tan|log|ln|abs)\(/i);
    if (funcMatch) {
      // Find the matching closing parenthesis
      const funcName = funcMatch[1].toLowerCase();
      let parenDepth = 0;
      let j = i + funcMatch[0].length - 1; // Start at the opening paren
      
      for (; j < expression.length; j++) {
        if (expression[j] === '(') parenDepth++;
        else if (expression[j] === ')') {
          parenDepth--;
          if (parenDepth === 0) break;
        }
      }
      
      const fullFunc = expression.slice(i, j + 1);
      const content = expression.slice(i + funcMatch[0].length, j);
      tokens.push({ token: fullFunc, type: 'function', funcName, content });
      i = j + 1;
      continue;
    }
    
    // Check for numbers (including decimals)
    const numMatch = expression.slice(i).match(/^-?\d+\.?\d*/);
    if (numMatch) {
      tokens.push({ token: numMatch[0], type: 'number' });
      i += numMatch[0].length;
      continue;
    }
    
    // Check for exponent pattern: (base)^(exp) or base^exp
    if (char === '^') {
      tokens.push({ token: '^', type: 'operator' });
      i++;
      continue;
    }
    
    // Operators
    if (['+', '-', '*', '/', '(', ')'].includes(char)) {
      tokens.push({ token: char, type: 'operator' });
      i++;
      continue;
    }
    
    // Variables (single letters)
    if (/[a-zA-Z]/.test(char)) {
      tokens.push({ token: char, type: 'variable' });
      i++;
      continue;
    }
    
    // Unknown - skip
    i++;
  }
  
  return tokens;
}

/**
 * Group strokes by spatial proximity (left to right)
 * Returns array of stroke groups, each group is array of stroke indices
 */
function groupStrokesSpatially(strokes) {
  if (!strokes || strokes.length === 0) return [];
  
  // Calculate bounding box for each stroke
  const strokeBounds = strokes.map((stroke, index) => {
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    
    for (const point of stroke.points || []) {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }
    
    return {
      index,
      minX, maxX, minY, maxY,
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2,
      width: maxX - minX,
      height: maxY - minY
    };
  });
  
  // Sort by horizontal position (left to right)
  strokeBounds.sort((a, b) => a.centerX - b.centerX);
  
  // Group strokes that overlap or are close together
  const groups = [];
  let currentGroup = [strokeBounds[0]];
  
  for (let i = 1; i < strokeBounds.length; i++) {
    const prev = currentGroup[currentGroup.length - 1];
    const curr = strokeBounds[i];
    
    // Check if strokes overlap or are close horizontally
    const gap = curr.minX - prev.maxX;
    const avgWidth = (prev.width + curr.width) / 2;
    const threshold = avgWidth * 0.5; // Allow 50% of average width as gap
    
    // Also check vertical overlap
    const verticalOverlap = !(curr.maxY < prev.minY || curr.minY > prev.maxY);
    
    if (gap < threshold || verticalOverlap && gap < avgWidth) {
      currentGroup.push(curr);
    } else {
      groups.push(currentGroup);
      currentGroup = [curr];
    }
  }
  groups.push(currentGroup);
  
  // Convert to stroke indices
  return groups.map(group => group.map(s => s.index));
}

/**
 * Learn symbols from a correction
 * Attempts to align stroke groups with expression tokens
 */
function learnFromCorrection(strokes, correctedExpression) {
  if (!strokes || strokes.length === 0 || !correctedExpression) {
    return { success: false, error: 'Missing data' };
  }
  
  console.log(`[SymbolLearning] Learning from: "${correctedExpression}"`);
  
  // Tokenize the expression
  const tokens = tokenizeExpression(correctedExpression);
  console.log(`[SymbolLearning] Tokens:`, tokens.map(t => t.token));
  
  // Filter to significant tokens (not just parentheses)
  const significantTokens = tokens.filter(t => 
    t.type !== 'operator' || !['+', '-', '*', '/'].includes(t.token) === false
  );
  
  // Group strokes spatially
  const strokeGroups = groupStrokesSpatially(strokes);
  console.log(`[SymbolLearning] Stroke groups: ${strokeGroups.length}`);
  
  // Simple approach: Learn the entire expression as one symbol
  // This works well for repeated expressions
  const features = extractFeatures(strokes);
  if (!features) {
    return { success: false, error: 'Could not extract features' };
  }
  
  const data = loadSymbols();
  
  // Check if we already have a similar pattern
  let existingSymbol = null;
  let bestSimilarity = 0;
  
  for (const symbol of data.symbols) {
    if (symbol.label === correctedExpression) {
      const similarity = cosineSimilarity(features, symbol.features);
      if (similarity > bestSimilarity) {
        bestSimilarity = similarity;
        existingSymbol = symbol;
      }
    }
  }
  
  if (existingSymbol && bestSimilarity > 0.9) {
    // Update existing symbol (reinforce learning)
    existingSymbol.count = (existingSymbol.count || 1) + 1;
    existingSymbol.lastSeen = new Date().toISOString();
    console.log(`[SymbolLearning] Reinforced existing: "${correctedExpression}" (count: ${existingSymbol.count})`);
  } else {
    // Add new symbol
    const newSymbol = {
      id: uuidv4(),
      label: correctedExpression,
      features: features,
      strokeCount: strokes.length,
      count: 1,
      created: new Date().toISOString(),
      lastSeen: new Date().toISOString()
    };
    data.symbols.push(newSymbol);
    console.log(`[SymbolLearning] Learned new: "${correctedExpression}"`);
  }
  
  // Also learn sub-expressions if we can identify them
  // E.g., for "sqrt(25)+3^2", also learn "sqrt(25)" and "3^2" separately
  const subExpressions = extractSubExpressions(correctedExpression);
  if (subExpressions.length > 1 && strokeGroups.length >= subExpressions.length) {
    console.log(`[SymbolLearning] Also learning ${subExpressions.length} sub-expressions`);
    
    // Try to align sub-expressions with stroke groups
    for (let i = 0; i < Math.min(subExpressions.length, strokeGroups.length); i++) {
      const subExpr = subExpressions[i];
      const groupIndices = strokeGroups[i];
      const groupStrokes = groupIndices.map(idx => strokes[idx]);
      
      if (groupStrokes.length > 0) {
        const subFeatures = extractFeatures(groupStrokes);
        if (subFeatures) {
          // Check if we already have this sub-expression
          const existingSub = data.symbols.find(s => 
            s.label === subExpr && cosineSimilarity(subFeatures, s.features) > 0.9
          );
          
          if (existingSub) {
            existingSub.count = (existingSub.count || 1) + 1;
            existingSub.lastSeen = new Date().toISOString();
          } else {
            data.symbols.push({
              id: uuidv4(),
              label: subExpr,
              features: subFeatures,
              strokeCount: groupStrokes.length,
              count: 1,
              created: new Date().toISOString(),
              lastSeen: new Date().toISOString()
            });
            console.log(`[SymbolLearning] Learned sub-expression: "${subExpr}"`);
          }
        }
      }
    }
  }
  
  saveSymbols(data);
  
  return { 
    success: true, 
    symbolsLearned: data.symbols.length,
    message: `Learned from "${correctedExpression}"`
  };
}

/**
 * Extract meaningful sub-expressions from an expression
 */
function extractSubExpressions(expression) {
  const subExprs = [];
  
  // Match sqrt(...) patterns
  const sqrtMatch = expression.match(/sqrt\([^)]+\)/gi);
  if (sqrtMatch) subExprs.push(...sqrtMatch);
  
  // Match exponent patterns like (x)^(y) or x^y
  const expMatch = expression.match(/\(?[\d.]+\)?\^\(?[\d.]+\)?/g);
  if (expMatch) subExprs.push(...expMatch);
  
  // Match simple numbers
  const numMatch = expression.match(/\d+\.?\d*/g);
  if (numMatch) subExprs.push(...numMatch);
  
  return [...new Set(subExprs)]; // Remove duplicates
}

/**
 * Find the best matching symbol for given strokes
 */
function findBestSymbolMatch(strokes, options = {}) {
  const {
    maxDistance = 1.5,
    minSimilarity = 0.7,
    minCount = 1  // Minimum times a symbol was seen to trust it
  } = options;
  
  if (!strokes || strokes.length === 0) {
    return null;
  }
  
  const features = extractFeatures(strokes);
  if (!features) {
    return null;
  }
  
  const data = loadSymbols();
  if (data.symbols.length === 0) {
    return null;
  }
  
  // Calculate similarity to all symbols
  const matches = data.symbols
    .filter(s => s.count >= minCount)
    .map(symbol => ({
      label: symbol.label,
      distance: euclideanDistance(features, symbol.features),
      similarity: cosineSimilarity(features, symbol.features),
      count: symbol.count
    }))
    .sort((a, b) => b.similarity - a.similarity);  // Sort by similarity descending
  
  if (matches.length === 0) {
    return null;
  }
  
  const best = matches[0];
  
  console.log(`[SymbolLearning] Top matches:`);
  matches.slice(0, 3).forEach((m, i) => {
    console.log(`  ${i + 1}. "${m.label}" (sim: ${m.similarity.toFixed(3)}, count: ${m.count})`);
  });
  
  // Check thresholds
  if (best.similarity < minSimilarity) {
    console.log(`[SymbolLearning] Best match similarity ${best.similarity.toFixed(3)} below threshold ${minSimilarity}`);
    return null;
  }
  
  if (best.distance > maxDistance) {
    console.log(`[SymbolLearning] Best match distance ${best.distance.toFixed(3)} exceeds threshold ${maxDistance}`);
    return null;
  }
  
  // Boost confidence based on count (more examples = more confident)
  const countBoost = Math.min(best.count / 5, 1);  // Max boost at 5 examples
  const adjustedConfidence = best.similarity * (0.7 + 0.3 * countBoost);
  
  return {
    label: best.label,
    confidence: adjustedConfidence,
    rawSimilarity: best.similarity,
    distance: best.distance,
    count: best.count
  };
}

/**
 * Get learning statistics
 */
function getStats() {
  const data = loadSymbols();
  
  const labelCounts = {};
  for (const symbol of data.symbols) {
    labelCounts[symbol.label] = (labelCounts[symbol.label] || 0) + symbol.count;
  }
  
  return {
    totalSymbols: data.symbols.length,
    uniqueLabels: Object.keys(labelCounts).length,
    labelCounts,
    created: data.created,
    lastUpdated: data.lastUpdated
  };
}

/**
 * Check if we have enough learned symbols
 */
function hasEnoughData() {
  const data = loadSymbols();
  return data.symbols.length >= 1;  // Even 1 symbol can help
}

// Initialize on load
initializeStorage();

module.exports = {
  learnFromCorrection,
  findBestSymbolMatch,
  getStats,
  hasEnoughData,
  tokenizeExpression,
  groupStrokesSpatially,
  extractSubExpressions
};
