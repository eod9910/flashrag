/**
 * Grading System Type Definitions
 * Defines contracts for AI Tutor grading payloads and responses
 * Part of AI Tutor Monaco Implementation
 */

import { TestResult } from './code-executor';
import { CursorRange, EditorMeta } from './monaco-snapshot';

/**
 * Grading Payload (sent to AI backend on "Check my code")
 */
export interface GradingPayload {
  exerciseId: string;
  prompt: string; // ≤ 300 chars summary
  rubric: {
    requiredExports: string[];
    constraints?: string[];
  };
  code: string; // Prefer function slice if determinable
  cursorRange: CursorRange;
  testResults: TestResult;
  consoleLogs: string[]; // Duplicate of testResults.logs for convenience
  editorMeta: EditorMeta;
  clientLimits?: {
    maxTokensHint?: number;
    timeBudgetMs?: number;
  };
}

/**
 * Feedback Response (from AI backend)
 */
export interface FeedbackResponse {
  verdict: 'pass' | 'fail';
  pinpoint: {
    reason: string;
    spans: Array<{
      startLine: number;
      endLine: number;
    }>;
  };
  fixSteps: string[]; // 3-6 concise steps
  qualityNote: string; // One paragraph
  nextChallenge: string; // One targeted follow-up
  optionalPatch?: {
    type: 'unified-diff' | 'edits';
    content: string;
  } | null;
}

/**
 * Explain Failure Payload (minimal, focused on first failure)
 */
export interface ExplainFailurePayload {
  exerciseId: string;
  codeSlice: string; // Only the implicated function
  firstAssertion: {
    name?: string;
    message?: string;
  };
  stackTopFrame: string;
  cursorRange: CursorRange;
}

/**
 * Explain Failure Response
 */
export interface ExplainFailureResponse {
  explanation: string;
  conceptualHint?: string;
  relatedDocs?: string[];
}

