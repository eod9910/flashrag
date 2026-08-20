/**
 * An index of where a document's parts begin and end.
 *
 * Flashcard generation currently sends an entire book to Gemini for every batch
 * of ten cards, which costs about 73,000 tokens per call on a 292,000-character
 * book and gets more wasteful the more cards you ask for. The fix is not a
 * better prompt but knowing which passage a card is supposed to come from, so
 * that only that passage is sent. This index is what makes that possible, and it
 * is also what lets a finished card say where it came from.
 *
 * Chapters come from the document. Sections do not: Docling recovers only H2
 * headings from these PDFs - three healthy conversions of three different books
 * produced 48, 89 and 26 second-level headings and not one third-level heading
 * between them - because the books are genuinely chapter-structured. Sub-chapter
 * scope therefore has to be derived, and is derived here by grouping whole
 * paragraphs, which keeps every boundary on a real break in the text.
 *
 * Offsets are absolute into the markdown and are the point of the whole
 * structure. A quote can only be verified against the passage it claims to come
 * from if that passage can be recovered exactly.
 */

/**
 * How much text a derived section aims to hold.
 *
 * Small enough that a section is a single sitting's worth of material, large
 * enough to carry the context a card needs to be understandable on its own. A
 * paragraph is never split to reach it, so real sections vary either side.
 */
const TARGET_SECTION_CHARS = Number(process.env.SECTION_TARGET_CHARS) || 2000;

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Character offset at which each line starts.
 *
 * Computed once because every chapter and section boundary is expressed in
 * absolute offsets, and recomputing them per lookup on a 292,000-character
 * document would make building the index quadratic.
 */
function lineStartOffsets(lines) {
  const offsets = new Array(lines.length);
  let position = 0;
  for (let i = 0; i < lines.length; i += 1) {
    offsets[i] = position;
    position += lines[i].length + 1; // the newline that split() removed
  }
  return offsets;
}

/** A short human label for a passage that has no heading of its own. */
function labelForText(text) {
  const firstLine = String(text || '')
    .split(/\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);

  if (!firstLine) return 'Untitled passage';
  const cleaned = firstLine.replace(/\s+/g, ' ').trim();
  return cleaned.length <= 60 ? cleaned : `${cleaned.slice(0, 57)}...`;
}

/**
 * Splits a chapter into paragraph-aligned sections.
 *
 * Paragraphs are kept whole deliberately. Cutting mid-paragraph would produce
 * passages that begin halfway through an argument, and a card generated from
 * one would be unable to state its own premise - which is exactly the failure
 * an independently understandable question is supposed to avoid.
 *
 * @param {string} markdown - the whole document
 * @param {number} bodyStart - absolute offset where the chapter body begins
 * @param {number} bodyEnd - absolute offset where it ends
 */
function deriveSections(markdown, bodyStart, bodyEnd, targetChars) {
  const body = markdown.slice(bodyStart, bodyEnd);

  // Paragraphs are runs of text between blank lines. Offsets are tracked while
  // scanning rather than recovered afterwards with indexOf, which would find the
  // wrong copy of any paragraph that appears twice.
  const paragraphs = [];
  const pattern = /\n\s*\n/g;
  let cursor = 0;
  let match = pattern.exec(body);

  while (match) {
    const chunk = body.slice(cursor, match.index);
    if (chunk.trim()) paragraphs.push({ start: cursor, end: cursor + chunk.length });
    cursor = match.index + match[0].length;
    match = pattern.exec(body);
  }
  const tail = body.slice(cursor);
  if (tail.trim()) paragraphs.push({ start: cursor, end: cursor + tail.length });

  if (paragraphs.length === 0) return [];

  const groups = [];
  let open = null;
  for (const paragraph of paragraphs) {
    if (!open) {
      open = { start: paragraph.start, end: paragraph.end };
    } else if (open.end - open.start >= targetChars) {
      groups.push(open);
      open = { start: paragraph.start, end: paragraph.end };
    } else {
      open.end = paragraph.end;
    }
  }
  if (open) groups.push(open);

  return groups.map((group, index) => {
    const charStart = bodyStart + group.start;
    const charEnd = bodyStart + group.end;
    return {
      index,
      title: labelForText(markdown.slice(charStart, charEnd)),
      charStart,
      charEnd
    };
  });
}

