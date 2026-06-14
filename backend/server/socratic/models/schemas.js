/**
 * schemas.js
 * Data schemas for the Socratic learning system
 * All agents and orchestrator use these standardized structures
 */

// ============================================================
// SESSION STATE SCHEMA
// Maintained by orchestrator, passed to agents as context
// ============================================================

/**
 * @typedef {Object} SessionState
 * @property {string} sessionId - Unique session identifier
 * @property {string} studentId - Student identifier
 * @property {string} currentConceptId - Active concept being studied
 * @property {string} currentQuestionId - Active question ID
 * @property {Object.<string, number>} masteryLevels - Concept ID -> mastery score (0-1)
 * @property {Object.<string, number>} forgettingCurve - Concept ID -> decay factor
 * @property {Array<AttemptRecord>} questionHistory - History of attempts
 * @property {number} socraticDepth - How many follow-ups deep in current question
 * @property {number} maxSocraticDepth - Max follow-ups before moving on
 * @property {string} sessionGoal - "review" | "new_learning" | "assessment" | "remediation"
 * @property {number} turnsRemaining - Turns left in session
 * @property {number} sessionStartTime - Unix timestamp
 * @property {string} lastAgentCalled - Track which agent was last invoked
 */

const createSessionState = (studentId, conceptId, sessionGoal = 'review') => ({
  sessionId: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
  studentId,
  currentConceptId: conceptId,
  currentQuestionId: null,
  masteryLevels: {},
  forgettingCurve: {},
  questionHistory: [],
  socraticDepth: 0,
  maxSocraticDepth: 3,
  sessionGoal,
  turnsRemaining: 20,
  sessionStartTime: Date.now(),
  lastAgentCalled: null,
});

// ============================================================
// ATTEMPT RECORD
// Records each student answer attempt
// ============================================================

/**
 * @typedef {Object} AttemptRecord
 * @property {string} questionId
 * @property {string} conceptId
 * @property {string} studentAnswer
 * @property {number} score - 0 to 1
 * @property {Array<ConceptResult>} conceptResults
 * @property {Array<string>} reasoningIssues
 * @property {number} timestamp
 * @property {number} socraticDepthAttempt - Which socratic depth this was
 */

const createAttemptRecord = (questionId, conceptId, studentAnswer, evaluationResult) => ({
  questionId,
  conceptId,
  studentAnswer,
  score: evaluationResult.overallScore,
  conceptResults: evaluationResult.conceptResults,
  reasoningIssues: evaluationResult.reasoningIssues,
  timestamp: Date.now(),
  socraticDepthAttempt: 0,
});

// ============================================================
// EVALUATOR AGENT INPUT/OUTPUT SCHEMAS
// ============================================================

/**
 * @typedef {Object} EvaluatorInput
 * @property {string} question - The question asked
 * @property {string} answerKey - The expected answer/key points
 * @property {Array<RubricItem>} rubric - Evaluation criteria
 * @property {string} studentAnswer - What the student wrote
 * @property {string} conceptId - The concept being tested
 * @property {Array<string>} passages - RAG context passages
 */

/**
 * @typedef {Object} EvaluatorOutput
 * @property {number} overallScore - 0.0 to 1.0
 * @property {Array<ConceptResult>} conceptResults - Per-concept breakdown
 * @property {Array<string>} reasoningIssues - Specific thinking errors identified
 * @property {string} summary - Brief evaluation summary
 */

/**
 * @typedef {Object} ConceptResult
 * @property {string} id - Concept identifier
 * @property {string} status - "met" | "partial" | "missing"
 * @property {string} [note] - Optional explanation
 */

/**
 * @typedef {Object} RubricItem
 * @property {string} conceptId - Which concept this tests
 * @property {string} criterion - What to look for
 * @property {number} weight - Importance (0-1)
 */

const createEvaluatorInput = (question, answerKey, rubric, studentAnswer, conceptId, passages = []) => ({
  question,
  answerKey,
  rubric,
  studentAnswer,
  conceptId,
  passages,
});

// ============================================================
// SOCRATIC TUTOR AGENT INPUT/OUTPUT SCHEMAS
// ============================================================

/**
 * @typedef {Object} SocraticTutorInput
 * @property {string} question - Original question
 * @property {string} studentAnswer - Student's response
 * @property {EvaluatorOutput} evaluation - Results from evaluator
 * @property {string} targetConceptId - Weakest concept to probe
 * @property {Array<string>} passages - RAG context
 * @property {number} socraticDepth - Current depth (0 = first follow-up)
 */

/**
 * @typedef {Object} SocraticTutorOutput
 * @property {string} socraticQuestion - The follow-up question to ask
 * @property {string} targetConceptId - Which concept this targets
 * @property {string} goal - What this question aims to achieve
 * @property {boolean} shouldContinue - Whether more Socratic probing is warranted
 */

const createSocraticTutorInput = (question, studentAnswer, evaluation, targetConceptId, passages = [], socraticDepth = 0) => ({
  question,
  studentAnswer,
  evaluation,
  targetConceptId,
  passages,
  socraticDepth,
});

// ============================================================
// QUESTION GENERATOR AGENT INPUT/OUTPUT SCHEMAS
// ============================================================

