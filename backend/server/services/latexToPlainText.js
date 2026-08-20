/**
 * LaTeX to plain-text expression conversion.
 *
 * Handwriting models trained on CROHME emit spaced LaTeX (`\frac { d y } { d x }`,
 * `x ^ { 3 }`), but the rest of this app speaks the flat convention used by the
 * calculator and the benchmark labels: `dy/dx`, `x^3`, `sqrt(x)`, `nx^(n-1)`.
 * This translates between the two.
 *
 * The one rule worth stating explicitly, because it is the difference between a
 * correct read and a scored miss: a numerator, denominator, exponent or
 * subscript is parenthesised only when it contains an operator. `dy/dx` and
 * `x^3` stay bare; `(x+1)/2` and `x^(n-1)` do not.
 */

/**
 * Commands that map to a single character. Anything not listed falls through as
 * its own name, so `\sin` becomes `sin` without needing an entry.
 */
const SYMBOLS = new Map(Object.entries({
  // Greek, lower case
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε',
  zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ',
  nu: 'ν', xi: 'ξ', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ',
  varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  // Greek, upper case
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
  Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  pi: 'π',
  // Operators and relations
  times: '×', cdot: '×', ast: '*', div: '÷', pm: '±', mp: '∓',
  leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠',
  approx: '≈', equiv: '≡', propto: '∝', sim: '~',
  // Arrows and calculus
  to: '→', rightarrow: '→', longrightarrow: '→', Rightarrow: '⇒',
  infty: '∞', partial: '∂', nabla: '∇',
  int: '∫', iint: '∬', oint: '∮', sum: 'Σ', prod: 'Π',
  // Sets and logic
  in: '∈', notin: '∉', subset: '⊂', cup: '∪', cap: '∩',
  forall: '∀', exists: '∃', emptyset: '∅',
  // Punctuation and escapes
  ldots: '...', dots: '...', cdots: '...', prime: "'",
  '%': '%', '&': '&', '#': '#', _: '_', '{': '{', '}': '}', $: '$',
}));

/** Commands that are pure presentation and carry no meaning for us. */
const DROPPED_COMMANDS = new Set([
  'left', 'right', 'big', 'Big', 'bigg', 'Bigg', 'bigl', 'bigr', 'Bigl', 'Bigr',
  'displaystyle', 'textstyle', 'scriptstyle', 'limits', 'nolimits',
  'mathrm', 'mathit', 'mathbf', 'mathsf', 'mathtt', 'mathcal', 'mathbb',
  'text', 'textrm', 'textbf', 'textit', 'operatorname', 'label',
  // Accents over a value. These carry meaning in written maths, but not in the
  // handwriting this reads: they are what the model emits when a line from the
  // page strays into the crop, so \bar{73} means the rule of a column sum was
  // in shot, not a mean. Dropped, they leave the number; kept, they fall
  // through as their own name and a written 73 arrives as the text "bar 73".
  'bar', 'overline', 'underline', 'widebar', 'hat', 'widehat', 'vec',
  'tilde', 'widetilde', 'dot', 'ddot', 'mathring', 'overrightarrow',
  // Ellipses that are not the horizontal one. `\ldots` and `\cdots` are real
  // punctuation and map to "...", but a stray pen mark beside a written y came
  // back as `\vdots y`, which fell through as the word "vdots" and left the
  // answer unevaluable - the same failure as "bar 73". No student's answer to
  // an exercise here is a vertical ellipsis, so the mark is dropped and the
  // letter beside it survives.
  'vdots', 'ddots', 'iddots',
]);

const FRACTION_COMMANDS = new Set(['frac', 'dfrac', 'tfrac', 'cfrac']);

/**
 * Environment wrappers, whose name is an argument rather than content.
 *
 * Working set out in a column is stacked rows with a rule, which to a model
 * trained on academic notation is a matrix, so `\begin{matrix}` arrives for a
 * column sum. Left alone it fell through as the words "begin" and "matrix",
 * which the evaluator then reported as undefined variables.
 */
const ENVIRONMENT_COMMANDS = new Set(['begin', 'end']);

/**
 * Environments that carry a column specification after their name, so
 * `\begin{array}{c}` is two arguments rather than one. Left unread, the spec
 * fell through as a stray letter c sitting in front of the sum.
 */
const ENVIRONMENTS_WITH_SPEC = new Set(['array', 'tabular', 'tabularx', 'alignat']);

/**
 * What a row break becomes.
 *
 * Not a space: the rule that closes the gaps in `5 8` cannot tell a spaced pair
 * of digits from the last digit of one row and the first of the next, so a
 * column of 48 over 25 flattened to the single number 4825. A semicolon holds
 * the rows apart and does not evaluate, so a stacked layout fails honestly
 * rather than returning arithmetic on a number nobody wrote.
 */
const ROW_SEPARATOR = ' ; ';

