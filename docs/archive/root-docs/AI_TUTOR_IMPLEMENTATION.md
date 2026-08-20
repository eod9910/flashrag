# AI Tutor Monaco Implementation

## Overview

The AI Tutor is a comprehensive in-browser coding tutor that provides real-time feedback, automated testing, and AI-powered code review. It integrates seamlessly with the Monaco editor to create an interactive learning environment.

## Architecture

### Core Components

1. **Web Worker Sandbox** (`frontend/lib/code-execution-worker.ts`)
   - Executes user code in an isolated environment
   - Enforces 2-second timeout
   - Captures console output
   - Implements security checks (no eval, no DOM access)
   - Returns structured test results

2. **Monaco Snapshot Manager** (`frontend/lib/monaco-snapshot.ts`)
   - Maintains live snapshot of editor state
   - Debounced updates (1.5s idle time)
   - Tracks: code, cursor position, editor metadata, exercise info
   - Generates rolling hash for change detection

3. **Code Executor** (`frontend/lib/code-executor.ts`)
   - Manages Web Worker lifecycle
   - Provides Promise-based API for code execution
   - Handles worker communication and errors

4. **Live Hints System** (`frontend/lib/live-hints.ts`)
   - Local heuristic analysis (no AI calls)
   - Detects: missing exports, missing returns, unused parameters, shadowed variables, unreachable code
   - Dismissible badges with line numbers

5. **Function Slicer** (`frontend/lib/function-slicer.ts`)
   - Extracts relevant code slices for cost optimization
   - Strips PRIVATE comments before sending to AI
   - Falls back to full code if slicing fails

6. **AI Tutor Store** (`frontend/lib/ai-tutor-store.ts`)
   - Zustand store for state management
   - Manages: snapshots, test results, feedback, hints, throttling
   - Implements 5-second throttle between checks
   - Handles grading and explanation requests

### UI Components

1. **TutorStatusChip** (`frontend/components/editor/tutor-status-chip.tsx`)
   - Displays current tutor status with color coding
   - States: idle, snapshot-updated, ready-to-check, checking, feedback-ready, error

2. **TutorControls** (`frontend/components/editor/tutor-controls.tsx`)
   - "Check my code" button (Ctrl+Enter)
   - "Explain this failure" button (Ctrl+Shift+E)
   - Auto-check toggle
   - Keyboard shortcut support

3. **TutorFeedback** (`frontend/components/editor/tutor-feedback.tsx`)
   - Structured feedback display
   - Sections: Verdict, Pinpoint Cause, Fix Steps, Quality Note, Next Challenge
   - Optional patch display (gated behind "Show Patch" button)
   - Test results with pass/fail counts

4. **LiveHintsPanel** (`frontend/components/editor/live-hints-panel.tsx`)
   - Displays local code quality hints
   - Dismissible hint cards
   - Color-coded by severity (warning/info)

5. **AI Tutor Page** (`frontend/app/code-learning/ai-tutor/page.tsx`)
   - Full-featured tutor interface
   - Exercise prompt display
   - Split layout: editor + feedback/hints tabs
   - Console output display

### Backend API

**Code Grading Routes** (`backend/server/routes/codeGrading.js`)

#### POST `/api/code-grading/grade`
Grades student code with structured AI feedback.

**Request Payload:**
```json
{
  "exerciseId": "string",
  "prompt": "string (≤300 chars)",
  "rubric": {
    "requiredExports": ["string"],
    "constraints": ["string"]
  },
  "code": "string",
  "cursorRange": {
    "start": { "line": 1, "column": 1 },
    "end": { "line": 1, "column": 1 }
  },
  "testResults": {
    "ok": false,
    "ms": 15,
    "firstError": { "message": "...", "stack": "..." },
    "assertion": { "name": "...", "message": "..." },
    "logs": ["..."],
    "testCount": 2,
    "passedCount": 1
  },
  "consoleLogs": ["..."],
  "editorMeta": {
    "language": "javascript",
    "lineCount": 10,
    "charCount": 250,
    "hash": "abc123"
  },
  "clientLimits": {
    "maxTokensHint": 1500,
    "timeBudgetMs": 10000
  }
}
```

**Response:**
```json
{
  "success": true,
  "feedback": {
    "verdict": "pass" | "fail",
    "pinpoint": {
      "reason": "string",
      "spans": [{ "startLine": 5, "endLine": 7 }]
    },
    "fixSteps": ["step 1", "step 2", "..."],
    "qualityNote": "string",
    "nextChallenge": "string",
    "optionalPatch": {
      "type": "unified-diff",
      "content": "..."
    }
  }
}
```

#### POST `/api/code-grading/explain-failure`
Provides focused explanation of test failure.

**Request Payload:**
```json
{
  "exerciseId": "string",
  "codeSlice": "string",
  "firstAssertion": {
    "name": "equal",
    "message": "Expected 'Hello, World!', got 'Hello World'"
  },
  "stackTopFrame": "string",
  "cursorRange": { ... }
}
```

**Response:**
```json
{
  "success": true,
  "explanation": {
    "explanation": "string",
    "conceptualHint": "string",
    "relatedDocs": ["url1", "url2"]
  }
}
```

## Data Flow

