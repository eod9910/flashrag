#!/usr/bin/env node
/**
 * Recognition benchmark runner.
 *
 * Replays every captured handwriting sample through one or more recognizers and
 * reports how often each one reads your writing correctly, broken down by the
 * kind of notation involved.
 *
 * Adapters:
 *   math-pipeline  what the app actually runs (/api/math/recognize), including
 *                  the learned corrections, structures and neural candidate
 *   windows-ink    the raw base read, with none of the math layers on top
 *   vision         a vision model reading the rendered image
 *   unimumer       Uni-MuMER, a local maths-specific handwriting model, via Ollama
 *
 * Usage:
 *   node scripts/benchmark/run-recognition-benchmark.js
 *   node scripts/benchmark/run-recognition-benchmark.js --adapters math-pipeline,vision
 *   node scripts/benchmark/run-recognition-benchmark.js --category structure
 *
 * math-pipeline needs the backend running; vision needs an OpenAI key. Either
 * is skipped with a notice rather than failing the run.
 */

const fs = require('fs');
const path = require('path');

const { cropToInk } = require('./crop-to-ink');

const REPO_ROOT = path.join(__dirname, '..', '..');
const BACKEND_DIR = path.join(REPO_ROOT, 'backend');
const SAMPLES_DIR = path.join(BACKEND_DIR, 'data', 'recognition-benchmark', 'samples');
const RESULTS_DIR = path.join(BACKEND_DIR, 'data', 'recognition-benchmark', 'results');

/**
 * Dependencies are installed under backend/node_modules, not the repo root, so
 * they have to be resolved relative to the backend package rather than from
 * this script's own location.
 */
function requireFromBackend(moduleName) {
  return require(require.resolve(moduleName, { paths: [BACKEND_DIR] }));
}

const { scoreSample, summarize } = require(path.join(
  BACKEND_DIR,
  'server',
  'services',
  'recognitionScoring'
));

// ---------------------------------------------------------------------------
// Adapters
// ---------------------------------------------------------------------------

/**
 * The recognizer currently shipping: Windows Ink, driven through the C# bridge.
 * It is a prose recognizer, so expect it to hold up on words and fall over on
 * anything with two-dimensional layout.
 */
const windowsInkAdapter = {
  name: 'windows-ink',
  async available() {
    return process.platform === 'win32';
  },
  async recognize(sample) {
    const { recognizeStrokes } = require(path.join(
      BACKEND_DIR,
      'server',
      'services',
      'inkRecognitionService'
    ));
    const result = await recognizeStrokes(sample.strokes);
    return {
      text: result.text || '',
      alternatives: result.alternatives || [],
      error: result.success ? null : result.error || 'recognition failed',
    };
  },
};

const BACKEND_URL =
  process.env.BACKEND_URL ||
  `http://${process.env.BACKEND_HOST || 'localhost'}:${process.env.BACKEND_PORT || '3001'}`;

/**
 * The pipeline the app actually runs. The maths surface now sends a rendered
 * image alongside the strokes, so this sends both: the backend prefers the
 * image model when it can and falls back to the stroke layers when it cannot.
 *
 * This is the number that matters, because it is what a student experiences.
 * To measure the stroke layers alone, use `--no-images`.
 */
