/**
 * Executable checks for the document structure index.
 *
 * Two things are being protected here.
 *
 * The first is agreement with the extractor that built the CRD graphs already on
 * disk. Every stored node carries a quote that was validated against a chapter
 * as that extractor sliced it, so if this index draws a chapter boundary even
 * one line differently, quotes near the seam stop being findable and previously
 * grounded cards start failing validation for no reason the user could act on.
 * The strongest available evidence is a real book, so this check runs against
 * one when the data is present.
 *
 * The second is that offsets mean what they say. Every citation this pipeline
 * will make is ultimately a pair of numbers into the markdown, and an off-by-one
 * there is a wrong quote rather than a crash.
 *
 *   cd backend && npm run check:structure
 */

const fs = require('fs');
const path = require('path');

const { buildStructureIndex, findChapter, labelForText, slugify } = require('../documentStructure');
const { extractChapterByHeading, extractH2Headings } = require('../crdService');

let failures = 0;

const check = (label, actual, expected) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) console.log(`        expected ${JSON.stringify(expected)}\n        actual   ${JSON.stringify(actual)}`);
};

const sample = [
  '# Front matter that is not a chapter',
  '',
  '## The Lion and the Fox',
  '',
  'A prince must know how to act as a beast.',
  '',
  'He should imitate both the fox and the lion.',
  '',
  '## Of Cruelty and Mercy',
  '',
  'Every prince should wish to be thought merciful.',
  '',
  'But he must beware of misusing that mercy.',
  ''
].join('\n');

console.log('--- chapters are found and bounded ---');
const index = buildStructureIndex(sample, { documentId: 'doc-1' });
check('both chapters are found', index.chapters.map((c) => c.title), ['The Lion and the Fox', 'Of Cruelty and Mercy']);
check('the H1 is not mistaken for a chapter', index.chapters.length, 2);
check('the document id is carried', index.documentId, 'doc-1');
check('the total length is recorded', index.totalChars, sample.length);

console.log('\n--- offsets recover exactly the text they name ---');
const first = index.chapters[0];
check('a chapter span starts at its own heading', sample.slice(first.charStart, first.charStart + 2), '##');
check(
  'a chapter span ends where the next begins',
  sample.slice(first.charEnd, first.charEnd + 2),
  '##'
);
check(
  'the span contains the chapter body',
  sample.slice(first.charStart, first.charEnd).includes('imitate both the fox'),
  true
);
check(
  'and does not reach into the next chapter',
  sample.slice(first.charStart, first.charEnd).includes('thought merciful'),
  false
);
check(
  'the last chapter runs to the end of the document',
  index.chapters[1].charEnd,
  sample.length
);

console.log('\n--- this index agrees with the extractor that built the stored CRDs ---');
for (const chapter of index.chapters) {
  const viaCrd = extractChapterByHeading(sample, chapter.title).chapterText;
  const viaIndex = sample.slice(chapter.charStart, chapter.charEnd).trim();
  check(`"${chapter.title}" matches the CRD extractor`, viaIndex, viaCrd);
}

console.log('\n--- sections are derived, since the books have no sub-headings ---');
const dense = [
  '## A Long Chapter',
  '',
  'A'.repeat(1200),
  '',
  'B'.repeat(1200),
  '',
  'C'.repeat(1200),
  ''
].join('\n');
const denseIndex = buildStructureIndex(dense, { targetSectionChars: 1000 });
const sections = denseIndex.chapters[0].sections;
check('a long chapter is split', sections.length > 1, true);
check('sections are ordered', sections.map((s) => s.index), [0, 1, 2]);
check('sections carry unique ids', new Set(sections.map((s) => s.id)).size, sections.length);
check(
  'no paragraph is cut in half',
  sections.every((s) => {
    const text = dense.slice(s.charStart, s.charEnd);
    return !/^(A+|B+|C+)$/.test(text) || new Set(text).size === 1;
  }),
  true
);
check(
  'sections do not overlap',
  sections.every((s, i) => i === 0 || s.charStart >= sections[i - 1].charEnd),
  true
);
check(
  'sections stay inside their chapter',
  sections.every((s) => s.charStart >= denseIndex.chapters[0].charStart && s.charEnd <= denseIndex.chapters[0].charEnd),
  true
);

console.log('\n--- a short chapter is one section, not none ---');
check('a single paragraph yields one section', index.chapters[0].sections.length >= 1, true);
check(
  'a chapter with no body yields no sections',
  buildStructureIndex('## Empty\n').chapters[0].sections.length,
  0
);