/** The pages a span touches, when page provenance is known. */
function pagesForSpan(pageMap, charStart, charEnd) {
  if (!Array.isArray(pageMap) || pageMap.length === 0) return {};

  const touched = pageMap
    .filter((entry) => entry.charEnd > charStart && entry.charStart < charEnd)
    .map((entry) => entry.page)
    .filter((page) => Number.isFinite(page));

  if (touched.length === 0) return {};
  return { pageStart: Math.min(...touched), pageEnd: Math.max(...touched) };
}

/**
 * Builds the index.
 *
 * @param {string} markdownText
 * @param {Object} [options]
 * @param {string} [options.documentId]
 * @param {number} [options.targetSectionChars]
 * @param {Array<{charStart:number,charEnd:number,page:number}>} [options.pageMap]
 *   Page provenance from Docling, when it has been kept. Documents ingested
 *   before it was kept simply have no page numbers, which is why every page
 *   field is optional rather than defaulted to something untrue.
 * @returns {{documentId: string|null, totalChars: number, chapters: Array}}
 */
function buildStructureIndex(markdownText, { documentId = null, targetSectionChars = TARGET_SECTION_CHARS, pageMap = null } = {}) {
  const markdown = String(markdownText || '');
  const lines = markdown.split(/\r?\n/);
  const offsets = lineStartOffsets(lines);

  // Heading lines first, then spans between them. Matching crdService's regex
  // exactly matters: a chapter that this index and the existing CRD extractor
  // disagree about would make already-stored citations unverifiable.
  const headingLines = [];
  for (let i = 0; i < lines.length; i += 1) {
    const match = /^##\s+(.+?)\s*$/.exec(lines[i].trim());
    if (match && match[1].trim()) headingLines.push({ line: i, title: match[1].trim() });
  }

  const seenSlugs = new Map();
  const chapters = headingLines.map((heading, position) => {
    const nextLine = position + 1 < headingLines.length ? headingLines[position + 1].line : lines.length;

    // The chapter span starts at its own heading line, matching
    // crdService.extractChapterByHeading, whose text includes the heading.
    const charStart = offsets[heading.line];
    const charEnd = nextLine < lines.length ? offsets[nextLine] : markdown.length;

    // The body is everything after the heading line, and is what sections are
    // derived from - a heading is not a paragraph.
    const bodyStart = heading.line + 1 < lines.length ? offsets[heading.line + 1] : charEnd;

    // Titles repeat in real books. Slugs must not, or two chapters would share
    // an id and the second would be unaddressable.
    const base = slugify(heading.title) || `chapter-${position + 1}`;
    const seen = seenSlugs.get(base) || 0;
    seenSlugs.set(base, seen + 1);
    const id = seen === 0 ? base : `${base}-${seen + 1}`;

    return {
      id,
      title: heading.title,
      index: position,
      level: 2,
      charStart,
      charEnd,
      ...pagesForSpan(pageMap, charStart, charEnd),
      sections: deriveSections(markdown, bodyStart, Math.min(charEnd, markdown.length), targetSectionChars).map(
        (section) => ({
          ...section,
          id: `${id}--s${section.index + 1}`,
          ...pagesForSpan(pageMap, section.charStart, section.charEnd)
        })
      )
    };
  });

  return { documentId, totalChars: markdown.length, chapters };
}

/** Finds a chapter by id, or by title the way the existing extractor does. */
function findChapter(index, identifier) {
  const wanted = String(identifier || '').trim().toLowerCase();
  if (!wanted) return null;

  const chapters = Array.isArray(index?.chapters) ? index.chapters : [];
  // First match wins on title, matching crdService.extractChapterByHeading;
  // resolving a repeated title differently here would mean this index and the
  // stored CRD graph for that heading described different text.
  return (
    chapters.find((chapter) => chapter.id.toLowerCase() === wanted) ||
    chapters.find((chapter) => chapter.title.trim().toLowerCase() === wanted) ||
    null
  );
}

module.exports = {
  buildStructureIndex,
  findChapter,
  deriveSections,
  labelForText,
  slugify,
  TARGET_SECTION_CHARS
};
