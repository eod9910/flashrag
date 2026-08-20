/**
 * geminiStudyMaterialsService.js
 * Service for generating study materials (synopsis + flashcards) using Gemini's long context window
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');
const logger = require('../config/logger');

// NOTE: Model availability varies by API key/project and changes over time.
// We'll try a small set of common IDs, then (if needed) dynamically query ListModels.
const DEFAULT_GEMINI_MODEL = 'gemini-1.0-pro';

const MODELS_CACHE_TTL_MS = 10 * 60 * 1000;
let cachedModelList = { fetchedAt: 0, models: null };

// Cache the first working model we successfully used, to avoid repeatedly probing
// unsupported model IDs on every batch.
let cachedWorkingModelName = null;
const modelNotFoundCache = new Set();

function getGenAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set. Configure it in backend/.env and restart the backend.');
  }
  return new GoogleGenerativeAI(apiKey);
}

function getPreferredModelName() {
  return (process.env.GEMINI_MODEL && String(process.env.GEMINI_MODEL).trim()) || DEFAULT_GEMINI_MODEL;
}

function isModelNotFoundError(err) {
  const msg = String(err?.message || '');
  const status = err?.status || err?.response?.status;

  // Common shapes from @google/generative-ai:
  // - "... [404 Not Found] models/<id> is not found for API version ..."
  // - "... is not supported for generateContent ..."
  if (status === 404) return true;

  const lower = msg.toLowerCase();
  if (lower.includes('404') && lower.includes('not found') && lower.includes('models/')) return true;
  if (lower.includes('is not found for api version')) return true;
  if (lower.includes('is not supported for generatecontent')) return true;
  return false;
}

function stripModelsPrefix(modelName) {
  if (!modelName) return modelName;
  return modelName.startsWith('models/') ? modelName.slice('models/'.length) : modelName;
}

async function listAvailableGenerateContentModels() {
  const now = Date.now();
  if (cachedModelList.models && now - cachedModelList.fetchedAt < MODELS_CACHE_TTL_MS) {
    return cachedModelList.models;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set. Configure it in backend/.env and restart the backend.');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Failed to list Gemini models (${res.status}): ${text || res.statusText}`);
  }

  const data = await res.json();
  const models = (data?.models || [])
    .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
    .map((m) => m.name)
    .filter(Boolean);

  cachedModelList = { fetchedAt: now, models };
  return models;
}

async function generateWithModel(prompt, { modelName, generationConfig }) {
  const genAI = getGenAI();
  const model = genAI.getGenerativeModel({ model: modelName, generationConfig });
  const result = await model.generateContent(prompt);
  const response = await result.response;
  return response.text();
}

async function generateWithFallback(prompt, generationConfig) {
  const preferred = getPreferredModelName();

  const fallbackCandidates = Array.from(
    new Set([
      cachedWorkingModelName,
      preferred,
      DEFAULT_GEMINI_MODEL,
      // Newer/common IDs (availability varies by project/key)
      'gemini-2.5-flash',
      'gemini-2.0-flash',
      'gemini-2.0-flash-lite',
      'gemini-2.5-pro',
      // Common newer IDs (may not be enabled for all keys/projects)
      'gemini-1.5-flash',
      'gemini-1.5-pro',
      // Common older IDs
      'gemini-1.0-pro',
      'gemini-1.0-pro-latest',
      'gemini-1.0-pro-001',
    ].filter(Boolean))
  );

  let lastError = null;
  const tried = new Set();

  for (const modelName of fallbackCandidates) {
    try {
      if (modelNotFoundCache.has(modelName)) continue;
      tried.add(modelName);
      logger.info(`[Gemini] Using model: ${modelName}`);
      const text = await generateWithModel(prompt, { modelName, generationConfig });
      cachedWorkingModelName = modelName;
      return text;
    } catch (err) {
      lastError = err;
      if (isModelNotFoundError(err)) {
        modelNotFoundCache.add(modelName);
        logger.warn(`[Gemini] Model not found or unsupported: ${modelName}. Trying fallback...`);
        continue;
      }
      throw err;
    }
  }

  // If we only saw "model not found/unsupported", dynamically query ListModels and try any
  // that support generateContent.
  if (lastError && isModelNotFoundError(lastError)) {
    try {
      const available = await listAvailableGenerateContentModels();
      const dynamicCandidates = available
        .map(stripModelsPrefix)
        .filter((name) => name && !tried.has(name));

      if (dynamicCandidates.length) {
        logger.info(`[Gemini] ListModels found ${dynamicCandidates.length} generateContent-capable model(s). Trying them...`);
      } else {
        logger.warn(`[Gemini] ListModels returned no additional generateContent-capable models.`);
      }

      for (const modelName of dynamicCandidates) {
        try {
          tried.add(modelName);
          logger.info(`[Gemini] Using model from ListModels: ${modelName}`);
          const text = await generateWithModel(prompt, { modelName, generationConfig });
          cachedWorkingModelName = modelName;
          return text;
        } catch (err) {
          lastError = err;
          if (isModelNotFoundError(err)) {
            modelNotFoundCache.add(modelName);
            logger.warn(`[Gemini] Model not found or unsupported: ${modelName}. Trying next...`);
            continue;
          }
          throw err;
        }
      }

      const availablePreview = available.slice(0, 20).join(', ');
      throw new Error(
        `No compatible Gemini model found for generateContent. ` +
          `Tried: ${Array.from(tried).join(', ')}. ` +
          `Available (first 20): ${availablePreview}${available.length > 20 ? ', ...' : ''}`
      );
    } catch (listErr) {
      logger.error('[Gemini] Failed to list models for fallback:', listErr);
      // Fall through to original error.
    }
  }

  throw lastError || new Error('Gemini generation failed');
}

function stripMarkdownCodeFences(text) {
  let cleanedText = String(text || '').trim();

  // Remove ```json ... ``` or ``` ... ```
  if (cleanedText.startsWith('```json')) {
    cleanedText = cleanedText.replace(/^```json\s*/i, '').replace(/\s*```$/i, '');
  } else if (cleanedText.startsWith('```')) {
    cleanedText = cleanedText.replace(/^```\s*/i, '').replace(/\s*```$/i, '');
  }

  return cleanedText.trim();
}

