/**
 * Code Executor Service
 * Manages Web Worker for safe code execution
 * Part of AI Tutor Monaco Implementation
 */

export interface TestResult {
  ok: boolean;
  ms: number;
  firstError: {
    message: string;
    stack: string;
    lineHint?: number;
    colHint?: number;
  } | null;
  assertion: {
    name?: string;
    message?: string;
  } | null;
  logs: string[];
  testCount: number;
  passedCount: number;
}

export class CodeExecutor {
  private worker: Worker | null = null;
  private pendingExecution: {
    resolve: (result: TestResult) => void;
    reject: (error: Error) => void;
  } | null = null;

  constructor() {
    this.initializeWorker();
  }

  private initializeWorker(): void {
    try {
      // Create worker from the worker file
      this.worker = new Worker(
        new URL('./code-execution-worker.ts', import.meta.url),
        { type: 'module' }
      );

      this.worker.onmessage = (event: MessageEvent<TestResult>) => {
        if (this.pendingExecution) {
          this.pendingExecution.resolve(event.data);
          this.pendingExecution = null;
        }
      };

      this.worker.onerror = (error: ErrorEvent) => {
        if (this.pendingExecution) {
          this.pendingExecution.reject(new Error(error.message));
          this.pendingExecution = null;
        }
      };
    } catch (error) {
      console.error('Failed to initialize code execution worker:', error);
    }
  }

  /**
   * Execute code with tests in sandboxed worker
   */
  public async executeCode(
    code: string,
    tests: string,
    timeout: number = 2000
  ): Promise<TestResult> {
    if (!this.worker) {
      throw new Error('Worker not initialized');
    }

    if (this.pendingExecution) {
      throw new Error('Execution already in progress');
    }

    return new Promise((resolve, reject) => {
      this.pendingExecution = { resolve, reject };

      this.worker!.postMessage({
        code,
        tests,
        timeout,
      });

      // Fallback timeout in case worker hangs
      setTimeout(() => {
        if (this.pendingExecution) {
          this.pendingExecution.reject(new Error('Worker timeout'));
          this.pendingExecution = null;
        }
      }, timeout + 1000);
    });
  }

  /**
   * Terminate worker
   */
  public dispose(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}

