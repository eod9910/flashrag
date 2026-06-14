/**
 * Segmentation Learning Service
 * Learns how to segment strokes into mathematical symbols
 * 
 * Key insight: When user corrects an expression, we can infer
 * which strokes belong to which symbol by aligning positions
 */

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { extractFeatures, cosineSimilarity, getGlobalBoundingBox } = require('./strokeFeatureExtractor');

const DATA_DIR = path.join(__dirname, '../../data');
const SEGMENTATION_FILE = path.join(DATA_DIR, 'learned_segmentation.json');

/**
 * Initialize storage
 */
function initializeStorage() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  
  if (!fs.existsSync(SEGMENTATION_FILE)) {
    const initialData = {
      version: "1.0",
      created: new Date().toISOString(),
      // Learned patterns for how strokes relate to each other
      patterns: {
        // "exponent": Patterns where a small elevated stroke follows a base
        exponentPatterns: [],
        // "grouped": Patterns where strokes should be grouped together
        groupedPatterns: [],
        // "separated": Patterns where strokes should be kept separate
        separatedPatterns: []
      },
      // Statistics about learned segmentations
      stats: {
        totalCorrections: 0,
        exponentsCaptured: 0,
        groupingsCaptured: 0
      }
    };
    fs.writeFileSync(SEGMENTATION_FILE, JSON.stringify(initialData, null, 2));
    console.log('[SegmentationLearning] Initialized learned_segmentation.json');
  }
}

/**
 * Load learned segmentation data
 */
function loadData() {
  initializeStorage();
  try {
    const data = fs.readFileSync(SEGMENTATION_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('[SegmentationLearning] Error loading data:', error);
    return { version: "1.0", patterns: { exponentPatterns: [], groupedPatterns: [], separatedPatterns: [] }, stats: {} };
  }
}

/**
 * Save data
 */
function saveData(data) {
  data.lastUpdated = new Date().toISOString();
  fs.writeFileSync(SEGMENTATION_FILE, JSON.stringify(data, null, 2));
}

/**
 * Get bounding box for a stroke
 */
function getStrokeBoundingBox(stroke) {
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  
  for (const point of stroke.points || []) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  
  return {
    minX, maxX, minY, maxY,
    width: maxX - minX,
    height: maxY - minY,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2
  };
}

/**
 * Parse expression into tokens with expected relative positions
 * Returns tokens with hints about their expected arrangement
 */
function parseExpressionToTokens(expression) {
  const tokens = [];
  let i = 0;
  
  while (i < expression.length) {
    const char = expression[i];
    
    // Skip whitespace
    if (/\s/.test(char)) {
      i++;
      continue;
    }
    
    // Check for sqrt function
    const sqrtMatch = expression.slice(i).match(/^sqrt\(([^)]+)\)/i);
    if (sqrtMatch) {
      tokens.push({ 
        token: sqrtMatch[0], 
        type: 'sqrt',
        content: sqrtMatch[1],
        position: 'normal'
      });
      i += sqrtMatch[0].length;
      continue;
    }
    
    // Check for exponent: ^(n) or ^n
    if (char === '^') {
      const expMatch = expression.slice(i).match(/^\^[\(\[]?(\d+)[\)\]]?/);
      if (expMatch) {
        tokens.push({ 
          token: expMatch[0], 
          type: 'exponent',
          value: expMatch[1],
          position: 'superscript'  // Key: This should be elevated
        });
        i += expMatch[0].length;
        continue;
      }
    }
    
    // Check for subscript: _n or _{n} (e.g., x_2, x_{12})
    if (char === '_') {
      const subMatch = expression.slice(i).match(/^_\{?(\d+|[a-z])\}?/i);
      if (subMatch) {
        tokens.push({ 
          token: subMatch[0], 
          type: 'subscript',
          value: subMatch[1],
          position: 'subscript'  // Key: This should be lowered
        });
        i += subMatch[0].length;
        continue;
      }
    }
    
    // Check for variable with subscript: x_2 pattern as single token
    const varSubMatch = expression.slice(i).match(/^([a-z])_(\d+)/i);
    if (varSubMatch) {
      tokens.push({ 
        token: varSubMatch[1], 
        type: 'variable',
        position: 'normal'
      });
      tokens.push({ 
        token: '_' + varSubMatch[2], 
        type: 'subscript',
        value: varSubMatch[2],
        position: 'subscript'
      });
      i += varSubMatch[0].length;
      continue;
    }
    
    // Check for numbers
    const numMatch = expression.slice(i).match(/^\d+\.?\d*/);
    if (numMatch) {
      tokens.push({ 
        token: numMatch[0], 
        type: 'number',
        position: 'normal'
      });
      i += numMatch[0].length;
      continue;
    }
    
    // Operators
    if (['+', '-', '*', '/', '(', ')'].includes(char)) {
      tokens.push({ 
        token: char, 
        type: 'operator',
        position: 'normal'
      });
      i++;
      continue;
    }
    
    // Other characters
    tokens.push({ token: char, type: 'unknown', position: 'normal' });
    i++;
  }
  
  return tokens;
}