function countOccurrences(haystack, needle) {
  const s = String(haystack || '');
  if (!needle) return 0;
  let count = 0;
  let idx = 0;
  while (true) {
    idx = s.indexOf(needle, idx);
    if (idx === -1) break;
    count++;
    idx += needle.length;
  }
  return count;
}

function splitOnFirstNDelimiters(input, delimiter, n) {
  const s = String(input || '');
  const delim = String(delimiter || '');
  if (!delim) return null;

  const parts = [];
  let start = 0;
  for (let i = 0; i < n; i++) {
    const idx = s.indexOf(delim, start);
    if (idx === -1) return null;
    parts.push(s.slice(start, idx));
    start = idx + delim.length;
  }
  parts.push(s.slice(start));
  return parts;
}

const NUMBERING_PREFIX = /^\s*\d+\s*[\)\.\:\-]\s*/;

/**
 * Whether a line begins a new flashcard rather than continuing the previous one.
 *
 * A record opens with a short type token immediately followed by the delimiter,
 * e.g. "term-definition|||". Prose continuing a previous field never looks like
 * that, because the model is told to keep pipes out of field text.
 */
function startsFlashcardRecord(line) {
  return /^\s*(?:\d+\s*[\)\.\:\-]\s*)?[A-Za-z][A-Za-z0-9 _-]{0,30}\|\|\|/.test(String(line || ''));
}

/**
 * Group the model's output into one chunk per flashcard.
 *
 * A field is occasionally wrapped across lines, so a record runs until the next
 * line that opens a record. Merging blindly until enough delimiters appear -- as
 * this used to -- makes a card that is missing a field swallow the card after
 * it, so both are lost and the survivor holds raw delimiters in its answer.
 */
function groupFlashcardRecords(lines) {
  const records = [];
  for (const raw of lines) {
    const line = String(raw || '').trim();
    if (!line) continue;

    if (startsFlashcardRecord(line)) {
      records.push(line.replace(NUMBERING_PREFIX, ''));
    } else if (records.length && line.includes('|||') === false) {
      // Continuation of the field the previous line ended on.
      records[records.length - 1] += ' ' + line;
    }
    // Anything else is preamble or commentary; ignore it.
  }
  return records;
}

function parseDelimitedFlashcards(text, { limit } = {}) {
  const cleaned = stripMarkdownCodeFences(text);
  const lines = String(cleaned || '').split(/\r?\n/);

  const out = [];
  const max = typeof limit === 'number' && Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : Infinity;

  for (const record of groupFlashcardRecords(lines)) {
    if (out.length >= max) break;

    // A record short of its six fields is incomplete. Drop it rather than
    // guessing which field the model left out.
    if (countOccurrences(record, '|||') < 5) continue;

    const parts = splitOnFirstNDelimiters(record, '|||', 5);
    if (!parts || parts.length !== 6) continue;

    const [type, difficulty, reference, tagsCsv, front, back] = parts.map((p) =>
      String(p || '').replace(/\s+/g, ' ').trim()
    );
    if (!front || !back) continue;

    // Field text is never allowed to contain the delimiter, so a leftover pipe
    // means this record is still tangled with another. Refuse it.
    if (front.includes('|||') || back.includes('|||')) continue;

    out.push({
      type,
      front,
      back,
      difficulty,
      tags: tagsCsv ? tagsCsv.split(',').map((t) => t.trim()).filter(Boolean) : [],
      reference,
    });
  }

  return out;
}