const mathPipelineAdapter = {
  name: 'math-pipeline',
  async available() {
    try {
      const res = await fetch(`${BACKEND_URL}/api/recognition-benchmark/samples`);
      return res.ok;
    } catch {
      return false;
    }
  },
  async recognize(sample, { sendImages = true } = {}) {
    const res = await fetch(`${BACKEND_URL}/api/math/recognize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        strokes: sample.strokes,
        imageDataUrl: sendImages ? sample.imageDataUrl : undefined,
      }),
    });

    if (!res.ok) {
      return { text: '', alternatives: [], error: `backend returned ${res.status}` };
    }

    const data = await res.json();
    // Score `recognized`, the reading the recognizer settled on. `expression`
    // is the evaluator's canonical rewrite of that reading - it turns `6 x 3`
    // into `6 * 3` so it can compute 18 - which is a correct interpretation but
    // no longer the notation the student wrote, and scoring it counted correct
    // reads as misses.
    return {
      text: data.recognized || data.expression || '',
      alternatives: [
        ...(data.expression && data.expression !== data.recognized ? [data.expression] : []),
        ...(data.alternatives || []),
      ],
      error: data.error || null,
    };
  },
};

const VISION_PROMPT = `You are transcribing a single handwritten mathematical expression.

Return ONLY the transcription, as plain text, using these conventions:
- exponents with ^ , e.g. x^2
- subscripts with _ , e.g. x_1
- fractions with / , wrapping the numerator or denominator in parentheses when it has more than one term, e.g. (x+1)/2
- square roots as sqrt(...)
- no spaces, except between words in ordinary English text
- keep Greek letters and integral signs as their unicode characters

If the writing is ordinary English words rather than mathematics, just transcribe the words.
Output the transcription and nothing else. No explanation, no code fences.`;

/**
 * Prefers an explicit environment variable, then falls back to the key already
 * configured inside the app so the benchmark works without extra setup.
 */
function resolveOpenAiKey() {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
  try {
    const settings = require(path.join(BACKEND_DIR, 'server', 'services', 'settings'));
    return settings.getApiKey('openai') || null;
  } catch {
    return null;
  }
}

const visionAdapter = {
  name: 'vision',
  async available() {
    return Boolean(resolveOpenAiKey());
  },
  async recognize(sample) {
    if (!sample.imageDataUrl) {
      return { text: '', alternatives: [], error: 'sample has no rendered image' };
    }

    const { OpenAI } = requireFromBackend('openai');
    const client = new OpenAI({ apiKey: resolveOpenAiKey() });

    const response = await client.chat.completions.create({
      model: process.env.VISION_MODEL || 'gpt-4o',
      temperature: 0,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: VISION_PROMPT },
            { type: 'image_url', image_url: { url: sample.imageDataUrl } },
          ],
        },
      ],
    });

    const text = (response.choices?.[0]?.message?.content || '').trim();
    return { text, alternatives: [], error: null };
  },
};

/**
 * Uni-MuMER, a Qwen2.5-VL-3B fine-tuned specifically for handwritten maths,
 * run locally through Ollama. Unlike the other adapters it reads the rendered
 * image rather than the stroke data, and it emits CROHME-style LaTeX, so its
 * output is converted to our flat convention before scoring.
 */
const UNIMUMER_MODEL =
  process.env.UNIMUMER_MODEL || 'hf.co/mradermacher/Uni-MuMER-Qwen2.5-VL-3B-GGUF:Q4_K_M';
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';

const UNIMUMER_PROMPT =
  'I have an image of a handwritten mathematical expression. ' +
  'Please write out the expression of the formula in the image using LaTeX format.';

/**
 * Reads one image with the maths model and nothing else. Several adapters share
 * this, differing only in the picture they hand over or the build they ask, so
 * any gap between their scores belongs to that one variable and not to some
 * other part of the pipeline. Run them together in one invocation: the same
 * samples scored twice minutes apart drift by about one sample per category,
 * which is enough to invent a result that is not there.
 */
function makeUnimumerAdapter({ name, prepareImage, model = UNIMUMER_MODEL }) {
  return {
    name,
    async available() {
      try {
        const res = await fetch(`${OLLAMA_URL}/api/tags`);
        if (!res.ok) return false;
        const { models = [] } = await res.json();
        return models.some((m) => m.name === model);
      } catch {
        return false;
      }
    },
    recognize: (sample) => readWithUnimumer(sample, prepareImage, model),
  };
}

async function readWithUnimumer(sample, prepareImage, model = UNIMUMER_MODEL) {
  const imageDataUrl = prepareImage ? prepareImage(sample) : sample.imageDataUrl;
  if (!imageDataUrl) {
      return { text: '', alternatives: [], error: 'sample has no rendered image' };
    }

    const { latexToPlainText } = require(path.join(
      BACKEND_DIR,
      'server',
      'services',
      'latexToPlainText'
    ));

    const base64 = imageDataUrl.replace(/^data:image\/\w+;base64,/, '');

    // Ollama intermittently returns an empty completion under sustained load.
    // Every sample that did so on the first pass read correctly when asked
    // again, so an empty result is treated as a transport hiccup, not an
    // answer, and does not count against the model.
    let raw = '';
    let lastError = null;
    for (let attempt = 0; attempt < 3 && !raw; attempt += 1) {
      try {
        const res = await fetch(`${OLLAMA_URL}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            prompt: UNIMUMER_PROMPT,
            images: [base64],
            stream: false,
            options: { temperature: 0, num_predict: 512 },
          }),
        });
        if (!res.ok) {
          lastError = `ollama returned ${res.status}`;
          continue;
        }
        raw = ((await res.json()).response || '').trim();
      } catch (error) {
        lastError = error.message;
      }
    }

    return {
      text: latexToPlainText(raw),
      alternatives: [],
      error: raw ? null : lastError || 'empty completion after 3 attempts',
    };
}

const unimumerAdapter = makeUnimumerAdapter({ name: 'unimumer' });

// The same model on the same handwriting, shown the writing rather than the
// sheet it sits on. Run these against `unimumer` to read the difference off
// directly.
//
// Cropping and enlarging together scored 7 points worse than the untouched
// sheet, and cost 21 points on single digits: a 0 blown up to fill the frame
// came back as the letter O, and a 1 as a stroke. The blank paper around a
// glyph is not waste, it is the cue for how big the glyph is. These two split
// the idea in half so the crop can be judged apart from the magnification.
const unimumerCroppedAdapter = makeUnimumerAdapter({
  name: 'unimumer-cropped',
  prepareImage: (sample) => cropToInk(sample.imageDataUrl, sample.strokes) || sample.imageDataUrl,
});

const unimumerCropped1xAdapter = makeUnimumerAdapter({
  name: 'unimumer-cropped-1x',
  prepareImage: (sample) =>
    cropToInk(sample.imageDataUrl, sample.strokes, { scale: 1 }) || sample.imageDataUrl,
});

