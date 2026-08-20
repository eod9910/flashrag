/**
 * Judges whether a Docling conversion actually worked.
 *
 * Docling can fail partially and still report success. Under memory pressure its
 * page preprocessing throws `std::bad_alloc` per page, and the pages that failed
 * are simply absent from the result: the service returns 200, the markdown is a
 * fraction of the document, and nothing anywhere says so. A 188-page book that
 * normally yields 291,906 characters came back with 1,535 during one such run.
 *
 * That failure mode is worse than a crash. The near-empty markdown is stored,
 * indexed, and used to generate study materials, and the first sign of trouble
 * is flashcards that are quietly wrong - by which point the cause is many steps
 * behind. Since the whole flashcard pipeline treats this markdown as ground
 * truth, it has to be checked before it becomes ground truth.
 *
 * The check is deliberately crude. Text per page separates the two cases by two
 * orders of magnitude, so a blunt threshold is enough and a clever one would
 * only add ways to be wrong.
 */

/**
 * Below this many characters per page, a conversion is treated as failed.
 *
 * Chosen from the gap between real documents and broken ones. The sparsest
 * genuine document in this repo is a formula sheet at 531 characters per page;
 * a memory-starved run of a dense book produced 8. Anything under 50 is far
 * outside what a real text document looks like, and far under the sparsest one
 * seen, so the threshold does not have to be tuned to be safe.
 */
const MIN_CHARS_PER_PAGE = Number(process.env.DOCLING_MIN_CHARS_PER_PAGE) || 50;

/** A document shorter than this is not worth indexing whatever its page count. */
const MIN_TOTAL_CHARS = Number(process.env.DOCLING_MIN_TOTAL_CHARS) || 200;

/**
 * @param {Object} args
 * @param {string} args.markdown - what Docling produced
 * @param {Object} [args.metadata] - Docling's metadata, for `num_pages`
 * @returns {{ok: boolean, reason: string|null, charsPerPage: number|null, chars: number, pages: number}}
 */
function assessExtraction({ markdown, metadata } = {}) {
  const text = typeof markdown === 'string' ? markdown.trim() : '';
  const chars = text.length;
  const pages = Number(metadata?.num_pages) || 0;

  if (chars === 0) {
    return { ok: false, reason: 'Docling returned no text at all.', charsPerPage: null, chars, pages };
  }

  if (chars < MIN_TOTAL_CHARS) {
    return {
      ok: false,
      reason: `Docling returned only ${chars} characters, below the ${MIN_TOTAL_CHARS} character minimum.`,
      charsPerPage: pages > 0 ? chars / pages : null,
      chars,
      pages
    };
  }

  // Without a page count there is nothing to compare against, and refusing on
  // that basis would reject documents for a missing field rather than for being
  // bad. Length alone has already been checked.
  if (pages <= 0) {
    return { ok: true, reason: null, charsPerPage: null, chars, pages };
  }

  const charsPerPage = chars / pages;
  if (charsPerPage < MIN_CHARS_PER_PAGE) {
    return {
      ok: false,
      reason:
        `Docling extracted ${chars} characters from ${pages} pages ` +
        `(${charsPerPage.toFixed(1)} per page), far below the ${MIN_CHARS_PER_PAGE} expected. ` +
        `This usually means page processing failed part-way - most often the machine ran out ` +
        `of memory, which makes Docling drop pages while still reporting success.`,
      charsPerPage,
      chars,
      pages
    };
  }

  return { ok: true, reason: null, charsPerPage, chars, pages };
}

module.exports = { assessExtraction, MIN_CHARS_PER_PAGE, MIN_TOTAL_CHARS };