function normalizeText(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function flashcardKey(card) {
  const front = normalizeText(card?.front);
  const back = normalizeText(card?.back);
  return `${front}||${back}`;
}

function dedupeMergeFlashcards(existing, additions) {
  const out = Array.isArray(existing) ? [...existing] : [];
  const seen = new Set(out.map(flashcardKey));
  const seenFront = new Set(out.map((c) => normalizeText(c?.front)));

  for (const c of Array.isArray(additions) ? additions : []) {
    const k = flashcardKey(c);
    const fk = normalizeText(c?.front);
    if (!c?.front || !c?.back) continue;
    if (seen.has(k)) continue;
    // Avoid duplicate "front" prompts even if the back differs slightly.
    if (fk && seenFront.has(fk)) continue;

    out.push(c);
    seen.add(k);
    if (fk) seenFront.add(fk);
  }

  return out;
}

/**
 * Best-effort "JSON repair" for common LLM output mistakes:
 * - unquoted object keys (foo: "bar")
 * - single-quoted keys/strings ('foo': 'bar')
 * - trailing commas
 * - leading/trailing commentary or code fences (handled elsewhere)
 *
 * This is intentionally conservative. It won't fix truly truncated output.
 */
function repairJsonLikeString(input) {
  let s = String(input || '').trim();

  // Normalize curly quotes
  s = s
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");

  // Remove trailing commas: { "a": 1, } or [1,2,]
  s = s.replace(/,\s*([}\]])/g, '$1');

  // Quote single-quoted keys: {'a': 1} -> {"a": 1}
  s = s.replace(/([{,]\s*)'([^']+)'\s*:/g, '$1"$2":');

  // Quote unquoted keys: {a: 1} -> {"a": 1}
  // Allow hyphens since models sometimes emit keys like "cards-to-generate".
  // Note: keep it to simple identifier-like keys to avoid breaking content.
  s = s.replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_-]*)\s*:/g, '$1"$2":');

  // Convert single-quoted string values to double-quoted
  // : 'text' -> : "text"
  // Also escape embedded double quotes (rare after normalization) and preserve backslashes.
  s = s.replace(/:\s*'([^'\\]*(?:\\.[^'\\]*)*)'\s*([,}\]])/g, (_m, val, tail) => {
    const v = String(val)
      .replace(/"/g, '\\"');
    return `: "${v}"${tail}`;
  });

  // Escape raw newlines that appear *inside* JSON strings (a common LLM mistake).
  // This is best-effort and won't fix truly truncated output.
  {
    let out = '';
    let inString = false;
    let escaped = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];

      if (inString) {
        if (escaped) {
          escaped = false;
          out += ch;
          continue;
        }
        if (ch === '\\') {
          escaped = true;
          out += ch;
          continue;
        }
        if (ch === '"') {
          inString = false;
          out += ch;
          continue;
        }
        if (ch === '\n') {
          out += '\\n';
          continue;
        }
        if (ch === '\r') {
          // drop CR, keep as escaped newline
          out += '\\n';
          // if next is \n, it will be handled above
          continue;
        }
        out += ch;
        continue;
      }

      if (ch === '"') {
        inString = true;
        out += ch;
        continue;
      }

      out += ch;
    }
    s = out;
  }

  return s;
}

/**
 * Extracts the first balanced JSON object/array substring from text.
 * This helps when the model adds extra commentary before/after JSON.
 */
function extractFirstJsonSubstring(text) {
  const s = String(text || '');
  let start = -1;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '{' || ch === '[') {
      start = i;
      break;
    }
  }
  if (start === -1) return null;

  const open = s[start];
  const close = open === '{' ? '}' : ']';

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < s.length; i++) {
    const ch = s[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === open) depth++;
    if (ch === close) {
      depth--;
      if (depth === 0) {
        return s.slice(start, i + 1);
      }
    }
  }

  // No balanced close (likely truncated output)
  return null;
}

