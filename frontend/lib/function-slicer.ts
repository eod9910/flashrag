/**
 * Function Slicer
 * Extracts relevant function slice from code for cost optimization
 * Part of AI Tutor Monaco Implementation
 */

/**
 * Attempt to extract the active function slice from code
 * Falls back to full code if extraction fails
 */
export function extractFunctionSlice(
  code: string,
  cursorLine: number,
  maxLines: number = 500
): { slice: string; isFull: boolean } {
  // If code is small enough, return it all
  const lines = code.split('\n');
  if (lines.length <= maxLines) {
    return { slice: code, isFull: true };
  }

  // Try to find function containing cursor
  const functionSlice = findFunctionAtLine(code, cursorLine);
  
  if (functionSlice) {
    return { slice: functionSlice, isFull: false };
  }

  // Fallback: return full code
  return { slice: code, isFull: true };
}

/**
 * Simple heuristic to find function containing the given line
 */
function findFunctionAtLine(code: string, targetLine: number): string | null {
  const lines = code.split('\n');
  
  // Look for function declarations or expressions
  const functionPatterns = [
    /^(export\s+)?function\s+\w+/,  // function declaration
    /^(export\s+)?const\s+\w+\s*=\s*(\([^)]*\)|[^=]+)\s*=>/,  // arrow function
    /^(export\s+)?async\s+function\s+\w+/,  // async function
  ];

  let functionStart = -1;
  let functionEnd = -1;
  let braceCount = 0;
  let inFunction = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Check if this line starts a function
    if (!inFunction && functionPatterns.some(pattern => pattern.test(line))) {
      if (i <= targetLine) {
        functionStart = i;
        inFunction = true;
        braceCount = 0;
      }
    }

    // Count braces to find function end
    if (inFunction) {
      for (const char of line) {
        if (char === '{') braceCount++;
        if (char === '}') braceCount--;
      }

      // Function ended
      if (braceCount === 0 && line.includes('}')) {
        functionEnd = i;
        
        // Check if target line is within this function
        if (targetLine >= functionStart && targetLine <= functionEnd) {
          return lines.slice(functionStart, functionEnd + 1).join('\n');
        }
        
        // Reset for next function
        inFunction = false;
        functionStart = -1;
      }
    }
  }

  return null;
}

/**
 * Strip comments marked as PRIVATE from code
 */
export function stripPrivateComments(code: string): string {
  const lines = code.split('\n');
  return lines
    .filter(line => !line.trim().startsWith('// PRIVATE:'))
    .join('\n');
}

/**
 * Extract named exports from code
 */
export function extractExportNames(code: string): string[] {
  const exports: string[] = [];
  
  // Match: export function name
  const functionExports = code.matchAll(/export\s+(?:async\s+)?function\s+(\w+)/g);
  for (const match of functionExports) {
    exports.push(match[1]);
  }
  
  // Match: export const name
  const constExports = code.matchAll(/export\s+const\s+(\w+)/g);
  for (const match of constExports) {
    exports.push(match[1]);
  }
  
  // Match: export { name1, name2 }
  const namedExports = code.matchAll(/export\s*\{\s*([^}]+)\s*\}/g);
  for (const match of namedExports) {
    const names = match[1].split(',').map(n => n.trim().split(/\s+as\s+/)[0]);
    exports.push(...names);
  }
  
  return [...new Set(exports)]; // Remove duplicates
}

