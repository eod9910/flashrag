/**
 * Executable checks for resolving a generation scope into passages.
 *
 * The correctness that matters most is that a passage is exactly the text it
 * claims to be. Everything downstream - the citation on a card, the check that a
 * quote is real, the refusal to save an ungrounded card - is built on the
 * assumption that a unit's `text` is precisely the document between its two
 * offsets. If that slips, grounding still passes and starts certifying quotes
 * against the wrong passage, which is worse than no grounding at all.
 *
 * The last section measures the saving against a real book, because the whole
 * point of scoping is a number and a claim about cost should be checked rather
 * than asserted.
 *
 *   cd backend && npm run check:scope
 */

const fs = require('fs');
const path = require('path');

const { buildStructureIndex } = require('../documentStructure');
const { resolveScope, estimateTokens } = require('../documentScope');

let failures = 0;

const check = (label, actual, expected) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) console.log(`        expected ${JSON.stringify(expected)}\n        actual   ${JSON.stringify(actual)}`);
};

const book = [
  '## Of Principalities',
  '',
  'All states are either republics or principalities.',
  '',
  'Principalities are either hereditary or new.',
  '',
  '## Of Cruelty and Mercy',
  '',
  'Every prince should wish to be thought merciful.',
  '',
  '## Of Fortresses',
  '',
  'Some princes have built fortresses to hold their states.',
  ''
].join('\n');

const index = buildStructureIndex(book, { documentId: 'doc-1' });

console.log('--- the whole book is covered, chapter by chapter ---');
const whole = resolveScope(book, index, { scope: 'book' });
check('every chapter becomes a unit', whole.units.length, 3);
check('units are chapters', new Set(whole.units.map((u) => u.kind)), new Set(['chapter']));
check('nothing is skipped', whole.skipped, []);
check(
  'the book is never sent as one lump',
  whole.units.every((u) => u.text.length < book.length),
  true
);

console.log('\n--- a passage is exactly the text it claims to be ---');
for (const unit of whole.units) {
  check(`"${unit.title}" text matches its offsets`, unit.text, book.slice(unit.charStart, unit.charEnd).trim());
}
check(
  'every unit is findable in the document',
  whole.units.every((u) => book.includes(u.text)),
  true
);

console.log('\n--- selected chapters, by title or by id ---');
const byTitle = resolveScope(book, index, { scope: 'chapters', chapters: ['Of Fortresses'] });
check('one chapter comes back', byTitle.units.length, 1);
check('it is the right one', byTitle.units[0].title, 'Of Fortresses');
check('its text is the right text', byTitle.units[0].text.includes('built fortresses'), true);
check('and not a neighbour\'s', byTitle.units[0].text.includes('thought merciful'), false);

const byId = resolveScope(book, index, { scope: 'chapters', chapters: [index.chapters[0].id] });
check('lookup by id works too', byId.units[0].title, 'Of Principalities');

console.log('\n--- a request for something absent is reported, not guessed at ---');
const missing = resolveScope(book, index, { scope: 'chapters', chapters: ['Of Chariots', 'Of Fortresses'] });
check('the real chapter is still returned', missing.units.length, 1);
check('the absent one is reported', missing.skipped.length, 1);
check('the report names what was asked for', missing.skipped[0].requested, 'Of Chariots');
check('nothing is silently substituted', missing.units[0].title, 'Of Fortresses');

console.log('\n--- sections ---');
const dense = ['## A Long Chapter', '', 'A'.repeat(900), '', 'B'.repeat(900), '', 'C'.repeat(900), ''].join('\n');
const denseIndex = buildStructureIndex(dense, { targetSectionChars: 800 });
const sectionIds = denseIndex.chapters[0].sections.map((s) => s.id);
const someSections = resolveScope(dense, denseIndex, { scope: 'sections', sections: sectionIds.slice(0, 2) });
check('only the requested sections come back', someSections.units.length, 2);
check('they are sections', new Set(someSections.units.map((u) => u.kind)), new Set(['section']));
check('a section carries its chapter for citation', someSections.units[0].chapterTitle, 'A Long Chapter');
check(
  'a section is smaller than its chapter',
  someSections.units[0].text.length < resolveScope(dense, denseIndex, { scope: 'book' }).units[0].text.length,
  true
);
check('an unknown section id is reported', resolveScope(dense, denseIndex, { scope: 'sections', sections: ['nope'] }).skipped.length, 1);