function parseJsonOrThrow(text, { expect, label } = {}) {
  const cleaned = stripMarkdownCodeFences(text);

  try {
    const parsed = JSON.parse(cleaned);
    if (expect === 'array' && !Array.isArray(parsed)) throw new Error('Expected JSON array');
    if (expect === 'object' && (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))) {
      throw new Error('Expected JSON object');
    }
    return parsed;
  } catch (err) {
    // Fallback: try extracting a balanced JSON substring.
    const extracted = extractFirstJsonSubstring(cleaned);
    const candidates = [];
    if (extracted) candidates.push(extracted);
    candidates.push(cleaned);

    let last = err;
    for (const c of candidates) {
      try {
        const parsed = JSON.parse(c);
        if (expect === 'array' && !Array.isArray(parsed)) throw new Error('Expected JSON array');
        if (expect === 'object' && (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))) {
          throw new Error('Expected JSON object');
        }
        return parsed;
      } catch (e1) {
        last = e1;
        // Try a conservative repair pass.
        try {
          const repaired = repairJsonLikeString(c);
          const parsed2 = JSON.parse(repaired);
          if (expect === 'array' && !Array.isArray(parsed2)) throw new Error('Expected JSON array');
          if (expect === 'object' && (typeof parsed2 !== 'object' || parsed2 === null || Array.isArray(parsed2))) {
            throw new Error('Expected JSON object');
          }
          return parsed2;
        } catch (e2) {
          last = e2;
        }
      }
    }

    try {
      const previewStart = cleaned.slice(0, 600);
      const previewEnd = cleaned.length > 600 ? cleaned.slice(Math.max(0, cleaned.length - 260)) : '';
      logger.warn(
        `[Gemini] JSON parse failed${label ? ` (${label})` : ''}: ${String(last?.message || last)}\n` +
          `--- response preview (start) ---\n${previewStart}\n` +
          `--- response preview (end) ---\n${previewEnd}\n`
      );
    } catch {
      // ignore logging failures
    }

    throw last;
  }
}

/**
 * Generate study materials (synopsis + flashcards) from document markdown
 * @param {string} documentMarkdown - Full document content in markdown
 * @param {object} settings - Generation settings
 * @param {string} settings.subject - Subject category (e.g., "Philosophy", "History")
 * @param {string[]} settings.flashcardTypes - Types of flashcards to generate
 * @param {number} settings.cardsToGenerate - Number of flashcards to generate
 * @param {string} settings.notesDetail - Detail level for synopsis ("brief", "standard", "comprehensive")
 * @param {string} settings.documentTitle - Title of the document
 * @returns {Promise<{synopsis: object, flashcards: array}>}
 */
async function generateStudyMaterials(documentMarkdown, settings) {
  try {
    logger.info(`[Gemini] Generating study materials for document: ${settings.documentTitle}`);
    logger.info(`[Gemini] Settings:`, {
      subject: settings.subject,
      flashcardTypes: settings.flashcardTypes,
      cardsToGenerate: settings.cardsToGenerate,
      notesDetail: settings.notesDetail
    });

    // We intentionally split this into multiple smaller calls.
    // A single "synopsis + N flashcards" response often exceeds output token limits and gets truncated,
    // causing invalid JSON and 500s.

    const startTime = Date.now();

    const synopsis = await generateSynopsis(documentMarkdown, settings);
    const flashcards = await generateFlashcardsInBatches(documentMarkdown, settings);

    const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);
    logger.info(`[Gemini] Generated synopsis + ${flashcards.length} flashcards in ${elapsedTime}s`);

    return { synopsis, flashcards };

  } catch (error) {
    logger.error(`[Gemini] Error generating study materials:`, error);
    throw new Error(`Failed to generate study materials: ${error.message}`);
  }
}

/**
 * Build the prompt for synopsis generation (JSON object)
 */
function buildSynopsisPrompt(documentMarkdown, settings) {
  const { subject, notesDetail, documentTitle } = settings;

  const detailLevels = {
    brief: 'concise bullet points covering only the most essential concepts',
    standard: 'comprehensive bullet points covering main themes, key concepts, and important details',
    comprehensive: 'detailed, in-depth notes covering all major themes, concepts, arguments, evidence, and nuances'
  };

  const detailDescription = detailLevels[notesDetail] || detailLevels.standard;

  // Keep synopsis bounded; long quotes are a common source of broken JSON escaping/truncation.
  return `You are an expert educator creating study notes for a ${subject} document.

DOCUMENT TITLE: "${documentTitle}"

DOCUMENT CONTENT:
${documentMarkdown}

TASK: Create a synopsis/notes object.

SYNOPSIS REQUIREMENTS:
- Detail level: ${detailDescription}
- Keep all string fields reasonably short.
- Do NOT include long verbatim quotes. If you must reference a quote, paraphrase it.
- Return STRICT JSON: use double quotes for all keys and string values.
- If you need to include a double quote character inside a string, escape it as \\\"
- Ensure any newlines in string values are escaped as \\n (no raw newlines inside JSON strings).

OUTPUT FORMAT:
Return ONLY a valid JSON object (no markdown, no code fences) with this structure:

{
  "mainThemes": [{ "title": "…", "description": "…", "significance": "…" }],
  "keyConcepts": [{ "term": "…", "definition": "…", "explanation": "…", "examples": ["…"] }],
  "chapterSummaries": [{ "chapter": "…", "summary": "…" }]
}`;
}

