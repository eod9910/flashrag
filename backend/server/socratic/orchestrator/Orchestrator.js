/**
 * Orchestrator.js
 * 
 * THE BRAIN OF THE SOCRATIC LEARNING SYSTEM
 * 
 * This is a CODE-BASED, DETERMINISTIC state machine that:
 * - Decides which agent to call
 * - Maintains session state
 * - Tracks mastery and forgetting curves
 * - Enforces pedagogical rules
 * - Reads agent JSON outputs and routes accordingly
 * 
 * The Orchestrator NEVER:
 * - Lets agents talk to each other
 * - Lets agents decide what happens next
 * - Uses LLM for routing decisions (it's pure code)
 * 
 * The Orchestrator ALWAYS:
 * - Controls the flow deterministically
 * - Maintains all state
 * - Makes all pedagogical decisions
 */

const EvaluatorAgent = require('../agents/EvaluatorAgent');
const SocraticTutorAgent = require('../agents/SocraticTutorAgent');
const ResponderAgent = require('../agents/ResponderAgent');
const {
  createSessionState,
  createAttemptRecord,
  createEvaluatorInput,
  createSocraticTutorInput,
  createResponderInput,
  ORCHESTRATOR_ACTIONS,
  THRESHOLDS,
} = require('../models/schemas');

class Orchestrator {
  constructor(config = {}) {
    // Initialize agents
    this.evaluator = new EvaluatorAgent(config.apiKey);
    this.socraticTutor = new SocraticTutorAgent(config.apiKey);
    this.responder = new ResponderAgent(config.apiKey);
    
    // Session storage (in production, use Redis or database)
    this.sessions = new Map();
    
    // Configuration
    this.config = {
      maxSocraticDepth: config.maxSocraticDepth || THRESHOLDS.MAX_SOCRATIC_DEPTH,
      masteryThreshold: config.masteryThreshold || THRESHOLDS.MASTERY_STRONG,
      partialThreshold: config.partialThreshold || THRESHOLDS.MASTERY_PARTIAL,
      weakThreshold: config.weakThreshold || THRESHOLDS.MASTERY_WEAK,
      ...config
    };
  }

  // ============================================================
  // SESSION MANAGEMENT
  // ============================================================

  /**
   * Start a new learning session
   * @param {string} studentId 
   * @param {string} conceptId - Starting concept
   * @param {string} sessionGoal - "review" | "new_learning" | "assessment"
   * @returns {Object} Session state
   */
  startSession(studentId, conceptId, sessionGoal = 'review') {
    const session = createSessionState(studentId, conceptId, sessionGoal);
    this.sessions.set(session.sessionId, session);
    
    console.log(`[Orchestrator] Started session ${session.sessionId} for student ${studentId}`);
    
    return {
      sessionId: session.sessionId,
      message: 'Session started. Ready for first question.',
      sessionState: this._sanitizeSessionForClient(session)
    };
  }

  /**
   * Get or create session
   */
  getSession(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    return session;
  }

  /**
   * End a session and generate summary
   */
  async endSession(sessionId) {
    const session = this.getSession(sessionId);
    
    // Calculate session duration
    const durationMinutes = Math.round((Date.now() - session.sessionStartTime) / 60000);
    
    // Generate summary (simplified - could use SummaryAgent)
    const summary = this._generateSessionSummary(session, durationMinutes);
    
    // Clean up
    this.sessions.delete(sessionId);
    
    console.log(`[Orchestrator] Ended session ${sessionId}`);
    
    return summary;
  }

  // ============================================================
  // CORE LEARNING LOOP
  // ============================================================

