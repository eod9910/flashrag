/**
 * Turning the separately-read rows of a written column back into an expression.
 *
 * A column set out on paper has no operator between its rows in the way an
 * inline expression does - the sign is written once, out to the left. Each row
 * is cropped across the full width of the working, so the sign lands inside the
 * crop of the row it belongs to and arrives attached to it: an addition reads
 * back as "48" and "+25", which concatenate into the sum directly.
 */

/** The operators a column is written with, as they arrive after conversion. */
const COLUMN_OPERATOR = /^\s*([+\-*/×÷])\s*/;

/**
 * A mixed number misread as a power: 1^1/2 for one and a half.
 *
 * Written by hand the half often has a raised numerator and a diagonal slash,
 * and a recogniser trained on academic notation reads that raised digit as an
 * exponent. The reading is not one a person would ever intend. Raising to the
 * power of one is a no-op nobody writes, and anyone wanting a half writes 1/2,
 * so a digit carrying an exponent that is immediately divided is a mixed number
 * that lost its shape on the way through.
 *
 * Only applied inside a detected column, which is why it lives here rather than
 * in the converter. A column is elementary arithmetic, where the mixed number is
 * the overwhelmingly likely reading; inline, 2^3/4 is legitimate algebra worth
 * eight quarters, and rewriting it there would break real work to fix a
 * misreading that happens somewhere else.
 */
const MIXED_NUMBER_MISREAD = /(?<![\w.])(\d+)\^\((\d+)\/(\d+)\)(?![\d.])|(?<![\w.])(\d+)\^(\d+)\/(\d+)(?![\d.])/g;

function repairMixedNumbers(text) {
  return String(text || '').replace(MIXED_NUMBER_MISREAD, (match, ...groups) => {
    const [bracketWhole, bracketNumerator, bracketDenominator, bareWhole, bareNumerator, bareDenominator] = groups;
    const whole = bracketWhole !== undefined ? bracketWhole : bareWhole;
    const numerator = bracketWhole !== undefined ? bracketNumerator : bareNumerator;
    const denominator = bracketWhole !== undefined ? bracketDenominator : bareDenominator;

    return `(${whole}+${numerator}/${denominator})`;
  });
}

/**
 * Joins the rows of a column into the expression they stand for, or null when
 * they cannot be joined.
 *
 * Null when a row after the first carries no operator. The operation is then
 * genuinely not on the page - a column of 48 over 25 under a bare rule could as
 * easily be a subtraction - and joining them anyway yields 4825, a confident
 * answer to a question nobody asked. Refusing lets the read fall through to
 * something that can be questioned instead.
 */
function joinColumnRows(rows) {
  const written = (rows || []).map((row) => repairMixedNumbers(row).trim()).filter(Boolean);
  if (written.length < 2) return null;

  const [first, ...rest] = written;
  if (!rest.every((row) => COLUMN_OPERATOR.test(row))) return null;

  return first + rest.join('');
}

module.exports = { joinColumnRows, repairMixedNumbers };
