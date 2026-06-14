/**
 * Live Hints System
 * Local heuristics for code quality hints (no model calls)
 * Part of AI Tutor Monaco Implementation
 */

export type HintCategory = 
  | 'missing-export'
  | 'export-style'
  | 'duplicate-export'
  | 'no-return'
  | 'unused-param'
  | 'shadowed-variable'
  | 'unreachable-code'
  | 'template-literal-required';

export interface CodeHint {
  id: string;
  category: HintCategory;
  message: string;
  line: number;
  startColumn?: number;
  endColumn?: number;
  endLineNumber?: number;
  severity: 'info' | 'warning';
  dismissible: true;
}

/**
 * Analyze code for common issues using lightweight heuristics
 */
export function analyzeCodeForHints(
  code: string,
  requiredExports: string[],
  constraints?: string[]
): CodeHint[] {
  const hints: CodeHint[] = [];
  const lines = code.split('\n');

  // Check for missing required exports (supports both ESM and CommonJS style)
  const exported = [
    ...extractEsModuleExports(lines),
    ...extractCommonJsExports(lines),
  ];
  const exportedNames = exported.map(e => e.name);
  for (const required of requiredExports) {
    if (!exportedNames.includes(required)) {
      hints.push({
        id: `missing-export-${required}`,
        category: 'missing-export',
        message: `Missing required export: ${required}`,
        line: 1,
        startColumn: 1,
        endColumn: 1,
        severity: 'warning',
        dismissible: true,
      });
    }
  }

  // Check for duplicate exports of the same name
  const byName = new Map<string, Array<{ line: number; kind: string }>>();
  for (const exp of exported) {
    const arr = byName.get(exp.name) ?? [];
    arr.push({ line: exp.line, kind: exp.kind });
    byName.set(exp.name, arr);
  }
  for (const [name, occurrences] of byName.entries()) {
    if (occurrences.length <= 1) continue;
    // Flag all but the first occurrence as redundant
    for (let i = 1; i < occurrences.length; i++) {
      const occ = occurrences[i];
      const { startColumn, endColumn } = findExportNameRange(lines[occ.line - 1] ?? "", name);
      hints.push({
        id: `duplicate-export-${name}-${occ.line}`,
        category: 'duplicate-export',
        message: `Redundant export for '${name}' (already exported earlier)`,
        line: occ.line,
        startColumn,
        endColumn,
        severity: 'warning',
        dismissible: true,
      });
    }
  }

  // Style rule: prefer `export { name }` on its own line, not `export function name`.
  // If we see `export function greet(...)` or `export const greet = ...`, highlight ONLY the `export` keyword.
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const fn = line.match(/^\s*export\s+(?:async\s+)?function\s+(\w+)/);
    if (fn?.[1] && requiredExports.includes(fn[1])) {
      const exportIdx = line.indexOf("export");
      const start = Math.max(1, exportIdx + 1);
      hints.push({
        id: `export-style-${fn[1]}-${i + 1}`,
        category: 'export-style',
        message: `For this exercise, export on a separate line (e.g. \`export { ${fn[1]} }\`) instead of \`export function\`.`,
        line: i + 1,
        startColumn: start,
        endColumn: start + "export".length,
        severity: 'warning',
        dismissible: true,
      });
      continue;
    }

    const cst = line.match(/^\s*export\s+const\s+(\w+)\s*=/);
    if (cst?.[1] && requiredExports.includes(cst[1])) {
      const exportIdx = line.indexOf("export");
      const start = Math.max(1, exportIdx + 1);
      hints.push({
        id: `export-style-${cst[1]}-${i + 1}`,
        category: 'export-style',
        message: `For this exercise, export on a separate line (e.g. \`export { ${cst[1]} }\`) instead of \`export const\`.`,
        line: i + 1,
        startColumn: start,
        endColumn: start + "export".length,
        severity: 'warning',
        dismissible: true,
      });
    }
  }

  // Check for functions without return statements
  const functionsWithoutReturn = findFunctionsWithoutReturn(code);
  for (const func of functionsWithoutReturn) {
    const targetLine = func.suggestedLine ?? func.line;
    const lineText = lines[targetLine - 1] ?? "";
    const firstNonWsIdx = lineText.match(/\S/)?.index ?? 0;
    const startColumn = Math.max(1, firstNonWsIdx + 1);
    const endColumn = Math.max(startColumn + 1, lineText.length + 1);

    const wantsTemplateLiteral = constraints?.some(c => c.toLowerCase().includes('template literal'));
    const message = wantsTemplateLiteral
      ? `Add a return statement that uses a template literal, e.g. \`Hello, \${name}!\``
      : `Function '${func.name}' may be missing a return statement`;

    hints.push({
      id: `no-return-${func.name}-${targetLine}`,
      category: 'no-return',
      message,
      line: targetLine,
      startColumn,
      endColumn,
      severity: 'warning',
      dismissible: true,
    });
  }

  // Check for unused parameters
  const unusedParams = findUnusedParameters(code);
  for (const param of unusedParams) {
    const lineText = lines[param.line - 1] ?? "";
    const { startColumn, endColumn } = findNameRange(lineText, param.name);
    hints.push({
      id: `unused-param-${param.name}-${param.line}`,
      category: 'unused-param',
      message: `Parameter '${param.name}' is declared but never used`,
      line: param.line,
      startColumn,
      endColumn,
      severity: 'info',
      dismissible: true,
    });
  }

  // Check for shadowed variables
  const shadowedVars = findShadowedVariables(code);
  for (const shadowed of shadowedVars) {
    const lineText = lines[shadowed.line - 1] ?? "";
    const { startColumn, endColumn } = findNameRange(lineText, shadowed.name);
    hints.push({
      id: `shadowed-${shadowed.name}-${shadowed.line}`,
      category: 'shadowed-variable',
      message: `Variable '${shadowed.name}' shadows an outer declaration`,
      line: shadowed.line,
      startColumn,
      endColumn,
      severity: 'info',
      dismissible: true,
    });
  }

  // Check for unreachable code
  const unreachable = findUnreachableCode(lines);
  for (const line of unreachable) {
    const lineText = lines[line - 1] ?? "";
    const startColumn = Math.max(1, (lineText.match(/\S/)?.index ?? 0) + 1);
    const endColumn = startColumn + 1;
    hints.push({
      id: `unreachable-${line}`,
      category: 'unreachable-code',
      message: 'Code after return statement is unreachable',
      line,
      startColumn,
      endColumn,
      severity: 'warning',
      dismissible: true,
    });
  }

  // Check for template literal requirement violations (very lightweight heuristic)
  if (constraints?.some(c => c.toLowerCase().includes('template literal'))) {
    const violations = findTemplateLiteralViolations(lines);
    for (const v of violations) {
      hints.push({
        id: `template-literal-required-${v.line}`,
        category: 'template-literal-required',
        message: v.message,
        line: v.line,
        startColumn: v.startColumn,
        endColumn: v.endColumn,
        severity: 'warning',
        dismissible: true,
      });
    }
  }

  return hints;
}