/**
 * @typedef {Object} QuestionGeneratorInput
 * @property {string} conceptId - Concept to generate question for
 * @property {string} difficulty - "easy" | "medium" | "hard"
 * @property {Array<string>} passages - RAG context for the concept
 * @property {Array<string>} previousQuestionIds - Avoid repetition
 */

/**
 * @typedef {Object} QuestionGeneratorOutput
 * @property {string} questionId - Unique identifier
 * @property {string} question - The question text
 * @property {string} answerKey - Expected answer
 * @property {Array<RubricItem>} rubric - Evaluation criteria
 * @property {string} conceptId - Target concept
 */

const createQuestionGeneratorInput = (conceptId, difficulty = 'medium', passages = [], previousQuestionIds = []) => ({
  conceptId,
  difficulty,
  passages,
  previousQuestionIds,
});

// ============================================================
// LESSON PLANNER AGENT INPUT/OUTPUT SCHEMAS
// ============================================================

/**
 * @typedef {Object} LessonPlannerInput
 * @property {Object.<string, number>} masteryLevels - Current mastery per concept
 * @property {Object.<string, number>} forgettingCurve - Decay factors
 * @property {Array<string>} availableConcepts - Concepts that can be studied
 * @property {number} timeAvailable - Minutes available
 * @property {string} studentGoal - What student wants to achieve
 */

/**
 * @typedef {Object} LessonPlannerOutput
 * @property {Array<SessionPlanItem>} sessionPlan - Ordered list of activities
 * @property {string} rationale - Why this plan was chosen
 * @property {number} estimatedDuration - Minutes
 */

/**
 * @typedef {Object} SessionPlanItem
 * @property {string} type - "review" | "new_concept" | "exercise" | "assessment"
 * @property {string} conceptId
 * @property {number} estimatedMinutes
 * @property {string} [note]
 */

const createLessonPlannerInput = (masteryLevels, forgettingCurve, availableConcepts, timeAvailable = 20, studentGoal = '') => ({
  masteryLevels,
  forgettingCurve,
  availableConcepts,
  timeAvailable,
  studentGoal,
});

// ============================================================
// RESPONDER AGENT INPUT/OUTPUT SCHEMAS
// ============================================================

/**
 * @typedef {Object} ResponderInput
 * @property {string} agentType - Which agent produced the content
 * @property {Object} agentOutput - The raw JSON from the agent
 * @property {string} studentName - For personalization
 * @property {string} tone - "encouraging" | "neutral" | "challenging"
 */

/**
 * @typedef {Object} ResponderOutput
 * @property {string} message - Student-facing text
 * @property {string} [followUpPrompt] - Optional prompt for student input
 */

const createResponderInput = (agentType, agentOutput, studentName = 'there', tone = 'encouraging') => ({
  agentType,
  agentOutput,
  studentName,
  tone,
});

// ============================================================
// SUMMARY AGENT INPUT/OUTPUT SCHEMAS
// ============================================================

/**
 * @typedef {Object} SummaryAgentInput
 * @property {SessionState} sessionState - Full session state
 * @property {Array<AttemptRecord>} attempts - All attempts in session
 * @property {number} sessionDuration - Minutes
 */

/**
 * @typedef {Object} SummaryAgentOutput
 * @property {string} overallPerformance - "excellent" | "good" | "needs_work" | "struggling"
 * @property {Array<string>} conceptsMastered - Concepts with high scores
 * @property {Array<string>} conceptsToReview - Concepts needing more work
 * @property {Array<string>} keyInsights - What the student learned
 * @property {string} encouragement - Motivational message
 * @property {string} nextSessionRecommendation - What to focus on next
 */

const createSummaryAgentInput = (sessionState, attempts, sessionDuration) => ({
  sessionState,
  attempts,
  sessionDuration,
});

// ============================================================
// ORCHESTRATOR DECISION TYPES
// ============================================================

/**
 * @typedef {Object} OrchestratorDecision
 * @property {string} action - "ask_socratic" | "new_question" | "recap" | "move_on" | "end_session" | "remediate"
 * @property {string} [nextConceptId] - If moving to new concept
 * @property {string} reason - Why this decision was made
 */

const ORCHESTRATOR_ACTIONS = {
  ASK_SOCRATIC: 'ask_socratic',
  NEW_QUESTION: 'new_question',
  RECAP: 'recap',
  MOVE_ON: 'move_on',
  END_SESSION: 'end_session',
  REMEDIATE: 'remediate',
};

// ============================================================
// THRESHOLDS & CONSTANTS
// ============================================================

const THRESHOLDS = {
  MASTERY_STRONG: 0.85,      // Score above this = mastered
  MASTERY_PARTIAL: 0.5,      // Score above this = partial understanding
  MASTERY_WEAK: 0.3,         // Score below this = needs remediation
  MAX_SOCRATIC_DEPTH: 3,     // Max follow-up questions before moving on
  MIN_SESSION_TURNS: 5,      // Minimum turns before allowing end
  FORGETTING_DECAY_RATE: 0.1 // Daily decay rate for mastery
};

// ============================================================
// EXPORTS
// ============================================================

module.exports = {
  // Factory functions
  createSessionState,
  createAttemptRecord,
  createEvaluatorInput,
  createSocraticTutorInput,
  createQuestionGeneratorInput,
  createLessonPlannerInput,
  createResponderInput,
  createSummaryAgentInput,
  
  // Constants
  ORCHESTRATOR_ACTIONS,
  THRESHOLDS,
};




