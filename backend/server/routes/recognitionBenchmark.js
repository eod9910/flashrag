/**
 * Recognition Benchmark Routes
 *
 * Captures labelled handwriting samples so recognizer accuracy can be measured
 * rather than guessed at. Samples are stored as raw strokes plus the ground
 * truth of what was written, which makes them replayable against any recognizer
 * we try later - and gives us the start of a labelled training corpus.
 */
const express = require('express');
const fs = require('fs');
const path = require('path');

const router = express.Router();

const DATA_DIR = path.join(__dirname, '..', '..', 'data', 'recognition-benchmark');
const SAMPLES_DIR = path.join(DATA_DIR, 'samples');
const PROMPTS_PATH = path.join(DATA_DIR, 'prompts.json');

function ensureSamplesDir() {
  if (!fs.existsSync(SAMPLES_DIR)) {
    fs.mkdirSync(SAMPLES_DIR, { recursive: true });
  }
}

/**
 * GET /api/recognition-benchmark/prompts
 */
router.get('/prompts', (req, res) => {
  try {
    const prompts = JSON.parse(fs.readFileSync(PROMPTS_PATH, 'utf8'));
    res.json(prompts);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/recognition-benchmark/samples
 *
 * Body: { promptId, category, expected, strokes, imageDataUrl?, notes? }
 */
router.post('/samples', (req, res) => {
  try {
    const { promptId, category, expected, strokes, imageDataUrl, notes } = req.body;

    if (!promptId || !expected) {
      return res.status(400).json({ success: false, error: 'promptId and expected are required' });
    }
    if (!Array.isArray(strokes) || strokes.length === 0) {
      return res.status(400).json({ success: false, error: 'No strokes provided' });
    }

    ensureSamplesDir();

    const capturedAt = new Date().toISOString();
    const id = `${promptId}__${capturedAt.replace(/[:.]/g, '-')}`;
    const sample = {
      id,
      promptId,
      category: category || 'uncategorised',
      expected,
      strokes,
      // The rendered image is kept alongside the strokes so image-based
      // recognizers can be measured on exactly the same samples.
      imageDataUrl: imageDataUrl || null,
      notes: notes || null,
      capturedAt,
      strokeCount: strokes.length,
      pointCount: strokes.reduce((sum, s) => sum + (s.points ? s.points.length : 0), 0),
    };

    fs.writeFileSync(path.join(SAMPLES_DIR, `${id}.json`), JSON.stringify(sample, null, 2));

    res.json({ success: true, id, capturedAt });
  } catch (error) {
    console.error('[RecognitionBenchmark] Save failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/recognition-benchmark/samples
 * Returns metadata only - stroke payloads are large and the runner reads them
 * straight off disk.
 */
router.get('/samples', (req, res) => {
  try {
    ensureSamplesDir();
    const files = fs.readdirSync(SAMPLES_DIR).filter((f) => f.endsWith('.json'));

    const samples = files.map((file) => {
      const sample = JSON.parse(fs.readFileSync(path.join(SAMPLES_DIR, file), 'utf8'));
      return {
        id: sample.id,
        promptId: sample.promptId,
        category: sample.category,
        expected: sample.expected,
        capturedAt: sample.capturedAt,
        strokeCount: sample.strokeCount,
        pointCount: sample.pointCount,
      };
    });

    const byPrompt = samples.reduce((acc, s) => {
      acc[s.promptId] = (acc[s.promptId] || 0) + 1;
      return acc;
    }, {});

    res.json({ success: true, count: samples.length, byPrompt, samples });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * DELETE /api/recognition-benchmark/samples/:id
 */
router.delete('/samples/:id', (req, res) => {
  try {
    const target = path.join(SAMPLES_DIR, `${path.basename(req.params.id)}.json`);
    if (!fs.existsSync(target)) {
      return res.status(404).json({ success: false, error: 'Sample not found' });
    }
    fs.unlinkSync(target);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