/**
 * Calculate relative position features between two strokes
 * This captures the spatial relationship that defines base-exponent patterns
 */
function getRelativePositionFeatures(baseStroke, candidateStroke) {
  const baseBbox = getStrokeBoundingBox(baseStroke);
  const candBbox = getStrokeBoundingBox(candidateStroke);
  
  // Normalize by base stroke dimensions
  const baseHeight = baseBbox.height || 1;
  const baseWidth = baseBbox.width || 1;
  
  // Key features for exponent detection:
  // 1. Candidate is to the right of base
  const horizontalOffset = (candBbox.centerX - baseBbox.maxX) / baseWidth;
  
  // 2. Candidate is elevated (top is above base's middle)
  const verticalOffset = (baseBbox.centerY - candBbox.centerY) / baseHeight;
  
  // 3. Candidate is smaller than base
  const sizeRatio = (candBbox.height * candBbox.width) / (baseHeight * baseWidth);
  
  // 4. Candidate's bottom is above base's center (or close to it)
  const bottomRelative = (baseBbox.centerY - candBbox.maxY) / baseHeight;
  
  // 5. Candidate's top is above base's top
  const topRelative = (baseBbox.minY - candBbox.minY) / baseHeight;
  
  // Is the candidate below the base? (subscript)
  const isLikelySubscript = horizontalOffset > -0.5 && horizontalOffset < 2 &&
                            verticalOffset < -0.1 &&  // Negative = lowered
                            sizeRatio < 0.8 &&
                            bottomRelative < 0;       // Bottom is below base center
  
  return {
    horizontalOffset,   // Positive = to the right
    verticalOffset,     // Positive = elevated, negative = lowered
    sizeRatio,          // < 1 = smaller
    bottomRelative,     // Positive = bottom is above base center
    topRelative,        // Positive = top is above base top
    isLikelyExponent: horizontalOffset > -0.5 && horizontalOffset < 2 &&
                      verticalOffset > 0.2 &&
                      sizeRatio < 0.8 &&
                      bottomRelative > -0.3,
    isLikelySubscript
  };
}

/**
 * Learn from a correction by analyzing stroke arrangements
 */
function learnFromCorrection(strokes, correctedExpression) {
  if (!strokes || strokes.length < 2 || !correctedExpression) {
    return { success: false, error: 'Not enough data' };
  }
  
  console.log(`[SegmentationLearning] Learning from: "${correctedExpression}"`);
  
  const data = loadData();
  const tokens = parseExpressionToTokens(correctedExpression);
  
  console.log(`[SegmentationLearning] Tokens:`, tokens.map(t => `${t.token}(${t.position})`));
  
  // Find exponent tokens
  const hasExponent = tokens.some(t => t.type === 'exponent');
  const hasSubscript = tokens.some(t => t.type === 'subscript');
  
  // Analyze strokes to find patterns
  // Sort strokes left to right
  const strokesWithBbox = strokes.map((stroke, index) => ({
    stroke,
    index,
    bbox: getStrokeBoundingBox(stroke)
  })).sort((a, b) => a.bbox.centerX - b.bbox.centerX);
  
  if (hasExponent) {
    // Look for pairs where second stroke is elevated and smaller (exponent pattern)
    for (let i = 0; i < strokesWithBbox.length - 1; i++) {
      const current = strokesWithBbox[i];
      const next = strokesWithBbox[i + 1];
      
      const relFeatures = getRelativePositionFeatures(current.stroke, next.stroke);
      
      if (relFeatures.isLikelyExponent) {
        console.log(`[SegmentationLearning] Found exponent pattern: stroke ${current.index} -> ${next.index}`);
        console.log(`  Features:`, relFeatures);
        
        // Store the pattern
        const pattern = {
          id: uuidv4(),
          created: new Date().toISOString(),
          features: relFeatures,
          baseStrokeIndex: current.index,
          exponentStrokeIndex: next.index,
          expression: correctedExpression
        };
        
        data.patterns.exponentPatterns.push(pattern);
        data.stats.exponentsCaptured = (data.stats.exponentsCaptured || 0) + 1;
      }
    }
  }
  
  if (hasSubscript) {
    // Look for pairs where second stroke is lowered and smaller (subscript pattern)
    for (let i = 0; i < strokesWithBbox.length - 1; i++) {
      const current = strokesWithBbox[i];
      const next = strokesWithBbox[i + 1];
      
      const relFeatures = getRelativePositionFeatures(current.stroke, next.stroke);
      
      if (relFeatures.isLikelySubscript) {
        console.log(`[SegmentationLearning] Found subscript pattern: stroke ${current.index} -> ${next.index}`);
        console.log(`  Features:`, relFeatures);
        
        // Store the pattern (use separatedPatterns for subscripts for now)
        const pattern = {
          id: uuidv4(),
          created: new Date().toISOString(),
          features: relFeatures,
          baseStrokeIndex: current.index,
          subscriptStrokeIndex: next.index,
          expression: correctedExpression,
          type: 'subscript'
        };
        
        // Initialize subscript patterns array if not exists
        if (!data.patterns.subscriptPatterns) {
          data.patterns.subscriptPatterns = [];
        }
        
        data.patterns.subscriptPatterns.push(pattern);
        data.stats.subscriptsCaptured = (data.stats.subscriptsCaptured || 0) + 1;
      }
    }
  }
  
  data.stats.totalCorrections = (data.stats.totalCorrections || 0) + 1;
  saveData(data);
  
  return { 
    success: true, 
    patternsLearned: data.patterns.exponentPatterns.length
  };
}