  /**
   * Process a student's answer - THE MAIN ENTRY POINT
   * 
   * This is the core loop:
   * 1. Receive answer
   * 2. Call Evaluator
   * 3. Decide next action
   * 4. Execute action (Socratic question, new question, etc.)
   * 5. Return response to student
   * 
   * @param {string} sessionId 
   * @param {string} studentAnswer - The student's response
   * @param {Object} questionContext - { question, answerKey, rubric, conceptId, passages }
   * @returns {Object} Response with message and next action
   */
  async processAnswer(sessionId, studentAnswer, questionContext) {
    const session = this.getSession(sessionId);
    
    console.log(`[Orchestrator] Processing answer for session ${sessionId}`);
    console.log(`[Orchestrator] Current socratic depth: ${session.socraticDepth}`);
    
    // Decrement turns
    session.turnsRemaining--;
    
    // STEP 1: Call Evaluator Agent
    const evaluatorInput = createEvaluatorInput(
      questionContext.question,
      questionContext.answerKey,
      questionContext.rubric || [],
      studentAnswer,
      questionContext.conceptId,
      questionContext.passages || []
    );
    
    const evaluation = await this.evaluator.evaluate(evaluatorInput);
    session.lastAgentCalled = 'Evaluator';
    
    console.log(`[Orchestrator] Evaluation score: ${evaluation.overallScore}`);
    
    // Record the attempt
    const attempt = createAttemptRecord(
      questionContext.questionId || 'q_unknown',
      questionContext.conceptId,
      studentAnswer,
      evaluation
    );
    attempt.socraticDepthAttempt = session.socraticDepth;
    session.questionHistory.push(attempt);
    
    // STEP 2: Decide next action (DETERMINISTIC LOGIC)
    const decision = this._decideNextAction(session, evaluation);
    
    console.log(`[Orchestrator] Decision: ${decision.action} - ${decision.reason}`);
    
    // STEP 3: Execute the decision
    const response = await this._executeDecision(session, decision, evaluation, questionContext);
    
    // Update session
    this.sessions.set(sessionId, session);
    
    return response;
  }

  // ============================================================
  // DECISION ENGINE (Pure Code, No LLM)
  // ============================================================

  /**
   * Decide what action to take next based on evaluation results
   * THIS IS PURE DETERMINISTIC CODE - NO LLM
   */
  _decideNextAction(session, evaluation) {
    const score = evaluation.overallScore;
    const depth = session.socraticDepth;
    const maxDepth = this.config.maxSocraticDepth;
    
    // Check if session should end
    if (session.turnsRemaining <= 0) {
      return {
        action: ORCHESTRATOR_ACTIONS.END_SESSION,
        reason: 'No turns remaining'
      };
    }
    
    // STRONG ANSWER (>= 0.85)
    if (score >= this.config.masteryThreshold) {
      // Update mastery
      this._updateMastery(session, session.currentConceptId, score);
      
      return {
        action: ORCHESTRATOR_ACTIONS.MOVE_ON,
        reason: `Strong understanding demonstrated (${score.toFixed(2)})`
      };
    }
    
    // PARTIAL ANSWER (0.5 - 0.84)
    if (score >= this.config.partialThreshold) {
      // Still room for Socratic probing?
      if (depth < maxDepth) {
        return {
          action: ORCHESTRATOR_ACTIONS.ASK_SOCRATIC,
          reason: `Partial understanding (${score.toFixed(2)}), probing deeper (depth ${depth + 1}/${maxDepth})`
        };
      } else {
        // Max depth reached, provide recap and move on
        this._updateMastery(session, session.currentConceptId, score);
        return {
          action: ORCHESTRATOR_ACTIONS.RECAP,
          reason: `Max Socratic depth reached with partial understanding`
        };
      }
    }
    
    // WEAK ANSWER (0.3 - 0.49)
    if (score >= this.config.weakThreshold) {
      if (depth < maxDepth) {
        return {
          action: ORCHESTRATOR_ACTIONS.ASK_SOCRATIC,
          reason: `Weak understanding (${score.toFixed(2)}), need to probe gaps (depth ${depth + 1}/${maxDepth})`
        };
      } else {
        return {
          action: ORCHESTRATOR_ACTIONS.REMEDIATE,
          reason: `Max depth reached with weak understanding, need remediation`
        };
      }
    }
    
    // VERY WEAK ANSWER (< 0.3)
    // Start with a simpler question or remediation
    return {
      action: ORCHESTRATOR_ACTIONS.REMEDIATE,
      reason: `Fundamental misunderstanding (${score.toFixed(2)}), need to rebuild foundation`
    };
  }

