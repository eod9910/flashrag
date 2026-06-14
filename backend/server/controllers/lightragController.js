/**
 * lightragController.js
 * Controller for LightRAG integration routes
 */

const LightRAGService = require('../services/LightRAGService');

/**
 * Check LightRAG system status
 */
exports.checkSystemStatus = async (req, res) => {
  try {
    const status = await LightRAGService.checkSystem();
    res.json(status);
  } catch (error) {
    console.error('Error checking LightRAG system status:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to check LightRAG system status',
      error: error.message
    });
  }
};

/**
 * Run a query through LightRAG
 */
exports.runQuery = async (req, res) => {
  try {
    const { query, options } = req.body;
    
    if (!query) {
      return res.status(400).json({
        status: 'error',
        message: 'Query is required'
      });
    }
    
    const result = await LightRAGService.runQuery(query, options);
    res.json(result);
  } catch (error) {
    console.error('Error running LightRAG query:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to run LightRAG query',
      error: error.message
    });
  }
};

/**
 * Add a document to LightRAG
 */
exports.addDocument = async (req, res) => {
  try {
    const document = req.body;
    
    if (!document || (typeof document === 'object' && Object.keys(document).length === 0)) {
      return res.status(400).json({
        status: 'error',
        message: 'Document is required'
      });
    }
    
    const result = await LightRAGService.addDocument(document);
    res.status(201).json(result);
  } catch (error) {
    console.error('Error adding document to LightRAG:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to add document to LightRAG',
      error: error.message
    });
  }
}; 