/**
 * Check if two strokes should be segmented as base-exponent
 * Uses learned patterns to make the decision
 */
function shouldBeExponent(baseStroke, candidateStroke) {
  const data = loadData();
  const patterns = data.patterns.exponentPatterns;
  
  if (patterns.length === 0) {
    return { isExponent: false, confidence: 0, reason: 'no patterns learned' };
  }
  
  const relFeatures = getRelativePositionFeatures(baseStroke, candidateStroke);
  
  // Check against learned patterns
  let matchCount = 0;
  let totalConfidence = 0;
  
  for (const pattern of patterns) {
    // Compare features
    const hMatch = Math.abs(relFeatures.horizontalOffset - pattern.features.horizontalOffset) < 0.5;
    const vMatch = Math.abs(relFeatures.verticalOffset - pattern.features.verticalOffset) < 0.3;
    const sizeMatch = Math.abs(relFeatures.sizeRatio - pattern.features.sizeRatio) < 0.3;
    
    if (hMatch && vMatch && sizeMatch) {
      matchCount++;
      totalConfidence += 1;
    } else if (hMatch && vMatch) {
      matchCount++;
      totalConfidence += 0.5;
    }
  }
  
  const avgConfidence = patterns.length > 0 ? totalConfidence / patterns.length : 0;
  
  // Also use the built-in heuristic
  const heuristicMatch = relFeatures.isLikelyExponent;
  
  // Combine learned patterns with heuristic
  const finalConfidence = (avgConfidence * 0.6) + (heuristicMatch ? 0.4 : 0);
  
  return {
    isExponent: finalConfidence > 0.3 || (heuristicMatch && patterns.length < 3),
    confidence: finalConfidence,
    matchedPatterns: matchCount,
    totalPatterns: patterns.length,
    features: relFeatures
  };
}

/**
 * Suggest segmentation for strokes based on learned patterns
 * Returns suggested groupings
 */
function suggestSegmentation(strokes) {
  if (!strokes || strokes.length < 2) {
    return { segments: [{ type: 'default', indices: strokes.map((_, i) => i) }] };
  }
  
  const data = loadData();
  const segments = [];
  const usedIndices = new Set();
  
  // Sort strokes left to right
  const strokesWithBbox = strokes.map((stroke, index) => ({
    stroke,
    index,
    bbox: getStrokeBoundingBox(stroke)
  })).sort((a, b) => a.bbox.centerX - b.bbox.centerX);
  
  // Look for exponent patterns
  for (let i = 0; i < strokesWithBbox.length - 1; i++) {
    if (usedIndices.has(strokesWithBbox[i].index)) continue;
    
    const current = strokesWithBbox[i];
    const next = strokesWithBbox[i + 1];
    
    const check = shouldBeExponent(current.stroke, next.stroke);
    
    if (check.isExponent && check.confidence > 0.3) {
      console.log(`[SegmentationLearning] Suggesting exponent: stroke ${current.index} ^ ${next.index} (conf: ${check.confidence.toFixed(2)})`);
      
      segments.push({
        type: 'exponent',
        baseIndex: current.index,
        exponentIndex: next.index,
        confidence: check.confidence
      });
      
      usedIndices.add(current.index);
      usedIndices.add(next.index);
      i++; // Skip the exponent stroke
    }
  }
  
  // Add remaining strokes as regular segments
  for (const s of strokesWithBbox) {
    if (!usedIndices.has(s.index)) {
      segments.push({
        type: 'regular',
        indices: [s.index]
      });
    }
  }
  
  return { segments, patternsUsed: data.patterns.exponentPatterns.length };
}

/**
 * Get learning statistics
 */
function getStats() {
  const data = loadData();
  return {
    totalCorrections: data.stats.totalCorrections || 0,
    exponentPatterns: data.patterns.exponentPatterns.length,
    subscriptPatterns: (data.patterns.subscriptPatterns || []).length,
    groupedPatterns: data.patterns.groupedPatterns.length,
    separatedPatterns: data.patterns.separatedPatterns.length,
    lastUpdated: data.lastUpdated
  };
}

/**
 * Check if we have learned patterns
 */
function hasLearnedPatterns() {
  const data = loadData();
  return data.patterns.exponentPatterns.length > 0 ||
         data.patterns.groupedPatterns.length > 0;
}

// Initialize on load
initializeStorage();

module.exports = {
  learnFromCorrection,
  shouldBeExponent,
  suggestSegmentation,
  getStats,
  hasLearnedPatterns,
  parseExpressionToTokens,
  getRelativePositionFeatures
};
