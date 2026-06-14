/**
 * Structure Learning Service
 * Learns mathematical STRUCTURES (sqrt, exponents, fractions) not content
 * 
 * Philosophy:
 * - Learn: "These strokes form a square root symbol"
 * - Don't learn: "These strokes = 25"
 * - Let Windows Ink handle number/variable recognition
 */

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { extractFeatures, euclideanDistance, cosineSimilarity, getGlobalBoundingBox } = require('./strokeFeatureExtractor');

const DATA_DIR = path.join(__dirname, '../../data');
const STRUCTURES_FILE = path.join(DATA_DIR, 'learned_structures.json');

// Structure types we can learn
const STRUCTURE_TYPES = {
  SQRT: 'sqrt',           // Square root symbol (the radical)
  EXPONENT: 'exponent',   // Superscript arrangement
  FRACTION: 'fraction',   // Fraction bar
  PLUS: 'plus',           // Plus sign
  MINUS: 'minus',         // Minus sign  
  TIMES: 'times',         // Multiplication
  DIVIDE: 'divide',       // Division slash
  DIGIT: 'digit',         // Individual digits 0-9
  EQUALS: 'equals'        // Equals sign
};

/**
 * Initialize storage
 */
function initializeStorage() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  
  if (!fs.existsSync(STRUCTURES_FILE)) {
    const initialData = {
      version: "1.0",
      created: new Date().toISOString(),
      structures: {}  // Keyed by structure type
    };
    
    // Initialize empty arrays for each structure type
    for (const type of Object.values(STRUCTURE_TYPES)) {
      initialData.structures[type] = [];
    }
    
    fs.writeFileSync(STRUCTURES_FILE, JSON.stringify(initialData, null, 2));
    console.log('[StructureLearning] Initialized learned_structures.json');
  }
}

/**
 * Load learned structures
 */