function buildFlashcardsPrompt(documentMarkdown, settings, count) {
  const { subject, flashcardTypes, documentTitle, difficultyLevel } = settings;

  const types = Array.isArray(flashcardTypes) && flashcardTypes.length ? flashcardTypes : ['question-answer'];
  const typesList = types.join(', ');

  const difficulty = String(difficultyLevel || 'mixed').toLowerCase();
  const difficultyGuidance =
    difficulty === 'beginner'
      ? 'Focus mostly on easy cards, some medium, and very few hard (about 60% easy / 35% medium / 5% hard).'
      : difficulty === 'intermediate'
        ? 'Focus mostly on medium cards, with some easy and some hard (about 25% easy / 60% medium / 15% hard).'
        : difficulty === 'advanced'
          ? 'Include many challenging cards (about 10% easy / 50% medium / 40% hard).'
          : 'Use a balanced spread (about 30% easy / 50% medium / 20% hard).';

  return `You are an expert educator creating flashcards for a ${subject} document.

DOCUMENT TITLE: "${documentTitle}"

DOCUMENT CONTENT:
${documentMarkdown}

TASK:
- Generate exactly ${count} flashcards.
- Allowed flashcard types: ${typesList}
- Vary difficulty: easy, medium, hard. ${difficultyGuidance}
- Keep fronts/backs concise:
  - front: <= 140 characters, single line
  - back: <= 280 characters, single line (1-2 sentences max)
  - no raw newlines in any string field
- Return STRICT JSON: use double quotes for all keys and string values.
- If you need to include a double quote character inside a string, escape it as \\\"
- Ensure any newlines in string values are escaped as \\n (no raw newlines inside JSON strings).

OUTPUT FORMAT:
Return ONLY a valid JSON array (no markdown, no code fences):

[
  {
    "type": "question-answer",
    "front": "…",
    "back": "…",
    "difficulty": "easy|medium|hard",
    "tags": ["tag1", "tag2"],
    "reference": "Chapter/section"
  }
]`;
}

function buildRegenerateFlashcardsPrompt(documentMarkdown, existingSynopsis, settings, count) {
  const { subject, flashcardTypes, documentTitle, difficultyLevel } = settings;
  const types = Array.isArray(flashcardTypes) && flashcardTypes.length ? flashcardTypes : ['question-answer'];
  const typesList = types.join(', ');

  const difficulty = String(difficultyLevel || 'mixed').toLowerCase();
  const difficultyGuidance =
    difficulty === 'beginner'
      ? 'Bias toward easy cards, with some medium and very few hard.'
      : difficulty === 'intermediate'
        ? 'Bias toward medium cards, with some easy and some hard.'
        : difficulty === 'advanced'
          ? 'Include many hard cards along with medium.'
          : 'Use a balanced mix of easy/medium/hard.';

  return `You are an expert educator creating flashcards for a ${subject} document.

DOCUMENT: "${documentTitle}"

SYNOPSIS (for context):
${JSON.stringify(existingSynopsis || {}, null, 2)}

DOCUMENT CONTENT:
${documentMarkdown}

TASK:
- Generate exactly ${count} NEW flashcards (do not repeat the same question wording).
- Use these types: ${typesList}
- Difficulty guidance: ${difficultyGuidance}
- Keep fronts/backs concise:
  - front: <= 140 characters, single line
  - back: <= 280 characters, single line (1-2 sentences max)
  - no raw newlines in any string field
- Return STRICT JSON: use double quotes for all keys and string values.
- If you need to include a double quote character inside a string, escape it as \\\"
- Ensure any newlines in string values are escaped as \\n (no raw newlines inside JSON strings).

OUTPUT FORMAT:
Return ONLY a valid JSON array (no markdown, no code fences):
[
  {
    "type": "question-answer",
    "front": "Question",
    "back": "Answer",
    "difficulty": "easy|medium|hard",
    "tags": ["tag1", "tag2"],
    "reference": "Chapter/section"
  }
]`;
}