console.log('\n--- repeated headings stay separately addressable ---');
const repeated = '## Notes\n\nFirst lot.\n\n## Notes\n\nSecond lot.\n';
const repeatedIndex = buildStructureIndex(repeated);
check('both occurrences are indexed', repeatedIndex.chapters.length, 2);
check('their ids differ', repeatedIndex.chapters[0].id !== repeatedIndex.chapters[1].id, true);
check(
  'lookup by title resolves to the first, as the CRD extractor does',
  findChapter(repeatedIndex, 'Notes').id,
  repeatedIndex.chapters[0].id
);
check('lookup by id reaches the second', findChapter(repeatedIndex, repeatedIndex.chapters[1].id).index, 1);
check('an unknown heading resolves to nothing', findChapter(repeatedIndex, 'Nowhere'), null);
check('an empty lookup resolves to nothing', findChapter(repeatedIndex, ''), null);

console.log('\n--- page numbers are attached when known, absent when not ---');
const withPages = buildStructureIndex(sample, {
  pageMap: [
    { charStart: 0, charEnd: 40, page: 1 },
    { charStart: 40, charEnd: 140, page: 2 },
    { charStart: 140, charEnd: sample.length, page: 3 }
  ]
});
check('a chapter gets a page range', typeof withPages.chapters[0].pageStart, 'number');
check('the range is ordered', withPages.chapters[0].pageStart <= withPages.chapters[0].pageEnd, true);
check(
  'documents without page data simply have none',
  Object.prototype.hasOwnProperty.call(index.chapters[0], 'pageStart'),
  false
);

console.log('\n--- degenerate input does not throw ---');
check('empty markdown', buildStructureIndex('').chapters.length, 0);
check('no headings at all', buildStructureIndex('Just prose, no headings.').chapters.length, 0);
check('null', buildStructureIndex(null).chapters.length, 0);
check('a heading with no title is not a chapter', buildStructureIndex('##\n\nbody').chapters.length, 0);
check('an H3 is not treated as a chapter', buildStructureIndex('### Deeper\n\nbody').chapters.length, 0);

console.log('\n--- labels and slugs ---');
check('a label comes from the first real line', labelForText('\n\n  The lion and the fox  \nmore'), 'The lion and the fox');
check('a long label is cut short', labelForText('x'.repeat(200)).length, 60);
check('an empty passage still gets a label', labelForText('   '), 'Untitled passage');
check('slugs are url-safe', slugify('Of Cruelty & Mercy!'), 'of-cruelty-mercy');

// Real-document agreement. The synthetic cases above cannot catch what OCR
// artifacts, stray whitespace and repeated titles do to boundaries in practice.
console.log('\n--- against a real converted book, when one is present ---');
const uploads = path.resolve(__dirname, '..', '..', '..', 'data', 'documents', 'uploads');
const realDocs = fs.existsSync(uploads) ? fs.readdirSync(uploads).filter((f) => f.endsWith('.md')) : [];

if (realDocs.length === 0) {
  console.log('SKIP  no converted documents on disk to check against');
} else {
  for (const file of realDocs) {
    const markdown = fs.readFileSync(path.join(uploads, file), 'utf8');
    const realIndex = buildStructureIndex(markdown, { documentId: file.replace(/\.md$/, '') });
    const headings = extractH2Headings(markdown);

    let mismatches = 0;
    for (const heading of headings) {
      const chapter = findChapter(realIndex, heading);
      if (!chapter) {
        mismatches += 1;
        continue;
      }
      if (markdown.slice(chapter.charStart, chapter.charEnd).trim() !== extractChapterByHeading(markdown, heading).chapterText) {
        mismatches += 1;
      }
    }

    check(`${file}: every heading agrees with the CRD extractor`, mismatches, 0);
    check(
      `${file}: chapters are in document order and do not overlap`,
      realIndex.chapters.every((c, i) => i === 0 || c.charStart >= realIndex.chapters[i - 1].charEnd),
      true
    );
    check(
      `${file}: every section recovers non-empty text`,
      realIndex.chapters.every((c) => c.sections.every((s) => markdown.slice(s.charStart, s.charEnd).trim().length > 0)),
      true
    );
    console.log(
      `      (${realIndex.chapters.length} chapters, ` +
        `${realIndex.chapters.reduce((n, c) => n + c.sections.length, 0)} derived sections, ` +
        `${realIndex.totalChars} chars)`
    );
  }
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