  /**
   * Execute the decision by calling appropriate agents
   */
  async _executeDecision(session, decision, evaluation, questionContext) {
    switch (decision.action) {
      case ORCHESTRATOR_ACTIONS.ASK_SOCRATIC:
        return await this._executeSocratic(session, evaluation, questionContext);
      
      case ORCHESTRATOR_ACTIONS.MOVE_ON:
        return this._executeMoveOn(session, evaluation);
      
      case ORCHESTRATOR_ACTIONS.RECAP:
        return this._executeRecap(session, evaluation);
      
      case ORCHESTRATOR_ACTIONS.REMEDIATE:
        return await this._executeRemediate(session, evaluation, questionContext);
      
      case ORCHESTRATOR_ACTIONS.END_SESSION:
        return {
          action: 'end_session',
          message: 'Great work today! We\'ve covered a lot of ground.',
          evaluation,
          sessionState: this._sanitizeSessionForClient(session)
        };
      
      default:
        return {
          action: 'unknown',
          message: 'Let\'s continue our discussion.',
          evaluation,
          sessionState: this._sanitizeSessionForClient(session)
        };
    }
  }

  /**
   * Execute Socratic questioning
   */
  async _executeSocratic(session, evaluation, questionContext) {
    // Find the weakest concept
    const weakestConcept = this._findWeakestConcept(evaluation);
    
    // Increment Socratic depth
    session.socraticDepth++;
    
    // Call Socratic Tutor Agent
    const socraticInput = createSocraticTutorInput(
      questionContext.question,
      session.questionHistory[session.questionHistory.length - 1]?.studentAnswer || '',
      evaluation,
      weakestConcept,
      questionContext.passages || [],
      session.socraticDepth
    );
    
    const socraticOutput = await this.socraticTutor.generateQuestion(socraticInput);
    session.lastAgentCalled = 'SocraticTutor';
    
    // Format for student
    const responderInput = createResponderInput('SocraticTutor', socraticOutput, session.studentId, 'encouraging');
    const formattedResponse = await this.responder.respond(responderInput);
    
    return {
      action: 'socratic_question',
      message: formattedResponse.message,
      socraticQuestion: socraticOutput.socraticQuestion,
      targetConcept: socraticOutput.targetConceptId,
      evaluation,
      socraticDepth: session.socraticDepth,
      sessionState: this._sanitizeSessionForClient(session)
    };
  }

  /**
   * Execute move on to next concept
   */
  _executeMoveOn(session, evaluation) {
    // Reset Socratic depth for next question
    session.socraticDepth = 0;
    
    return {
      action: 'move_on',
      message: `Excellent! You've demonstrated strong understanding. Let's move to the next topic.`,
      evaluation,
      masteryUpdated: true,
      sessionState: this._sanitizeSessionForClient(session)
    };
  }

  /**
   * Execute recap (when max depth reached with partial understanding)
   */
  _executeRecap(session, evaluation) {
    // Reset Socratic depth
    session.socraticDepth = 0;
    
    // Build recap based on what was missed
    const missedConcepts = evaluation.conceptResults
      .filter(cr => cr.status !== 'met')
      .map(cr => cr.id);
    
    return {
      action: 'recap',
      message: `Good effort! Let me clarify a few key points before we move on.`,
      missedConcepts,
      reasoningIssues: evaluation.reasoningIssues,
      evaluation,
      sessionState: this._sanitizeSessionForClient(session)
    };
  }

  /**
   * Execute remediation for very weak answers
   */
  async _executeRemediate(session, evaluation, questionContext) {
    // Reset depth and prepare simpler approach
    session.socraticDepth = 0;
    
    // For now, use Socratic approach with simpler framing
    // In a full implementation, this might call a separate RemediationAgent
    const socraticInput = createSocraticTutorInput(
      questionContext.question,
      session.questionHistory[session.questionHistory.length - 1]?.studentAnswer || '',
      evaluation,
      session.currentConceptId,
      questionContext.passages || [],
      0 // Reset to depth 0 for remediation
    );
    
    const socraticOutput = await this.socraticTutor.generateQuestion(socraticInput);
    session.lastAgentCalled = 'SocraticTutor';
    
    return {
      action: 'remediate',
      message: `Let's take a step back and build up our understanding. ${socraticOutput.socraticQuestion}`,
      socraticQuestion: socraticOutput.socraticQuestion,
      evaluation,
      sessionState: this._sanitizeSessionForClient(session)
    };
  }

