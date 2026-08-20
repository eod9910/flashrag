/**
 * Recognition scoring.
 *
 * Turns "the handwriting module is not very good" into numbers, so that a
 * change to the recognizer can be shown to be an improvement rather than a
 * different set of mistakes.
 *
 * The most useful signal here is `alternativeRank`. Windows Ink returns ranked
 * candidates; if the correct reading is present but not first, the recognizer
 * can see the shapes and is being out-voted by its language model, which is a
 * cheap fix (rerank against what the answer could legally be). If the correct
 * reading is absent entirely, the engine genuinely cannot read the material and
 * needs replacing.
 */

/**
 * Minimal normalisation: case, whitespace, and the unicode operator variants a
 * recognizer is entitled to return. Deliberately does NOT try to make wrong
 * answers look right - no reordering, no symbol guessing.
 */
function normalize(text) {
  if (typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/[\u2212\u2013\u2014]/g, '-') // minus sign, en dash, em dash
    .replace(/[\u00d7\u2715]/g, 'x') // multiplication sign
    .replace(/[\u00f7]/g, '/')
    .replace(/\s+/g, '')
    .trim();
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let previous = Array.from({ length: a.length + 1 }, (_, i) => i);

  for (let i = 1; i <= b.length; i++) {
    const current = [i];
    for (let j = 1; j <= a.length; j++) {
      const cost = b[i - 1] === a[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }

  return previous[a.length];
}

/**
 * Character error rate in [0, 1]. 0 is perfect, 1 is nothing recovered.
 */
function characterErrorRate(recognized, expected) {
  const a = normalize(recognized);
  const b = normalize(expected);
  if (!b.length) return a.length ? 1 : 0;
  return Math.min(1, levenshtein(a, b) / b.length);
}

/**
 * Score one recognition attempt against its ground truth.
 */
function scoreSample({ expected, recognized, alternatives = [] }) {
  const normalizedExpected = normalize(expected);
  const normalizedRecognized = normalize(recognized);

  const candidates = [recognized, ...alternatives];
  const alternativeRank = candidates.findIndex(
    (candidate) => normalize(candidate) === normalizedExpected
  );

  return {
    expected,
    recognized: recognized ?? '',
    exact: (recognized ?? '').trim() === (expected ?? '').trim(),
    match: normalizedRecognized === normalizedExpected && normalizedExpected.length > 0,
    cer: characterErrorRate(recognized ?? '', expected),
    // 0 means the top candidate was right; > 0 means it was ranked below a
    // wrong answer; -1 means it was never offered at all.
    alternativeRank,
    recoverable: alternativeRank > 0,
    blind: alternativeRank === -1,
  };
}

/**
 * Aggregate scored samples, overall and per category.
 */
function summarize(scored) {
  const bucket = () => ({ n: 0, matched: 0, recoverable: 0, blind: 0, cerTotal: 0 });

  const overall = bucket();
  const byCategory = {};

  for (const item of scored) {
    const category = item.category || 'uncategorised';
    byCategory[category] = byCategory[category] || bucket();

    for (const target of [overall, byCategory[category]]) {
      target.n += 1;
      target.cerTotal += item.cer;
      if (item.match) target.matched += 1;
      else if (item.recoverable) target.recoverable += 1;
      else if (item.blind) target.blind += 1;
    }
  }

  const finish = (b) => ({
    samples: b.n,
    accuracy: b.n ? b.matched / b.n : 0,
    recoverableRate: b.n ? b.recoverable / b.n : 0,
    blindRate: b.n ? b.blind / b.n : 0,
    meanCer: b.n ? b.cerTotal / b.n : 0,
  });

  return {
    overall: finish(overall),
    byCategory: Object.fromEntries(
      Object.entries(byCategory).map(([name, b]) => [name, finish(b)])
    ),
  };
}

module.exports = {
  normalize,
  levenshtein,
  characterErrorRate,
  scoreSample,
  summarize,
};
