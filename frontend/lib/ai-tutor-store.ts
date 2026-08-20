/**
 * AI Tutor Store
 * Manages AI Tutor state, grading, and feedback
 * Part of AI Tutor Monaco Implementation
 */

"use client";

import { create } from "zustand";
import { apiUrl } from "./api-config";
import type { MonacoSnapshot, ExerciseInfo } from "./monaco-snapshot";
import type { TestResult } from "./code-executor";
import type { FeedbackResponse, GradingPayload } from "./grading-types";
import type { CodeHint } from "./live-hints";

export type TutorStatus = 
  | "idle"
  | "snapshot-updated"
  | "ready-to-check"
  | "checking"
  | "feedback-ready"
  | "error";

interface AITutorState {
  // Status
  status: TutorStatus;
  statusMessage: string;
  
  // Snapshot
  currentSnapshot: MonacoSnapshot | null;
  
  // Test results
  lastTestResult: TestResult | null;
  
  // Feedback
  currentFeedback: FeedbackResponse | null;
  
  // Hints
  liveHints: CodeHint[];
  dismissedHints: Set<string>;
  
  // Settings
  autoCheckOnPause: boolean;
  lastCheckTimestamp: number;
  
  // Throttling
  isThrottled: boolean;
  
  // Actions
  setStatus: (status: TutorStatus, message?: string) => void;
  updateSnapshot: (snapshot: MonacoSnapshot) => void;
  setTestResult: (result: TestResult) => void;
  setFeedback: (feedback: FeedbackResponse) => void;
  setLiveHints: (hints: CodeHint[]) => void;
  dismissHint: (hintId: string) => void;
  toggleAutoCheck: () => void;
  checkCode: () => Promise<void>;
  explainFailure: () => Promise<void>;
  reset: () => void;
}

