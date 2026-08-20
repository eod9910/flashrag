/**
 * Math Expression Evaluator Service
 * Parses and evaluates mathematical expressions safely
 * Supports: arithmetic, functions, exponents, and variables
 */

// Known variables with their values (for evaluation)
let variableContext = {};

/**
 * Set variable values for evaluation
 * @param {Object} vars - Object mapping variable names to values
 */
function setVariables(vars) {
  variableContext = { ...vars };
}

/**
 * Clear all variable values
 */
function clearVariables() {
  variableContext = {};
}

function repairRepeatedDanglingDecimal(expr) {
  let repaired = expr.replace(
    /(^|[+\-*/=(])\s*(\d+)\.\s*([+\-*/=])\s*(\d+)\.(\d+)/g,
    (match, prefix, leftWhole, operator, rightWhole, rightDecimal) => {
      if (leftWhole !== rightWhole) return match;
      return `${prefix}${leftWhole}.${rightDecimal}${operator}${rightWhole}.${rightDecimal}`;
    }
  );

  repaired = repaired.replace(
    /(\d+)\.(\d+)\s*([+\-*/=])\s*(\d+)\.(?=\s*($|[+\-*/=)]))/g,
    (match, leftWhole, leftDecimal, operator, rightWhole, suffix) => {
      if (leftWhole !== rightWhole) return match;
      return `${leftWhole}.${leftDecimal}${operator}${rightWhole}.${leftDecimal}${suffix || ''}`;
    }
  );

  return repaired;
}

function hasDanglingDecimal(expr) {
  return /(^|[^0-9])\d+\.(?=\s*($|[+\-*/=)]))/.test(expr);
}

/**
 * Tokenize a math expression string
 * @param {string} expr - The expression to tokenize
 * @returns {Array} Array of tokens
 */
function tokenize(expr) {
  const tokens = [];
  let i = 0;
  
  while (i < expr.length) {
    const char = expr[i];
    
    // Skip whitespace
    if (/\s/.test(char)) {
      i++;
      continue;
    }
    
    // Numbers (including decimals)
    if (/[0-9.]/.test(char)) {
      let num = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        num += expr[i];
        i++;
      }
      tokens.push({ type: 'NUMBER', value: parseFloat(num) });
      continue;
    }
    
    // Identifiers: functions and variables
    if (/[a-zA-Z]/.test(char)) {
      let identifier = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
        identifier += expr[i].toLowerCase();
        i++;
      }
      
      // Map common function names
      const funcMap = {
        'sqrt': 'sqrt',
        'root': 'sqrt',
        'sq': 'sqrt',
        'sin': 'sin',
        'cos': 'cos',
        'tan': 'tan',
        'asin': 'asin',
        'acos': 'acos',
        'atan': 'atan',
        'log': 'log',
        'ln': 'ln',
        'abs': 'abs',
        'floor': 'floor',
        'ceil': 'ceil',
        'round': 'round'
      };
      
      // Constants
      const constants = {
        'pi': Math.PI,
        'e': Math.E
      };
      
      // Single-letter variables (common in math)
      const singleLetterVars = ['x', 'y', 'z', 'n', 'a', 'b', 'c', 't', 'r', 's', 'u', 'v', 'w'];
      
      if (funcMap[identifier]) {
        tokens.push({ type: 'FUNCTION', value: funcMap[identifier] });
      } else if (constants[identifier]) {
        tokens.push({ type: 'NUMBER', value: constants[identifier] });
      } else if (singleLetterVars.includes(identifier) || identifier.length === 1) {
        // Single letter variable
        tokens.push({ type: 'VARIABLE', value: identifier });
      } else if (identifier.match(/^[a-z]_?\d*$/)) {
        // Variable with subscript like x1, x_2
        tokens.push({ type: 'VARIABLE', value: identifier });
      } else {
        // Unknown identifier - treat as variable
        tokens.push({ type: 'VARIABLE', value: identifier });
      }
      continue;
    }
    
    // Operators
    if ('+-*/^='.includes(char)) {
      tokens.push({ type: 'OPERATOR', value: char });
      i++;
      continue;
    }
    
    // Parentheses
    if ('()'.includes(char)) {
      tokens.push({ type: char === '(' ? 'LPAREN' : 'RPAREN', value: char });
      i++;
      continue;
    }
    
    // Handle × and ÷ symbols
    if (char === '×') {
      tokens.push({ type: 'OPERATOR', value: '*' });
      i++;
      continue;
    }
    if (char === '÷') {
      tokens.push({ type: 'OPERATOR', value: '/' });
      i++;
      continue;
    }
    
    // Handle √ symbol (square root)
    if (char === '√') {
      tokens.push({ type: 'FUNCTION', value: 'sqrt' });
      i++;
      continue;
    }
    
    // Skip unknown characters
    i++;
  }
  
  // Post-process: insert implicit multiplication
  // e.g., "2(3+4)" becomes "2 * (3+4)", "3pi" becomes "3 * pi", "2x" becomes "2 * x"
  const processed = [];
  for (let j = 0; j < tokens.length; j++) {
    const curr = tokens[j];
    const prev = processed[processed.length - 1];
    
    // Insert * between various combinations that imply multiplication
    if (prev) {
      const needsMultiply = 
        // NUMBER followed by LPAREN, FUNCTION, or VARIABLE
        (prev.type === 'NUMBER' && curr.type === 'LPAREN') ||
        (prev.type === 'NUMBER' && curr.type === 'FUNCTION') ||
        (prev.type === 'NUMBER' && curr.type === 'VARIABLE') ||
        // RPAREN followed by LPAREN, NUMBER, FUNCTION, or VARIABLE
        (prev.type === 'RPAREN' && curr.type === 'LPAREN') ||
        (prev.type === 'RPAREN' && curr.type === 'NUMBER') ||
        (prev.type === 'RPAREN' && curr.type === 'FUNCTION') ||
        (prev.type === 'RPAREN' && curr.type === 'VARIABLE') ||
        // VARIABLE followed by LPAREN, NUMBER, or another VARIABLE
        (prev.type === 'VARIABLE' && curr.type === 'LPAREN') ||
        (prev.type === 'VARIABLE' && curr.type === 'NUMBER') ||
        (prev.type === 'VARIABLE' && curr.type === 'VARIABLE') ||
        (prev.type === 'VARIABLE' && curr.type === 'FUNCTION');
      
      if (needsMultiply) {
        processed.push({ type: 'OPERATOR', value: '*' });
      }
    }
    processed.push(curr);
  }
  
  return processed;
}

