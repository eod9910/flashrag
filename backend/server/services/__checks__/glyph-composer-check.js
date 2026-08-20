/**
 * Geometry checks for the glyph composer.
 *
 * Layout bugs here are expensive in a way that most bugs are not: they would be
 * baked into a training set and taught to the model as fact. A sample whose
 * numerator and denominator overlap, or whose column rows are not aligned,
 * teaches the recognizer something false and does so silently.
 *
 * These checks run against fabricated glyphs - plain rectangles standing in for
 * handwriting - because what is being tested is where things are put, not what
 * they look like. That also means the checks run before anyone has captured a
 * single symbol, which is the point: the maths should be known good before the
 * writing starts.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const composer = require('../glyphComposer');
const { generate, FORMS } = require('../expressionGenerator');

let failures = 0;

function check(description, condition, detail = '') {
  if (condition) {
    console.log(`  ok   ${description}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${description}${detail ? ` - ${detail}` : ''}`);
  }
}

/** A square-ish outline, standing in for a written symbol. */
function fakeGlyph(glyphId, symbol, width, height) {
  return {
    id: `${glyphId}__fake`,
    glyphId,
    symbol,
    width,
    height,
    strokeCount: 1,
    strokes: [
      {
        points: [
          { x: 0, y: 0 },
          { x: width, y: 0 },
          { x: width, y: height },
          { x: 0, y: height },
          { x: 0, y: 0 }
        ],
        size: 4,
        color: '#000000'
      }
    ]
  };
}

function buildFakeBank() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glyph-check-'));
  const write = (glyph) => fs.writeFileSync(path.join(dir, `${glyph.glyphId}__fake.json`), JSON.stringify(glyph));

  for (const digit of '0123456789') write(fakeGlyph(`d${digit}`, digit, 30, 50));
  write(fakeGlyph('slash', '/', 20, 60));
  write(fakeGlyph('bar', '—', 60, 3));
  write(fakeGlyph('minus', '-', 30, 3));
  write(fakeGlyph('plus', '+', 30, 30));
  write(fakeGlyph('times', '×', 26, 26));
  write(fakeGlyph('divide', '÷', 28, 28));
  write(fakeGlyph('equals', '=', 30, 12));
  write(fakeGlyph('point', '.', 6, 6));
  write(fakeGlyph('lparen', '(', 14, 60));
  write(fakeGlyph('rparen', ')', 14, 60));

  return dir;
}

/** The box actually occupied by a piece's strokes. */
function bounds(strokes) {
  const points = strokes.flatMap((stroke) => stroke.points);
  return {
    left: Math.min(...points.map((p) => p.x)),
    right: Math.max(...points.map((p) => p.x)),
    top: Math.min(...points.map((p) => p.y)),
    bottom: Math.max(...points.map((p) => p.y))
  };
}

const dir = buildFakeBank();
const bank = composer.loadGlyphBank(dir);
const rng = composer.makeRng(7);
const options = { rng, jitter: 0 };

console.log('--- the bank loads ---');
check('every fabricated glyph is present', bank.size === 20, `got ${bank.size}`);

console.log('\n--- digits run left to right without overlapping ---');
const number = composer.digits(bank, '175', options);
check('three digits are wider than one', number.width > composer.EM * 1.5, `width ${number.width}`);
check('digits sit on the baseline', Math.abs(bounds(number.strokes).bottom) < 1);

console.log('\n--- a stacked fraction separates its parts ---');
// Each fabricated glyph is a single stroke, so a one-digit-over-one-digit
// fraction is exactly numerator, bar, denominator in that order.
const fraction = composer.stackedFraction(bank, 3, 4, options);
check('it is built from three strokes', fraction.strokes.length === 3, `got ${fraction.strokes.length}`);

const numeratorBox = bounds([fraction.strokes[0]]);
const barBox = bounds([fraction.strokes[1]]);
const denominatorBox = bounds([fraction.strokes[2]]);

