/**
 * studyMaterialsController.js
 * Controller for study materials generation and retrieval
 */

const logger = require('../config/logger');
const geminiService = require('../services/geminiStudyMaterialsService');
const storageService = require('../services/studyMaterialsStorageService');
const fsPromises = require('fs').promises;
const path = require('path');

/**
 * Generate study materials for a document
 * POST /api/documents/:id/generate-study-materials
 */
exports.generateStudyMaterials = async (req, res) => {
  const documentId = req.params.id;
  const settings = req.body;

  logger.info(`[StudyMaterialsController] Received request to generate study materials for document: ${documentId}`);
  logger.info(`[StudyMaterialsController] Settings:`, settings);

  try {
    // Validate settings
    if (!settings.subject) {
      return res.status(400).json({ message: 'Subject is required' });
    }
    if (!settings.flashcardTypes || !Array.isArray(settings.flashcardTypes)) {
      return res.status(400).json({ message: 'Flashcard types must be an array' });
    }
    if (!settings.cardsToGenerate || settings.cardsToGenerate < 1) {
      return res.status(400).json({ message: 'Cards to generate must be a positive number' });
    }

    // Read document metadata to get markdown path
    const METADATA_FILE_PATH = path.resolve(__dirname, '../../data/documents/metadata.json');
    const metadataRaw = await fsPromises.readFile(METADATA_FILE_PATH, 'utf8');
    const metadata = JSON.parse(metadataRaw);
    
    const docMeta = metadata[documentId];
    if (!docMeta) {
      return res.status(404).json({ message: 'Document not found' });
    }

    // Read the markdown file
    if (!docMeta.markdownPath) {
      return res.status(400).json({ 
        message: 'Document does not have processed markdown. Please re-upload the document.' 
      });
    }

    logger.info(`[StudyMaterialsController] Reading markdown from: ${docMeta.markdownPath}`);
    const documentMarkdown = await fsPromises.readFile(docMeta.markdownPath, 'utf8');

    // Prepare settings for Gemini
    const geminiSettings = {
      subject: settings.subject,
      flashcardTypes: settings.flashcardTypes,
      cardsToGenerate: parseInt(settings.cardsToGenerate),
      notesDetail: settings.notesDetail || 'standard',
      difficultyLevel: settings.difficultyLevel || 'mixed',
      documentTitle: docMeta.originalFilename || 'Unknown Document'
    };

    // Generate study materials using Gemini
    logger.info(`[StudyMaterialsController] Calling Gemini service...`);
    const studyMaterials = await geminiService.generateStudyMaterials(documentMarkdown, geminiSettings);

    // Save study materials
    logger.info(`[StudyMaterialsController] Saving study materials...`);
    const savedMaterials = await storageService.saveStudyMaterials(
      documentId,
      studyMaterials,
      {
        subject: settings.subject,
        documentTitle: geminiSettings.documentTitle,
        settings: geminiSettings
      }
    );

    logger.info(`[StudyMaterialsController] Successfully generated and saved study materials`);
    
    res.status(200).json({
      success: true,
      message: 'Study materials generated successfully',
      data: {
        synopsis: savedMaterials.synopsis,
        flashcards: savedMaterials.flashcards,
        metadata: savedMaterials.metadata
      }
    });

  } catch (error) {
    logger.error(`[StudyMaterialsController] Error generating study materials:`, error);
    res.status(500).json({ 
      message: 'Failed to generate study materials', 
      error: error.message 
    });
  }
};

/**
 * Get study materials for a document
 * GET /api/documents/:id/study-materials
 */
exports.getStudyMaterials = async (req, res) => {
  const documentId = req.params.id;

  logger.info(`[StudyMaterialsController] Received request to get study materials for document: ${documentId}`);

  try {
    const studyMaterials = await storageService.getStudyMaterials(documentId);

    if (!studyMaterials) {
      return res.status(404).json({ 
        message: 'No study materials found for this document. Generate them first.' 
      });
    }

    logger.info(`[StudyMaterialsController] Successfully retrieved study materials`);
    
    res.status(200).json({
      success: true,
      data: studyMaterials
    });

  } catch (error) {
    logger.error(`[StudyMaterialsController] Error retrieving study materials:`, error);
    res.status(500).json({ 
      message: 'Failed to retrieve study materials', 
      error: error.message 
    });
  }
};

