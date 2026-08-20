/**
 * Decides what to write, and what it says.
 *
 * Each generated sample carries its own label because the expression was chosen
 * before a single stroke was placed. That is the property the whole approach
 * rests on: a hand-written corpus has to be transcribed, and transcription is
 * where both the cost and the disagreements live.
 *
 * The mix is chosen as carefully as the layout. Filling the set with mixed
 * numbers alone would produce a reader that sees mixed numbers everywhere,
 * including where a power was written - the fastest way to trade a known error
 * for a worse unknown one. So powers are generated deliberately, and so is
 * ordinary arithmetic the recognizer already handles, to hold onto what
 * currently works.
 */
const composer = require('./glyphComposer');

const { EM } = composer;

/** Whole numbers stay small: the target is notation, not long multiplication. */
const randomInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));

/** Proper fractions only - an improper one written as a mixed number is a different lesson. */
function randomFraction(rng) {
  const denominator = [2, 3, 4, 5, 6, 8, 10, 12][randomInt(rng, 0, 7)];
  return { numerator: randomInt(rng, 1, denominator - 1), denominator };
}

/**
 * The forms to generate, with the share of the set each should take.
 *
 * `build` returns the strokes and both labels: LaTeX, because that is the space
 * the recognizer actually produces, and plain text, because that is what the
 * rest of the pipeline consumes and what any equivalence check compares.
 */
const FORMS = [
  {
    id: 'mixed-stacked',
    share: 0.2,
    build: (bank, rng, options) => {
      const whole = randomInt(rng, 1, 9);
      const { numerator, denominator } = randomFraction(rng);
      return {
        piece: composer.mixedNumber(bank, whole, numerator, denominator, { ...options, style: 'stacked' }),
        latex: `${whole}\\frac{${numerator}}{${denominator}}`,
        plain: `(${whole}+${numerator}/${denominator})`
      };
    }
  },
  {
    id: 'mixed-slash',
    share: 0.12,
    build: (bank, rng, options) => {
      const whole = randomInt(rng, 1, 9);
      const { numerator, denominator } = randomFraction(rng);
      return {
        piece: composer.mixedNumber(bank, whole, numerator, denominator, { ...options, style: 'slash' }),
        latex: `${whole}\\frac{${numerator}}{${denominator}}`,
        plain: `(${whole}+${numerator}/${denominator})`
      };
    }
  },
  {
    id: 'mixed-sum-inline',
    share: 0.2,
    build: (bank, rng, options) => {
      const style = rng() < 0.5 ? 'stacked' : 'slash';
      const left = { whole: randomInt(rng, 1, 9), ...randomFraction(rng) };
      const right = { whole: randomInt(rng, 1, 9), ...randomFraction(rng) };
      const operator = rng() < 0.75 ? 'plus' : 'minus';
      const sign = operator === 'plus' ? '+' : '-';

      return {
        piece: composer.row(
          [
            composer.mixedNumber(bank, left.whole, left.numerator, left.denominator, { ...options, style }),
            composer.glyph(bank, operator, options),
            composer.mixedNumber(bank, right.whole, right.numerator, right.denominator, { ...options, style })
          ],
          EM * 0.22
        ),
        latex: `${left.whole}\\frac{${left.numerator}}{${left.denominator}} ${sign} ${right.whole}\\frac{${right.numerator}}{${right.denominator}}`,
        plain: `(${left.whole}+${left.numerator}/${left.denominator}) ${sign} (${right.whole}+${right.numerator}/${right.denominator})`
      };
    }
  },
  {
    id: 'mixed-column',
    share: 0.15,
    build: (bank, rng, options) => {
      const style = rng() < 0.5 ? 'stacked' : 'slash';
      const left = { whole: randomInt(rng, 1, 9), ...randomFraction(rng) };
      const right = { whole: randomInt(rng, 1, 9), ...randomFraction(rng) };

      return {
        piece: composer.column(
          bank,
          [
            composer.mixedNumber(bank, left.whole, left.numerator, left.denominator, { ...options, style }),
            composer.mixedNumber(bank, right.whole, right.numerator, right.denominator, { ...options, style })
          ],
          'plus',
          options
        ),
        latex: `${left.whole}\\frac{${left.numerator}}{${left.denominator}} + ${right.whole}\\frac{${right.numerator}}{${right.denominator}}`,
        plain: `(${left.whole}+${left.numerator}/${left.denominator}) + (${right.whole}+${right.numerator}/${right.denominator})`
      };
    }
  },
  {
    id: 'fraction',
    share: 0.1,
    build: (bank, rng, options) => {
      const { numerator, denominator } = randomFraction(rng);
      const stacked = rng() < 0.6;
      return {
        piece: stacked
          ? composer.stackedFraction(bank, numerator, denominator, options)
          : composer.slashFraction(bank, numerator, denominator, options),
        latex: `\\frac{${numerator}}{${denominator}}`,
        plain: `${numerator}/${denominator}`
      };
    }
  },
  {
    id: 'power',
    share: 0.13,
    build: (bank, rng, options) => {
      const base = randomInt(rng, 2, 9);
      const exponent = randomInt(rng, 2, 4);
      return {
        piece: composer.superscript(bank, base, exponent, options),
        latex: `${base}^{${exponent}}`,
        plain: `${base}^${exponent}`
      };
    }
  },
  {
    id: 'whole-arithmetic',
    share: 0.1,
    build: (bank, rng, options) => {
      const left = randomInt(rng, 2, 99);
      const right = randomInt(rng, 2, 99);
      const operator = ['plus', 'minus', 'times'][randomInt(rng, 0, 2)];
      const sign = { plus: '+', minus: '-', times: '\\times' }[operator];
      const plainSign = { plus: '+', minus: '-', times: '*' }[operator];

      return {
        piece: composer.row(
          [composer.digits(bank, left, options), composer.glyph(bank, operator, options), composer.digits(bank, right, options)],
          EM * 0.22
        ),
        latex: `${left} ${sign} ${right}`,
        plain: `${left} ${plainSign} ${right}`
      };
    }
  }
];

