/**
 * studyMaterials.js
 * Routes for study materials generation and management
 */

const express = require('express');
const router = express.Router();
const studyMaterialsController = require('../controllers/studyMaterialsController');

// Generate study materials for a document
router.post('/:id/generate-study-materials', studyMaterialsController.generateStudyMaterials);

// Get study materials for a document
router.get('/:id/study-materials', studyMaterialsController.getStudyMaterials);

// Check if study materials exist
router.get('/:id/study-materials/exists', studyMaterialsController.checkStudyMaterialsExist);

// List flashcard sets (chapters/sections)
router.get('/:id/flashcard-sets', studyMaterialsController.getFlashcardSets);

// Regenerate flashcards only
router.post('/:id/regenerate-flashcards', studyMaterialsController.regenerateFlashcards);

// Append flashcards (generate more without deleting existing)
router.post('/:id/append-flashcards', studyMaterialsController.appendFlashcards);

// Delete study materials
router.delete('/:id/study-materials', studyMaterialsController.deleteStudyMaterials);

// Delete synopsis only (keeps flashcards)
router.delete('/:id/synopsis', studyMaterialsController.deleteSynopsis);

// Delete flashcards only (keeps synopsis). Optional query param: ?reference=...
router.delete('/:id/flashcards', studyMaterialsController.deleteFlashcards);

// Edit or remove a single flashcard, addressed by its position in the deck
router.put('/:id/flashcards/:index', studyMaterialsController.updateFlashcard);
router.delete('/:id/flashcards/:index', studyMaterialsController.deleteFlashcard);

module.exports = router;

