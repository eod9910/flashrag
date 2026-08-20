/**
 * Executable checks for judging a Docling conversion.
 *
 * The numbers used here are measured, not invented. Every "real document" case
 * is a conversion that actually happened in this repo, and the failing case is
 * a real memory-starved run of the same book that produced a real one. That
 * matters because the guard's only job is to separate those two populations,
 * and a threshold tested against made-up numbers would prove nothing about
 * whether it does.
 *
 * The asymmetry to keep in mind: rejecting a good document is an annoyance the
 * user sees immediately, while accepting a broken one is silent and surfaces
 * much later as bad flashcards. But a guard that fires on real documents would
 * be turned off, so the sparse genuine cases matter as much as the broken one.
 *
 *   cd backend && npm run check:extraction
 */

const { assessExtraction, MIN_CHARS_PER_PAGE } = require('../extractionQuality');

let failures = 0;

const check = (label, actual, expected) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) console.log(`        expected ${JSON.stringify(expected)}\n        actual   ${JSON.stringify(actual)}`);
};

/** Stands in for a conversion of a given size, since only the length is read. */
const conversion = (chars, pages) => ({
  markdown: 'x'.repeat(chars),
  metadata: { num_pages: pages }
});

const accepts = (args) => assessExtraction(args).ok;

console.log('--- documents that really converted are accepted ---');
// Machiavelli, The Prince: 291,906 characters over 188 pages.
check('a dense book', accepts(conversion(291906, 188)), true);
// Spanish Irregular Verbs: 173,704 over 142.
check('a reference book', accepts(conversion(173704, 142)), true);
// Algebra-1 formulas: 5,309 over 10. The sparsest real document here, and the
// one that decides how low the threshold may go - it is mostly equations.
check('a sparse formula sheet', accepts(conversion(5309, 10)), true);

console.log('\n--- the failure this guard exists for is rejected ---');
// The same 188-page book during a run where page preprocessing ran out of
// memory. Docling reported success and returned this.
check('a memory-starved run of a real book', accepts(conversion(1535, 188)), false);
check('the same failure on a short document', accepts(conversion(30, 10)), false);
check('nothing extracted at all', accepts({ markdown: '', metadata: { num_pages: 188 } }), false);
check('whitespace only', accepts({ markdown: '   \n\n  ', metadata: { num_pages: 12 } }), false);

console.log('\n--- the reason says what to do about it ---');
const verdict = assessExtraction(conversion(1535, 188));
check('a rejection carries a reason', typeof verdict.reason === 'string' && verdict.reason.length > 0, true);
check('the reason names the likely cause', /memory/i.test(verdict.reason), true);
check('the measurement is reported', Math.round(verdict.charsPerPage * 10) / 10, 8.2);
check('an acceptance carries no reason', assessExtraction(conversion(291906, 188)).reason, null);

console.log('\n--- missing information is not treated as failure ---');
// Rejecting a document because Docling omitted a page count would be refusing
// it for a missing field rather than for being bad.
check('no page count, plenty of text', accepts({ markdown: 'y'.repeat(50000), metadata: {} }), true);
check('no metadata at all', accepts({ markdown: 'y'.repeat(50000) }), true);
check('no page count and almost no text is still rejected', accepts({ markdown: 'tiny', metadata: {} }), false);
check('nothing passed at all', accepts({}), false);
check('markdown that is not a string', accepts({ markdown: null, metadata: { num_pages: 5 } }), false);

console.log('\n--- the threshold sits between the two populations ---');
// Both directions matter: a threshold above the sparsest real document would
// reject good work, and one at the broken level would admit it.
check('below the line is rejected', accepts(conversion((MIN_CHARS_PER_PAGE - 10) * 100, 100)), false);
check('above the line is accepted', accepts(conversion((MIN_CHARS_PER_PAGE + 10) * 100, 100)), true);
check(
  'the sparsest real document clears it with room to spare',
  5309 / 10 > MIN_CHARS_PER_PAGE * 5,
  true
);
check('the broken run misses it by an order of magnitude', 1535 / 188 < MIN_CHARS_PER_PAGE / 5, true);

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
