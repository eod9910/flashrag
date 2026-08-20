/**
 * Executable checks for LaTeX to plain-text conversion.
 *
 * Everything here is a case the benchmark actually scored as a miss, or a case
 * that must keep working while those misses are fixed. The second group is the
 * point of the file: the spacing rules are the risky part, because a rule that
 * joins `d x` into `dx` will just as happily ruin `sin x`.
 *
 *   node server/services/__checks__/latex-to-plain-text-check.js
 */

const { latexToPlainText } = require('../latexToPlainText');

let failures = 0;

const check = (input, expected) => {
  const actual = latexToPlainText(input);
  const ok = actual === expected;
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${JSON.stringify(input)}`);
  if (!ok) console.log(`        expected ${JSON.stringify(expected)}\n        actual   ${JSON.stringify(actual)}`);
};

console.log('--- a compound numerator keeps its brackets ---');
// (3½ + 1½)/4 is 1¼. The numerator converts to (3+1/2)+(1+1/2), which opens
// with a bracket and closes with one, and was taken for a single wrapped group
// and left bare - giving 3½ + 1½/4, and the answer 3.875.
check('\\frac{3 \\frac{1}{2} + 1 \\frac{1}{2}}{4}', '((3+1/2)+(1+1/2))/4');
check('\\frac{(a+b)+(c+d)}{2}', '((a+b)+(c+d))/2');
check('\\frac{(a+b)(c+d)}{2}', '((a+b)(c+d))/2');
check('x^{(a+b)+(c+d)}', 'x^((a+b)+(c+d))');

console.log('\n--- but one that is genuinely wrapped is not bracketed twice ---');
check('\\frac{(a+b)}{2}', '(a+b)/2');
check('\\frac{((a+b))}{2}', '((a+b))/2');
check('\\frac{a+b}{2}', '(a+b)/2');
check('\\frac{1}{2}', '1/2');
check('\\frac{-5}{2}', '-5/2');

console.log('\n--- spaced output from a CROHME-trained model ---');
// The model spaces every token. These are the readings the benchmark scored as
// misses even though the symbols were all read correctly.
check('\\int f(x) d x', '∫f(x)dx');
check('\\int f ( x ) d x', '∫f(x)dx');
check('n x^{n-1}', 'nx^(n-1)');
check('\\frac{d y}{d x}', 'dy/dx');
check('\\int x^{2} d x', '∫x^2dx');

console.log('\n--- function names must not be glued to their argument ---');
// A single letter runs into what follows it; a named function does not. Get
// this wrong and `sin x` becomes `sinx`, which evaluates to nothing.
check('\\sin x', 'sin x');
check('\\cos 2x', 'cos 2x');
check('\\log x', 'log x');
check('\\lim_{\\Delta x \\to 0}', 'lim Δx→0');
check('\\tan x^{2}', 'tan x^2');

console.log('\n--- readings that were already correct ---');
check('x^{2}+C', 'x^2+C');
check('\\frac{1}{2}', '1/2');
check('\\frac{x+1}{2}', '(x+1)/2');
check('\\sqrt{x}', 'sqrt(x)');
check('5 8', '58');
check('1 0 0 . 5', '100.5');
check('2 x', '2x');
check('y = 2 x + 1', 'y=2x+1');
check('\\bar{73}', '73');

console.log('\n--- a whole number against a fraction is a mixed number ---');
// 1½ + 1½ was evaluated as 11, because each half became the string 11/2 and
// read as eleven halves. The brackets matter as much as the plus: without them
// the addition is broken up by whatever surrounds the number.
check('1\\frac{1}{2}', '(1+1/2)');
check('1 \\frac{1}{2}', '(1+1/2)');
check('2\\frac{3}{4}', '(2+3/4)');
check('1\\frac{1}{2}+1\\frac{1}{2}', '(1+1/2)+(1+1/2)');
// The brackets are what keep this worth 3 rather than 2.5.
check('2 \\times 1\\frac{1}{2}', '2×(1+1/2)');
check('10\\frac{2}{5}', '(10+2/5)');

console.log('\n--- a column read as a matrix must not weld its rows together ---');
// 1½ over 1½ with a rule under it came back as \begin{matrix}, and the wrapper
// fell through as the words "begin matrix". Worse, the row break became a
// space, which the digit-closing rule then swallowed: the 2 ending one row and
// the 1 starting the next arrived as the number 21.
check('\\begin{matrix} 48 \\\\ 25 \\end{matrix}', '48 ; 25');
check('\\begin{matrix} 1 \\\\ 2 \\end{matrix}', '1 ; 2');
check('\\begin{pmatrix} x \\\\ y \\end{pmatrix}', 'x ; y');
check('\\begin{array}{c} 7 \\\\ 5 \\end{array}', '7 ; 5');
check('\\begin{matrix} 1^{1}/2 \\\\ 1^{1}/2 \\end{matrix}', '1^1/2 ; 1^1/2');

console.log('\n--- but only a bare whole number counts ---');
// Every digit here belongs to something else. Treating any of them as the whole
// part of a mixed number would quietly change the value.
check('\\frac{11}{2}', '11/2');
check('\\frac{1}{2}\\frac{1}{3}', '1/21/3');
check('x^{2}\\frac{1}{2}', 'x^21/2');
check('x_{1}\\frac{1}{2}', 'x_11/2');
check('1.5\\frac{1}{2}', '1.51/2');

console.log('\n--- stray marks must not become words ---');
// A mark beside a written y was read as \vdots, and the word "vdots" made the
// answer unevaluable. The horizontal ellipses are real punctuation and stay.
check('\\vdots y', 'y');
check('\\ldots', '...');
check('\\cdots', '...');

console.log(`\n${failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`}`);
process.exit(failures === 0 ? 0 : 1);