// The same fine-tune, compressed less hard. What we run day to day is a 4-bit
// build of weights published at 16-bit, and the accuracy the authors report is
// for the uncompressed version. Telling a subscript 1 from a minus sign is
// exactly the kind of fine distinction 4-bit rounding would blunt, so this
// separates "the fine-tune cannot do it" from "our copy of it was squashed".
const unimumerQ8Adapter = makeUnimumerAdapter({
  name: 'unimumer-q8',
  model: 'hf.co/mradermacher/Uni-MuMER-Qwen2.5-VL-3B-GGUF:Q8_0',
});

const ADAPTERS = [
  mathPipelineAdapter,
  windowsInkAdapter,
  visionAdapter,
  unimumerAdapter,
  unimumerCroppedAdapter,
  unimumerCropped1xAdapter,
  unimumerQ8Adapter,
];

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const args = { adapters: ['math-pipeline', 'windows-ink'], category: null, sendImages: true };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--adapters') args.adapters = argv[++i].split(',').map((s) => s.trim());
    else if (argv[i] === '--category') args.category = argv[++i];
    else if (argv[i] === '--no-images') args.sendImages = false;
  }
  return args;
}

function loadSamples(category) {
  if (!fs.existsSync(SAMPLES_DIR)) return [];
  return fs
    .readdirSync(SAMPLES_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(SAMPLES_DIR, f), 'utf8')))
    .filter((s) => !category || s.category === category);
}

function pct(value) {
  return `${(value * 100).toFixed(0)}%`;
}

function printSummary(adapterName, summary) {
  console.log(`\n=== ${adapterName} ===`);
  console.log(
    `overall: ${pct(summary.overall.accuracy)} correct on ${summary.overall.samples} samples ` +
      `(mean character error ${summary.overall.meanCer.toFixed(2)})`
  );
  console.log('');
  console.log('category        n   correct  recoverable  unreadable');
  console.log('------------------------------------------------------');
  for (const [category, stats] of Object.entries(summary.byCategory)) {
    console.log(
      `${category.padEnd(14)} ${String(stats.samples).padStart(2)}   ` +
        `${pct(stats.accuracy).padStart(7)}  ${pct(stats.recoverableRate).padStart(11)}  ` +
        `${pct(stats.blindRate).padStart(10)}`
    );
  }
  console.log('');
  console.log(
    'recoverable = the right reading was offered, ranked below a wrong one. ' +
      'unreadable = never offered at all.'
  );
}

function printFailures(scored, limit = 15) {
  const failures = scored.filter((s) => !s.match);
  if (!failures.length) return;

  console.log(`\nfirst ${Math.min(limit, failures.length)} of ${failures.length} misreads:`);
  for (const f of failures.slice(0, limit)) {
    const note = f.blind ? '' : ` (correct reading was alternative #${f.alternativeRank})`;
    console.log(`  wrote ${JSON.stringify(f.expected)} -> read ${JSON.stringify(f.recognized)}${note}`);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const samples = loadSamples(args.category);

  if (!samples.length) {
    console.log('No samples found.');
    console.log(`Expected them in: ${SAMPLES_DIR}`);
    console.log('Capture some first at /dev/recognition-bench with the backend running.');
    process.exit(1);
  }

  console.log(`Loaded ${samples.length} samples${args.category ? ` in category "${args.category}"` : ''}.`);

  const report = { runAt: new Date().toISOString(), sampleCount: samples.length, adapters: {} };

  for (const adapterName of args.adapters) {
    const adapter = ADAPTERS.find((a) => a.name === adapterName);
    if (!adapter) {
      console.log(`\nSkipping unknown adapter "${adapterName}".`);
      continue;
    }
    if (!(await adapter.available())) {
      console.log(
        `\nSkipping "${adapterName}": not available (math-pipeline needs the backend ` +
          `running on ${BACKEND_URL}, windows-ink needs Windows, vision needs an OpenAI key, ` +
          `unimumer needs ${UNIMUMER_MODEL} pulled in Ollama).`
      );
      continue;
    }

    console.log(`\nRunning ${adapterName} over ${samples.length} samples...`);
    const scored = [];
    const startedAt = Date.now();

    for (const sample of samples) {
      let recognition;
      try {
        recognition = await adapter.recognize(sample, { sendImages: args.sendImages });
      } catch (error) {
        recognition = { text: '', alternatives: [], error: error.message };
      }

      scored.push({
        sampleId: sample.id,
        category: sample.category,
        error: recognition.error,
        ...scoreSample({
          expected: sample.expected,
          recognized: recognition.text,
          alternatives: recognition.alternatives,
        }),
      });
      process.stdout.write('.');
    }

    const elapsedMs = Date.now() - startedAt;
    process.stdout.write('\n');

    const summary = summarize(scored);
    summary.meanLatencyMs = Math.round(elapsedMs / samples.length);

    printSummary(adapterName, summary);
    console.log(`mean latency: ${summary.meanLatencyMs} ms per sample`);
    printFailures(scored);

    report.adapters[adapterName] = { summary, scored };
  }

  if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const outPath = path.join(RESULTS_DIR, `${report.runAt.replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(`\nFull results written to ${path.relative(REPO_ROOT, outPath)}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
