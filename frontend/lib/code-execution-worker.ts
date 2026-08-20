/**
 * Web Worker for Safe Code Execution
 * Runs user code in isolated sandbox with timeout enforcement
 * Part of AI Tutor Monaco Implementation
 */

type WorkerGlobal = Worker & typeof globalThis;

declare const self: WorkerGlobal;

interface ExecutionRequest {
  code: string;
  tests: string;
  timeout: number;
}

interface ExecutionResult {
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

// Console capture
const capturedLogs: string[] = [];
const MAX_LOGS = 50;

const mockConsole = {
  log: (...args: any[]) => {
    const message = args.map(arg => 
      typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
    ).join(' ');
    capturedLogs.push(`[LOG] ${message}`);
    if (capturedLogs.length > MAX_LOGS) capturedLogs.shift();
  },
  warn: (...args: any[]) => {
    const message = args.map(arg => 
      typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
    ).join(' ');
    capturedLogs.push(`[WARN] ${message}`);
    if (capturedLogs.length > MAX_LOGS) capturedLogs.shift();
  },
  error: (...args: any[]) => {
    const message = args.map(arg => 
      typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
    ).join(' ');
    capturedLogs.push(`[ERROR] ${message}`);
    if (capturedLogs.length > MAX_LOGS) capturedLogs.shift();
  }
};

// Security check - reject unsafe code
function validateCode(code: string): { valid: boolean; reason?: string } {
  const unsafePatterns = [
    { pattern: /\bself\b/, reason: 'Access to worker self object is not allowed' },
    { pattern: /\bwindow\b/, reason: 'Access to window object is not allowed' },
    { pattern: /\bdocument\b/, reason: 'Access to document object is not allowed' },
    { pattern: /\bimportScripts\b/, reason: 'Dynamic script imports are not allowed' },
    { pattern: /\beval\b/, reason: 'eval() is not allowed' },
    { pattern: /\bFunction\s*\(/, reason: 'Function constructor is not allowed' },
  ];

  for (const { pattern, reason } of unsafePatterns) {
    if (pattern.test(code)) {
      return { valid: false, reason };
    }
  }

  return { valid: true };
}

// Execute code with timeout
function executeWithTimeout(
  code: string,
  tests: string,
  timeoutMs: number
): ExecutionResult {
  const startTime = performance.now();
  let timedOut = false;
  let testCount = 0;
  let passedCount = 0;
  let firstError: ExecutionResult['firstError'] = null;
  let assertion: ExecutionResult['assertion'] = null;

  // Clear logs
  capturedLogs.length = 0;

  // Security validation
  const codeValidation = validateCode(code);
  if (!codeValidation.valid) {
    return {
      ok: false,
      ms: 0,
      firstError: {
        message: `Security Error: ${codeValidation.reason}`,
        stack: '',
      },
      assertion: null,
      logs: capturedLogs.slice(),
      testCount: 0,
      passedCount: 0,
    };
  }

  const testValidation = validateCode(tests);
  if (!testValidation.valid) {
    return {
      ok: false,
      ms: 0,
      firstError: {
        message: `Security Error in tests: ${testValidation.reason}`,
        stack: '',
      },
      assertion: null,
      logs: capturedLogs.slice(),
      testCount: 0,
      passedCount: 0,
    };
  }

  // Timeout enforcement
  const timeoutId = setTimeout(() => {
    timedOut = true;
  }, timeoutMs);

  try {
    // Transform ESM-style exports into CommonJS-style exports for this sandbox.
    // This lets students write normal `export function foo` code while our runner
    // (which uses Function()) can still execute it.
    const { code: transformedCode } = transformEsModuleToCjs(code);

    // Create isolated execution context
    const userModule: any = {};
    
    // Execute user code with mocked console
    const userCodeFunction = new Function(
      'console',
      'exports',
      'module',
      `
      ${transformedCode}
      `
    );
    
    userCodeFunction(mockConsole, userModule, { exports: userModule });

    // Simple assertion framework
    const assertions: { name: string; passed: boolean; message?: string }[] = [];
    
    const assert = {
      equal: (actual: any, expected: any, message?: string) => {
        testCount++;
        const passed = actual === expected;
        if (passed) passedCount++;
        assertions.push({
          name: 'equal',
          passed,
          message: message || `Expected ${expected}, got ${actual}`
        });
        if (!passed && !assertion) {
          assertion = {
            name: 'equal',
            message: message || `Expected ${expected}, got ${actual}`
          };
        }
      },
      notEqual: (actual: any, expected: any, message?: string) => {
        testCount++;
        const passed = actual !== expected;
        if (passed) passedCount++;
        assertions.push({
          name: 'notEqual',
          passed,
          message: message || `Expected not ${expected}, got ${actual}`
        });
        if (!passed && !assertion) {
          assertion = {
            name: 'notEqual',
            message: message || `Expected not ${expected}, got ${actual}`
          };
        }
      },
      ok: (value: any, message?: string) => {
        testCount++;
        const passed = !!value;
        if (passed) passedCount++;
        assertions.push({
          name: 'ok',
          passed,
          message: message || `Expected truthy value, got ${value}`
        });
        if (!passed && !assertion) {
          assertion = {
            name: 'ok',
            message: message || `Expected truthy value, got ${value}`
          };
        }
      },
      throws: (fn: () => void, message?: string) => {
        testCount++;
        let passed = false;
        try {
          fn();
        } catch (e) {
          passed = true;
        }
        if (passed) passedCount++;
        assertions.push({
          name: 'throws',
          passed,
          message: message || 'Expected function to throw'
        });
        if (!passed && !assertion) {
          assertion = {
            name: 'throws',
            message: message || 'Expected function to throw'
          };
        }
      }
    };

    // Execute tests
    const testFunction = new Function(
      'console',
      'assert',
      'userModule',
      `
      ${tests}
      `
    );

    testFunction(mockConsole, assert, userModule);

    // Check for timeout
    if (timedOut) {
      clearTimeout(timeoutId);
      return {
        ok: false,
        ms: timeoutMs,
        firstError: {
          message: 'Execution timed out',
          stack: `Code execution exceeded ${timeoutMs}ms timeout`,
        },
        assertion: null,
        logs: capturedLogs.slice(),
        testCount,
        passedCount,
      };
    }

    clearTimeout(timeoutId);
    const endTime = performance.now();

    // Determine overall success
    const allPassed = testCount > 0 && passedCount === testCount;

    return {
      ok: allPassed,
      ms: Math.round(endTime - startTime),
      firstError: null,
      assertion: allPassed ? null : assertion,
      logs: capturedLogs.slice(),
      testCount,
      passedCount,
    };

  } catch (error: any) {
    clearTimeout(timeoutId);
    const endTime = performance.now();

    // Extract line/column hints from error stack
    const stackLines = error.stack?.split('\n') || [];
    let lineHint: number | undefined;
    let colHint: number | undefined;

    // Try to parse line number from stack
    const lineMatch = stackLines[0]?.match(/:(\d+):(\d+)/);
    if (lineMatch) {
      lineHint = parseInt(lineMatch[1], 10);
      colHint = parseInt(lineMatch[2], 10);
    }

    return {
      ok: false,
      ms: Math.round(endTime - startTime),
      firstError: {
        message: error.message || String(error),
        stack: error.stack || '',
        lineHint,
        colHint,
      },
      assertion,
      logs: capturedLogs.slice(),
      testCount,
      passedCount,
    };
  }
}

function transformEsModuleToCjs(input: string): { code: string } {
  const lines = input.split("\n");
  const exportPairs: Array<{ exportName: string; localName: string }> = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // export function name(
    const fn = line.match(/^(\s*)export\s+(async\s+)?function\s+(\w+)\s*\(/);
    if (fn?.[1] !== undefined && fn[3]) {
      const indent = fn[1];
      const asyncPart = fn[2] ?? "";
      const name = fn[3];
      lines[i] = line.replace(/^(\s*)export\s+/, indent); // remove only "export "
      exportPairs.push({ exportName: name, localName: name });
      continue;
    }

    // export const name =
    const cst = line.match(/^(\s*)export\s+const\s+(\w+)\s*=/);
    if (cst?.[1] !== undefined && cst[2]) {
      const indent = cst[1];
      const name = cst[2];
      lines[i] = line.replace(/^(\s*)export\s+/, indent); // remove only "export "
      exportPairs.push({ exportName: name, localName: name });
      continue;
    }

    // export { a, b as c }
    const named = line.match(/^(\s*)export\s*\{\s*([^}]+)\s*\}\s*;?\s*$/);
    if (named?.[2]) {
      const indent = named[1] ?? "";
      const inner = named[2];
      const parts = inner.split(",").map(p => p.trim()).filter(Boolean);
      for (const p of parts) {
        const [left, right] = p.split(/\s+as\s+/).map(s => s.trim());
        const localName = left;
        const exportName = right || left;
        if (localName && exportName) exportPairs.push({ exportName, localName });
      }
      // Keep line count stable to preserve line numbers
      lines[i] = `${indent}/* export { ... } */`;
      continue;
    }
  }

  if (exportPairs.length > 0) {
    lines.push("");
    lines.push("// [sandbox] synthesized exports from ESM declarations");
    for (const pair of exportPairs) {
      lines.push(`exports.${pair.exportName} = ${pair.localName};`);
    }
  }

  return { code: lines.join("\n") };
}

// Message handler
self.onmessage = (event: MessageEvent<ExecutionRequest>) => {
  const { code, tests, timeout } = event.data;
  
  const result = executeWithTimeout(code, tests, timeout);
  
  self.postMessage(result);
};

// Export for TypeScript
export {};