/**
 * Check if study materials exist for a document
 * GET /api/documents/:id/study-materials/exists
 */
exports.checkStudyMaterialsExist = async (req, res) => {
  const documentId = req.params.id;

  try {
    const exists = await storageService.hasStudyMaterials(documentId);
    
    res.status(200).json({
      success: true,
      exists
    });

  } catch (error) {
    logger.error(`[StudyMaterialsController] Error checking study materials:`, error);
    res.status(500).json({ 
      message: 'Failed to check study materials', 
      error: error.message 
    });
  }
};

/**
 * List flashcard "sets" (chapters/sections) for a document.
 * GET /api/documents/:id/flashcard-sets
 */
exports.getFlashcardSets = async (req, res) => {
  const documentId = req.params.id;

  try {
    const studyMaterials = await storageService.getStudyMaterials(documentId);
    if (!studyMaterials) {
      return res.status(404).json({
        message: 'No study materials found for this document. Generate them first.'
      });
    }

    const setsMap = new Map();

    const chapterSummaries = Array.isArray(studyMaterials?.synopsis?.chapterSummaries)
      ? studyMaterials.synopsis.chapterSummaries
      : [];
    for (const ch of chapterSummaries) {
      const name = String(ch?.chapter || '').trim();
      if (!name) continue;
      if (!setsMap.has(name)) setsMap.set(name, 0);
    }

    const flashcards = Array.isArray(studyMaterials?.flashcards) ? studyMaterials.flashcards : [];
    for (const c of flashcards) {
      const ref = String(c?.reference || '').trim() || 'Uncategorized';
      setsMap.set(ref, (setsMap.get(ref) || 0) + 1);
    }

    const sets = Array.from(setsMap.entries())
      .map(([reference, count]) => ({ reference, count }))
      .sort((a, b) => a.reference.localeCompare(b.reference));

    res.status(200).json({ success: true, data: { sets } });
  } catch (error) {
    logger.error(`[StudyMaterialsController] Error listing flashcard sets:`, error);
    res.status(500).json({
      message: 'Failed to list flashcard sets',
      error: error.message
    });
  }
};

/**
 * Regenerate flashcards only
 * POST /api/documents/:id/regenerate-flashcards
 */
exports.regenerateFlashcards = async (req, res) => {
  const documentId = req.params.id;
  const settings = req.body;

  logger.info(`[StudyMaterialsController] Received request to regenerate flashcards for document: ${documentId}`);

  try {
    // Get existing study materials
    const existingMaterials = await storageService.getStudyMaterials(documentId);
    if (!existingMaterials) {
      return res.status(404).json({ 
        message: 'No study materials found. Generate them first.' 
      });
    }

    // Read document markdown
    const METADATA_FILE_PATH = path.resolve(__dirname, '../../data/documents/metadata.json');
    const metadataRaw = await fsPromises.readFile(METADATA_FILE_PATH, 'utf8');
    const metadata = JSON.parse(metadataRaw);
    
    const docMeta = metadata[documentId];
    if (!docMeta || !docMeta.markdownPath) {
      return res.status(400).json({ message: 'Document markdown not found' });
    }

    const documentMarkdown = await fsPromises.readFile(docMeta.markdownPath, 'utf8');

    // Prepare settings
    const geminiSettings = {
      subject: existingMaterials.metadata.subject,
      flashcardTypes: settings.flashcardTypes || existingMaterials.metadata.settings.flashcardTypes,
      cardsToGenerate: parseInt(settings.cardsToGenerate) || 20,
      documentTitle: existingMaterials.metadata.documentTitle
    };

    // Regenerate flashcards
    logger.info(`[StudyMaterialsController] Calling Gemini service to regenerate flashcards...`);
    const newFlashcards = await geminiService.regenerateFlashcards(
      documentMarkdown,
      existingMaterials.synopsis,
      geminiSettings
    );

    // Update storage
    const updatedMaterials = await storageService.updateFlashcards(documentId, newFlashcards);

    logger.info(`[StudyMaterialsController] Successfully regenerated flashcards`);
    
    res.status(200).json({
      success: true,
      message: 'Flashcards regenerated successfully',
      data: {
        flashcards: updatedMaterials.flashcards,
        count: updatedMaterials.flashcards.length
      }
    });

  } catch (error) {
    logger.error(`[StudyMaterialsController] Error regenerating flashcards:`, error);
    res.status(500).json({ 
      message: 'Failed to regenerate flashcards', 
      error: error.message 
    });
  }
};

