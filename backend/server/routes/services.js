/**
 * Routes for service-related endpoints.
 */

const express = require('express');
const router = express.Router();
const serviceController = require('../controllers/serviceController');
const lightragService = require('../middleware/lightragService');

// Adaptive Recall Routes
router.get('/adaptive-recall/:userId', serviceController.getAdaptiveRecallSchedule);
router.get('/adaptive-recall/:userId/items', serviceController.getAdaptiveRecallItems);
// Declare a deck's items so they enter the queue before their first review
router.post('/adaptive-recall/:userId/items', serviceController.registerAdaptiveRecallItems);
// Record one answer, which is what advances stability and the learner's k
router.post('/adaptive-recall/:userId/review', serviceController.recordAdaptiveRecallReview);
router.delete('/adaptive-recall/:userId', serviceController.resetAdaptiveRecall);

// AI Tutor Routes
router.post('/ai-tutor/explain', serviceController.getAIExplanation);

// Curriculum Generator Routes
router.post('/curriculum/generate', serviceController.generateCurriculum);

// Handwriting Analysis Routes
router.post('/handwriting/analyze', serviceController.analyzeHandwriting);

// LightRAG Routes
router.post('/rag/query', serviceController.performQuery);
router.post('/rag/document', serviceController.processDocument);
router.post('/rag/flashcards', serviceController.generateFlashcards);
router.post('/rag/knowledge-graph', serviceController.updateKnowledgeGraph);

/**
 * @route   GET /api/services/lightrag/status
 * @desc    Get LightRAG service status
 * @access  Public
 */
router.get('/lightrag/status', async (req, res) => {
  try {
    const status = await lightragService.getServiceStatus();
    res.json({ success: true, status });
  } catch (error) {
    console.error('Error checking LightRAG status:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to check LightRAG service status',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/services/lightrag/flashcards
 * @desc    Generate flashcards using LightRAG
 * @access  Public
 */
router.post('/lightrag/flashcards', async (req, res) => {
  try {
    const { documentId, options } = req.body;
    
    if (!documentId) {
      return res.status(400).json({ 
        success: false, 
        message: 'Document ID is required' 
      });
    }
    
    const flashcards = await lightragService.generateFlashcards(documentId, options);
    res.json({ success: true, flashcards });
  } catch (error) {
    console.error('Error generating flashcards:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to generate flashcards',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/services/lightrag/verify-answer
 * @desc    Verify a handwritten answer against the expected answer
 * @access  Public
 */
router.post('/lightrag/verify-answer', async (req, res) => {
  try {
    const { question, expectedAnswer, userAnswer } = req.body;
    
    if (!question || !expectedAnswer || !userAnswer) {
      return res.status(400).json({ 
        success: false, 
        message: 'Question, expected answer, and user answer are all required' 
      });
    }
    
    const result = await lightragService.verifyAnswer(question, expectedAnswer, userAnswer);
    res.json({ success: true, result });
  } catch (error) {
    console.error('Error verifying answer:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to verify answer',
      error: error.message
    });
  }
});

module.exports = router; 