1. **User types in editor**
   → Monaco snapshot updates (debounced)
   → Live hints analyzed
   → Store updated

2. **User clicks "Check my code"**
   → Throttle check (5s minimum)
   → Execute tests in Web Worker
   → Extract function slice
   → Strip PRIVATE comments
   → Build grading payload
   → Send to backend API
   → Display structured feedback

3. **User clicks "Explain this failure"**
   → Extract failing function
   → Build minimal explain payload
   → Send to backend API
   → Display explanation

## Security Features

1. **Web Worker Isolation**
   - No access to DOM, window, document
   - No eval() or Function constructor
   - No importScripts
   - Timeout enforcement

2. **Code Sanitization**
   - Strips `// PRIVATE:` comments before sending to AI
   - Validates code for unsafe patterns

3. **Throttling**
   - 5-second minimum between checks
   - Prevents API spam

## Cost Optimization

1. **Function Slicing**
   - Sends only relevant function instead of full code (when possible)
   - Falls back to full code if slicing fails
   - 500-line threshold

2. **Debouncing**
   - 1.5-second idle time before snapshot update
   - Prevents excessive updates during typing

3. **Local Hints**
   - No AI calls for basic code quality checks
   - Heuristic-based analysis runs locally

4. **Token Limits**
   - Client hints: maxTokensHint (1500)
   - Backend enforces limits

## Keyboard Shortcuts

- **Ctrl+Enter**: Check my code
- **Ctrl+Shift+E**: Explain this failure

## Exercise Configuration

Exercises are defined with:
```typescript
{
  id: "unique-id",
  topic: "Topic Name",
  promptSummary: "Brief description (≤300 chars)",
  requiredExports: ["functionName"],
  constraints: ["Must use X", "Cannot use Y"]
}
```

## Testing

Tests are written using a simple assertion framework:
```javascript
// Test the exported function
const result = userModule.greet("World");
assert.ok(result, "Function should return a value");
assert.equal(result, "Hello, World!", "Should greet correctly");
```

Available assertions:
- `assert.equal(actual, expected, message?)`
- `assert.notEqual(actual, expected, message?)`
- `assert.ok(value, message?)`
- `assert.throws(fn, message?)`

## Usage

### Basic Setup

1. Navigate to `/code-learning/ai-tutor`
2. Read the exercise prompt
3. Write your code in the editor
4. Click "Check my code" or press Ctrl+Enter
5. Review feedback in the right panel

### Auto-Check Mode

Enable "Auto-check on pause" to automatically run checks after 8 seconds of idle time (with 30-second minimum between checks).

### Viewing Hints

Switch to the "Hints" tab to see:
- Live code quality hints
- Keyboard shortcuts reference

## Future Enhancements

1. **AST-aware Hints**
   - Detect O(n²) patterns
   - Identify unused imports
   - Find dead code branches

2. **Curriculum Mode**
   - Auto-advance after N consecutive passes
   - Carry over telemetry

3. **Diff Apply**
   - Preview and apply suggested patches
   - One-click fix application

4. **Telemetry**
   - Track time-to-first-pass
   - Monitor failure streaks
   - Identify common mistakes

## Dependencies

### Frontend
- `monaco-editor`: Code editor
- `@monaco-editor/react`: React wrapper
- `zustand`: State management
- Existing UI components (Button, Card, Badge, etc.)

### Backend
- `openai`: AI model integration
- `express`: Web server
- Existing logger and middleware

## File Structure

```
frontend/
├── lib/
│   ├── code-execution-worker.ts    # Web Worker for sandboxed execution
│   ├── code-executor.ts            # Worker manager
│   ├── monaco-snapshot.ts          # Snapshot system
│   ├── ai-tutor-store.ts           # State management
│   ├── grading-types.ts            # Type definitions
│   ├── function-slicer.ts          # Code extraction utilities
│   └── live-hints.ts               # Local heuristics
├── components/editor/
│   ├── tutor-status-chip.tsx       # Status display
│   ├── tutor-controls.tsx          # Control buttons
│   ├── tutor-feedback.tsx          # Feedback display
│   └── live-hints-panel.tsx        # Hints display
└── app/code-learning/ai-tutor/
    └── page.tsx                     # Main tutor page

backend/
└── server/routes/
    └── codeGrading.js               # Grading API endpoints
```

## Configuration

### Environment Variables

Backend requires:
- `OPENAI_API_KEY` or `LLM_API_KEY`: OpenAI API key
- `LLM_MODEL`: Model to use (default: `gpt-4o-mini`)

### Timeouts

- Code execution: 2000ms
- Debounce delay: 1500ms
- Throttle interval: 5000ms
- Auto-check idle: 8000ms
- Auto-check minimum: 30000ms

## Troubleshooting

### Worker not initializing
- Check browser console for errors
- Ensure Web Workers are supported
- Verify worker file path is correct

### No feedback received
- Check backend is running on port 3001
- Verify OpenAI API key is configured
- Check browser network tab for API errors

### Hints not appearing
- Ensure code has required exports defined
- Check that hints haven't been dismissed
- Verify snapshot is updating (check status chip)

### Throttle errors
- Wait 5 seconds between check attempts
- Status chip will show "Please wait before checking again"

## License

Part of the FlashRAG project.