/**
 * A whole number sitting against a fraction, which is how a mixed number is
 * written: 1½ is one and a half. Flattened without it, the whole number runs
 * into the numerator and one and a half becomes the string `11/2` - eleven
 * halves, the same digits at four times the value, with nothing downstream able
 * to tell which was meant. Written on the scratchpad, 1½ + 1½ came back as 11.
 *
 * Only a bare whole number qualifies. The `2` ending `1/2` is a denominator and
 * the `2` ending `x^2` is an exponent, so `/`, `^` and `_` are kept out of the
 * set of characters allowed before the digits.
 */
const MIXED_NUMBER_WHOLE_PART = /(?:^|[\s+\-*×÷=<>(,])(\d+)$/;

/**
 * Reads the argument starting at `i`: a brace group, a command, or a single
 * character. Mirrors how TeX itself binds arguments, which is what lets
 * `x^2` and `x^{n-1}` both work.
 */
function readArgument(src, i) {
  while (i < src.length && /\s/.test(src[i])) i += 1;

  if (src[i] === '{') {
    let depth = 1;
    let j = i + 1;
    while (j < src.length && depth > 0) {
      if (src[j] === '{') depth += 1;
      else if (src[j] === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
      j += 1;
    }
    return { text: src.slice(i + 1, j), next: Math.min(j + 1, src.length) };
  }

  const command = /^\\[a-zA-Z]+/.exec(src.slice(i));
  if (command) return { text: command[0], next: i + command[0].length };

  return { text: src[i] || '', next: i + 1 };
}

/** Skips an optional `[...]` argument, as in `\sqrt[3]{x}`. */
function readOptional(src, i) {
  let j = i;
  while (j < src.length && /\s/.test(src[j])) j += 1;
  if (src[j] !== '[') return { text: '', next: i };
  const close = src.indexOf(']', j);
  if (close === -1) return { text: '', next: i };
  return { text: src.slice(j + 1, close), next: close + 1 };
}

const OPERATOR_PATTERN = /[+\-*/×÷=<>≤≥≠±]/;

/**
 * Parenthesises a fraction or exponent part, but only when it actually needs
 * it. Over-parenthesising turns a correct read into a mismatch just as surely
 * as misreading a symbol does.
 */
function parenthesiseIfCompound(text) {
  const trimmed = text.replace(/\s+/g, '').trim();
  if (!trimmed) return '';
  if (!OPERATOR_PATTERN.test(trimmed)) return trimmed;

  // A leading sign is not a compound expression: -5 needs no brackets.
  if (/^-?[^+\-*/×÷=<>≤≥≠±]+$/.test(trimmed)) return trimmed;

  // Already wrapped, and by a single pair spanning the whole string.
  //
  // The bracket the string opens with has to be the one it closes with. In
  // (3+1/2)+(1+1/2) it is not: that is two groups added together, and leaving
  // it bare as a numerator gives 3½ + (1½/4) instead of (3½ + 1½)/4 - which
  // answered 3.875 where the right answer was 1.25. The loop used to break out
  // on finding the first bracket closing early, but `depth` is zero at exactly
  // that moment, so the test below read the failure as a success.
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    let depth = 0;
    let wrapsWhole = true;

    for (let k = 0; k < trimmed.length; k += 1) {
      if (trimmed[k] === '(') depth += 1;
      else if (trimmed[k] === ')') depth -= 1;

      if (depth === 0 && k < trimmed.length - 1) {
        wrapsWhole = false;
        break;
      }
    }

    if (wrapsWhole && depth === 0) return trimmed;
  }

  return `(${trimmed})`;
}

function convert(src) {
  let out = '';
  let i = 0;

  while (i < src.length) {
    const ch = src[i];

    if (ch === '\\') {
      const match = /^\\([a-zA-Z]+|.)/.exec(src.slice(i));
      if (!match) {
        i += 1;
        continue;
      }
      const name = match[1];
      const afterCommand = i + match[0].length;

      if (FRACTION_COMMANDS.has(name)) {
        const numerator = readArgument(src, afterCommand);
        const denominator = readArgument(src, numerator.next);
        const fraction =
          `${parenthesiseIfCompound(convert(numerator.text))}/` +
          `${parenthesiseIfCompound(convert(denominator.text))}`;

        const head = out.replace(/\s+$/, '');
        const mixed = MIXED_NUMBER_WHOLE_PART.exec(head);

        // Bracketed, because the addition a mixed number stands for would
        // otherwise be broken up by whatever surrounds it: 2 × 1½ is 3, while
        // 2*1+1/2 is 2.5.
        out = mixed
          ? `${head.slice(0, head.length - mixed[1].length)}(${mixed[1]}+${fraction})`
          : out + fraction;

        i = denominator.next;
        continue;
      }

      if (name === 'sqrt') {
        const index = readOptional(src, afterCommand);
        const radicand = readArgument(src, index.next);
        const inner = convert(radicand.text).replace(/\s+/g, '');
        out += index.text ? `root${convert(index.text).trim()}(${inner})` : `sqrt(${inner})`;
        i = radicand.next;
        continue;
      }

      if (ENVIRONMENT_COMMANDS.has(name)) {
        const environment = readArgument(src, afterCommand);
        i = ENVIRONMENTS_WITH_SPEC.has(environment.text.trim())
          ? readArgument(src, environment.next).next
          : environment.next;
        continue;
      }

      if (DROPPED_COMMANDS.has(name)) {
        i = afterCommand;
        continue;
      }

      out += SYMBOLS.has(name) ? SYMBOLS.get(name) : name;
      i = afterCommand;
      continue;
    }

    if (ch === '^' || ch === '_') {
      const argument = readArgument(src, i + 1);
      out += ch + parenthesiseIfCompound(convert(argument.text));
      i = argument.next;
      continue;
    }

    if (ch === '{' || ch === '}') {
      i += 1;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

/**
 * A mixed number the model wrote out in plain digits: `3 1 / 2` for three and a
 * half, rather than `3\frac{1}{2}`.
 *
 * Only applied when the caller asks for it, because the reading collides with
 * the digit-joining rule below: the same `3 1` that is a whole number beside a
 * fraction here is the single number 31 in ordinary spaced output. Reading a
 * row of a written column, the mixed number is right; reading an inline
 * expression, the joined number is. There is no way to tell from the text
 * alone, so the layout has to say which.
 */
const SPACED_MIXED_NUMBER = /(?<![\w.])(\d+)\s+(\d+)\s*\/\s*(\d+)(?![\d.])/g;

/**
 * Converts a LaTeX expression to the flat plain-text form used across the app.
 * Also tolerates the wrappers a chat-tuned model tends to add: fences, `$`
 * delimiters, `\boxed{}`, and a leading sentence.
 *
 * Set `mixedNumbers` when the text is known to be a line of written arithmetic,
 * such as one row of a column. See `SPACED_MIXED_NUMBER`.
 */
function latexToPlainText(input, { mixedNumbers = false } = {}) {
  if (typeof input !== 'string' || !input.trim()) return '';

  let text = input.trim();

  text = text.replace(/```[a-zA-Z]*/g, '').replace(/```/g, '');
  // A conversational preamble, e.g. "The expression is: \frac{1}{2}".
  text = text.replace(/^[^\\$]{0,80}?\b(is|are|following|expression|latex)\b\s*:\s*/i, '');
  text = text.replace(/\\boxed\s*/g, '');
  text = text.replace(/\\\[|\\\]/g, '');
  text = text.replace(/\$\$?/g, '');
  text = text.replace(/\\[,;:!>]/g, '');
  text = text.replace(/\\(quad|qquad)\b/g, ' ');
  text = text.replace(/\\\\/g, ROW_SEPARATOR);
  // A limit's range is written inline rather than as a subscript: LaTeX says
  // `\lim_{x \to 0}`, but we and our labels say `lim x→0`.
  text = text.replace(/\\(lim|limsup|liminf|max|min|sup|inf)\s*_/g, '\\$1 ');

  const converted = convert(text).replace(/\s+/g, ' ');

  return (mixedNumbers ? converted.replace(SPACED_MIXED_NUMBER, '($1+$2/$3)') : converted)
    // CROHME-trained models space every token, so a two digit number arrives as
    // `5 8` and a decimal as `1 0 0 . 5`. Adjacent digits are never separate
    // numbers in this notation - they are the digits of one - and leaving the
    // gaps makes the answer unevaluable, which is how a correct 58 came back as
    // "undefined" and was marked wrong.
    .replace(/(\d)\s+(?=\d)/g, '$1')
    .replace(/(\d)\s*\.\s*(?=\d)/g, '$1.')
    // A number against a letter or bracket is implicit multiplication, so `2 x`
    // is one term.
    .replace(/(\d)\s+(?=[a-zA-Z(])/g, '$1')
    // A lone letter runs into whatever follows it, so `n x` is the single term
    // nx and `d x` is a differential. A named function does not: `sin x` must
    // keep its gap or it stops evaluating. The two are told apart by what comes
    // before - the `n` of `sin` has a letter to its left, a lone `n` does not -
    // which is why this looks behind rather than listing the function names.
    .replace(/(^|[^\p{L}])(\p{L})\s+(?=\p{L})/gu, '$1$2')
    // An integral or sum binds directly to what it covers: `∫ f(x)dx` is a
    // spaced rendering of ∫f(x)dx, not a product.
    .replace(/([∫∬∮∂∇Σ∏])\s+/g, '$1')
    .replace(/\s*([+\-*/^_=()×÷±≤≥≠≈≡→⇒<>])\s*/g, '$1')
    .trim();
}

module.exports = { latexToPlainText };