/** Picks a form by its share of the set. */
function chooseForm(rng) {
  const roll = rng();
  let cumulative = 0;
  for (const form of FORMS) {
    cumulative += form.share;
    if (roll <= cumulative) return form;
  }
  return FORMS[FORMS.length - 1];
}

/**
 * Turns a composed piece into canvas coordinates.
 *
 * The composer works against a baseline at zero with writing above it; a canvas
 * has its origin in the top-left corner and nothing may be negative. The margin
 * is randomised so the model does not learn that writing begins at a fixed
 * offset, which it would, given the chance.
 */
function toCanvas(part, rng) {
  const margin = 24 + rng() * 40;
  const dx = margin;
  const dy = margin + part.above;

  return {
    strokes: composer.shift(part.strokes, dx, dy),
    width: Math.ceil(part.width + margin * 2),
    height: Math.ceil(part.above + part.below + margin * 2)
  };
}

/**
 * @param {number} count - how many samples to generate
 * @param {Object} [options]
 * @param {number} [options.seed=1] - fixed, so a run can be reproduced exactly
 * @param {string} [options.only] - restrict to one form id, for inspecting it
 * @param {string} [options.glyphsDir] - an alternative bank, used by the checks
 * @returns {Array} samples, each with strokes, canvas size and both labels
 */
function generate(count, { seed = 1, only = null, glyphsDir } = {}) {
  const bank = composer.loadGlyphBank(glyphsDir);
  if (bank.size === 0) {
    throw new Error('No glyphs captured yet - write some at /dev/glyphs first');
  }

  const rng = composer.makeRng(seed);
  const forms = only ? FORMS.filter((form) => form.id === only) : FORMS;
  if (forms.length === 0) throw new Error(`Unknown form: ${only}`);

  const samples = [];
  for (let i = 0; i < count; i += 1) {
    const form = only ? forms[0] : chooseForm(rng);
    // Jitter is per sample: it is what stops ten copies of one form from being
    // ten identical pictures, since the glyph bank is small and repeats.
    const built = form.build(bank, rng, { rng, jitter: 0.08 });
    const canvas = toCanvas(built.piece, rng);

    samples.push({
      id: `${form.id}__${seed}__${i}`,
      form: form.id,
      latex: built.latex,
      plain: built.plain,
      strokes: canvas.strokes,
      width: canvas.width,
      height: canvas.height
    });
  }

  return samples;
}

module.exports = { generate, FORMS };
