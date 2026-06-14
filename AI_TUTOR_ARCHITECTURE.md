# AI Tutor Architecture Diagram

## System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         USER INTERFACE                               │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  AI Tutor Page (/code-learning/ai-tutor)                       │ │
│  │                                                                 │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐ │ │
│  │  │ Status Chip  │  │   Controls   │  │  Exercise Prompt     │ │ │
│  │  │ (idle/ready) │  │ Ctrl+Enter   │  │  (topic, rubric)     │ │ │
│  │  └──────────────┘  └──────────────┘  └──────────────────────┘ │ │
│  │                                                                 │ │
│  │  ┌─────────────────────────────┐  ┌─────────────────────────┐ │ │
│  │  │   Monaco Editor             │  │  Feedback Panel         │ │ │
│  │  │   - Code input              │  │  ┌──────────────────┐   │ │ │
│  │  │   - Syntax highlighting     │  │  │ Test Results     │   │ │ │
│  │  │   - Cursor tracking         │  │  │ - Pass/Fail      │   │ │ │
│  │  │                             │  │  │ - Runtime        │   │ │ │
│  │  └─────────────────────────────┘  │  └──────────────────┘   │ │ │
│  │                                    │  ┌──────────────────┐   │ │ │
│  │  ┌─────────────────────────────┐  │  │ AI Feedback      │   │ │ │
│  │  │   Console Output            │  │  │ - Verdict        │   │ │ │
│  │  │   - Captured logs           │  │  │ - Pinpoint       │   │ │ │
│  │  │   - [LOG] messages          │  │  │ - Fix Steps      │   │ │ │
│  │  └─────────────────────────────┘  │  │ - Quality Note   │   │ │ │
│  │                                    │  └──────────────────┘   │ │ │
│  │                                    │  ┌──────────────────┐   │ │ │
│  │                                    │  │ Live Hints       │   │ │ │
│  │                                    │  │ - Local checks   │   │ │ │
│  │                                    │  │ - Dismissible    │   │ │ │
│  │                                    │  └──────────────────┘   │ │ │
│  │                                    └─────────────────────────┘ │ │
│  └────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ User Types
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      FRONTEND STATE LAYER                            │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  Monaco Snapshot Manager                                       │ │
│  │  - Debounce (1.5s)                                             │ │
│  │  - Track: code, cursor, meta, exercise                         │ │
│  │  - Generate hash                                               │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                    │                                 │
│                                    ▼                                 │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  AI Tutor Store (Zustand)                                      │ │
│  │  - Current snapshot                                            │ │
│  │  - Test results                                                │ │
│  │  - Feedback                                                    │ │
│  │  - Live hints                                                  │ │
│  │  - Throttle state (5s)                                         │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                    │                                 │
│                                    ▼                                 │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  Live Hints Analyzer (Local)                                   │ │
│  │  - Missing exports                                             │ │
│  │  - No return statements                                        │ │
│  │  - Unused parameters                                           │ │
│  │  - Shadowed variables                                          │ │
│  │  - Unreachable code                                            │ │
│  │  ❌ NO AI CALLS                                                │ │
│  └────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ User Clicks "Check my code"
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    CODE EXECUTION LAYER                              │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  Code Executor                                                  │ │
│  │  - Manages Web Worker lifecycle                                │ │
│  │  - Promise-based API                                           │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                    │                                 │
│                                    ▼                                 │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  Web Worker (Sandboxed)                                        │ │
│  │  ┌──────────────────────────────────────────────────────────┐ │ │
│  │  │ Security Validation                                       │ │ │
│  │  │ - No eval, window, document, importScripts               │ │ │
│  │  └──────────────────────────────────────────────────────────┘ │ │
│  │  ┌──────────────────────────────────────────────────────────┐ │ │
│  │  │ Execute User Code                                         │ │ │
│  │  │ - Mock console (capture logs)                            │ │ │
│  │  │ - Timeout enforcement (2s)                               │ │ │
│  │  └──────────────────────────────────────────────────────────┘ │ │
│  │  ┌──────────────────────────────────────────────────────────┐ │ │
│  │  │ Run Tests                                                 │ │ │
│  │  │ - assert.equal, assert.ok, assert.throws                 │ │ │
│  │  │ - Track pass/fail counts                                 │ │ │
│  │  └──────────────────────────────────────────────────────────┘ │ │
│  │  ┌──────────────────────────────────────────────────────────┐ │ │
│  │  │ Return Test Result                                        │ │ │
│  │  │ { ok, ms, firstError, assertion, logs, counts }          │ │ │
│  │  └──────────────────────────────────────────────────────────┘ │ │
│  └────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                   COST OPTIMIZATION LAYER                            │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  Function Slicer                                               │ │
│  │  - Extract function at cursor (if code > 500 lines)            │ │
│  │  - Fallback to full code if extraction fails                   │ │
│  └────────────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  Code Sanitizer                                                │ │
│  │  - Strip // PRIVATE: comments                                  │ │
│  │  - Validate for unsafe patterns                                │ │
│  └────────────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  Grading Payload Builder                                       │ │
│  │  - exerciseId, prompt, rubric                                  │ │
│  │  - code (sliced/sanitized)                                     │ │
│  │  - testResults, consoleLogs                                    │ │
│  │  - cursorRange, editorMeta                                     │ │
│  │  - clientLimits (1500 tokens)                                  │ │
│  └────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ HTTP POST
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        BACKEND API LAYER                             │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  Express Server (Port 3001)                                    │ │
│  │  /api/code-grading/grade                                       │ │
│  │  /api/code-grading/explain-failure                             │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                    │                                 │
│                                    ▼                                 │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  Grading Prompt Builder                                        │ │
│  │  - Format exercise prompt                                      │ │
│  │  - Include rubric (exports, constraints)                       │ │
│  │  - Add student code                                            │ │
│  │  - Include test results                                        │ │
│  │  - Add console output                                          │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                    │                                 │
│                                    ▼                                 │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  OpenAI API Client                                             │ │
│  │  - Model: gpt-4o-mini                                          │ │
│  │  - Temperature: 0.3                                            │ │
│  │  - Max tokens: 1500                                            │ │
│  │  - Response format: JSON                                       │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                    │                                 │
│                                    ▼                                 │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  System Prompt (Pedagogy Rules)                                │ │
│  │  - If PASS: praise sparingly, suggest improvement              │ │
│  │  - If FAIL: identify proximal cause, give 3-6 steps            │ │
│  │  - Point to line ranges                                        │ │
│  │  - Conceptual explanations                                     │ │
│  │  - No full solutions                                           │ │
│  └────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ AI Response
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     FEEDBACK RESPONSE LAYER                          │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  Structured Feedback (JSON)                                    │ │
│  │  {                                                             │ │
│  │    verdict: "pass" | "fail",                                   │ │
│  │    pinpoint: { reason, spans: [{startLine, endLine}] },       │ │
│  │    fixSteps: ["step 1", "step 2", ...],                       │ │
│  │    qualityNote: "...",                                         │ │
│  │    nextChallenge: "...",                                       │ │
│  │    optionalPatch: { type, content } | null                    │ │
│  │  }                                                             │ │
│  └────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ Update Store
                                    ▼
                            [Back to UI Layer]
