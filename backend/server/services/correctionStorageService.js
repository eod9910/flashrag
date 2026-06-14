/**
 * Correction Storage Service
 * Stores user corrections to misrecognized expressions for training data
 */

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DATA_DIR = path.join(__dirname, '../../data');
const CORRECTIONS_FILE = path.join(DATA_DIR, 'corrections.json');

/**
 * Initialize the corrections file if it doesn't exist
 */
function initializeStorage() {
  // Ensure data directory exists
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  
  // Create corrections file if it doesn't exist
  if (!fs.existsSync(CORRECTIONS_FILE)) {
    const initialData = {
      version: "1.0",
      created: new Date().toISOString(),
      corrections: []
    };
    fs.writeFileSync(CORRECTIONS_FILE, JSON.stringify(initialData, null, 2));
    console.log('[CorrectionStorage] Initialized corrections.json');
  }
}

/**
 * Load all corrections from file
 */
function loadCorrections() {
  initializeStorage();
  
  try {
    const data = fs.readFileSync(CORRECTIONS_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('[CorrectionStorage] Error loading corrections:', error);
    return { version: "1.0", corrections: [] };
  }
}

/**
 * Save a new correction
 * @param {Object} correction - The correction data
 * @param {string} correction.original - Original recognized expression
 * @param {string} correction.corrected - User-corrected expression
 * @param {Array} correction.strokes - Original stroke data for training
 * @param {any} correction.result - Calculated result after correction
 * @returns {Object} The saved correction with id and timestamp
 */
function saveCorrection({ original, corrected, strokes, result }) {
  const data = loadCorrections();
  
  const newCorrection = {
    id: uuidv4(),
    timestamp: new Date().toISOString(),
    original,
    corrected,
    result,
    strokeCount: strokes?.length || 0,
    strokes: strokes || []
  };
  
  data.corrections.push(newCorrection);
  data.lastUpdated = new Date().toISOString();
  
  try {
    fs.writeFileSync(CORRECTIONS_FILE, JSON.stringify(data, null, 2));
    console.log(`[CorrectionStorage] Saved correction: "${original}" -> "${corrected}"`);
    return newCorrection;
  } catch (error) {
    console.error('[CorrectionStorage] Error saving correction:', error);
    throw error;
  }
}

/**
 * Get all corrections (for review/training)
 */
function getAllCorrections() {
  const data = loadCorrections();
  return data.corrections;
}

/**
 * Get correction statistics
 */
function getStats() {
  const data = loadCorrections();
  const corrections = data.corrections;
  
  return {
    total: corrections.length,
    created: data.created,
    lastUpdated: data.lastUpdated,
    // Group by original expression to find common misrecognitions
    commonMisrecognitions: corrections.reduce((acc, c) => {
      const key = `${c.original} -> ${c.corrected}`;
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {})
  };
}

/**
 * Delete a correction by id
 */
function deleteCorrection(id) {
  const data = loadCorrections();
  const index = data.corrections.findIndex(c => c.id === id);
  
  if (index === -1) {
    return false;
  }
  
  data.corrections.splice(index, 1);
  data.lastUpdated = new Date().toISOString();
  
  fs.writeFileSync(CORRECTIONS_FILE, JSON.stringify(data, null, 2));
  return true;
}

// Initialize on module load
initializeStorage();

module.exports = {
  saveCorrection,
  getAllCorrections,
  getStats,
  deleteCorrection,
  loadCorrections
};