export const useAITutorStore = create<AITutorState>((set, get) => ({
  // Initial state
  status: "idle",
  statusMessage: "Ready",
  currentSnapshot: null,
  lastTestResult: null,
  currentFeedback: null,
  liveHints: [],
  dismissedHints: new Set(),
  autoCheckOnPause: false,
  lastCheckTimestamp: 0,
  isThrottled: false,
  
  // Actions
  setStatus: (status, message) => set({ 
    status, 
    statusMessage: message || status 
  }),
  
  updateSnapshot: (snapshot) => {
    set({ 
      currentSnapshot: snapshot,
      status: "snapshot-updated",
      statusMessage: "Snapshot updated"
    });
    
    // After a brief moment, mark as ready to check
    setTimeout(() => {
      const state = get();
      if (state.status === "snapshot-updated") {
        set({ 
          status: "ready-to-check",
          statusMessage: "Ready to check"
        });
      }
    }, 500);
  },
  
  setTestResult: (result) => set({ lastTestResult: result }),
  
  setFeedback: (feedback) => set({ 
    currentFeedback: feedback,
    status: "feedback-ready",
    statusMessage: feedback.verdict === "pass" ? "Passed!" : "Needs work"
  }),
  
  setLiveHints: (hints) => {
    const { dismissedHints } = get();
    const filteredHints = hints.filter(h => !dismissedHints.has(h.id));
    set({ liveHints: filteredHints });
  },
  
  dismissHint: (hintId) => {
    const { dismissedHints, liveHints } = get();
    const newDismissed = new Set(dismissedHints);
    newDismissed.add(hintId);
    set({ 
      dismissedHints: newDismissed,
      liveHints: liveHints.filter(h => h.id !== hintId)
    });
  },
  
  toggleAutoCheck: () => set((state) => ({ 
    autoCheckOnPause: !state.autoCheckOnPause 
  })),
  
  checkCode: async () => {
    const state = get();
    
    // Throttle check (max once per 5 seconds)
    const now = Date.now();
    if (now - state.lastCheckTimestamp < 5000) {
      set({ 
        status: "error",
        statusMessage: "Please wait before checking again"
      });
      return;
    }
    
    if (!state.currentSnapshot) {
      set({ 
        status: "error",
        statusMessage: "No code snapshot available"
      });
      return;
    }
    
    set({ 
      status: "checking",
      statusMessage: "Running tests...",
      lastCheckTimestamp: now
    });
    
    try {
      // Import dynamically to avoid circular dependencies
      const { CodeExecutor } = await import('./code-executor');
      const { extractFunctionSlice, stripPrivateComments } = await import('./function-slicer');
      
      const executor = new CodeExecutor();
      
      // Get tests for the exercise (this would come from exercise data)
      const tests = getTestsForExercise(state.currentSnapshot.exercise.id);
      
      // Execute tests
      const testResult = await executor.executeCode(
        state.currentSnapshot.code,
        tests,
        2000
      );
      
      set({ lastTestResult: testResult });
      
      // Prepare code for grading (strip private, extract slice)
      let codeToGrade = stripPrivateComments(state.currentSnapshot.code);
      const { slice, isFull } = extractFunctionSlice(
        codeToGrade,
        state.currentSnapshot.cursor.start.line,
        500
      );
      codeToGrade = slice;
      
      // Build grading payload
      const payload: GradingPayload = {
        exerciseId: state.currentSnapshot.exercise.id,
        prompt: state.currentSnapshot.exercise.promptSummary,
        rubric: {
          requiredExports: state.currentSnapshot.exercise.requiredExports,
          constraints: state.currentSnapshot.exercise.constraints
        },
        code: codeToGrade,
        cursorRange: state.currentSnapshot.cursor,
        testResults: testResult,
        consoleLogs: testResult.logs,
        editorMeta: state.currentSnapshot.editor,
        clientLimits: {
          maxTokensHint: 1500,
          timeBudgetMs: 10000
        }
      };
      
      // Send to backend for grading
      const response = await fetch(apiUrl('/api/code-grading/grade'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) {
        throw new Error('Grading request failed');
      }
      
      const data = await response.json();
      
      if (data.success && data.feedback) {
        set({ 
          currentFeedback: data.feedback,
          status: "feedback-ready",
          statusMessage: data.feedback.verdict === "pass" ? "Passed!" : "Needs work"
        });
      } else {
        throw new Error(data.error || 'Grading failed');
      }
      
      executor.dispose();
      
    } catch (error: any) {
      console.error('Check code error:', error);
      set({ 
        status: "error",
        statusMessage: error.message || "Check failed"
      });
    }
  },
  
  explainFailure: async () => {
    const state = get();
    
    if (!state.lastTestResult || state.lastTestResult.ok) {
      return;
    }
    
    if (!state.currentSnapshot) {
      return;
    }
    
    set({ 
      status: "checking",
      statusMessage: "Getting explanation..."
    });
    
    try {
      const { extractFunctionSlice } = await import('./function-slicer');
      
      // Extract just the failing function
      const { slice } = extractFunctionSlice(
        state.currentSnapshot.code,
        state.lastTestResult.firstError?.lineHint || state.currentSnapshot.cursor.start.line,
        100
      );
      
      const payload = {
        exerciseId: state.currentSnapshot.exercise.id,
        codeSlice: slice,
        firstAssertion: state.lastTestResult.assertion || { message: 'Unknown failure' },
        stackTopFrame: state.lastTestResult.firstError?.stack.split('\n')[0] || '',
        cursorRange: state.currentSnapshot.cursor
      };
      
      const response = await fetch(apiUrl('/api/code-grading/explain-failure'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) {
        throw new Error('Explanation request failed');
      }
      
      const data = await response.json();
      
      if (data.success && data.explanation) {
        // Show explanation in feedback
        set({ 
          currentFeedback: {
            verdict: 'fail',
            pinpoint: {
              reason: data.explanation.explanation || 'See explanation',
              spans: []
            },
            fixSteps: [data.explanation.conceptualHint || 'Review the error message'],
            qualityNote: '',
            nextChallenge: ''
          },
          status: "feedback-ready",
          statusMessage: "Explanation ready"
        });
      }
      
    } catch (error: any) {
      console.error('Explain failure error:', error);
      set({ 
        status: "error",
        statusMessage: "Explanation failed"
      });
    }
  },
  
  reset: () => set({
    status: "idle",
    statusMessage: "Ready",
    currentFeedback: null,
    lastTestResult: null,
    liveHints: [],
  })
}));

/**
 * Get tests for a specific exercise
 * In a real implementation, this would fetch from a database or exercise config
 */
function getTestsForExercise(exerciseId: string): string {
  // Mock tests for demonstration
  return `
// Test the exported function
const result = userModule.greet ? userModule.greet("World") : null;
assert.ok(result, "Function should return a value");
assert.equal(result, "Hello, World!", "Should greet correctly");
`;
}