```

## Data Flow Sequence

### 1. Snapshot Update (Continuous)
```
User Types → Monaco Editor → Debounce (1.5s) → Snapshot Manager
→ Update Store → Analyze Hints (local) → Update UI
```

### 2. Check Code (On Demand)
```
User Clicks "Check my code" → Throttle Check (5s min)
→ Get Current Snapshot → Execute in Worker → Get Test Results
→ Slice Function → Strip PRIVATE → Build Payload
→ POST to Backend → AI Grading → Parse Response
→ Update Store → Render Feedback
```

### 3. Explain Failure (On Demand)
```
User Clicks "Explain failure" → Extract Failing Function
→ Build Minimal Payload → POST to Backend
→ AI Explanation → Update Store → Show Explanation
```

## Security Boundaries

```
┌─────────────────────────────────────────────────────────────┐
│  Main Thread (Trusted)                                      │
│  - UI Rendering                                             │
│  - State Management                                         │
│  - API Calls                                                │
└─────────────────────────────────────────────────────────────┘
                         │
                         │ postMessage
                         ▼
┌─────────────────────────────────────────────────────────────┐
│  Web Worker (Sandboxed - Untrusted Code Execution)         │
│  ✅ No DOM access                                           │
│  ✅ No window object                                        │
│  ✅ No network access                                       │
│  ✅ Timeout enforced                                        │
│  ✅ Security validation                                     │
└─────────────────────────────────────────────────────────────┘
```

## Cost Optimization Strategy

```
Full Code (1000 lines)
        │
        ▼
    > 500 lines?
        │
    ┌───┴───┐
    │       │
   YES      NO
    │       │
    ▼       ▼
