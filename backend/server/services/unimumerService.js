/**
 * Uni-MuMER handwriting recognition.
 *
 * A Qwen2.5-VL-3B fine-tuned for handwritten mathematical expressions, run
 * locally through Ollama. It reads a rendered image rather than stroke data,
 * and on our own captured samples it reads 86% of them correctly against 58%
 * for raw Windows Ink and 45% for the stroke pipeline, with the entire gap
 * coming from two-dimensional notation: exponents, fractions and calculus.
 *
 * It is deliberately optional. Every failure path here returns null so the
 * caller falls back to stroke recognition rather than failing a student's
 * answer because a local model was not running.
 *
 * It is also maths-only: it has no concept of word boundaries and mangles
 * ordinary prose, so only maths surfaces should send an image.
 */

const { latexToPlainText } = require('./latexToPlainText');

const MODEL =
  process.env.UNIMUMER_MODEL || 'hf.co/mradermacher/Uni-MuMER-Qwen2.5-VL-3B-GGUF:Q4_K_M';
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const ENABLED = process.env.UNIMUMER_ENABLED !== 'false';

/** The prompt the model was evaluated with by its authors. */
const PROMPT =
  'I have an image of a handwritten mathematical expression. ' +
  'Please write out the expression of the formula in the image using LaTeX format.';

/**
 * A cold start loads roughly 3GB into VRAM and can take over a minute, so the
 * first request is given room. Once resident a read takes under two seconds.
 */
const REQUEST_TIMEOUT_MS = Number(process.env.UNIMUMER_TIMEOUT_MS || 120000);
const AVAILABILITY_TTL_MS = 60000;

/**
 * Ollama evicts an idle model after five minutes by default. Measured on this
 * machine, a warm read costs about 0.5s and a cold one 8.6s - so a student who
 * pauses to think between answers pays eight seconds for having thought.
 *
 * Asking the model to stay resident turns that into a cost paid once. It is
 * held in VRAM in exchange, which is the right trade for a writing surface
 * where every answer goes through it; set UNIMUMER_KEEP_ALIVE to '5m' or '0'
 * to give the memory back sooner.
 */
const KEEP_ALIVE = process.env.UNIMUMER_KEEP_ALIVE || '30m';

let availabilityCache = { checkedAt: 0, available: false };

async function fetchWithTimeout(url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Whether Ollama is up and the model is pulled. Cached briefly so a missing
 * Ollama does not add a failed connection to every recognition request.
 */
async function isAvailable() {
  if (!ENABLED) return false;

  const now = Date.now();
  if (now - availabilityCache.checkedAt < AVAILABILITY_TTL_MS) {
    return availabilityCache.available;
  }

  let available = false;
  try {
    const res = await fetchWithTimeout(`${OLLAMA_URL}/api/tags`, {}, 3000);
    if (res.ok) {
      const { models = [] } = await res.json();
      available = models.some((m) => m.name === MODEL);
    }
  } catch {
    available = false;
  }

  availabilityCache = { checkedAt: now, available };
  return available;
}

async function generateOnce(base64) {
  const res = await fetchWithTimeout(
    `${OLLAMA_URL}/api/generate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        prompt: PROMPT,
        images: [base64],
        stream: false,
        keep_alive: KEEP_ALIVE,
        options: { temperature: 0, num_predict: 512 },
      }),
    },
    REQUEST_TIMEOUT_MS
  );

  if (!res.ok) throw new Error(`ollama returned ${res.status}`);
  return ((await res.json()).response || '').trim();
}

/**
 * Reads a rendered handwriting image.
 *
 * Returns `{ text, raw }` on success and null when the model is unavailable or
 * could not produce a reading.
 *
 * `options` are passed to the LaTeX converter. Pass `{ mixedNumbers: true }`
 * when the image is one line of written arithmetic, such as a row of a column,
 * where `3 1 / 2` is three and a half rather than thirty-one halves.
 */
async function recognizeImage(imageDataUrl, options = {}) {
  if (!imageDataUrl || !(await isAvailable())) return null;

  const base64 = String(imageDataUrl).replace(/^data:image\/\w+;base64,/, '');
  if (!base64) return null;

  // Ollama intermittently returns an empty completion under sustained load.
  // Every sample that did so during benchmarking read correctly when asked
  // again, so an empty response is retried rather than treated as an answer.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const raw = await generateOnce(base64);
      if (!raw) continue;

      const text = latexToPlainText(raw, options);
      if (text) return { text, raw };
    } catch (error) {
      console.warn(`[Uni-MuMER] attempt ${attempt + 1} failed:`, error.message);
      // A timeout or an aborted request will not recover on a retry.
      if (error.name === 'AbortError') break;
    }
  }

  return null;
}

/**
 * Loads the model into memory without asking it to read anything.
 *
 * Called at startup so the first answer of a session is not the one that pays
 * the load. Never throws and never blocks the caller's own readiness: if the
 * model or Ollama is missing, recognition simply falls back to strokes.
 */
async function warmUp() {
  if (!(await isAvailable())) return false;

  try {
    const res = await fetchWithTimeout(
      `${OLLAMA_URL}/api/generate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: MODEL, keep_alive: KEEP_ALIVE }),
      },
      REQUEST_TIMEOUT_MS
    );
    return res.ok;
  } catch (error) {
    console.warn('[Uni-MuMER] warm-up failed:', error.message);
    return false;
  }
}

module.exports = { recognizeImage, isAvailable, warmUp, MODEL, KEEP_ALIVE };
