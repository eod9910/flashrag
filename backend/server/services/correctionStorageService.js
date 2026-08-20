/**
 * Correction Storage Service
 * Stores labelled handwriting samples for training data.
 *
 * Despite the name this is not only corrections. A correction and a
 * confirmation are both a stroke sequence with a label a human vouched for,
 * and only storing the corrections meant throwing away every sample the
 * recognizer got right - which is half the data, and the half that says what
 * good looks like. `labelSource` records how each label was arrived at, so a
 * training run can weight or filter them.
 */

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DATA_DIR = path.join(__dirname, '../../data');
const CORRECTIONS_FILE = path.join(DATA_DIR, 'corrections.json');

/**
 * How the label on a sample came to be trusted, strongest evidence first.
 *
 * - `student-corrected`: the reading was wrong and the student supplied the
 *   right one. The most informative samples, and the hardest cases.
 * - `student-confirmed`: the student was shown the reading and vouched for it.
 * - `agreed-with-key`: the reading matched the expected answer, so no question
 *   was put to the student. Good evidence, but not proof: a misread can land on
 *   the right answer by luck.
 */
const LABEL_SOURCES = new Set(['student-corrected', 'student-confirmed', 'agreed-with-key']);

/** Sources where the label is not a claim that the original read was wrong. */
const AGREEMENT_SOURCES = new Set(['student-confirmed', 'agreed-with-key']);

/**
 * Terms the sample was collected under. Without a record of this a sample
 * cannot honestly be used to train anything shipped, and consent cannot be
 * obtained after the fact, so it is written at collection time or not at all.
 * A null `consentScope` means exactly that: not cleared for training.
 */
const DEFAULT_PROVENANCE = {
  collectedBy: 'flashrag-math-practice',
  consentScope: process.env.TRAINING_CONSENT_SCOPE || 'owner-self-authored',
  policyVersion: 'v1'
};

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
 * @param {string} correction.original - Original expression presented for correction
 * @param {string} correction.corrected - User-corrected expression
 * @param {Array} correction.strokes - Original stroke data for training
 * @param {any} correction.result - Calculated result after correction
 * @param {string} correction.rawRecognized - Raw recognizer output before repair
 * @param {string} correction.interpretedExpression - Expression after parser repair
 * @param {Object} correction.metadata - Correction source and training context
 * @param {Object} correction.strokeAnalysis - Compact stroke/segment evidence
 * @param {string} correction.labelSource - How the label came to be trusted
 * @param {Object} correction.provenance - Collection terms for this sample
 * @returns {Object} The saved correction with id and timestamp
 */
function saveCorrection({
  original,
  corrected,
  strokes,
  result,
  rawRecognized,
  interpretedExpression,
  metadata,
  strokeAnalysis,
  labelSource,
  provenance
}) {
  const data = loadCorrections();

  // Samples written before labelSource existed were all corrections, so that is
  // the honest default for anything arriving without one.
  const source = LABEL_SOURCES.has(labelSource) ? labelSource : 'student-corrected';

  const newCorrection = {
    id: uuidv4(),
    timestamp: new Date().toISOString(),
    schemaVersion: "2.1",
    labelSource: source,
    provenance: { ...DEFAULT_PROVENANCE, ...(provenance || {}) },
    original,
    corrected,
    rawRecognized: rawRecognized || original,
    interpretedExpression: interpretedExpression || original,
    result,
    metadata: {
      trainingVersion: "math-recognition-v2",
      source: "unknown",
      ...(metadata || {})
    },
    strokeAnalysis: strokeAnalysis || null,
    strokeCount: strokes?.length || 0,
    strokes: strokes || []
  };
  
  data.corrections.push(newCorrection);
  data.lastUpdated = new Date().toISOString();
  
  try {
    fs.writeFileSync(CORRECTIONS_FILE, JSON.stringify(data, null, 2));
    console.log(
      AGREEMENT_SOURCES.has(source)
        ? `[CorrectionStorage] Saved ${source} sample: "${corrected}"`
        : `[CorrectionStorage] Saved correction: "${original}" -> "${corrected}"`
    );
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
  
  const labelSourceOf = c => c.labelSource || 'student-corrected';
  const byLabelSource = corrections.reduce((acc, c) => {
    const key = labelSourceOf(c);
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  return {
    total: corrections.length,
    v2Corrections: corrections.filter(c => c.schemaVersion === "2.0").length,
    byLabelSource,
    // Samples with no record of the terms they were collected under. These are
    // usable for the local matcher but must be excluded from training anything
    // that ships, so they are counted rather than buried.
    withoutConsentRecord: corrections.filter(c => !c.provenance?.consentScope).length,
    created: data.created,
    lastUpdated: data.lastUpdated,
    // Only actual corrections describe a misrecognition. A confirmed reading
    // would otherwise appear here as "39 -> 39", which is not a mistake.
    commonMisrecognitions: corrections.reduce((acc, c) => {
      if (AGREEMENT_SOURCES.has(labelSourceOf(c))) return acc;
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
  loadCorrections,
  LABEL_SOURCES,
  AGREEMENT_SOURCES
};
