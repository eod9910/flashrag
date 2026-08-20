/**
 * Composes captured glyphs into whole expressions with known labels.
 *
 * This is the half of MathWriting's method that does the work. Given a bank of
 * single symbols written by hand, an expression is built by computing where
 * each symbol goes rather than by asking anyone to write the expression out.
 * The label is therefore exact by construction - it was decided before the
 * strokes were placed - so there is no transcription step and no argument about
 * what a sample says.
 *
 * Everything is laid out in a box model. A composed piece reports the strokes
 * it contains, the box they occupy, and where its baseline sits inside that
 * box; joining pieces horizontally is then a matter of lining up baselines, and
 * stacking them is a matter of choosing a gap. That is enough structure to
 * express every form that matters here.
 */
const fs = require('fs');
const path = require('path');

const GLYPHS_DIR = path.join(__dirname, '..', '..', 'data', 'glyphs');

/** Nominal size of a digit. Everything else is described relative to it. */
const EM = 64;

/**
 * How each symbol is sized and where it sits against the baseline.
 *
 * Symbols cannot all be scaled the same way. A digit is defined by its height,
 * but a minus sign scaled to a digit's height would be a black rectangle, so it
 * is scaled by width and left as thin as it was drawn. `anchor` says what the
 * offset is measured against: `baseline` puts the bottom of the glyph there,
 * `center` puts its middle there.
 */
const METRICS = {
  digit: { mode: 'height', size: EM, anchor: 'baseline', offset: 0 },
  slash: { mode: 'height', size: EM * 1.3, anchor: 'baseline', offset: EM * 0.15 },
  bar: { mode: 'width', size: EM, anchor: 'center', offset: EM * 0.3 },
  minus: { mode: 'width', size: EM * 0.5, anchor: 'center', offset: EM * 0.3 },
  plus: { mode: 'height', size: EM * 0.6, anchor: 'center', offset: EM * 0.3 },
  times: { mode: 'height', size: EM * 0.5, anchor: 'center', offset: EM * 0.3 },
  divide: { mode: 'height', size: EM * 0.55, anchor: 'center', offset: EM * 0.3 },
  equals: { mode: 'height', size: EM * 0.35, anchor: 'center', offset: EM * 0.3 },
  point: { mode: 'height', size: EM * 0.12, anchor: 'baseline', offset: 0 },
  lparen: { mode: 'height', size: EM * 1.25, anchor: 'baseline', offset: EM * 0.12 },
  rparen: { mode: 'height', size: EM * 1.25, anchor: 'baseline', offset: EM * 0.12 }
};

const metricFor = (glyphId) => METRICS[glyphId] || (/^d\d$/.test(glyphId) ? METRICS.digit : METRICS.digit);

/**
 * A seeded generator, so a dataset can be rebuilt exactly.
 *
 * Without this, a run that produced a revealing failure could never be
 * reproduced, and comparing two versions of the composer would mean comparing
 * two different datasets.
 */
function makeRng(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 0x100000000;
  };
}

function loadGlyphBank(directory = GLYPHS_DIR) {
  if (!fs.existsSync(directory)) return new Map();

  const bank = new Map();
  for (const file of fs.readdirSync(directory).filter((f) => f.endsWith('.json'))) {
    const glyph = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8'));
    if (!bank.has(glyph.glyphId)) bank.set(glyph.glyphId, []);
    bank.get(glyph.glyphId).push(glyph);
  }
  return bank;
}

/**
 * Scales a captured glyph to its nominal size and reports the box it needs.
 *
 * Stroke width is scaled with the glyph. A glyph shrunk to a third of the size
 * it was drawn at, but still carrying its original pen width, would come out as
 * a blot - the pen has to shrink with the hand.
 */