function buildRegenerateFlashcardsPromptDelimited(documentMarkdown, existingSynopsis, settings, count) {
  const { subject, flashcardTypes, documentTitle, difficultyLevel } = settings;
  const types = Array.isArray(flashcardTypes) && flashcardTypes.length ? flashcardTypes : ['question-answer'];
  const typesList = types.join(', ');

  const difficulty = String(difficultyLevel || 'mixed').toLowerCase();
  const difficultyGuidance =
    difficulty === 'beginner'
      ? 'Bias toward easy cards, with some medium and very few hard.'
      : difficulty === 'intermediate'
        ? 'Bias toward medium cards, with some easy and some hard.'
        : difficulty === 'advanced'
          ? 'Include many hard cards along with medium.'
          : 'Use a balanced mix of easy/medium/hard.';

  return `You are an expert educator creating flashcards for a ${subject} document.

DOCUMENT: "${documentTitle}"

SYNOPSIS (for context):
${JSON.stringify(existingSynopsis || {}, null, 2)}

DOCUMENT CONTENT:
${documentMarkdown}

TASK:
- Generate exactly ${count} NEW flashcards (different wording each time).
- Allowed types: ${typesList}
- Difficulty guidance: ${difficultyGuidance}
- Keep fronts/backs concise:
  - front: <= 140 characters, single line
  - back: <= 280 characters, single line (1-2 sentences max)
- Do NOT include the delimiter string "|||".

OUTPUT FORMAT (STRICT):
Return exactly ${count} lines.
Each line must have 6 fields separated by "|||", in this order:

type|||difficulty|||reference|||tags_csv|||front|||back

Where:
- type is one of: ${typesList}
- difficulty is one of: easy, medium, hard
- reference is a short chapter/section label (no pipes)
- tags_csv is comma-separated tags (no pipes)
- front/back are plain text (no pipes, no newlines)

Return ONLY those lines. No markdown, no numbering, no extra text.`;
}

function buildAppendFlashcardsPromptDelimited(documentMarkdown, existingSynopsis, existingFlashcards, settings, count) {
  const { subject, flashcardTypes, documentTitle, difficultyLevel } = settings;
  const types = Array.isArray(flashcardTypes) && flashcardTypes.length ? flashcardTypes : ['question-answer'];
  const typesList = types.join(', ');

  const difficulty = String(difficultyLevel || 'mixed').toLowerCase();
  const difficultyGuidance =
    difficulty === 'beginner'
      ? 'Bias toward easy cards, with some medium and very few hard.'
      : difficulty === 'intermediate'
        ? 'Bias toward medium cards, with some easy and some hard.'
        : difficulty === 'advanced'
          ? 'Include many hard cards along with medium.'
          : 'Use a balanced mix of easy/medium/hard.';

  const existingFronts = (Array.isArray(existingFlashcards) ? existingFlashcards : [])
    .map((c) => String(c?.front || '').trim())
    .filter(Boolean)
    .slice(0, 200);

  const targetReferenceRaw = settings?.reference || settings?.chapter || settings?.setId || '';
  const targetReference = String(targetReferenceRaw || '').trim();
  const focusGuidance = targetReference
    ? `\n\nFOCUS:\n- ONLY create flashcards about this chapter/section: "${targetReference}".\n- Set the reference field to exactly: "${targetReference}" for every line.`
    : '';

  return `You are an expert educator creating flashcards for a ${subject} document.

DOCUMENT: "${documentTitle}"

SYNOPSIS (for context):
${JSON.stringify(existingSynopsis || {}, null, 2)}

EXISTING FLASHCARDS (DO NOT DUPLICATE THESE FRONTS):
${existingFronts.map((f) => `- ${f}`).join('\n')}

DOCUMENT CONTENT:
${documentMarkdown}

TASK:
- Generate exactly ${count} NEW flashcards that do NOT repeat any existing flashcard fronts above.
- Avoid semantic duplicates (do not ask the same question in different wording).
- Allowed types: ${typesList}
- Difficulty guidance: ${difficultyGuidance}
- Keep fronts/backs concise:
  - front: <= 140 characters, single line
  - back: <= 280 characters, single line (1-2 sentences max)
- Do NOT include the delimiter string "|||".
${focusGuidance}

OUTPUT FORMAT (STRICT):
Return exactly ${count} lines.
Each line must have 6 fields separated by "|||", in this order:

type|||difficulty|||reference|||tags_csv|||front|||back

Where:
- type is one of: ${typesList}
- difficulty is one of: easy, medium, hard
- reference is a short chapter/section label (no pipes)
- tags_csv is comma-separated tags (no pipes)
- front/back are plain text (no pipes, no newlines)

Return ONLY those lines. No markdown, no numbering, no extra text.`;
}