/**
 * Append flashcards (adds new ones without deleting existing)
 * POST /api/documents/:id/append-flashcards
 */
exports.appendFlashcards = async (req, res) => {
  const documentId = req.params.id;
  const settings = req.body;

  logger.info(`[StudyMaterialsController] Received request to append flashcards for document: ${documentId}`);

  try {
    // Get existing study materials
    const existingMaterials = await storageService.getStudyMaterials(documentId);
    if (!existingMaterials) {
      return res.status(404).json({
        message: 'No study materials found. Generate them first.'
      });
    }

    // Read document markdown
    const METADATA_FILE_PATH = path.resolve(__dirname, '../../data/documents/metadata.json');
    const metadataRaw = await fsPromises.readFile(METADATA_FILE_PATH, 'utf8');
    const metadata = JSON.parse(metadataRaw);

    const docMeta = metadata[documentId];
    if (!docMeta || !docMeta.markdownPath) {
      return res.status(400).json({ message: 'Document markdown not found' });
    }

    const documentMarkdown = await fsPromises.readFile(docMeta.markdownPath, 'utf8');

    const priorSettings = existingMaterials?.metadata?.settings || {};

    // Prepare settings for Gemini (cardsToGenerate means "additional cards" here)
    const geminiSettings = {
      subject: existingMaterials.metadata.subject,
      flashcardTypes: settings.flashcardTypes || priorSettings.flashcardTypes,
      cardsToGenerate: parseInt(settings.cardsToGenerate) || 10,
      difficultyLevel: settings.difficultyLevel || priorSettings.difficultyLevel || 'mixed',
      documentTitle: existingMaterials.metadata.documentTitle,
      // Optional "chapter set" scope. We'll treat this as a reference label.
      reference: settings.reference || settings.chapter || settings.setId
    };

    logger.info(`[StudyMaterialsController] Calling Gemini service to append flashcards...`);
    const mergedFlashcards = await geminiService.appendFlashcards(
      documentMarkdown,
      existingMaterials.synopsis,
      existingMaterials.flashcards,
      geminiSettings
    );

    const updatedMaterials = await storageService.updateFlashcards(documentId, mergedFlashcards);

    logger.info(`[StudyMaterialsController] Successfully appended flashcards`);

    res.status(200).json({
      success: true,
      message: 'Flashcards appended successfully',
      data: {
        flashcards: updatedMaterials.flashcards,
        count: updatedMaterials.flashcards.length
      }
    });

  } catch (error) {
    logger.error(`[StudyMaterialsController] Error appending flashcards:`, error);
    res.status(500).json({
      message: 'Failed to append flashcards',
      error: error.message
    });
  }
};

/**
 * Delete study materials for a document
 * DELETE /api/documents/:id/study-materials
 */
exports.deleteStudyMaterials = async (req, res) => {
  const documentId = req.params.id;

  logger.info(`[StudyMaterialsController] Received request to delete study materials for document: ${documentId}`);

  try {
    const deleted = await storageService.deleteStudyMaterials(documentId);

    if (!deleted) {
      return res.status(404).json({ 
        message: 'No study materials found to delete' 
      });
    }

    logger.info(`[StudyMaterialsController] Successfully deleted study materials`);
    
    res.status(200).json({
      success: true,
      message: 'Study materials deleted successfully'
    });

  } catch (error) {
    logger.error(`[StudyMaterialsController] Error deleting study materials:`, error);
    res.status(500).json({ 
      message: 'Failed to delete study materials', 
      error: error.message 
    });
  }
};

/**
 * Delete synopsis only (keeps flashcards)
 * DELETE /api/documents/:id/synopsis
 */
exports.deleteSynopsis = async (req, res) => {
  const documentId = req.params.id;
  logger.info(`[StudyMaterialsController] Received request to delete synopsis for document: ${documentId}`);

  try {
    const updated = await storageService.deleteSynopsis(documentId);
    if (!updated) {
      return res.status(404).json({ message: 'No study materials found (nothing to delete).' });
    }

    return res.status(200).json({
      success: true,
      message: 'Synopsis deleted (reset) successfully',
      data: { synopsis: updated.synopsis },
    });
  } catch (error) {
    logger.error(`[StudyMaterialsController] Error deleting synopsis:`, error);
    return res.status(500).json({
      message: 'Failed to delete synopsis',
      error: error.message,
    });
  }
};