function extractEsModuleExports(
  lines: string[]
): Array<{ name: string; line: number; kind: 'esm-function' | 'esm-const' | 'esm-named' }> {
  const exports: Array<{ name: string; line: number; kind: 'esm-function' | 'esm-const' | 'esm-named' }> = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const funcMatch = line.match(/^\s*export\s+(?:async\s+)?function\s+(\w+)/);
    if (funcMatch?.[1]) {
      exports.push({ name: funcMatch[1], line: i + 1, kind: 'esm-function' });
    }

    const constMatch = line.match(/^\s*export\s+const\s+(\w+)/);
    if (constMatch?.[1]) {
      exports.push({ name: constMatch[1], line: i + 1, kind: 'esm-const' });
    }

    const namedMatch = line.match(/^\s*export\s*\{\s*([^}]+)\s*\}/);
    if (namedMatch?.[1]) {
      const names = namedMatch[1]
        .split(',')
        .map(n => n.trim().split(/\s+as\s+/)[0])
        .filter(Boolean);
      for (const name of names) {
        exports.push({ name, line: i + 1, kind: 'esm-named' });
      }
    }
  }

  return exports;
}

function extractCommonJsExports(
  lines: string[]
): Array<{ name: string; line: number; kind: 'exports-assign' | 'module-exports-assign' | 'module-exports-object' }> {
  const exports: Array<{ name: string; line: number; kind: 'exports-assign' | 'module-exports-assign' | 'module-exports-object' }> = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // exports.name = ...
    const exportsAssign = line.match(/\bexports\.(\w+)\s*=/);
    if (exportsAssign?.[1]) {
      exports.push({ name: exportsAssign[1], line: i + 1, kind: 'exports-assign' });
    }

    // module.exports.name = ...
    const moduleExportsAssign = line.match(/\bmodule\.exports\.(\w+)\s*=/);
    if (moduleExportsAssign?.[1]) {
      exports.push({ name: moduleExportsAssign[1], line: i + 1, kind: 'module-exports-assign' });
    }

    // module.exports = { a, b, greet: greet }
    const moduleExportsObject = line.match(/\bmodule\.exports\s*=\s*\{([^}]+)\}/);
    if (moduleExportsObject?.[1]) {
      const inner = moduleExportsObject[1];
      const parts = inner.split(",").map(p => p.trim()).filter(Boolean);
      for (const part of parts) {
        // greet or greet: greet
        const name = part.split(":")[0]?.trim();
        if (name && /^[A-Za-z_]\w*$/.test(name)) {
          exports.push({ name, line: i + 1, kind: 'module-exports-object' });
        }
      }
    }
  }

  return exports;
}

