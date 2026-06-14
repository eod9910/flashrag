/**
 * socratic.js
 * API routes for the Socratic learning system
 * 
 * Endpoints:
 *   POST /api/socratic/session/start - Start a new learning session
 *   POST /api/socratic/session/:sessionId/answer - Submit a student answer
 *   POST /api/socratic/session/:sessionId/end - End a session
 *   GET  /api/socratic/session/:sessionId - Get session state
 */

const express = require('express');
const router = express.Router();
const { Orchestrator } = require('../socratic');

// Create a single orchestrator instance
// In production, you might want to configure this per-tenant or use dependency injection
const orchestrator = new Orchestrator({
  apiKey: process.env.OPENAI_API_KEY,
  maxSocraticDepth: 3,
});

// ============================================================
// START SESSION
// ============================================================
/**
 * POST /api/socratic/session/start
 * 
 * Body:
 *   {
 *     "studentId": "student_123",
 *     "conceptId": "spanish-verb-conjugation",
 *     "sessionGoal": "review" | "new_learning" | "assessment"
 *   }
 * 
 * Response:
 *   {
 *     "sessionId": "session_xxx",
 *     "message": "...",
 *     "sessionState": {...}
 *   }
 */
router.post('/session/start', async (req, res) => {
  try {
    const { studentId, conceptId, sessionGoal } = req.body;
    
    if (!studentId || !conceptId) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['studentId', 'conceptId']
      });
    }
    
    const result = orchestrator.startSession(studentId, conceptId, sessionGoal || 'review');
    
    res.json({
      success: true,
      ...result
    });
    
  } catch (error) {
    console.error('[Socratic API] Error starting session:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ============================================================
// SUBMIT ANSWER
// ============================================================
/**
 * POST /api/socratic/session/:sessionId/answer
 * 
 * Body:
 *   {
 *     "studentAnswer": "The student's response text",
 *     "questionContext": {
 *       "question": "What is...?",
 *       "answerKey": "The expected answer...",
 *       "rubric": [
 *         { "conceptId": "concept1", "criterion": "...", "weight": 0.5 }
 *       ],
 *       "conceptId": "the-concept-id",
 *       "passages": ["RAG passage 1", "RAG passage 2"],
 *       "questionId": "q_123"
 *     }
 *   }
 * 
 * Response:
 *   {
 *     "success": true,
 *     "action": "socratic_question" | "move_on" | "recap" | "remediate" | "end_session",
 *     "message": "Student-facing message",
 *     "socraticQuestion": "Follow-up question (if applicable)",
 *     "evaluation": {...},
 *     "sessionState": {...}
 *   }
 */
router.post('/session/:sessionId/answer', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { studentAnswer, questionContext } = req.body;
    
    if (!studentAnswer) {
      return res.status(400).json({
        error: 'Missing required field: studentAnswer'
      });
    }
    
    if (!questionContext || !questionContext.question || !questionContext.answerKey) {
      return res.status(400).json({
        error: 'Missing required questionContext fields',
        required: ['question', 'answerKey']
      });
    }
    
    const result = await orchestrator.processAnswer(sessionId, studentAnswer, questionContext);
    
    res.json({
      success: true,
      ...result
    });
    
  } catch (error) {
    console.error('[Socratic API] Error processing answer:', error);
    
    if (error.message.includes('not found')) {
      return res.status(404).json({
        success: false,
        error: error.message
      });
    }
    
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ============================================================
// END SESSION
// ============================================================
/**
 * POST /api/socratic/session/:sessionId/end
 * 
 * Response:
 *   {
 *     "success": true,
 *     "summary": {
 *       "sessionId": "...",
 *       "duration": 15,
 *       "totalAttempts": 8,
 *       "averageScore": 0.72,
 *       "conceptsMastered": [...],
 *       "conceptsToReview": [...],
 *       "message": "Great work!..."
 *     }
 *   }
 */
router.post('/session/:sessionId/end', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const summary = await orchestrator.endSession(sessionId);
    
    res.json({
      success: true,
      summary
    });
    
  } catch (error) {
    console.error('[Socratic API] Error ending session:', error);
    
    if (error.message.includes('not found')) {
      return res.status(404).json({
        success: false,
        error: error.message
      });
    }
    
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ============================================================
// GET SESSION STATE
// ============================================================
/**
 * GET /api/socratic/session/:sessionId
 * 
 * Response:
 *   {
 *     "success": true,
 *     "sessionState": {...}
 *   }
 */
router.get('/session/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const session = orchestrator.getSession(sessionId);
    
    res.json({
      success: true,
      sessionState: {
        sessionId: session.sessionId,
        studentId: session.studentId,
        currentConceptId: session.currentConceptId,
        socraticDepth: session.socraticDepth,
        turnsRemaining: session.turnsRemaining,
        masteryLevels: session.masteryLevels,
        attemptCount: session.questionHistory.length
      }
    });
    
  } catch (error) {
    console.error('[Socratic API] Error getting session:', error);
    
    if (error.message.includes('not found')) {
      return res.status(404).json({
        success: false,
        error: error.message
      });
    }
    
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ============================================================
// HEALTH CHECK
// ============================================================
router.get('/health', (req, res) => {
  res.json({
    success: true,
    service: 'Socratic Learning System',
    status: 'operational',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;