Function  Full Code
 Slice    (send all)
(~50 lines)
    │
    ▼
Strip PRIVATE
    │
    ▼
Send to AI
    │
    ▼
1500 token limit
```

## Throttling & Debouncing

```
User Types:
t=0s    t=1s    t=2s    t=3s    t=4s    t=5s
 │       │       │       │       │       │
 ▼       ▼       ▼       ▼       ▼       ▼
[type] [type] [type] [stop]             [snapshot]
                              ▲
                         1.5s debounce

User Checks:
t=0s         t=3s         t=8s         t=13s
 │            │            │            │
 ▼            ▼            ▼            ▼
[check]   [blocked]   [blocked]    [check]
          (too soon)  (too soon)
                                    ▲
                               5s throttle
```

## Component Hierarchy

```
AITutorPage
├── TutorStatusChip
├── TutorControls
│   ├── Check my code button
│   ├── Explain failure button
│   └── Auto-check toggle
├── CodeEditor (Monaco)
│   └── MonacoSnapshotManager
└── Tabs
    ├── Feedback Tab
    │   └── TutorFeedback
    │       ├── Test Results Card
    │       ├── Verdict Card
    │       ├── Pinpoint Card
    │       ├── Fix Steps Card
    │       ├── Quality Note Card
    │       ├── Next Challenge Card
    │       └── Patch Card
    └── Hints Tab
        └── LiveHintsPanel
            └── Hint Cards (dismissible)
```

## State Management (Zustand)

```
AITutorStore
├── status: TutorStatus
├── statusMessage: string
├── currentSnapshot: MonacoSnapshot | null
├── lastTestResult: TestResult | null
├── currentFeedback: FeedbackResponse | null
├── liveHints: CodeHint[]
├── dismissedHints: Set<string>
├── autoCheckOnPause: boolean
├── lastCheckTimestamp: number
├── isThrottled: boolean
└── actions:
    ├── setStatus()
    ├── updateSnapshot()
    ├── setTestResult()
    ├── setFeedback()
    ├── setLiveHints()
    ├── dismissHint()
    ├── toggleAutoCheck()
    ├── checkCode()
    ├── explainFailure()
    └── reset()
```

## Technology Stack

```
Frontend:
├── React (UI framework)
├── Next.js (App framework)
├── TypeScript (Type safety)
├── Monaco Editor (Code editor)
├── Zustand (State management)
├── Web Workers (Sandboxed execution)
└── Tailwind CSS (Styling)

Backend:
├── Node.js (Runtime)
├── Express (Web server)
├── OpenAI API (AI grading)
└── dotenv (Config)
```

## Key Design Decisions

1. **Web Worker for Execution**
   - Isolates untrusted code
   - Prevents UI blocking
   - Enforces security boundaries

2. **Debounced Snapshots**
   - Reduces unnecessary updates
   - Improves performance
   - Saves resources

3. **Local Hints First**
   - Instant feedback
   - No API costs
   - Always available

4. **Function Slicing**
   - Reduces token usage
   - Faster AI responses
   - Lower costs

5. **Structured Feedback**
   - Pedagogically sound
   - Actionable steps
   - No solution dumping

6. **Throttling**
   - Prevents abuse
   - Controls costs
   - Protects API

7. **Zustand Store**
   - Simple state management
   - Good TypeScript support
   - Easy to test

8. **TypeScript Throughout**
   - Type safety
   - Better IDE support
   - Fewer runtime errors