console.log('\n--- passages that cannot be used are refused ---');
// A chapter span includes its own heading, so "empty" cannot mean zero-length.
// A heading with nothing under it would otherwise be sent as the entire source
// text, and a model asked for flashcards about a chapter it cannot see will
// write them from prior knowledge of the book.
const headingOnly = '## Nothing Here\n';
const emptyIndex = buildStructureIndex(headingOnly);
const emptyScope = resolveScope(headingOnly, emptyIndex, { scope: 'book' });
check('a chapter that is only a heading is skipped', emptyScope.units.length, 0);
check('and the reason is recorded', emptyScope.skipped[0].reason, 'passage is empty');

const blankBody = '## Nothing Here\n\n   \n\n';
check(
  'so is one whose body is only whitespace',
  resolveScope(blankBody, buildStructureIndex(blankBody), { scope: 'book' }).units.length,
  0
);

const realBody = '## Something Here\n\nA prince must know how to act as a beast.\n';
check(
  'but a chapter with a real body is kept',
  resolveScope(realBody, buildStructureIndex(realBody), { scope: 'book' }).units.length,
  1
);
check(
  'and its heading is still sent, for context',
  resolveScope(realBody, buildStructureIndex(realBody), { scope: 'book' }).units[0].text.startsWith('## Something Here'),
  true
);

const huge = `## Huge\n\n${'x'.repeat(200000)}`;
const hugeIndex = buildStructureIndex(huge);
const hugeScope = resolveScope(huge, hugeIndex, { scope: 'book' });
check('an oversized passage is skipped', hugeScope.units.length, 0);
check('rather than being sent and failing', /above the/.test(hugeScope.skipped[0].reason), true);

console.log('\n--- degenerate input ---');
check('an unknown scope is refused', (() => { try { resolveScope(book, index, { scope: 'wat' }); return 'no error'; } catch (e) { return 'threw'; } })(), 'threw');
check('no selection yields nothing', resolveScope(book, index, { scope: 'chapters' }).units.length, 0);
check('an empty index yields nothing', resolveScope('', buildStructureIndex(''), { scope: 'book' }).units.length, 0);
check('scope defaults to the whole book', resolveScope(book, index, {}).units.length, 3);

console.log('\n--- what this saves, measured against a real book ---');
const uploads = path.resolve(__dirname, '..', '..', '..', 'data', 'documents', 'uploads');
const realDocs = fs.existsSync(uploads) ? fs.readdirSync(uploads).filter((f) => f.endsWith('.md')) : [];

if (realDocs.length === 0) {
  console.log('SKIP  no converted documents on disk to measure against');
} else {
  // The largest document is the one worth measuring: the current cost scales
  // with document size and the saving scales with how much of it is irrelevant.
  const biggest = realDocs
    .map((file) => ({ file, markdown: fs.readFileSync(path.join(uploads, file), 'utf8') }))
    .sort((a, b) => b.markdown.length - a.markdown.length)[0];

  const realIndex = buildStructureIndex(biggest.markdown, { documentId: biggest.file });
  const oneChapter = resolveScope(biggest.markdown, realIndex, {
    scope: 'chapters',
    chapters: [realIndex.chapters[Math.floor(realIndex.chapters.length / 2)].id]
  });

  // What generation does today: the whole document, once per batch of ten.
  const batchesForThirtyCards = 3;
  const todayTokens = estimateTokens(biggest.markdown.length) * batchesForThirtyCards;
  const scopedTokens = oneChapter.estimatedTokens;

  check('a single chapter resolves', oneChapter.units.length, 1);
  check('it is a small fraction of the book', oneChapter.totalChars < biggest.markdown.length / 10, true);
  check('the saving is at least an order of magnitude', todayTokens > scopedTokens * 10, true);

  console.log(`      document: ${biggest.file}`);
  console.log(`      ${biggest.markdown.length} chars, ${realIndex.chapters.length} chapters`);
  console.log(`      today, 30 cards: ~${todayTokens.toLocaleString()} input tokens (book re-sent ${batchesForThirtyCards}x)`);
  console.log(`      scoped to one chapter: ~${scopedTokens.toLocaleString()} input tokens`);
  console.log(`      reduction: ${(todayTokens / Math.max(scopedTokens, 1)).toFixed(0)}x`);
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