function findExportNameRange(line: string, name: string): { startColumn: number; endColumn: number } {
  // 1-indexed columns for Monaco.
  const exportIdx = line.indexOf("export");
  const nameIdx = line.indexOf(name);

  // Prefer highlighting the exported name itself.
  if (nameIdx >= 0) {
    const start = nameIdx + 1;
    const end = Math.max(start + name.length, start + 1);
    return { startColumn: start, endColumn: end };
  }

  // Fallback: highlight the 'export' keyword.
  if (exportIdx >= 0) {
    const start = exportIdx + 1;
    const end = Math.max(start + "export".length, start + 1);
    return { startColumn: start, endColumn: end };
  }

  return { startColumn: 1, endColumn: 2 };
}

function findNameRange(line: string, name: string): { startColumn: number; endColumn: number } {
  const idx = line.indexOf(name);
  if (idx >= 0) {
    const start = idx + 1;
    const end = Math.max(start + name.length, start + 1);
    return { startColumn: start, endColumn: end };
  }
  return { startColumn: 1, endColumn: 2 };
}

function findTemplateLiteralViolations(
  lines: string[]
): Array<{ line: number; message: string; startColumn: number; endColumn: number }> {
  const out: Array<{ line: number; message: string; startColumn: number; endColumn: number }> = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // If they used ${} inside quotes, it's almost certainly the "quotes instead of backticks" mistake.
    const quotedInterpolation = line.match(/["'][^"']*\$\{[^}]+\}[^"']*["']/)
    if (quotedInterpolation && quotedInterpolation.index !== undefined) {
      const start = quotedInterpolation.index + 1
      const end = Math.max(start + quotedInterpolation[0].length, start + 1)
      out.push({
        line: i + 1,
        message: "This looks like template interpolation inside quotes. Use backticks (`...`) for template literals.",
        startColumn: start,
        endColumn: end,
      });
      continue;
    }

    // If they are concatenating strings with +, suggest template literals (heuristic).
    const concat =
      line.match(/return\s+["'][^"']*["']\s*\+\s*\w+/) ||
      line.match(/\+\s*["'][^"']*["']/)
    if (concat && concat.index !== undefined) {
      // Highlight the plus operator if possible.
      const plusIdx = line.indexOf("+", concat.index);
      const start = (plusIdx >= 0 ? plusIdx : concat.index) + 1;
      const end = start + 1;
      out.push({
        line: i + 1,
        message: "This looks like string concatenation. The exercise requires template literals (use backticks).",
        startColumn: start,
        endColumn: end,
      });
    }
  }

  return out;
}

function findFunctionsWithoutReturn(code: string): Array<{ name: string; line: number; suggestedLine?: number }> {
  const functions: Array<{ name: string; line: number; suggestedLine?: number }> = [];
  const lines = code.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Match function declarations
    const funcMatch = line.match(/function\s+(\w+)\s*\([^)]*\)\s*\{/);
    if (funcMatch) {
      const funcName = funcMatch[1];
      const funcBody = extractFunctionBody(lines, i);
      
      // Check if function body has return (simple heuristic)
      if (!funcBody.includes('return') && funcBody.length > 2) {
        const suggestedLine = findFirstEditableLineInBlock(lines, i);
        functions.push({ name: funcName, line: i + 1, suggestedLine });
      }
    }
    
    // Match arrow functions assigned to const
    const arrowMatch = line.match(/const\s+(\w+)\s*=\s*\([^)]*\)\s*=>/);
    if (arrowMatch) {
      const funcName = arrowMatch[1];
      const funcBody = extractArrowFunctionBody(lines, i);
      
      // Arrow functions with block bodies should have return
      if (line.includes('{') && !funcBody.includes('return') && funcBody.length > 2) {
        const suggestedLine = findFirstEditableLineInBlock(lines, i);
        functions.push({ name: funcName, line: i + 1, suggestedLine });
      }
    }
  }
  
  return functions;
}

