/**
 * studyMaterialsStorageService.js
 * Service for storing and retrieving study materials (synopsis + flashcards)
 * Uses JSON file storage for simplicity (can be upgraded to database later)
 */

const path = require('path');
const fsPromises = require('fs').promises;
const fs = require('fs');
const logger = require('../config/logger');

// Configuration
const STUDY_MATERIALS_DIR = path.resolve(__dirname, '../../data/study-materials');
const STUDY_MATERIALS_INDEX_PATH = path.resolve(STUDY_MATERIALS_DIR, 'index.json');

function emptySynopsis() {
  return {
    mainThemes: [],
    keyConcepts: [],
    importantQuotes: [],
    chapterSummaries: [],
    connections: [],
  };
}

// Ensure directory exists
if (!fs.existsSync(STUDY_MATERIALS_DIR)) {
  fs.mkdirSync(STUDY_MATERIALS_DIR, { recursive: true });
  logger.info(`[StudyMaterialsStorage] Created study materials directory: ${STUDY_MATERIALS_DIR}`);
}

/**
 * Read the study materials index
 */
async function readIndex() {
  try {
    if (!fs.existsSync(STUDY_MATERIALS_INDEX_PATH)) {
      return {};
    }
    const data = await fsPromises.readFile(STUDY_MATERIALS_INDEX_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    logger.error(`[StudyMaterialsStorage] Error reading index:`, error);
    return {};
  }
}

/**
 * Write the study materials index
 */
async function writeIndex(index) {
  try {
    await fsPromises.writeFile(STUDY_MATERIALS_INDEX_PATH, JSON.stringify(index, null, 2), 'utf8');
  } catch (error) {
    logger.error(`[StudyMaterialsStorage] Error writing index:`, error);
    throw error;
  }
}

/**
 * Save study materials for a document
 * @param {string} docId - Document ID
 * @param {object} studyMaterials - Study materials object {synopsis, flashcards}
 * @param {object} metadata - Additional metadata {subject, generatedAt, settings}
 * @returns {Promise<object>} Saved study materials with metadata
 */
async function saveStudyMaterials(docId, studyMaterials, metadata = {}) {
  try {
    logger.info(`[StudyMaterialsStorage] Saving study materials for document: ${docId}`);

    // Create the study materials object
    const studyMaterialsData = {
      docId,
      synopsis: studyMaterials.synopsis,
      flashcards: studyMaterials.flashcards,
      metadata: {
        subject: metadata.subject || 'General',
        documentTitle: metadata.documentTitle || 'Unknown',
        generatedAt: new Date().toISOString(),
        settings: metadata.settings || {},
        version: 1
      }
    };

    // Save to individual file
    const filePath = path.join(STUDY_MATERIALS_DIR, `${docId}.json`);
    await fsPromises.writeFile(filePath, JSON.stringify(studyMaterialsData, null, 2), 'utf8');

    // Update index
    const index = await readIndex();
    index[docId] = {
      docId,
      subject: studyMaterialsData.metadata.subject,
      documentTitle: studyMaterialsData.metadata.documentTitle,
      generatedAt: studyMaterialsData.metadata.generatedAt,
      flashcardCount: studyMaterialsData.flashcards?.length || 0,
      filePath
    };
    await writeIndex(index);

    logger.info(`[StudyMaterialsStorage] Successfully saved study materials for ${docId}`);
    return studyMaterialsData;

  } catch (error) {
    logger.error(`[StudyMaterialsStorage] Error saving study materials:`, error);
    throw new Error(`Failed to save study materials: ${error.message}`);
  }
}

/**
 * Get study materials for a document
 * @param {string} docId - Document ID
 * @returns {Promise<object|null>} Study materials or null if not found
 */
async function getStudyMaterials(docId) {
  try {
    const filePath = path.join(STUDY_MATERIALS_DIR, `${docId}.json`);
    
    if (!fs.existsSync(filePath)) {
      logger.info(`[StudyMaterialsStorage] No study materials found for document: ${docId}`);
      return null;
    }

    const data = await fsPromises.readFile(filePath, 'utf8');
    const studyMaterials = JSON.parse(data);

    logger.info(`[StudyMaterialsStorage] Retrieved study materials for ${docId}`);
    return studyMaterials;

  } catch (error) {
    logger.error(`[StudyMaterialsStorage] Error retrieving study materials:`, error);
    throw new Error(`Failed to retrieve study materials: ${error.message}`);
  }
}

/**
 * Check if study materials exist for a document
 * @param {string} docId - Document ID
 * @returns {Promise<boolean>}
 */
async function hasStudyMaterials(docId) {
  const filePath = path.join(STUDY_MATERIALS_DIR, `${docId}.json`);
  return fs.existsSync(filePath);
}

/**
 * Delete study materials for a document
 * @param {string} docId - Document ID
 * @returns {Promise<boolean>} True if deleted, false if not found
 */
async function deleteStudyMaterials(docId) {
  try {
    const filePath = path.join(STUDY_MATERIALS_DIR, `${docId}.json`);
    
    if (!fs.existsSync(filePath)) {
      logger.info(`[StudyMaterialsStorage] No study materials to delete for: ${docId}`);
      return false;
    }

    // Delete file
    await fsPromises.unlink(filePath);

    // Update index
    const index = await readIndex();
    delete index[docId];
    await writeIndex(index);

    logger.info(`[StudyMaterialsStorage] Deleted study materials for ${docId}`);
    return true;

  } catch (error) {
    logger.error(`[StudyMaterialsStorage] Error deleting study materials:`, error);
    throw new Error(`Failed to delete study materials: ${error.message}`);
  }
}

/**
 * Update flashcards only (keeping synopsis)
 * @param {string} docId - Document ID
 * @param {array} newFlashcards - New flashcards array
 * @returns {Promise<object>} Updated study materials
 */
async function updateFlashcards(docId, newFlashcards) {
  try {
    const studyMaterials = await getStudyMaterials(docId);
    
    if (!studyMaterials) {
      throw new Error(`No study materials found for document: ${docId}`);
    }

    // Update flashcards
    studyMaterials.flashcards = newFlashcards;
    studyMaterials.metadata.lastUpdated = new Date().toISOString();

    // Save updated materials
    const filePath = path.join(STUDY_MATERIALS_DIR, `${docId}.json`);
    await fsPromises.writeFile(filePath, JSON.stringify(studyMaterials, null, 2), 'utf8');

    // Update index
    const index = await readIndex();
    if (index[docId]) {
      index[docId].flashcardCount = newFlashcards.length;
      await writeIndex(index);
    }

    logger.info(`[StudyMaterialsStorage] Updated flashcards for ${docId}`);
    return studyMaterials;

  } catch (error) {
    logger.error(`[StudyMaterialsStorage] Error updating flashcards:`, error);
    throw new Error(`Failed to update flashcards: ${error.message}`);
  }
}

/**
 * Update synopsis only (keeping flashcards)
 * @param {string} docId - Document ID
 * @param {object} newSynopsis - New synopsis object
 * @returns {Promise<object>} Updated study materials
 */
async function updateSynopsis(docId, newSynopsis) {
  try {
    const studyMaterials = await getStudyMaterials(docId);

    if (!studyMaterials) {
      throw new Error(`No study materials found for document: ${docId}`);
    }

    studyMaterials.synopsis = newSynopsis || emptySynopsis();
    studyMaterials.metadata.lastUpdated = new Date().toISOString();

    const filePath = path.join(STUDY_MATERIALS_DIR, `${docId}.json`);
    await fsPromises.writeFile(filePath, JSON.stringify(studyMaterials, null, 2), 'utf8');

    logger.info(`[StudyMaterialsStorage] Updated synopsis for ${docId}`);
    return studyMaterials;
  } catch (error) {
    logger.error(`[StudyMaterialsStorage] Error updating synopsis:`, error);
    throw new Error(`Failed to update synopsis: ${error.message}`);
  }
}

/**
 * Delete synopsis for a document (sets it to an empty synopsis, keeping flashcards)
 * @param {string} docId
 * @returns {Promise<object|null>} Updated materials or null if not found
 */
async function deleteSynopsis(docId) {
  const existing = await getStudyMaterials(docId);
  if (!existing) return null;
  return updateSynopsis(docId, emptySynopsis());
}

/**
 * Delete ALL flashcards for a document (keeping synopsis)
 * @param {string} docId
 * @returns {Promise<object|null>} Updated materials or null if not found
 */
async function deleteFlashcards(docId) {
  const existing = await getStudyMaterials(docId);
  if (!existing) return null;
  return updateFlashcards(docId, []);
}

/**
 * Delete flashcards for a specific reference/set label (keeping synopsis and other flashcards)
 * @param {string} docId
 * @param {string} reference
 * @returns {Promise<{updated: object|null, removed: number}>}
 */
async function deleteFlashcardsByReference(docId, reference) {
  const existing = await getStudyMaterials(docId);
  if (!existing) return { updated: null, removed: 0 };

  const ref = String(reference || '').trim();
  if (!ref) return { updated: existing, removed: 0 };

  const before = Array.isArray(existing.flashcards) ? existing.flashcards : [];
  const after = before.filter((c) => String(c?.reference || '').trim() !== ref);
  const removed = before.length - after.length;
  const updated = await updateFlashcards(docId, after);
  return { updated, removed };
}

/**
 * Replace one flashcard.
 *
 * Cards carry no identity of their own, so they are addressed by position. The
 * caller passes the front text it believes is at that position; if the deck has
 * shifted underneath it the edit is refused rather than applied to the wrong
 * card.
 *
 * @param {string} docId
 * @param {number} index - Position of the card in the deck
 * @param {object} card - Replacement fields: front, back, type, difficulty, reference, tags
 * @param {string} [expectedFront] - Front text the caller last saw at this index
 * @returns {Promise<{updated: object|null, card: object|null, reason: string|null}>}
 */
async function updateFlashcardAt(docId, index, card, expectedFront) {
  const existing = await getStudyMaterials(docId);
  if (!existing) return { updated: null, card: null, reason: 'not_found' };

  const cards = Array.isArray(existing.flashcards) ? [...existing.flashcards] : [];
  if (!Number.isInteger(index) || index < 0 || index >= cards.length) {
    return { updated: null, card: null, reason: 'out_of_range' };
  }

  if (typeof expectedFront === 'string' && cards[index]?.front !== expectedFront) {
    return { updated: null, card: null, reason: 'stale' };
  }

  const front = String(card?.front ?? '').trim();
  const back = String(card?.back ?? '').trim();
  if (!front || !back) return { updated: null, card: null, reason: 'empty' };

  const tags = Array.isArray(card?.tags)
    ? card.tags.map((t) => String(t).trim()).filter(Boolean)
    : cards[index].tags;

  const revised = {
    ...cards[index],
    front,
    back,
    type: String(card?.type ?? cards[index].type ?? '').trim(),
    difficulty: String(card?.difficulty ?? cards[index].difficulty ?? '').trim(),
    reference: String(card?.reference ?? cards[index].reference ?? '').trim(),
    tags,
  };

  cards[index] = revised;
  const updated = await updateFlashcards(docId, cards);
  return { updated, card: revised, reason: null };
}

/**
 * Remove one flashcard by position, guarded by the front text the caller saw.
 *
 * @param {string} docId
 * @param {number} index
 * @param {string} [expectedFront]
 * @returns {Promise<{updated: object|null, reason: string|null}>}
 */
async function deleteFlashcardAt(docId, index, expectedFront) {
  const existing = await getStudyMaterials(docId);
  if (!existing) return { updated: null, reason: 'not_found' };

  const cards = Array.isArray(existing.flashcards) ? [...existing.flashcards] : [];
  if (!Number.isInteger(index) || index < 0 || index >= cards.length) {
    return { updated: null, reason: 'out_of_range' };
  }

  if (typeof expectedFront === 'string' && cards[index]?.front !== expectedFront) {
    return { updated: null, reason: 'stale' };
  }

  cards.splice(index, 1);
  const updated = await updateFlashcards(docId, cards);
  return { updated, reason: null };
}

/**
 * Append or replace a chapter synopsis (per-chapter, with reference field)
 * @param {string} docId - Document ID
 * @param {object} chapterSynopsis - Synopsis object with a `reference` field
 * @returns {Promise<object>} Updated study materials
 */
async function appendChapterSynopsis(docId, chapterSynopsis) {
  try {
    let studyMaterials = await getStudyMaterials(docId);

    // Create new study materials if none exist
    if (!studyMaterials) {
      studyMaterials = {
        docId,
        synopsis: emptySynopsis(),
        flashcards: [],
        chapterSynopses: [],
        metadata: {
          subject: 'General',
          documentTitle: 'Unknown',
          generatedAt: new Date().toISOString(),
          settings: {},
          version: 1
        }
      };
    }

    // Ensure chapterSynopses array exists
    if (!Array.isArray(studyMaterials.chapterSynopses)) {
      studyMaterials.chapterSynopses = [];
    }

    const ref = String(chapterSynopsis?.reference || '').trim();
    if (!ref) {
      throw new Error('Chapter synopsis must have a reference field');
    }

    // Remove existing synopsis for this reference (replace)
    studyMaterials.chapterSynopses = studyMaterials.chapterSynopses.filter(
      (s) => String(s?.reference || '').trim() !== ref
    );

    // Add the new synopsis
    studyMaterials.chapterSynopses.push(chapterSynopsis);
    studyMaterials.metadata.lastUpdated = new Date().toISOString();

    // Save updated materials
    const filePath = path.join(STUDY_MATERIALS_DIR, `${docId}.json`);
    await fsPromises.writeFile(filePath, JSON.stringify(studyMaterials, null, 2), 'utf8');

    // Update index
    const index = await readIndex();
    if (!index[docId]) {
      index[docId] = {
        docId,
        subject: studyMaterials.metadata.subject,
        documentTitle: studyMaterials.metadata.documentTitle,
        generatedAt: studyMaterials.metadata.generatedAt,
        flashcardCount: studyMaterials.flashcards?.length || 0,
        chapterSynopsisCount: studyMaterials.chapterSynopses?.length || 0,
        filePath
      };
    } else {
      index[docId].flashcardCount = studyMaterials.flashcards?.length || 0;
      index[docId].chapterSynopsisCount = studyMaterials.chapterSynopses?.length || 0;
    }
    await writeIndex(index);

    logger.info(`[StudyMaterialsStorage] Appended chapter synopsis for ${docId}, reference: ${ref}`);
    return studyMaterials;

  } catch (error) {
    logger.error(`[StudyMaterialsStorage] Error appending chapter synopsis:`, error);
    throw new Error(`Failed to append chapter synopsis: ${error.message}`);
  }
}

/**
 * Get a chapter synopsis by reference
 * @param {string} docId - Document ID
 * @param {string} reference - Chapter reference
 * @returns {Promise<object|null>} Chapter synopsis or null
 */
async function getChapterSynopsis(docId, reference) {
  const studyMaterials = await getStudyMaterials(docId);
  if (!studyMaterials || !Array.isArray(studyMaterials.chapterSynopses)) {
    return null;
  }

  const ref = String(reference || '').trim();
  return studyMaterials.chapterSynopses.find(
    (s) => String(s?.reference || '').trim() === ref
  ) || null;
}

/**
 * Delete a chapter synopsis by reference
 * @param {string} docId
 * @param {string} reference
 * @returns {Promise<{updated: object|null, removed: boolean}>}
 */
async function deleteChapterSynopsis(docId, reference) {
  const existing = await getStudyMaterials(docId);
  if (!existing) return { updated: null, removed: false };

  const ref = String(reference || '').trim();
  if (!ref) return { updated: existing, removed: false };

  if (!Array.isArray(existing.chapterSynopses)) {
    return { updated: existing, removed: false };
  }

  const before = existing.chapterSynopses.length;
  existing.chapterSynopses = existing.chapterSynopses.filter(
    (s) => String(s?.reference || '').trim() !== ref
  );
  const removed = before !== existing.chapterSynopses.length;

  if (removed) {
    existing.metadata.lastUpdated = new Date().toISOString();
    const filePath = path.join(STUDY_MATERIALS_DIR, `${docId}.json`);
    await fsPromises.writeFile(filePath, JSON.stringify(existing, null, 2), 'utf8');

    // Update index
    const index = await readIndex();
    if (index[docId]) {
      index[docId].chapterSynopsisCount = existing.chapterSynopses.length;
      await writeIndex(index);
    }

    logger.info(`[StudyMaterialsStorage] Deleted chapter synopsis for ${docId}, reference: ${ref}`);
  }

  return { updated: existing, removed };
}

/**
 * Delete all chapter synopses for a document
 * @param {string} docId
 * @returns {Promise<object|null>} Updated materials or null
 */
async function deleteAllChapterSynopses(docId) {
  const existing = await getStudyMaterials(docId);
  if (!existing) return null;

  existing.chapterSynopses = [];
  existing.metadata.lastUpdated = new Date().toISOString();

  const filePath = path.join(STUDY_MATERIALS_DIR, `${docId}.json`);
  await fsPromises.writeFile(filePath, JSON.stringify(existing, null, 2), 'utf8');

  // Update index
  const index = await readIndex();
  if (index[docId]) {
    index[docId].chapterSynopsisCount = 0;
    await writeIndex(index);
  }

  logger.info(`[StudyMaterialsStorage] Deleted all chapter synopses for ${docId}`);
  return existing;
}

/**
 * Get all study materials (for listing)
 * @returns {Promise<array>} Array of study materials metadata
 */
async function getAllStudyMaterials() {
  try {
    const index = await readIndex();
    return Object.values(index);
  } catch (error) {
    logger.error(`[StudyMaterialsStorage] Error getting all study materials:`, error);
    return [];
  }
}

module.exports = {
  saveStudyMaterials,
  getStudyMaterials,
  hasStudyMaterials,
  deleteStudyMaterials,
  updateFlashcards,
  updateSynopsis,
  deleteSynopsis,
  deleteFlashcards,
  deleteFlashcardsByReference,
  updateFlashcardAt,
  deleteFlashcardAt,
  getAllStudyMaterials,
  // Per-chapter synopsis functions
  appendChapterSynopsis,
  getChapterSynopsis,
  deleteChapterSynopsis,
  deleteAllChapterSynopses,
};

