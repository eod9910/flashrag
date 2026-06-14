# Socratic Learning System

A multi-agent AI tutoring system that guides students through deep conceptual learning using the Socratic method.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                      ORCHESTRATOR                           │
│  - Code-based state machine (NO LLM)                        │
│  - Maintains session state                                  │
│  - Tracks mastery & forgetting curves                       │
│  - Routes to appropriate agents                             │
│  - Makes all pedagogical decisions                          │
└─────────────────────────────────────────────────────────────┘
         │
         ├──► EvaluatorAgent ──► Scores answers, finds gaps
         │
         ├──► SocraticTutorAgent ──► Generates follow-up questions
         │
         └──► ResponderAgent ──► Formats output for students
```

## Key Principles

1. **Agents are tools, not AIs** - Each has ONE job, returns strict JSON
2. **Orchestrator controls everything** - Pure code, deterministic
3. **No agent-to-agent communication** - Orchestrator reads all outputs
4. **Focus on thinking, not answers** - Guide students to discover

## Directory Structure

```
socratic/
├── agents/
│   ├── EvaluatorAgent.js      # Grades answers semantically
│   ├── SocraticTutorAgent.js  # Generates follow-up questions
│   ├── ResponderAgent.js      # Formats output for students
│   └── index.js               # Exports all agents
├── orchestrator/
│   └── Orchestrator.js        # The brain - state machine
├── models/
│   └── schemas.js             # All data schemas
├── index.js                   # Main entry point
└── README.md
```

## API Endpoints

### Start Session
```http
POST /api/socratic/session/start
Content-Type: application/json

{
  "studentId": "student_123",
  "conceptId": "spanish-verb-conjugation",
  "sessionGoal": "review"
}
```

### Submit Answer
```http
POST /api/socratic/session/:sessionId/answer
Content-Type: application/json

{
  "studentAnswer": "I think the verb 'hablar' becomes 'habló'...",
  "questionContext": {
    "question": "How do you conjugate 'hablar' in the preterite tense for 'él'?",
    "answerKey": "The verb 'hablar' conjugates to 'habló' for él/ella/usted in preterite...",
    "rubric": [
      { "conceptId": "preterite-regular-ar", "criterion": "Correct -ó ending", "weight": 0.5 },
      { "conceptId": "subject-agreement", "criterion": "Matches subject", "weight": 0.5 }
    ],
    "conceptId": "preterite-regular-ar",
    "passages": ["The preterite tense for -ar verbs uses these endings: -é, -aste, -ó..."]
  }
}
```

### Response
```json
{
  "success": true,
  "action": "socratic_question",
  "message": "Good start! Now, what would happen if we changed the subject to 'nosotros'?",
  "socraticQuestion": "What would happen if we changed the subject to 'nosotros'?",
  "targetConcept": "preterite-regular-ar",
  "evaluation": {
    "overallScore": 0.7,
    "conceptResults": [
      { "id": "preterite-regular-ar", "status": "met" },
      { "id": "subject-agreement", "status": "partial" }
    ],
    "reasoningIssues": ["Did not explain the pattern for other subjects"],
    "summary": "Correct answer but incomplete understanding of the pattern"
  },
  "socraticDepth": 1,
  "sessionState": {
    "sessionId": "session_xxx",
    "turnsRemaining": 19,
    "masteryLevels": { "preterite-regular-ar": 0.7 }
  }
}
```

### End Session
```http
POST /api/socratic/session/:sessionId/end
```

## Decision Flow

```
Student Answer
     │
     ▼
┌─────────────┐
│  Evaluator  │ ──► Score + Concept Results + Reasoning Issues
└─────────────┘
     │
     ▼
┌─────────────────────────────────────────────────────────┐
│                  ORCHESTRATOR DECISION                   │
│                                                          │
│  Score >= 0.85  ──────────────► MOVE_ON (mastery!)      │
│  Score 0.5-0.84 ──► depth < max? ──► ASK_SOCRATIC       │
│                  └─► depth >= max ──► RECAP             │
│  Score 0.3-0.49 ──► depth < max? ──► ASK_SOCRATIC       │
│                  └─► depth >= max ──► REMEDIATE         │
│  Score < 0.3 ─────────────────────► REMEDIATE           │
└─────────────────────────────────────────────────────────┘
     │
     ▼
┌────────────────┐
│ SocraticTutor  │ ──► Follow-up question targeting weakest concept
└────────────────┘
     │
     ▼
┌────────────────┐
│   Responder    │ ──► Natural, student-facing text
└────────────────┘
```

## Configuration

Environment variables:
```env
OPENAI_API_KEY=your-key-here
EVALUATOR_MODEL=gpt-4o-mini
SOCRATIC_MODEL=gpt-4o-mini
RESPONDER_MODEL=gpt-4o-mini
```

Orchestrator options:
```javascript
const orchestrator = new Orchestrator({
  apiKey: process.env.OPENAI_API_KEY,
  maxSocraticDepth: 3,        // Max follow-up questions
  masteryThreshold: 0.85,     // Score for "mastered"
  partialThreshold: 0.5,      // Score for "partial understanding"
  weakThreshold: 0.3          // Score for "needs remediation"
});
```

## Integration with FlashRAG

This system integrates with the existing FlashRAG infrastructure:

- **LightRAG** provides `passages` for context-aware questioning
- **Study Materials** provide `conceptId` and `rubric`
- **Flashcard System** can generate questions via `QuestionGenerator`
- **Progress Tracking** stores `masteryLevels` persistently

## Future Enhancements

- [ ] QuestionGeneratorAgent - Auto-generate new questions
- [ ] LessonPlannerAgent - Plan study sessions
- [ ] SummaryAgent - Generate end-of-session summaries
- [ ] Persistent session storage (Redis/database)
- [ ] Multi-tenant support
- [ ] Analytics and learning insights