check(
  'the numerator sits entirely above the denominator',
  numeratorBox.bottom < denominatorBox.top,
  `${numeratorBox.bottom} vs ${denominatorBox.top}`
);
check(
  'the bar lies between them',
  barBox.top > numeratorBox.bottom && barBox.bottom < denominatorBox.top,
  `bar ${barBox.top}..${barBox.bottom}`
);
check(
  'the bar overhangs both of them',
  barBox.right >= numeratorBox.right && barBox.right >= denominatorBox.right,
  `bar reaches ${barBox.right}`
);

console.log('\n--- a mixed number is one object, not two terms ---');
const mixed = composer.mixedNumber(bank, 3, 3, 4, { ...options, style: 'stacked' });
const spaced = composer.row(
  [composer.digits(bank, 3, options), composer.stackedFraction(bank, 3, 4, options)],
  composer.EM * 0.6
);
check('the whole part is set closer than an ordinary gap', mixed.width < spaced.width, `${mixed.width} vs ${spaced.width}`);

console.log('\n--- a power raises its exponent above the base ---');
const power = composer.superscript(bank, 3, 2, options);
const baseTop = Math.min(...power.strokes.slice(0, 1).flatMap((s) => s.points.map((p) => p.y)));
const exponentTop = Math.min(...power.strokes.slice(-1).flatMap((s) => s.points.map((p) => p.y)));
check('the exponent starts higher than the base', exponentTop < baseTop, `${exponentTop} vs ${baseTop}`);
check('the exponent is drawn smaller than the base', power.width < composer.digits(bank, 32, options).width);

console.log('\n--- a column right-aligns its rows under a rule ---');
const columnPiece = composer.column(
  bank,
  [composer.digits(bank, 175, options), composer.digits(bank, 46, options)],
  'plus',
  options
);
const columnBounds = bounds(columnPiece.strokes);
check('the rule is the lowest thing on the page', Math.abs(columnBounds.bottom) < composer.EM * 0.3, `bottom ${columnBounds.bottom}`);
check('the rows sit above the rule', columnBounds.top < -composer.EM, `top ${columnBounds.top}`);
check('the operator reaches the left edge', columnBounds.left < composer.EM * 0.1, `left ${columnBounds.left}`);

console.log('\n--- generated samples are well formed ---');
const samples = generate(60, { seed: 3, glyphsDir: dir });
check('the requested number came back', samples.length === 60, `got ${samples.length}`);
check(
  'every sample carries both labels',
  samples.every((s) => s.latex && s.plain),
  'some sample is missing a label'
);
check(
  'no stroke falls outside its canvas',
  samples.every((s) => {
    const box = bounds(s.strokes);
    return box.left >= 0 && box.top >= 0 && box.right <= s.width && box.bottom <= s.height;
  }),
  'a sample has ink off the page'
);
check(
  'the canvas is not mostly empty',
  samples.every((s) => {
    const box = bounds(s.strokes);
    return (box.right - box.left) * (box.bottom - box.top) > s.width * s.height * 0.1;
  }),
  'a sample is lost on a large blank canvas'
);

console.log('\n--- the mix covers every form, powers included ---');
const seen = new Set(samples.map((s) => s.form));
check('mixed numbers are generated', seen.has('mixed-stacked') || seen.has('mixed-slash'));
check(
  'powers are generated too, so the reader keeps them',
  seen.has('power'),
  'a set without powers would trade one error for another'
);
check('every declared share is reachable', FORMS.every((form) => form.share > 0));
check(
  'the shares sum to one',
  Math.abs(FORMS.reduce((sum, form) => sum + form.share, 0) - 1) < 1e-9,
  `sum ${FORMS.reduce((sum, form) => sum + form.share, 0)}`
);

console.log('\n--- a seed reproduces its run exactly ---');
check(
  'the same seed gives the same samples',
  JSON.stringify(generate(10, { seed: 42, glyphsDir: dir })) ===
    JSON.stringify(generate(10, { seed: 42, glyphsDir: dir }))
);
check(
  'a different seed gives different samples',
  JSON.stringify(generate(10, { seed: 42, glyphsDir: dir })) !==
    JSON.stringify(generate(10, { seed: 43, glyphsDir: dir }))
);

fs.rmSync(dir, { recursive: true, force: true });

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