function loadStructures() {
  initializeStorage();
  
  try {
    const data = fs.readFileSync(STRUCTURES_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('[StructureLearning] Error loading structures:', error);
    return { version: "1.0", structures: {} };
  }
}

/**
 * Save structures
 */
function saveStructures(data) {
  data.lastUpdated = new Date().toISOString();
  fs.writeFileSync(STRUCTURES_FILE, JSON.stringify(data, null, 2));
}

/**
 * Extract the sqrt symbol strokes from a set of strokes
 * The sqrt symbol is typically the first stroke(s) that form the radical
 */
function extractSqrtSymbolStrokes(strokes, sqrtPattern) {
  if (!sqrtPattern || sqrtPattern.type !== 'sqrt') {
    return null;
  }
  
  // The sqrt symbol is at symbolIndex
  const symbolIndex = sqrtPattern.symbolIndex;
  if (symbolIndex === undefined || symbolIndex >= strokes.length) {
    return null;
  }
  
  return [strokes[symbolIndex]];
}

/**
 * Analyze strokes to detect structures using spatial analysis
 */
function detectStructures(strokes) {
  // Import spatial analyzer dynamically to avoid circular deps
  const { analyzeStrokes, detectOperatorSymbols } = require('./strokeAnalyzer');
  
  const analysis = analyzeStrokes(strokes);
  const structures = [];
  
  for (const pattern of analysis.patterns) {
    if (pattern.type === 'sqrt') {
      structures.push({
        type: STRUCTURE_TYPES.SQRT,
        symbolIndex: pattern.symbolIndex,
        contentIndices: pattern.contentIndices,
        confidence: 0.8
      });
    } else if (pattern.type === 'exponent') {
      structures.push({
        type: STRUCTURE_TYPES.EXPONENT,
        baseIndices: pattern.baseIndices,
        exponentIndices: pattern.exponentIndices,
        confidence: 0.8
      });
    } else if (pattern.type === 'fraction') {
      structures.push({
        type: STRUCTURE_TYPES.FRACTION,
        barIndex: pattern.barIndex,
        numeratorIndices: pattern.numeratorIndices,
        denominatorIndices: pattern.denominatorIndices,
        confidence: 0.8
      });
    }
  }
  
  // Also check for operators
  const operators = detectOperatorSymbols(strokes);
  if (operators) {
    for (const op of operators.operators || []) {
      structures.push({
        type: op.type === 'plus' ? STRUCTURE_TYPES.PLUS :
              op.type === 'minus' ? STRUCTURE_TYPES.MINUS :
              op.type === 'times' ? STRUCTURE_TYPES.TIMES :
              op.type === 'divide' ? STRUCTURE_TYPES.DIVIDE : null,
        strokeIndices: op.strokeIndices,
        confidence: 0.7
      });
    }
  }
  
  return structures;
}

/**
 * Learn a structure from user correction
 * @param {string} structureType - Type of structure (from STRUCTURE_TYPES)
 * @param {Array} strokes - The strokes that form this structure
 * @param {Object} metadata - Additional info about the structure
 */
function learnStructure(structureType, strokes, metadata = {}) {
  if (!strokes || strokes.length === 0) {
    return { success: false, error: 'No strokes provided' };
  }
  
  if (!Object.values(STRUCTURE_TYPES).includes(structureType)) {
    return { success: false, error: `Unknown structure type: ${structureType}` };
  }
  
  const features = extractFeatures(strokes);
  if (!features) {
    return { success: false, error: 'Could not extract features' };
  }
  
  const data = loadStructures();
  
  if (!data.structures[structureType]) {
    data.structures[structureType] = [];
  }
  
  // Check if we already have a very similar pattern
  let existingPattern = null;
  let bestSimilarity = 0;
  
  for (const pattern of data.structures[structureType]) {
    const similarity = cosineSimilarity(features, pattern.features);
    if (similarity > bestSimilarity && similarity > 0.9) {
      bestSimilarity = similarity;
      existingPattern = pattern;
    }
  }
  
  if (existingPattern) {
    // Reinforce existing pattern
    existingPattern.count = (existingPattern.count || 1) + 1;
    existingPattern.lastSeen = new Date().toISOString();
    console.log(`[StructureLearning] Reinforced ${structureType} (count: ${existingPattern.count})`);
  } else {
    // Add new pattern
    const newPattern = {
      id: uuidv4(),
      features: features,
      strokeCount: strokes.length,
      count: 1,
      created: new Date().toISOString(),
      lastSeen: new Date().toISOString(),
      ...metadata
    };
    data.structures[structureType].push(newPattern);
    console.log(`[StructureLearning] Learned new ${structureType} pattern`);
  }
  
  saveStructures(data);
  
  return { success: true, type: structureType };
}

/**
 * Match strokes against learned structures
 * @param {Array} strokes - Strokes to match
 * @param {string} structureType - Optional: specific type to match against
 * @returns {Object|null} Best match or null
 */
function matchStructure(strokes, structureType = null) {
  if (!strokes || strokes.length === 0) {
    return null;
  }
  
  const features = extractFeatures(strokes);
  if (!features) {
    return null;
  }
  
  const data = loadStructures();
  let bestMatch = null;
  let bestScore = 0;
  
  const typesToCheck = structureType 
    ? [structureType] 
    : Object.values(STRUCTURE_TYPES);
  
  for (const type of typesToCheck) {
    const patterns = data.structures[type] || [];
    
    for (const pattern of patterns) {
      const similarity = cosineSimilarity(features, pattern.features);
      
      // Weight by count (more examples = more trusted)
      const countWeight = Math.min(pattern.count / 3, 1);
      const score = similarity * (0.7 + 0.3 * countWeight);
      
      if (score > bestScore && similarity > 0.65) {
        bestScore = score;
        bestMatch = {
          type: type,
          confidence: score,
          rawSimilarity: similarity,
          count: pattern.count
        };
      }
    }
  }
  
  return bestMatch;
}

/**
 * Learn from a full correction by extracting structures
 * @param {Array} strokes - All strokes
 * @param {string} correctedExpression - The corrected expression
 * @param {Object} spatialAnalysis - Results from spatial analysis
 */
function learnFromCorrection(strokes, correctedExpression, spatialAnalysis = null) {
  const results = [];
  
  // If we have spatial analysis, use it to identify structures
  if (spatialAnalysis && spatialAnalysis.patterns) {
    for (const pattern of spatialAnalysis.patterns) {
      if (pattern.type === 'sqrt' && pattern.symbolIndex !== undefined) {
        // Learn the sqrt symbol itself
        const sqrtStroke = strokes[pattern.symbolIndex];
        if (sqrtStroke) {
          const result = learnStructure(STRUCTURE_TYPES.SQRT, [sqrtStroke], {
            source: 'correction'
          });
          results.push(result);
        }
      }
      
      if (pattern.type === 'exponent') {
        // Learn the exponent arrangement
        // For exponents, we learn the POSITION pattern, not the content
        const allIndices = [...(pattern.baseIndices || []), ...(pattern.exponentIndices || [])];
        const expStrokes = allIndices.map(i => strokes[i]).filter(Boolean);
        if (expStrokes.length > 0) {
          const result = learnStructure(STRUCTURE_TYPES.EXPONENT, expStrokes, {
            source: 'correction'
          });
          results.push(result);
        }
      }
      
      if (pattern.type === 'fraction') {
        // Learn the fraction bar and overall arrangement
        const lineIndex = pattern.lineIndex;
        const numIndices = pattern.numeratorIndices || [];
        const denIndices = pattern.denominatorIndices || [];
        
        // Learn the fraction bar stroke itself
        if (lineIndex !== undefined && strokes[lineIndex]) {
          const result = learnStructure(STRUCTURE_TYPES.FRACTION, [strokes[lineIndex]], {
            source: 'correction',
            subtype: 'bar'
          });
          results.push(result);
        }
        
        // Learn the overall fraction arrangement (all strokes together)
        const allIndices = [lineIndex, ...numIndices, ...denIndices].filter(i => i !== undefined);
        const fracStrokes = allIndices.map(i => strokes[i]).filter(Boolean);
        if (fracStrokes.length >= 3) { // At least bar + one stroke above + one below
          const result = learnStructure(STRUCTURE_TYPES.FRACTION, fracStrokes, {
            source: 'correction',
            subtype: 'complete'
          });
          results.push(result);
        }
      }
    }
  }
  
  // Also try to detect structures from the expression itself
  if (correctedExpression) {
    // If expression contains sqrt, and we found a sqrt pattern, we've already learned it
    // If expression contains ^, and we found an exponent pattern, we've already learned it
    // If expression contains /, check for fraction pattern
    
    // Learn individual digit patterns by finding digit strokes
    // This is harder without explicit segmentation...
  }
  
  console.log(`[StructureLearning] Learned ${results.length} structures from correction`);
  
  return {
    success: true,
    structuresLearned: results.length,
    results
  };
}

/**
 * Enhanced recognition that uses learned structures
 * @param {Array} strokes - Input strokes
 * @returns {Object} Recognition hints based on learned structures
 */
function getStructureHints(strokes) {
  const hints = {
    hasSqrt: false,
    hasExponent: false,
    hasFraction: false,
    structures: []
  };
  
  // First, use spatial analysis
  const detected = detectStructures(strokes);
  
  for (const structure of detected) {
    // Verify against learned patterns
    let relevantStrokes = [];
    
    if (structure.type === STRUCTURE_TYPES.SQRT && structure.symbolIndex !== undefined) {
      relevantStrokes = [strokes[structure.symbolIndex]];
    } else if (structure.type === STRUCTURE_TYPES.EXPONENT) {
      const indices = [...(structure.baseIndices || []), ...(structure.exponentIndices || [])];
      relevantStrokes = indices.map(i => strokes[i]).filter(Boolean);
    } else if (structure.type === STRUCTURE_TYPES.FRACTION) {
      // For fractions, try matching just the bar stroke first
      const barIndex = structure.barIndex;
      if (barIndex !== undefined && strokes[barIndex]) {
        const barMatch = matchStructure([strokes[barIndex]], structure.type);
        if (barMatch) {
          structure.confidence = Math.min(structure.confidence + 0.1, 1.0);
          structure.learnedMatch = true;
        }
      }
      
      // Also try matching the complete fraction arrangement
      const allIndices = [
        structure.barIndex,
        ...(structure.numeratorIndices || []),
        ...(structure.denominatorIndices || [])
      ].filter(i => i !== undefined);
      relevantStrokes = allIndices.map(i => strokes[i]).filter(Boolean);
    }
    
    if (relevantStrokes.length > 0 && !structure.learnedMatch) {
      const match = matchStructure(relevantStrokes, structure.type);
      if (match) {
        // Boost confidence based on learned match
        structure.confidence = Math.min(structure.confidence + 0.15, 1.0);
        structure.learnedMatch = true;
      }
    }
    
    hints.structures.push(structure);
    
    if (structure.type === STRUCTURE_TYPES.SQRT) hints.hasSqrt = true;
    if (structure.type === STRUCTURE_TYPES.EXPONENT) hints.hasExponent = true;
    if (structure.type === STRUCTURE_TYPES.FRACTION) hints.hasFraction = true;
  }
  
  return hints;
}

/**
 * Get learning statistics
 */
function getStats() {
  const data = loadStructures();
  const stats = {
    totalPatterns: 0,
    byType: {}
  };
  
  for (const [type, patterns] of Object.entries(data.structures)) {
    const count = patterns.length;
    const totalExamples = patterns.reduce((sum, p) => sum + (p.count || 1), 0);
    stats.byType[type] = { patterns: count, examples: totalExamples };
    stats.totalPatterns += count;
  }
  
  stats.created = data.created;
  stats.lastUpdated = data.lastUpdated;
  
  return stats;
}

/**
 * Check if we have learned structures
 */
function hasLearnedStructures() {
  const data = loadStructures();
  for (const patterns of Object.values(data.structures)) {
    if (patterns.length > 0) return true;
  }
  return false;
}

// Initialize on load
initializeStorage();

module.exports = {
  STRUCTURE_TYPES,
  learnStructure,
  matchStructure,
  learnFromCorrection,
  getStructureHints,
  detectStructures,
  getStats,
  hasLearnedStructures
};