async function generateSynopsis(documentMarkdown, settings) {
  const generationConfig = {
    temperature: 0.3,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 4096,
    responseMimeType: 'application/json',
  };

  const prompt = buildSynopsisPrompt(documentMarkdown, settings);

  logger.info('[Gemini] Generating synopsis...');
  const text = await generateWithFallback(prompt, generationConfig);
  const synopsis = parseJsonOrThrow(text, { expect: 'object', label: 'synopsis' });

  // Ensure required keys exist (best-effort defaults)
  synopsis.mainThemes = Array.isArray(synopsis.mainThemes) ? synopsis.mainThemes : [];
  synopsis.keyConcepts = Array.isArray(synopsis.keyConcepts) ? synopsis.keyConcepts : [];
  synopsis.chapterSummaries = Array.isArray(synopsis.chapterSummaries) ? synopsis.chapterSummaries : [];

  return synopsis;
}

async function generateFlashcardsBatch(documentMarkdown, settings, count, { temperature } = {}) {
  const generationConfig = {
    temperature: typeof temperature === 'number' ? temperature : 0.4,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 2048,
    responseMimeType: 'application/json',
  };

  const prompt = buildFlashcardsPrompt(documentMarkdown, settings, count);
  const text = await generateWithFallback(prompt, generationConfig);
  const flashcards = parseJsonOrThrow(text, { expect: 'array', label: 'flashcards-batch' });
  return flashcards;
}

async function regenerateFlashcardsBatch(documentMarkdown, existingSynopsis, settings, count, { temperature } = {}) {
  const generationConfig = {
    temperature: typeof temperature === 'number' ? temperature : 0.5,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 2048,
  };

  const prompt = buildRegenerateFlashcardsPromptDelimited(documentMarkdown, existingSynopsis, settings, count);
  const text = await generateWithFallback(prompt, generationConfig);

  const out = parseDelimitedFlashcards(text, { limit: count });
  if (!out.length) {
    throw new Error(`No delimited flashcards parsed from model output (requested ${count}).`);
  }
  return out.slice(0, count);
}

async function appendFlashcardsBatch(documentMarkdown, existingSynopsis, existingFlashcards, settings, count, { temperature } = {}) {
  const generationConfig = {
    temperature: typeof temperature === 'number' ? temperature : 0.5,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 2048,
  };

  const prompt = buildAppendFlashcardsPromptDelimited(documentMarkdown, existingSynopsis, existingFlashcards, settings, count);
  const text = await generateWithFallback(prompt, generationConfig);

  const out = parseDelimitedFlashcards(text, { limit: count });
  if (!out.length) {
    throw new Error(`No delimited flashcards parsed from model output (requested ${count}).`);
  }

  const targetReferenceRaw = settings?.reference || settings?.chapter || settings?.setId || '';
  const targetReference = String(targetReferenceRaw || '').trim();
  if (targetReference) {
    for (const c of out) {
      c.reference = targetReference;
    }
  }

  return out.slice(0, count);
}

async function generateFlashcardsInBatches(documentMarkdown, settings) {
  const total = Math.max(1, Number(settings.cardsToGenerate) || 1);

  // Keep each response small to avoid truncation and broken JSON.
  const batchSize = 10;
  const batches = Math.ceil(total / batchSize);

  const out = [];

  for (let i = 0; i < batches; i++) {
    const remaining = total - out.length;
    const count = Math.min(batchSize, remaining);

    logger.info(`[Gemini] Generating flashcards batch ${i + 1}/${batches} (${count} card(s))...`);

    try {
      const batch = await generateFlashcardsBatch(documentMarkdown, settings, count, { temperature: 0.4 });
      if (Array.isArray(batch)) out.push(...batch);
    } catch (err) {
      // One retry with more conservative generation settings.
      logger.warn(`[Gemini] Flashcards batch ${i + 1} failed to parse; retrying with lower temperature...`, err);
      const batch = await generateFlashcardsBatch(documentMarkdown, settings, count, { temperature: 0.2 });
      if (Array.isArray(batch)) out.push(...batch);
    }
  }

  return out.slice(0, total);
}

/**
 * Regenerate flashcards only (keeping existing synopsis)
 * @param {string} documentMarkdown - Full document content
 * @param {object} existingSynopsis - Previously generated synopsis
 * @param {object} settings - Flashcard generation settings
 * @returns {Promise<array>} New flashcards
 */
