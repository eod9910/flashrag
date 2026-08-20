/**
 * Glyph capture: a bank of single handwritten symbols, for composing training
 * data that does not otherwise exist.
 *
 * No public corpus contains handwritten mixed numbers. CROHME, HME100K and
 * MathWriting are all drawn from academic and exam mathematics, where 3¾ never
 * appears, which is exactly why the recognizer reads a raised numerator as an
 * exponent - in the world it was trained on, that is the only thing it can be.
 *
 * The way out is the one Google used to fill the same kind of gap in
 * MathWriting: capture individual glyphs once, then stitch them into
 * expressions using computed positions. The label comes free because the
 * expression was generated rather than read, so there is no annotation step and
 * nothing to disagree about. Their data is licensed NonCommercial and unusable
 * here; the method is not, and applied to the writer's own hand it produces a
 * corpus that is theirs outright and personal to their handwriting - which is
 * the property that makes it fix this particular reader rather than handwriting
 * in general.
 *
 * Glyphs are stored normalised to their own bounding box, since the composer
 * needs to place them by size rather than by where on the page they were drawn.
 */
const express = require('express');
const fs = require('fs');
const path = require('path');

const { GLYPHS_DIR } = require('../services/glyphComposer');
const { generate } = require('../services/expressionGenerator');

const router = express.Router();

/**
 * The symbols worth capturing, and how many of each.
 *
 * Digits carry the most weight because they appear in every position of every
 * generated sample. The slash matters more than its frequency suggests: a
 * mixed number written with a diagonal slash is the exact form being misread,
 * and its slant is one of the things that has to vary.
 *
 * `id` is filename-safe; `symbol` is what gets written and what the label uses.
 */
const ALPHABET = [
  ...'0123456789'.split('').map((digit) => ({ id: `d${digit}`, symbol: digit, target: 10, hint: `the digit ${digit}` })),
  { id: 'slash', symbol: '/', target: 12, hint: 'a diagonal slash, as in ¾ written on one line' },
  { id: 'bar', symbol: '—', target: 10, hint: 'a horizontal bar, as drawn between a numerator and a denominator' },
  { id: 'plus', symbol: '+', target: 10, hint: 'a plus sign' },
  { id: 'minus', symbol: '-', target: 8, hint: 'a minus sign, shorter than a fraction bar' },
  { id: 'times', symbol: '×', target: 6, hint: 'a multiplication cross' },
  { id: 'divide', symbol: '÷', target: 6, hint: 'a division sign' },
  { id: 'equals', symbol: '=', target: 6, hint: 'an equals sign' },
  { id: 'point', symbol: '.', target: 6, hint: 'a decimal point' },
  { id: 'lparen', symbol: '(', target: 4, hint: 'an opening bracket' },
  { id: 'rparen', symbol: ')', target: 4, hint: 'a closing bracket' }
];

const BY_ID = new Map(ALPHABET.map((entry) => [entry.id, entry]));

function ensureDir() {
  if (!fs.existsSync(GLYPHS_DIR)) fs.mkdirSync(GLYPHS_DIR, { recursive: true });
}

/**
 * Moves a glyph to the origin and reports its size.
 *
 * Where on the canvas it happened to be drawn is an accident of capture and
 * carries no information; its proportions are the whole of what matters when
 * it is placed into a composed expression later.
 */
function normalise(strokes) {
  const points = strokes.flatMap((stroke) => stroke.points || []);
  if (points.length === 0) return null;

  const left = Math.min(...points.map((p) => p.x));
  const top = Math.min(...points.map((p) => p.y));
  const width = Math.max(...points.map((p) => p.x)) - left;
  const height = Math.max(...points.map((p) => p.y)) - top;

  return {
    width,
    height,
    strokes: strokes.map((stroke) => ({
      points: (stroke.points || []).map((p) => ({ x: p.x - left, y: p.y - top })),
      size: stroke.size,
      color: stroke.color
    }))
  };
}