/**
 * Delete flashcards (keeps synopsis)
 * DELETE /api/documents/:id/flashcards
 * Optional: ?reference=Chapter%201 to delete a single set
 */
exports.deleteFlashcards = async (req, res) => {
  const documentId = req.params.id;
  const reference = String(req.query?.reference || '').trim();

  logger.info(
    `[StudyMaterialsController] Received request to delete flashcards for document: ${documentId}${
      reference ? ` (reference=${JSON.stringify(reference)})` : ''
    }`,
  );

  try {
    if (reference) {
      const { updated, removed } = await storageService.deleteFlashcardsByReference(documentId, reference);
      if (!updated) {
        return res.status(404).json({ message: 'No study materials found (nothing to delete).' });
      }
      return res.status(200).json({
        success: true,
        message: `Deleted flashcards for set ${JSON.stringify(reference)}`,
        data: { removed, remaining: Array.isArray(updated.flashcards) ? updated.flashcards.length : 0 },
      });
    }

    const updated = await storageService.deleteFlashcards(documentId);
    if (!updated) {
      return res.status(404).json({ message: 'No study materials found (nothing to delete).' });
    }
    return res.status(200).json({
      success: true,
      message: 'Deleted all flashcards successfully',
      data: { remaining: 0 },
    });
  } catch (error) {
    logger.error(`[StudyMaterialsController] Error deleting flashcards:`, error);
    return res.status(500).json({
      message: 'Failed to delete flashcards',
      error: error.message,
    });
  }
};

/** Maps a storage refusal to the status and wording the client should see. */
const CARD_EDIT_FAILURES = {
  not_found: { status: 404, message: 'No study materials found for this document.' },
  out_of_range: { status: 404, message: 'That flashcard no longer exists.' },
  stale: {
    status: 409,
    message: 'This deck changed since you opened it. Reload and try again.',
  },
  empty: { status: 400, message: 'A flashcard needs both a front and a back.' },
};

exports.updateFlashcard = async (req, res) => {
  const documentId = req.params.id;
  const index = Number.parseInt(req.params.index, 10);
  const { expectedFront, ...card } = req.body || {};

  logger.info(
    `[StudyMaterialsController] Updating flashcard ${index} for document: ${documentId}`,
  );

  try {
    const { updated, card: revised, reason } = await storageService.updateFlashcardAt(
      documentId,
      index,
      card,
      typeof expectedFront === 'string' ? expectedFront : undefined,
    );

    if (reason) {
      const failure = CARD_EDIT_FAILURES[reason] || {
        status: 400,
        message: 'That flashcard could not be saved.',
      };
      return res.status(failure.status).json({ message: failure.message });
    }

    return res.status(200).json({
      success: true,
      message: 'Flashcard saved',
      data: { card: revised, total: updated.flashcards.length },
    });
  } catch (error) {
    logger.error('[StudyMaterialsController] Error updating flashcard:', error);
    return res.status(500).json({ message: 'Failed to save flashcard', error: error.message });
  }
};

exports.deleteFlashcard = async (req, res) => {
  const documentId = req.params.id;
  const index = Number.parseInt(req.params.index, 10);
  const expectedFront = req.query?.expectedFront;

  logger.info(
    `[StudyMaterialsController] Deleting flashcard ${index} for document: ${documentId}`,
  );

  try {
    const { updated, reason } = await storageService.deleteFlashcardAt(
      documentId,
      index,
      typeof expectedFront === 'string' ? expectedFront : undefined,
    );

    if (reason) {
      const failure = CARD_EDIT_FAILURES[reason] || {
        status: 400,
        message: 'That flashcard could not be deleted.',
      };
      return res.status(failure.status).json({ message: failure.message });
    }

    return res.status(200).json({
      success: true,
      message: 'Flashcard deleted',
      data: { remaining: updated.flashcards.length },
    });
  } catch (error) {
    logger.error('[StudyMaterialsController] Error deleting flashcard:', error);
    return res.status(500).json({ message: 'Failed to delete flashcard', error: error.message });
  }
};

module.exports = exports;