async function regenerateFlashcards(documentMarkdown, existingSynopsis, settings) {
  try {
    logger.info(`[Gemini] Regenerating flashcards for document: ${settings.documentTitle}`);
    const total = Math.max(1, Number(settings.cardsToGenerate) || 1);
    const batchSize = 5;

    const out = [];

    // Gemini sometimes returns fewer delimited lines than requested even with strict prompting.
    // Keep generating until we reach `total` (bounded by a max attempt count to prevent infinite loops).
    const maxBatches = Math.max(10, Math.ceil(total / batchSize) * 5);
    let i = 0;

    while (out.length < total && i < maxBatches) {
      const remaining = total - out.length;
      const count = Math.min(batchSize, remaining);

      logger.info(`[Gemini] Regenerating flashcards batch ${i + 1}/${maxBatches} (${count} card(s))...`);

      try {
        const batch = await regenerateFlashcardsBatch(documentMarkdown, existingSynopsis, settings, count, { temperature: 0.6 });
        if (Array.isArray(batch) && batch.length) out.push(...batch.slice(0, count));
        else throw new Error('Empty batch');
      } catch (err) {
        logger.warn(`[Gemini] Regenerate batch ${i + 1} failed to parse; retrying with lower temperature...`, err);
        const batch = await regenerateFlashcardsBatch(documentMarkdown, existingSynopsis, settings, count, { temperature: 0.2 });
        if (Array.isArray(batch) && batch.length) out.push(...batch.slice(0, count));
        else throw new Error('Empty batch after retry');
      }

      i++;
    }

    logger.info(`[Gemini] Successfully regenerated ${out.length} flashcards`);

    if (out.length < total) {
      throw new Error(`Only regenerated ${out.length}/${total} flashcards after ${i} batch attempt(s).`);
    }

    return out.slice(0, total);

  } catch (error) {
    logger.error(`[Gemini] Error regenerating flashcards:`, error);
    throw new Error(`Failed to regenerate flashcards: ${error.message}`);
  }
}

/**
 * Append additional flashcards without deleting existing ones.
 * @param {string} documentMarkdown
 * @param {object} existingSynopsis
 * @param {array} existingFlashcards
 * @param {object} settings - uses settings.cardsToGenerate as the "additional count"
 * @returns {Promise<array>} merged flashcards array
 */
async function appendFlashcards(documentMarkdown, existingSynopsis, existingFlashcards, settings) {
  try {
    const additional = Math.max(1, Number(settings.cardsToGenerate) || 1);
    logger.info(`[Gemini] Appending ${additional} flashcards for document: ${settings.documentTitle}`);

    const batchSize = 5;
    const maxBatches = Math.max(10, Math.ceil(additional / batchSize) * 6);

    const merged = Array.isArray(existingFlashcards) ? [...existingFlashcards] : [];
    let attempts = 0;
    const startCount = merged.length;
    const targetTotal = startCount + additional;

    while (merged.length < targetTotal && attempts < maxBatches) {
      const remaining = targetTotal - merged.length;
      const count = Math.min(batchSize, remaining);

      logger.info(`[Gemini] Appending flashcards batch ${attempts + 1}/${maxBatches} (${count} card(s))...`);

      try {
        const batch = await appendFlashcardsBatch(documentMarkdown, existingSynopsis, merged, settings, count, { temperature: 0.6 });
        const next = dedupeMergeFlashcards(merged, batch);
        merged.splice(0, merged.length, ...next);
      } catch (err) {
        logger.warn(`[Gemini] Append batch ${attempts + 1} failed to parse; retrying with lower temperature...`, err);
        const batch = await appendFlashcardsBatch(documentMarkdown, existingSynopsis, merged, settings, count, { temperature: 0.2 });
        const next = dedupeMergeFlashcards(merged, batch);
        merged.splice(0, merged.length, ...next);
      }

      attempts++;
    }

    logger.info(`[Gemini] Append complete: ${merged.length - startCount} new flashcards added (total ${merged.length})`);

    if (merged.length < targetTotal) {
      throw new Error(`Only appended ${merged.length - startCount}/${additional} flashcards after ${attempts} batch attempt(s).`);
    }

    return merged;
  } catch (error) {
    logger.error(`[Gemini] Error appending flashcards:`, error);
    throw new Error(`Failed to append flashcards: ${error.message}`);
  }
}

module.exports = {
  generateStudyMaterials,
  regenerateFlashcards,
  appendFlashcards,
  __testables: { parseDelimitedFlashcards }
};

