const express = require('express');
const router = express.Router();

/**
 * @route   GET /api/test
 * @desc    Test endpoint for frontend-backend connectivity
 * @access  Public
 */
router.get('/', (req, res) => {
  try {
    res.json({
      success: true,
      message: 'Backend connection successful',
      data: {
        timestamp: new Date().toISOString(),
        server: 'LightRAG Educational Platform API',
        features: ['RAG', 'Flashcards', 'Handwriting Recognition', 'Adaptive Recall']
      }
    });
  } catch (error) {
    console.error('Test endpoint error:', error);
    res.status(500).json({
      success: false,
      message: 'Test endpoint error',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/test
 * @desc    Test endpoint for data submission
 * @access  Public
 */
router.post('/', (req, res) => {
  try {
    const { data } = req.body;
    
    res.json({
      success: true,
      message: 'Data received successfully',
      receivedData: data,
      echo: true
    });
  } catch (error) {
    console.error('Test endpoint error:', error);
    res.status(500).json({
      success: false,
      message: 'Test endpoint error',
      error: error.message
    });
  }
});

module.exports = router; 