function findFirstEditableLineInBlock(lines: string[], startLine: number): number {
  // startLine is 0-based index where the signature line with "{" appears.
  // Find the first non-empty, non-closing-brace line inside the block.
  for (let i = startLine + 1; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t) continue;
    if (t.startsWith('}')) {
      // Empty body; highlight the line before the closing brace
      return Math.max(startLine + 1, i + 1);
    }
    return i + 1; // 1-indexed
  }
  return startLine + 1;
}

function findUnusedParameters(code: string): Array<{ name: string; line: number }> {
  const unused: Array<{ name: string; line: number }> = [];
  const lines = code.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Match function parameters
    const funcMatch = line.match(/function\s+\w+\s*\(([^)]+)\)/);
    if (funcMatch) {
      const params = funcMatch[1].split(',').map(p => p.trim().split(/\s+/)[0]);
      const funcBody = extractFunctionBody(lines, i);
      
      for (const param of params) {
        if (param && !funcBody.includes(param)) {
          unused.push({ name: param, line: i + 1 });
        }
      }
    }
  }
  
  return unused;
}

function findShadowedVariables(code: string): Array<{ name: string; line: number }> {
  // Simplified shadowing detection
  const shadowed: Array<{ name: string; line: number }> = [];
  const lines = code.split('\n');
  const outerVars = new Set<string>();
  
  // First pass: collect outer scope variables
  for (const line of lines) {
    const varMatch = line.match(/(?:let|const|var)\s+(\w+)/);
    if (varMatch && !line.includes('{')) {
      outerVars.add(varMatch[1]);
    }
  }
  
  // Second pass: find redeclarations in inner scopes
  let inFunction = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    if (line.includes('function') || line.includes('=>')) {
      inFunction = true;
    }
    
    if (inFunction) {
      const varMatch = line.match(/(?:let|const|var)\s+(\w+)/);
      if (varMatch && outerVars.has(varMatch[1])) {
        shadowed.push({ name: varMatch[1], line: i + 1 });
      }
    }
    
    if (line.includes('}') && inFunction) {
      inFunction = false;
    }
  }
  
  return shadowed;
}

function findUnreachableCode(lines: string[]): number[] {
  const unreachable: number[] = [];
  
  for (let i = 0; i < lines.length - 1; i++) {
    const line = lines[i].trim();
    const nextLine = lines[i + 1].trim();
    
    // Code after return (not in same line)
    if (line.match(/^return\b/) && nextLine && !nextLine.startsWith('}')) {
      unreachable.push(i + 2); // +2 because lines are 1-indexed
    }
  }
  
  return unreachable;
}

function extractFunctionBody(lines: string[], startLine: number): string {
  let braceCount = 0;
  let body = '';
  let started = false;
  
  for (let i = startLine; i < lines.length; i++) {
    const line = lines[i];
    
    for (const char of line) {
      if (char === '{') {
        braceCount++;
        started = true;
      }
      if (char === '}') braceCount--;
    }
    
    if (started) {
      body += line + '\n';
    }
    
    if (started && braceCount === 0) {
      break;
    }
  }
  
  return body;
}

function extractArrowFunctionBody(lines: string[], startLine: number): string {
  const line = lines[startLine];
  
  // Single expression arrow function
  if (!line.includes('{')) {
    return line;
  }
  
  // Block body arrow function
  return extractFunctionBody(lines, startLine);
}

