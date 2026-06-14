/**
 * Handwriting Recognition Routes
 * Uses Windows Ink for deterministic, local recognition
 */
const express = require('express');
const router = express.Router();
const { recognizeStrokes, gradeAnswer } = require('../services/inkRecognitionService');

/**
 * POST /api/handwriting/recognize
 * Recognize handwriting from stroke data
 */
router.post('/recognize', async (req, res) => {
  try {
    const { strokes } = req.body;
    
    if (!strokes || !Array.isArray(strokes) || strokes.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No strokes provided'
      });
    }
    
    const result = await recognizeStrokes(strokes);
    res.json(result);
    
  } catch (error) {
    console.error('[Handwriting] Recognition error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/handwriting/grade
 * Recognize handwriting and grade against expected answer
 */
router.post('/grade', async (req, res) => {
  try {
    const { strokes, expectedAnswer } = req.body;
    
    if (!strokes || !Array.isArray(strokes) || strokes.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No strokes provided'
      });
    }
    
    if (!expectedAnswer) {
      return res.status(400).json({
        success: false,
        error: 'No expected answer provided'
      });
    }
    
    // Recognize the handwriting
    const recognition = await recognizeStrokes(strokes);
    
    if (!recognition.success) {
      return res.json({
        success: false,
        error: recognition.error
      });
    }
    
    // Grade the answer
    const grading = gradeAnswer(recognition.text, expectedAnswer);
    
    res.json({
      success: true,
      recognized: recognition.text,
      alternatives: recognition.alternatives,
      expected: expectedAnswer,
      ...grading
    });
    
  } catch (error) {
    console.error('[Handwriting] Grading error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