function place(sample, { jitter = 0, rng = Math.random } = {}) {
  const metric = metricFor(sample.glyphId);
  const spread = 1 + (rng() * 2 - 1) * jitter;

  // A degenerate axis is normal rather than exceptional: a minus sign has no
  // meaningful height and a decimal point has almost no extent at all.
  const basis = metric.mode === 'height' ? sample.height : sample.width;
  const scale = basis > 0 ? (metric.size * spread) / basis : 1;

  const width = sample.width * scale;
  const height = sample.height * scale;
  const top =
    metric.anchor === 'baseline' ? -(height - metric.offset) : -(metric.offset + height / 2);

  return {
    width,
    height,
    // Relative to the baseline, negative being above it.
    top,
    strokes: sample.strokes.map((stroke) => ({
      points: stroke.points.map((p) => ({ x: p.x * scale, y: p.y * scale + top })),
      size: (stroke.size || 4) * scale,
      color: stroke.color || '#000000'
    }))
  };
}

/** Shifts strokes bodily. Composition is all translation once sizing is done. */
const shift = (strokes, dx, dy) =>
  strokes.map((stroke) => ({
    ...stroke,
    points: stroke.points.map((p) => ({ x: p.x + dx, y: p.y + dy }))
  }));

/**
 * A piece of composed writing: strokes positioned against a baseline at y = 0,
 * plus how far the piece reaches above and below it.
 */
function piece(strokes, width, above, below) {
  return { strokes, width, above, below };
}

const emptyPiece = () => piece([], 0, 0, 0);

/** Lays pieces left to right on a shared baseline. */
function row(pieces, gap = EM * 0.12) {
  let x = 0;
  const strokes = [];
  let above = 0;
  let below = 0;

  pieces.forEach((part, index) => {
    if (index > 0) x += gap;
    strokes.push(...shift(part.strokes, x, 0));
    x += part.width;
    above = Math.max(above, part.above);
    below = Math.max(below, part.below);
  });

  return piece(strokes, x, above, below);
}

/** Draws a single glyph of the given id as a piece. */
function glyph(bank, glyphId, { rng = Math.random, jitter = 0.06 } = {}) {
  const samples = bank.get(glyphId);
  if (!samples || samples.length === 0) {
    throw new Error(`No captured samples for glyph "${glyphId}" - capture some at /dev/glyphs`);
  }

  const placed = place(samples[Math.floor(rng() * samples.length)], { jitter, rng });
  return piece(placed.strokes, placed.width, Math.max(0, -placed.top), Math.max(0, placed.top + placed.height));
}

/** Writes out a run of digits, e.g. "175". */
function digits(bank, text, options) {
  return row(
    String(text)
      .split('')
      .map((ch) => glyph(bank, ch === '.' ? 'point' : `d${ch}`, options)),
    EM * 0.1
  );
}

/**
 * Draws a captured bar stretched to a given width, at a given height above the
 * baseline.
 *
 * Stretching one captured bar rather than scaling it uniformly keeps the pen
 * width honest: a rule under a column is many times longer than the bar in a
 * fraction, and scaling it up as a whole would give the column a rule drawn
 * with a marker pen. The cap on stroke growth is there for the same reason.
 */
function bar(bank, width, heightAboveBaseline, { rng = Math.random } = {}) {
  const samples = bank.get('bar');
  if (!samples || samples.length === 0) {
    throw new Error('No captured samples for the bar - capture some at /dev/glyphs');
  }

  const chosen = samples[Math.floor(rng() * samples.length)];
  const scaleX = chosen.width > 0 ? width / chosen.width : 1;
  const scaleY = Math.min(scaleX, 1.5);

  return shift(
    chosen.strokes.map((stroke) => ({
      points: stroke.points.map((p) => ({ x: p.x * scaleX, y: p.y * scaleY })),
      size: (stroke.size || 4) * Math.min(scaleX, 1.5),
      color: stroke.color || '#000000'
    })),
    0,
    -heightAboveBaseline
  );
}

/**
 * Stacks a numerator over a denominator with a bar between them.
 *
 * The bar is drawn to overhang the wider of the two, which is what makes a
 * stacked fraction read as one object rather than as two numbers that happen to
 * be near each other.
 */
