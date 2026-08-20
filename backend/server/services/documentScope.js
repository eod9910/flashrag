/**
 * Turns a request for "the whole book", "these chapters" or "these sections"
 * into the exact passages that will be sent to a model.
 *
 * This replaces the read-the-whole-file step that flashcard generation does
 * today. That step is not merely wasteful, it is wasteful once per batch: cards
 * are generated ten at a time and the entire document is re-sent with each
 * batch, so asking for more cards multiplies the cost of the book rather than
 * amortising it. Thirty cards from a 292,000-character book costs roughly
 * 292,000 characters of input four times over.
 *
 * Slicing is deliberate rather than retrieved. LightRAG is the obvious
 * alternative and the wrong one here: its query interface takes no document,
 * chapter or page filter, so it cannot be scoped, and it returns a synthesised
 * answer rather than source text. A quote cannot be grounded in a paraphrase, so
 * a pipeline that must cite its sources needs the sources themselves.
 */

const { findChapter } = require('./documentStructure');

/**
 * The largest passage worth sending in one request.
 *
 * Matches the existing CRD ceiling so that a chapter accepted by one path is not
 * rejected by the other. Derived sections are far below it; the limit exists for
 * chapters of unusual length, and for documents whose headings were lost to a
 * bad conversion and which therefore have one enormous "chapter".
 */
const MAX_UNIT_CHARS = Number(process.env.CRD_MAX_CHAPTER_CHARS) || 120000;

/** Rough token estimate, only ever used for reporting and budgeting. */
const estimateTokens = (chars) => Math.ceil(chars / 4);

/**
 * The passage with its own heading removed.
 *
 * A chapter span includes its heading line, matching how CRD slices chapters,
 * and that heading is worth sending because it tells the model what the passage
 * is about. It must not count as content, though: a chapter consisting only of
 * `## Of Fortresses` is a heading with nothing under it, and asking a model to
 * write flashcards from those three words invites it to supply the rest from
 * memory - producing cards about the book that are not grounded in it.
 */
function bodyOf(text) {
  return String(text || '')
    .replace(/^\s*#{1,6}\s+[^\n]*\n?/, '')
    .trim();
}

function unitFromChapter(markdown, chapter) {
  return {
    id: chapter.id,
    kind: 'chapter',
    title: chapter.title,
    chapterId: chapter.id,
    chapterTitle: chapter.title,
    sectionTitle: null,
    charStart: chapter.charStart,
    charEnd: chapter.charEnd,
    ...(chapter.pageStart !== undefined ? { pageStart: chapter.pageStart, pageEnd: chapter.pageEnd } : {}),
    text: markdown.slice(chapter.charStart, chapter.charEnd).trim()
  };
}

function unitFromSection(markdown, chapter, section) {
  return {
    id: section.id,
    kind: 'section',
    title: `${chapter.title} — ${section.title}`,
    chapterId: chapter.id,
    chapterTitle: chapter.title,
    sectionTitle: section.title,
    charStart: section.charStart,
    charEnd: section.charEnd,
    ...(section.pageStart !== undefined ? { pageStart: section.pageStart, pageEnd: section.pageEnd } : {}),
    text: markdown.slice(section.charStart, section.charEnd).trim()
  };
}

/**
 * @param {string} markdownText - the whole document
 * @param {Object} index - from buildStructureIndex
 * @param {Object} request
 * @param {'book'|'chapters'|'sections'} request.scope
 * @param {string[]} [request.chapters] - chapter ids or titles
 * @param {string[]} [request.sections] - section ids
 * @returns {{units: Array, totalChars: number, estimatedTokens: number, skipped: Array}}
 */
function resolveScope(markdownText, index, request = {}) {
  const markdown = String(markdownText || '');
  const chapters = Array.isArray(index?.chapters) ? index.chapters : [];
  const scope = request.scope || 'book';
  const skipped = [];

  let units = [];

  if (scope === 'book') {
    // A book is still delivered chapter by chapter. The unit of work is what
    // gets sent to the model, and sending the book whole is the thing this
    // exists to stop; "whole book" describes coverage, not request size.
    units = chapters.map((chapter) => unitFromChapter(markdown, chapter));
  } else if (scope === 'chapters') {
    for (const wanted of request.chapters || []) {
      const chapter = findChapter(index, wanted);
      if (!chapter) {
        skipped.push({ requested: wanted, reason: 'chapter not found' });
        continue;
      }
      units.push(unitFromChapter(markdown, chapter));
    }
  } else if (scope === 'sections') {
    const byId = new Map();
    for (const chapter of chapters) {
      for (const section of chapter.sections || []) byId.set(section.id, { chapter, section });
    }
    for (const wanted of request.sections || []) {
      const found = byId.get(wanted);
      if (!found) {
        skipped.push({ requested: wanted, reason: 'section not found' });
        continue;
      }
      units.push(unitFromSection(markdown, found.chapter, found.section));
    }
  } else {
    throw new Error(`Unknown scope: ${scope}`);
  }

  // An empty passage would be sent to a model that would dutifully invent
  // something to fill it, and the result would be ungrounded by construction.
  const populated = units.filter((unit) => {
    if (bodyOf(unit.text).length === 0) {
      skipped.push({ requested: unit.id, reason: 'passage is empty' });
      return false;
    }
    if (unit.text.length > MAX_UNIT_CHARS) {
      skipped.push({
        requested: unit.id,
        reason: `passage is ${unit.text.length} characters, above the ${MAX_UNIT_CHARS} limit`
      });
      return false;
    }
    return true;
  });

  const totalChars = populated.reduce((sum, unit) => sum + unit.text.length, 0);
  return { units: populated, totalChars, estimatedTokens: estimateTokens(totalChars), skipped };
}

module.exports = { resolveScope, estimateTokens, bodyOf, MAX_UNIT_CHARS };
