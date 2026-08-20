/**
 * Controller for service-related endpoints.
 * This controller connects the front-end to various services like:
 * - adaptive recall
 * - AI tutor
 * - curriculum generation
 * - handwriting analysis
 * - RAG system (using LightRAG)
 */

const recallLedger = require('../services/adaptiveRecallLedgerService');
const aiTutor = require('../services/ai-tutor');
const curriculumGenerator = require('../services/curriculum-generator');
const handwritingAnalyzer = require('../services/handwriting-analyzer');
const logger = require('../config/logger');
const LightRAGService = require('../services/LightRAGService'); // Use the HTTP API service instead of middleware

// Adaptive Recall Controller Methods
//
// The scheduling engine in `services/adaptive-recall` is pure: it maps stored
// item and user state to a queue. `adaptiveRecallLedgerService` holds that
// state, so a schedule now reflects the learner's real review history.

exports.getAdaptiveRecallSchedule = async (req, res) => {
  try {
    const limit = Number.parseInt(req.query.limit, 10);
    const schedule = await recallLedger.getSchedule(req.params.userId, {
      limit: Number.isFinite(limit) && limit > 0 ? limit : null,
    });
    res.json({ success: true, schedule });
  } catch (error) {
    logger.error('[ServiceController] Error building adaptive recall schedule:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.getAdaptiveRecallItems = async (req, res) => {
  try {
    const items = await recallLedger.getItems(req.params.userId);
    res.json({ success: true, data: { items, total: items.length } });
  } catch (error) {
    logger.error('[ServiceController] Error reading adaptive recall items:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.registerAdaptiveRecallItems = async (req, res) => {
  try {
    const { items } = req.body || {};
    if (!Array.isArray(items)) {
      return res.status(400).json({ error: 'Expected an `items` array.' });
    }
    const result = await recallLedger.registerItems(req.params.userId, items);
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('[ServiceController] Error registering adaptive recall items:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.recordAdaptiveRecallReview = async (req, res) => {
  try {
    const { itemId, correct, latencyMs, kind, priorityRank, difficulty } = req.body || {};

    if (typeof correct !== 'boolean') {
      return res.status(400).json({ error: 'A review needs a boolean `correct`.' });
    }
    if (!itemId) {
      return res.status(400).json({ error: 'A review needs an `itemId`.' });
    }

    const result = await recallLedger.recordReview(req.params.userId, itemId, {
      correct,
      latencyMs,
      kind,
      priorityRank,
      difficulty,
    });
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('[ServiceController] Error recording adaptive recall review:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.resetAdaptiveRecall = async (req, res) => {
  try {
    const result = await recallLedger.resetLedger(req.params.userId);
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('[ServiceController] Error resetting adaptive recall ledger:', error);
    res.status(500).json({ error: error.message });
  }
};

// AI Tutor Controller Methods
exports.getAIExplanation = (req, res) => {
  try {
    const { topic, difficulty } = req.body;
    const explanation = aiTutor.generateExplanation(topic, difficulty);
    res.json({ explanation });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Curriculum Generator Controller Methods
exports.generateCurriculum = (req, res) => {
  try {
    const { subject, level, duration } = req.body;
    const curriculum = curriculumGenerator.createCurriculum(subject, level, duration);
    res.json(curriculum);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Handwriting Analysis Controller Methods
exports.analyzeHandwriting = (req, res) => {
  try {
    const { imageData } = req.body;
    const analysis = handwritingAnalyzer.analyzeImage(imageData);
    res.json(analysis);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// LightRAG System Controller Methods
exports.performQuery = async (req, res) => {
  try {
    const { query, options, history } = req.body;
    
    if (!query) {
      return res.status(400).json({ 
        success: false, 
        error: 'Query is required' 
      });
    }
    
    // Extract history from options if provided, otherwise use history directly or empty array
    const conversationHistory = history || options?.history || [];
    
    // Use the LightRAG HTTP API service
    const response = await LightRAGService.runQuery(query, conversationHistory);
    
    res.json({ 
      success: true, 
      response: response,  // This is the answer string from LightRAG
      result: response     // Also provide 'result' for backward compatibility
    });
  } catch (error) {
    console.error('Error performing query via LightRAG:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to query documents via LightRAG',
      details: error.message 
    });
  }
};

// Document Processing with LightRAG
exports.processDocument = async (req, res) => {
  try {
    const document = req.body;
    const result = await lightragService.processDocument(document);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Flashcard Generation with LightRAG
exports.generateFlashcards = async (req, res) => {
  try {
    const { documentId, options } = req.body;
    const flashcards = await lightragService.generateFlashcards(documentId, options);
    res.json(flashcards);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Knowledge Graph with LightRAG
exports.updateKnowledgeGraph = async (req, res) => {
  try {
    const { documents } = req.body;
    const graph = await lightragService.updateKnowledgeGraph(documents);
    res.json(graph);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}; 