function stackedFraction(bank, numerator, denominator, options = {}) {
  const num = digits(bank, numerator, options);
  const den = digits(bank, denominator, options);

  const width = Math.max(num.width, den.width) + EM * 0.18;
  const barStrokes = bar(bank, width, EM * 0.3, options);

  // Numerator above the bar, denominator below, each centred on it.
  const gap = EM * 0.14;
  const numStrokes = shift(num.strokes, (width - num.width) / 2, -EM * 0.3 - gap - num.below);
  const denStrokes = shift(den.strokes, (width - den.width) / 2, -EM * 0.3 + gap + den.above);

  return piece(
    [...numStrokes, ...barStrokes, ...denStrokes],
    width,
    EM * 0.3 + gap + num.above + num.below,
    -EM * 0.3 + gap + den.above + den.below
  );
}

/** Writes a fraction on one line with a diagonal slash, as in 3/4. */
function slashFraction(bank, numerator, denominator, options = {}) {
  return row(
    [digits(bank, numerator, options), glyph(bank, 'slash', options), digits(bank, denominator, options)],
    EM * 0.04
  );
}

/**
 * A mixed number: a whole part followed by a fraction, set tight against it.
 *
 * The gap is deliberately small. A mixed number is written as one quantity, and
 * the closeness of the whole part to the fraction is exactly the cue that says
 * so - open the gap up and it starts to read as two separate terms.
 */
function mixedNumber(bank, whole, numerator, denominator, { style = 'stacked', ...options } = {}) {
  const fraction =
    style === 'slash'
      ? slashFraction(bank, numerator, denominator, options)
      : stackedFraction(bank, numerator, denominator, options);

  return row([digits(bank, whole, options), fraction], EM * 0.06);
}

/**
 * A raised, smaller term after a base, as in 3².
 *
 * These are generated on purpose, and they are the reason the set can be
 * trained on safely. Teaching the reader that a small raised number after a
 * whole number means a fraction would, on its own, cost it the ability to read
 * a power - the two forms differ only in the presence of the bar and in how
 * far the term is raised. Showing both, labelled apart, is what makes the
 * distinction learnable instead of trading one error for another.
 */
function superscript(bank, base, exponent, options = {}) {
  const body = digits(bank, base, options);
  const raised = digits(bank, exponent, options);

  const scale = 0.58;
  const lift = EM * 0.55;
  const strokes = shift(
    raised.strokes.map((stroke) => ({
      ...stroke,
      points: stroke.points.map((p) => ({ x: p.x * scale, y: p.y * scale })),
      size: (stroke.size || 4) * scale
    })),
    body.width + EM * 0.04,
    -lift
  );

  return piece(
    [...body.strokes, ...strokes],
    body.width + EM * 0.04 + raised.width * scale,
    Math.max(body.above, raised.above * scale + lift),
    body.below
  );
}

/**
 * Sets rows one above another, right-aligned, with an operator to the left of
 * the last row and a rule underneath - a sum written out in columns.
 *
 * Right alignment is the whole point of the form: it is what puts units under
 * units, and it is why the layout has to be computed rather than written by
 * hand if the labels are to stay exact.
 */
function column(bank, rowPieces, operatorGlyphId, options = {}) {
  const operator = operatorGlyphId ? glyph(bank, operatorGlyphId, options) : null;
  const pitch = EM * 1.9;

  const bodyWidth = Math.max(...rowPieces.map((part) => part.width));
  const gutter = operator ? operator.width + EM * 0.3 : 0;
  const width = gutter + bodyWidth + EM * 0.15;

  const strokes = [];
  rowPieces.forEach((part, index) => {
    // Rows run upwards from the rule, so the last row sits nearest it.
    const y = -((rowPieces.length - 1 - index) * pitch) - EM * 0.45;
    strokes.push(...shift(part.strokes, gutter + (bodyWidth - part.width), y));
  });

  if (operator) {
    strokes.push(...shift(operator.strokes, 0, -EM * 0.45));
  }

  strokes.push(...bar(bank, width, 0, options));

  return piece(strokes, width, (rowPieces.length - 1) * pitch + EM * 0.45 + rowPieces[0].above, EM * 0.2);
}

module.exports = {
  EM,
  GLYPHS_DIR,
  makeRng,
  loadGlyphBank,
  row,
  glyph,
  digits,
  piece,
  emptyPiece,
  shift,
  bar,
  stackedFraction,
  slashFraction,
  mixedNumber,
  superscript,
  column
};
