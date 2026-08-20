/**
 * Executable checks for joining the rows of a written column.
 *
 * The stakes here are one-sided. A column that fails to join gets questioned;
 * a column that joins wrongly is answered with a number that looks just as
 * confident as a right one, and nothing downstream can tell the difference.
 * So the cases that must refuse matter more than the cases that must join.
 *
 *   cd backend && npm run check:column
 */

const { joinColumnRows, repairMixedNumbers } = require('../columnReading');
const { latexToPlainText } = require('../latexToPlainText');

let failures = 0;

const check = (label, actual, expected) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) console.log(`        expected ${JSON.stringify(expected)}\n        actual   ${JSON.stringify(actual)}`);
};

console.log('--- the operator rides along with its row ---');
check('a column addition', joinColumnRows(['48', '+25']), '48+25');
check('a column subtraction', joinColumnRows(['62', '-27']), '62-27');
check('three addends', joinColumnRows(['12', '+27', '+39']), '12+27+39');
check('multiplication', joinColumnRows(['24', '×3']), '24×3');
check('spacing around the sign is not load-bearing', joinColumnRows([' 48 ', ' + 25 ']), '48+ 25');

console.log('\n--- and refuses when the operation is not on the page ---');
// This is the whole point. 48 over 25 under a bare rule could be a sum or a
// difference, and joining them regardless gives 4825.
check('no operator anywhere', joinColumnRows(['48', '25']), null);
check('an operator on only one of three rows', joinColumnRows(['12', '+27', '39']), null);
check('an operator on the first row only', joinColumnRows(['+48', '25']), null);
check('a single row is not a column', joinColumnRows(['48']), null);
check('nothing at all', joinColumnRows([]), null);
check('rows that read as nothing', joinColumnRows(['', '  ']), null);
check('one row readable, one blank', joinColumnRows(['48', '']), null);

console.log('\n--- a mixed number misread as a power is put back ---');
// 1½ written with a raised numerator and a slash comes back as 1^1/2, which
// evaluates to 0.5. Joined as read, 1½ + 1½ answered 1 instead of 3.
check('the bare form', repairMixedNumbers('1^1/2'), '(1+1/2)');
check('the bracketed form', repairMixedNumbers('1^(1/2)'), '(1+1/2)');
check('other whole numbers', repairMixedNumbers('2^3/4'), '(2+3/4)');
check('with an operator attached', repairMixedNumbers('+1^1/2'), '+(1+1/2)');
check('twice in one row', repairMixedNumbers('1^1/2+2^1/4'), '(1+1/2)+(2+1/4)');
check('and the column joins to the right sum', joinColumnRows(['1^1/2', '+1^1/2']), '(1+1/2)+(1+1/2)');

console.log('\n--- but a genuine power is left alone ---');
check('a letter base is algebra, not arithmetic', repairMixedNumbers('x^2/3'), 'x^2/3');
check('a power with nothing dividing it', repairMixedNumbers('2^3'), '2^3');
check('a power divided by a letter', repairMixedNumbers('2^3/x'), '2^3/x');
check('a fraction with no power', repairMixedNumbers('1/2'), '1/2');
check('a plain whole number', repairMixedNumbers('73'), '73');
check('an empty read', repairMixedNumbers(''), '');

console.log('\n--- a row of a column keeps its mixed numbers whole ---');
// The model writes a mixed number out in plain digits when it reads one row on
// its own: `3 1 / 2`. The rule that rejoins a spaced `5 8` into 58 was welding
// the whole part onto the numerator, so three and a half arrived as thirty-one
// halves - and the column, once an operator was written, would have been
// answered with it.
const asRow = (latex) => latexToPlainText(latex, { mixedNumbers: true });

check('spaced around the slash', asRow('3 1 / 2'), '(3+1/2)');
check('tight against the slash', asRow('3 1/2'), '(3+1/2)');
check('with an operator in front', asRow('+ 1 1 / 2'), '+(1+1/2)');
check('a two-digit whole part', asRow('12 3 / 4'), '(12+3/4)');
check('a fraction with no whole part', asRow('1 / 2'), '1/2');
check('an ordinary spaced number is still rejoined', asRow('5 8'), '58');
check('and a spaced decimal still is', asRow('1 0 0 . 5'), '100.5');

console.log('\n--- and an inline read is unchanged, where 3 1 is the number 31 ---');
check('spaced digits inline', latexToPlainText('3 1 / 2'), '31/2');
check('a plain spaced number inline', latexToPlainText('5 8'), '58');

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}\n`);
process.exit(failures === 0 ? 0 : 1);