/**
 * Parse tokens into an AST using recursive descent
 * Grammar:
 *   expr   → term (('+' | '-') term)*
 *   term   → factor (('*' | '/') factor)*
 *   factor → base ('^' factor)?
 *   base   → NUMBER | '(' expr ')'
 */
function parse(tokens) {
  let pos = 0;
  
  function peek() {
    return tokens[pos];
  }
  
  function consume() {
    return tokens[pos++];
  }
  
  function parseExpression() {
    let left = parseTerm();
    
    while (peek() && peek().type === 'OPERATOR' && 
           (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = { type: 'binary', operator: op, left, right };
    }
    
    return left;
  }
  
  function parseTerm() {
    let left = parseFactor();
    
    while (peek() && peek().type === 'OPERATOR' && 
           (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parseFactor();
      left = { type: 'binary', operator: op, left, right };
    }
    
    return left;
  }
  
  function parseFactor() {
    let base = parseBase();
    
    if (peek() && peek().type === 'OPERATOR' && peek().value === '^') {
      consume(); // consume '^'
      const exponent = parseFactor(); // right associative
      return { type: 'power', base, exponent };
    }
    
    return base;
  }
  
  function parseBase() {
    const token = peek();
    
    if (!token) {
      throw new Error('Unexpected end of expression');
    }
    
    if (token.type === 'NUMBER') {
      consume();
      return { type: 'number', value: token.value };
    }
    
    // Handle variables
    if (token.type === 'VARIABLE') {
      consume();
      return { type: 'variable', name: token.value };
    }
    
    // Handle functions like sqrt, sin, cos, etc.
    if (token.type === 'FUNCTION') {
      consume();
      const funcName = token.value;
      
      // Function can be followed by parentheses or directly by a number/expression
      if (peek() && peek().type === 'LPAREN') {
        consume(); // consume '('
        const arg = parseExpression();
        if (peek() && peek().type === 'RPAREN') {
          consume(); // consume ')'
        }
        return { type: 'function', name: funcName, argument: arg };
      } else {
        // sqrt16 or √16 without parentheses
        const arg = parseFactor();
        return { type: 'function', name: funcName, argument: arg };
      }
    }
    
    if (token.type === 'LPAREN') {
      consume(); // consume '('
      const expr = parseExpression();
      if (!peek() || peek().type !== 'RPAREN') {
        throw new Error('Missing closing parenthesis');
      }
      consume(); // consume ')'
      return expr;
    }
    
    // Handle negative numbers
    if (token.type === 'OPERATOR' && token.value === '-') {
      consume();
      const operand = parseFactor();
      return { type: 'binary', operator: '*', left: { type: 'number', value: -1 }, right: operand };
    }
    
    throw new Error(`Unexpected token: ${token.value}`);
  }
  
  const ast = parseExpression();
  
  // Check for equation (a = b format)
  if (peek() && peek().type === 'OPERATOR' && peek().value === '=') {
    consume();
    const right = parseExpression();
    return { type: 'equation', left: ast, right };
  }

  if (peek()) {
    throw new Error(`Unexpected token: ${peek().value}`);
  }
  
  return ast;
}

/**
 * Check if an AST contains any variables
 * @param {Object} ast - The abstract syntax tree
 * @returns {boolean}
 */
function containsVariables(ast) {
  if (!ast) return false;
  
  switch (ast.type) {
    case 'number':
      return false;
    case 'variable':
      return true;
    case 'binary':
      return containsVariables(ast.left) || containsVariables(ast.right);
    case 'power':
      return containsVariables(ast.base) || containsVariables(ast.exponent);
    case 'function':
      return containsVariables(ast.argument);
    case 'equation':
      return containsVariables(ast.left) || containsVariables(ast.right);
    default:
      return false;
  }
}

/**
 * Extract all variable names from an AST
 * @param {Object} ast - The abstract syntax tree
 * @returns {Set} Set of variable names
 */
function extractVariables(ast) {
  const vars = new Set();
  
  function extract(node) {
    if (!node) return;
    
    switch (node.type) {
      case 'variable':
        vars.add(node.name);
        break;
      case 'binary':
        extract(node.left);
        extract(node.right);
        break;
      case 'power':
        extract(node.base);
        extract(node.exponent);
        break;
      case 'function':
        extract(node.argument);
        break;
      case 'equation':
        extract(node.left);
        extract(node.right);
        break;
    }
  }
  
  extract(ast);
  return vars;
}

/**
 * Evaluate an AST
 * @param {Object} ast - The abstract syntax tree
 * @param {Object} variables - Optional variable values
 * @returns {number|Object} The result (number or symbolic info)
 */
function evaluate(ast, variables = null) {
  const vars = variables || variableContext;
  
  if (!ast) {
    throw new Error('Empty expression');
  }
  
  switch (ast.type) {
    case 'number':
      return ast.value;
    
    case 'variable': {
      const name = ast.name;
      if (vars[name] !== undefined) {
        return vars[name];
      }
      // Variable without value - return symbolic representation
      throw new Error(`Variable '${name}' has no value assigned`);
    }
      
    case 'binary': {
      const left = evaluate(ast.left, vars);
      const right = evaluate(ast.right, vars);
      
      switch (ast.operator) {
        case '+': return left + right;
        case '-': return left - right;
        case '*': return left * right;
        case '/': 
          if (right === 0) throw new Error('Division by zero');
          return left / right;
        default:
          throw new Error(`Unknown operator: ${ast.operator}`);
      }
    }
    
    case 'power': {
      const base = evaluate(ast.base, vars);
      const exponent = evaluate(ast.exponent, vars);
      return Math.pow(base, exponent);
    }
    
    case 'function': {
      const arg = evaluate(ast.argument, vars);
      
      switch (ast.name) {
        case 'sqrt':
          if (arg < 0) throw new Error('Cannot take square root of negative number');
          return Math.sqrt(arg);
        case 'sin':
          return Math.sin(arg);
        case 'cos':
          return Math.cos(arg);
        case 'tan':
          return Math.tan(arg);
        case 'asin':
          return Math.asin(arg);
        case 'acos':
          return Math.acos(arg);
        case 'atan':
          return Math.atan(arg);
        case 'log':
          if (arg <= 0) throw new Error('Logarithm of non-positive number');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new Error('Logarithm of non-positive number');
          return Math.log(arg);
        case 'abs':
          return Math.abs(arg);
        case 'floor':
          return Math.floor(arg);
        case 'ceil':
          return Math.ceil(arg);
        case 'round':
          return Math.round(arg);
        default:
          throw new Error(`Unknown function: ${ast.name}`);
      }
    }
    
    case 'equation': {
      // For equations, evaluate both sides and check equality
      const left = evaluate(ast.left, vars);
      const right = evaluate(ast.right, vars);
      return {
        leftValue: left,
        rightValue: right,
        isEqual: Math.abs(left - right) < 0.0001
      };
    }
    
    default:
      throw new Error(`Unknown AST node type: ${ast.type}`);
  }
}

/**
 * Format AST to LaTeX string
 * @param {Object} ast - The abstract syntax tree
 * @returns {string} LaTeX representation
 */
function toLatex(ast) {
  if (!ast) return '';
  
  switch (ast.type) {
    case 'number':
      return String(ast.value);
    
    case 'variable':
      return ast.name;
      
    case 'binary': {
      const left = toLatex(ast.left);
      const right = toLatex(ast.right);
      
      if (ast.operator === '/') {
        return `\\frac{${left}}{${right}}`;
      }
      
      // For multiplication with variables, use implicit multiplication (no symbol)
      if (ast.operator === '*') {
        // Check if either side is a variable
        const leftIsNum = ast.left.type === 'number';
        const rightIsVar = ast.right.type === 'variable';
        
        if (leftIsNum && rightIsVar) {
          // 2*x becomes 2x
          return `${left}${right}`;
        }
        return `${left} \\times ${right}`;
      }
      
      return `${left} ${ast.operator} ${right}`;
    }
    
    case 'power': {
      const base = toLatex(ast.base);
      const exp = toLatex(ast.exponent);
      return `${base}^{${exp}}`;
    }
    
    case 'function': {
      const arg = toLatex(ast.argument);
      switch (ast.name) {
        case 'sqrt':
          return `\\sqrt{${arg}}`;
        case 'sin':
          return `\\sin(${arg})`;
        case 'cos':
          return `\\cos(${arg})`;
        case 'tan':
          return `\\tan(${arg})`;
        case 'asin':
          return `\\arcsin(${arg})`;
        case 'acos':
          return `\\arccos(${arg})`;
        case 'atan':
          return `\\arctan(${arg})`;
        case 'log':
          return `\\log(${arg})`;
        case 'ln':
          return `\\ln(${arg})`;
        case 'abs':
          return `|${arg}|`;
        case 'floor':
          return `\\lfloor ${arg} \\rfloor`;
        case 'ceil':
          return `\\lceil ${arg} \\rceil`;
        default:
          return `${ast.name}(${arg})`;
      }
    }
    
    case 'equation': {
      return `${toLatex(ast.left)} = ${toLatex(ast.right)}`;
    }
    
    default:
      return '';
  }
}

/**
 * Main function: parse and evaluate a math expression
 * @param {string} expression - The expression string
 * @param {Object} variables - Optional variable values (e.g., { x: 5 })
 * @returns {Object} Result with value, latex, and steps
 */
function evaluateExpression(expression, variables = null) {
  try {
    // Clean up the expression
    let cleaned = expression
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/\s+/g, ' ')
      .trim();

    // Handwriting recognizers commonly emit multiplication as x/X or the real
    // times symbol. Keep algebraic x as a variable, but treat x between numeric
    // operands as multiplication.
    cleaned = cleaned
      .replace(/\u221a\s*([0-9.]+)/g, 'sqrt($1)')
      .replace(/(\d)\s*[\.,\u00b7\u2022]\s*(\d)/g, '$1.$2')
      .replace(/[\u00d7]/g, '*')
      .replace(/[\u00f7]/g, '/')
      .replace(/[\u221a]/g, 'sqrt')
      .replace(/([0-9.)])\s*[xX]\s*(?=[0-9.(])/g, '$1*');

    cleaned = repairRepeatedDanglingDecimal(cleaned);

    if (hasDanglingDecimal(cleaned)) {
      return {
        success: false,
        expression: cleaned,
        error: 'Incomplete decimal recognized'
      };
    }
    
    // Tokenize
    const tokens = tokenize(cleaned);
    
    if (tokens.length === 0) {
      return {
        success: false,
        error: 'No valid expression found'
      };
    }
    
    // Parse
    const ast = parse(tokens);
    
    // Generate LaTeX
    const latex = toLatex(ast);
    
    // Check if expression contains variables
    const hasVars = containsVariables(ast);
    const varNames = extractVariables(ast);
    
    // If expression has variables but no values provided, return symbolic result
    if (hasVars && (!variables || varNames.size > Object.keys(variables || {}).length)) {
      // Check which variables are missing values
      const missingVars = [...varNames].filter(v => !variables || variables[v] === undefined);
      
      if (missingVars.length > 0) {
        return {
          success: true,
          expression: cleaned,
          latex,
          result: cleaned, // Return the expression itself as the result
          isSymbolic: true,
          variables: [...varNames],
          missingVariables: missingVars,
          message: `Expression contains variable${missingVars.length > 1 ? 's' : ''}: ${missingVars.join(', ')}`
        };
      }
    }
    
    // Evaluate
    const result = evaluate(ast, variables);
    
    // Handle equation vs expression
    if (typeof result === 'object' && result.isEqual !== undefined) {
      return {
        success: true,
        expression: cleaned,
        latex,
        leftValue: result.leftValue,
        rightValue: result.rightValue,
        isEqual: result.isEqual,
        result: result.isEqual ? 'True' : 'False'
      };
    }
    
    return {
      success: true,
      expression: cleaned,
      latex,
      result: result,
      isSymbolic: false
    };
    
  } catch (error) {
    return {
      success: false,
      expression,
      error: error.message
    };
  }
}

module.exports = {
  evaluateExpression,
  tokenize,
  parse,
  evaluate,
  toLatex,
  setVariables,
  clearVariables,
  containsVariables,
  extractVariables
};