  // ============================================================
  // MASTERY & FORGETTING CURVE
  // ============================================================

  /**
   * Update mastery level for a concept
   */
  _updateMastery(session, conceptId, newScore) {
    const currentMastery = session.masteryLevels[conceptId] || 0;
    
    // Weighted average - recent performance counts more
    const updatedMastery = (currentMastery * 0.3) + (newScore * 0.7);
    
    session.masteryLevels[conceptId] = Math.min(1, updatedMastery);
    
    // Reset forgetting curve for this concept
    session.forgettingCurve[conceptId] = 1.0;
    
    console.log(`[Orchestrator] Updated mastery for ${conceptId}: ${currentMastery.toFixed(2)} -> ${updatedMastery.toFixed(2)}`);
  }

  /**
   * Apply forgetting curve decay (call periodically)
   */
  applyForgettingDecay(session, daysSinceLastReview) {
    const decayRate = THRESHOLDS.FORGETTING_DECAY_RATE;
    
    for (const conceptId in session.masteryLevels) {
      const currentMastery = session.masteryLevels[conceptId];
      const decayFactor = Math.pow(1 - decayRate, daysSinceLastReview);
      session.masteryLevels[conceptId] = currentMastery * decayFactor;
      session.forgettingCurve[conceptId] = decayFactor;
    }
  }

  // ============================================================
  // HELPER METHODS
  // ============================================================

  /**
   * Find the weakest concept from evaluation results
   */
  _findWeakestConcept(evaluation) {
    const conceptResults = evaluation.conceptResults || [];
    
    // Priority: missing > partial > met
    const missing = conceptResults.find(cr => cr.status === 'missing');
    if (missing) return missing.id;
    
    const partial = conceptResults.find(cr => cr.status === 'partial');
    if (partial) return partial.id;
    
    // Fall back to first concept or general
    return conceptResults[0]?.id || 'general';
  }

  /**
   * Generate session summary
   */
  _generateSessionSummary(session, durationMinutes) {
    const attempts = session.questionHistory;
    const avgScore = attempts.length > 0
      ? attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length
      : 0;
    
    const conceptsMastered = Object.entries(session.masteryLevels)
      .filter(([, level]) => level >= this.config.masteryThreshold)
      .map(([id]) => id);
    
    const conceptsToReview = Object.entries(session.masteryLevels)
      .filter(([, level]) => level < this.config.masteryThreshold)
      .map(([id]) => id);
    
    return {
      sessionId: session.sessionId,
      duration: durationMinutes,
      totalAttempts: attempts.length,
      averageScore: avgScore,
      conceptsMastered,
      conceptsToReview,
      masteryLevels: session.masteryLevels,
      message: this._getSummaryMessage(avgScore, conceptsMastered.length)
    };
  }

  /**
   * Get appropriate summary message
   */
  _getSummaryMessage(avgScore, masteredCount) {
    if (avgScore >= 0.85) {
      return `Outstanding session! You demonstrated excellent understanding.`;
    } else if (avgScore >= 0.7) {
      return `Great work! You're making solid progress.`;
    } else if (avgScore >= 0.5) {
      return `Good effort today. Keep practicing and you'll get there!`;
    } else {
      return `Thanks for your hard work today. Let's review this material again soon.`;
    }
  }

  /**
   * Sanitize session state for client (remove internal fields)
   */
  _sanitizeSessionForClient(session) {
    return {
      sessionId: session.sessionId,
      currentConceptId: session.currentConceptId,
      socraticDepth: session.socraticDepth,
      maxSocraticDepth: session.maxSocraticDepth,
      turnsRemaining: session.turnsRemaining,
      masteryLevels: session.masteryLevels,
      attemptCount: session.questionHistory.length
    };
  }
}

module.exports = Orchestrator;