/** GET /api/glyphs/alphabet - what to capture, with progress against it. */
router.get('/alphabet', (req, res) => {
  try {
    ensureDir();
    const counts = fs
      .readdirSync(GLYPHS_DIR)
      .filter((file) => file.endsWith('.json'))
      .reduce((acc, file) => {
        const glyphId = file.split('__')[0];
        acc[glyphId] = (acc[glyphId] || 0) + 1;
        return acc;
      }, {});

    res.json({
      success: true,
      alphabet: ALPHABET.map((entry) => ({ ...entry, captured: counts[entry.id] || 0 })),
      total: Object.values(counts).reduce((sum, n) => sum + n, 0),
      wanted: ALPHABET.reduce((sum, entry) => sum + entry.target, 0)
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/** POST /api/glyphs - body: { glyphId, strokes } */
router.post('/', (req, res) => {
  try {
    const { glyphId, strokes } = req.body;
    const entry = BY_ID.get(glyphId);

    if (!entry) return res.status(400).json({ success: false, error: `Unknown glyph: ${glyphId}` });
    if (!Array.isArray(strokes) || strokes.length === 0) {
      return res.status(400).json({ success: false, error: 'No strokes provided' });
    }

    const normalised = normalise(strokes);
    if (!normalised) return res.status(400).json({ success: false, error: 'Strokes contain no points' });

    ensureDir();

    const capturedAt = new Date().toISOString();
    const id = `${glyphId}__${capturedAt.replace(/[:.]/g, '-')}`;

    fs.writeFileSync(
      path.join(GLYPHS_DIR, `${id}.json`),
      JSON.stringify(
        {
          id,
          glyphId,
          symbol: entry.symbol,
          capturedAt,
          width: normalised.width,
          height: normalised.height,
          strokeCount: normalised.strokes.length,
          strokes: normalised.strokes
        },
        null,
        2
      )
    );

    res.json({ success: true, id, width: normalised.width, height: normalised.height });
  } catch (error) {
    console.error('[Glyphs] Save failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/glyphs/compose?count=&seed=&only=
 *
 * Returns composed expressions as strokes rather than images. Drawing happens
 * in the browser on purpose: the live canvas renders strokes through
 * perfect-freehand, and a generated sample that was drawn any other way would
 * differ from what the recognizer meets in use - which is the one thing
 * training data must not do.
 */
router.get('/compose', (req, res) => {
  try {
    const count = Math.min(Number(req.query.count) || 12, 500);
    const seed = Number(req.query.seed) || 1;
    const only = req.query.only || null;

    res.json({ success: true, samples: generate(count, { seed, only }) });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

const DATASET_DIR = path.join(__dirname, '..', '..', 'data', 'glyph-dataset');
const DATASET_IMAGES = path.join(DATASET_DIR, 'images');
const DATASET_MANIFEST = path.join(DATASET_DIR, 'dataset.jsonl');

/**
 * POST /api/glyphs/dataset
 *
 * Body: { samples: [{ id, form, latex, plain, imageDataUrl }] }
 *
 * Writes each sample as a PNG beside a line in a JSONL manifest, which is the
 * shape a fine-tune reads. The manifest is appended to rather than rewritten so
 * that batches accumulate across sessions - and so that a crash halfway through
 * a large run costs the current batch rather than the whole set.
 */
router.post('/dataset', (req, res) => {
  try {
    const { samples } = req.body;
    if (!Array.isArray(samples) || samples.length === 0) {
      return res.status(400).json({ success: false, error: 'No samples provided' });
    }

    fs.mkdirSync(DATASET_IMAGES, { recursive: true });

    const lines = [];
    let written = 0;

    for (const sample of samples) {
      if (!sample || typeof sample.imageDataUrl !== 'string' || !sample.imageDataUrl.includes(',')) continue;

      const name = `${path.basename(String(sample.id || `sample-${written}`))}.png`;
      fs.writeFileSync(
        path.join(DATASET_IMAGES, name),
        Buffer.from(sample.imageDataUrl.split(',')[1], 'base64')
      );

      lines.push(
        JSON.stringify({
          image: `images/${name}`,
          latex: sample.latex,
          plain: sample.plain,
          form: sample.form,
          // Generated rather than transcribed, and worth recording as such: a
          // later reader should never have to guess which samples were labelled
          // by a person and which were true by construction.
          labelSource: 'generated'
        })
      );
      written += 1;
    }

    if (written === 0) {
      return res.status(400).json({ success: false, error: 'No sample carried an image' });
    }

    fs.appendFileSync(DATASET_MANIFEST, `${lines.join('\n')}\n`);

    const total = fs.readFileSync(DATASET_MANIFEST, 'utf8').trim().split('\n').filter(Boolean).length;
    res.json({ success: true, written, total, manifest: DATASET_MANIFEST });
  } catch (error) {
    console.error('[Glyphs] Dataset write failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/** GET /api/glyphs/dataset - how much has been built so far. */
router.get('/dataset', (req, res) => {
  try {
    if (!fs.existsSync(DATASET_MANIFEST)) return res.json({ success: true, total: 0, byForm: {} });

    const rows = fs
      .readFileSync(DATASET_MANIFEST, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));

    const byForm = rows.reduce((acc, row) => {
      acc[row.form] = (acc[row.form] || 0) + 1;
      return acc;
    }, {});

    res.json({ success: true, total: rows.length, byForm, manifest: DATASET_MANIFEST });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/** DELETE /api/glyphs/:id - for throwing away a bad capture. */
router.delete('/:id', (req, res) => {
  try {
    const target = path.join(GLYPHS_DIR, `${path.basename(req.params.id)}.json`);
    if (!fs.existsSync(target)) return res.status(404).json({ success: false, error: 'Not found' });
    fs.unlinkSync(target);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
module.exports.ALPHABET = ALPHABET;
module.exports.GLYPHS_DIR = GLYPHS_DIR;
