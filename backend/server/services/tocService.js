/**
 * tocService.js
 * AI-assisted parsing of Docling markdown headings into a structured TOC.
 *
 * Output is cached on disk to keep results stable.
 */

const fs = require("fs");
const fsPromises = require("fs").promises;
const path = require("path");
const logger = require("../config/logger");

const {
  sha256,
  ensureDir,
  writeJson,
  parseJsonFromModelOutput,
  geminiGenerateText,
} = require("../scripts/crd_pilot_utils");

const METADATA_FILE_PATH = path.resolve(__dirname, "../../data/documents/metadata.json");
const TOC_DIR = path.resolve(__dirname, "../../data/toc");

function extractH2Headings(markdownText) {
  const lines = String(markdownText || "").split(/\r?\n/);
  const headings = [];
  for (const line of lines) {
    const m = /^##\s+(.+?)\s*$/.exec(line);
    if (!m) continue;
    const title = m[1].trim();
    if (!title) continue;
    headings.push(title);
  }
  // Deduplicate while preserving order (case-insensitive)
  const seen = new Set();
  return headings.filter((h) => {
    const key = h.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function readDocumentsMetadataSafe() {
  try {
    const raw = await fsPromises.readFile(METADATA_FILE_PATH, "utf8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function loadDoclingMarkdownByDocumentId(documentId) {
  const metadata = await readDocumentsMetadataSafe();
  const docMeta = metadata?.[documentId];
  if (!docMeta) throw new Error(`Document not found: ${documentId}`);
  if (!docMeta.markdownPath) throw new Error("Document does not have processed markdown (markdownPath missing).");
  const markdownText = await fsPromises.readFile(docMeta.markdownPath, "utf8");
  return { docMeta, markdownText };
}

function tocPrompt({ documentId, documentTitle, headings }) {
  const list = (Array.isArray(headings) ? headings : []).map((h, i) => `${i + 1}. ${h}`).join("\n");

  return `You are classifying a document's section headings into a structured table of contents (TOC).

Return STRICT JSON only (no markdown, no commentary).

DOCUMENT:
- document_id: ${documentId}
- document_title: ${JSON.stringify(String(documentTitle || "").trim() || "Unknown Document")}

TASK:
Given the ordered list of headings below, classify each heading into exactly ONE type:
- "chapter" (main content chapters/sections the learner should study as core)
- "study_section" (useful non-chapter sections like letters, introduction, translator notes)
- "reference_section" (glossary, index, bibliography; optional, usually late)
- "front_matter" (title pages, publisher info, copyright, country lists; NOT study content)
- "junk" (OCR/scan noise or clearly non-content)

IMPORTANT GUIDANCE:
- The book title and author name (e.g., headings like "The Prince", "Niccolò Machiavelli") are almost always "front_matter".
- Publisher imprints and distribution country lists (e.g., "PENGUIN CLASSICS", "UK | USA | Canada ...") are "front_matter".
- "Contents" is "front_matter" (it is a table of contents heading, not a chapter itself).
- "Introduction" / "Translator's Note" are usually "study_section" (valuable context, but not main chapters).
- "Glossary" / "Index" are "reference_section".

RULES:
- You MUST only use headings from the provided list (no invented headings).
- Preserve the original heading text exactly in output.
- Preserve ordering within each group (stable).
- Use low but honest confidence: 0.0 to 1.0.
- "why" must be 1 short sentence.

OUTPUT SHAPE:
{
  "version": "toc_v1",
  "items": [
    { "heading": "...", "type": "chapter|study_section|reference_section|front_matter|junk", "confidence": 0.0, "why": "..." }
  ],
  "groups": {
    "chapters": ["..."],
    "study_sections": ["..."],
    "reference_sections": ["..."],
    "front_matter": ["..."],
    "junk": ["..."]
  }
}

HEADINGS (ordered):
${list}`;
}

function normalizeKey(s) {
  return String(s || "").trim().toLowerCase();
}

function validateToc(toc, candidates) {
  const errors = [];
  const allowedTypes = new Set(["chapter", "study_section", "reference_section", "front_matter", "junk"]);

  const candidateSet = new Set((Array.isArray(candidates) ? candidates : []).map(normalizeKey));

  if (!toc || typeof toc !== "object") errors.push("toc is not an object");
  if (String(toc?.version || "").trim() !== "toc_v1") errors.push("toc.version must be toc_v1");
  if (!Array.isArray(toc?.items)) errors.push("toc.items must be an array");
  if (!toc?.groups || typeof toc.groups !== "object") errors.push("toc.groups must be an object");
  if (errors.length) return { ok: false, errors };

  const seen = new Set();
  for (const it of toc.items) {
    const heading = String(it?.heading || "");
    const key = normalizeKey(heading);
    const type = String(it?.type || "").trim();
    if (!heading.trim()) errors.push("item.heading is empty");
    if (key && seen.has(key)) errors.push(`duplicate heading in items: ${heading}`);
    if (key) seen.add(key);
    if (key && !candidateSet.has(key)) errors.push(`item.heading not in candidates: ${heading}`);
    if (!allowedTypes.has(type)) errors.push(`invalid type for heading ${heading}: ${type}`);
    const conf = Number(it?.confidence);
    if (!Number.isFinite(conf) || conf < 0 || conf > 1) errors.push(`invalid confidence for heading ${heading}`);
    if (!String(it?.why || "").trim()) errors.push(`missing why for heading ${heading}`);
  }

  const groupKeys = ["chapters", "study_sections", "reference_sections", "front_matter", "junk"];
  for (const gk of groupKeys) {
    if (!Array.isArray(toc.groups[gk])) errors.push(`groups.${gk} must be an array`);
  }

  // Ensure group headings are all candidates as well (and match items)
  const itemsByKey = new Map(toc.items.map((it) => [normalizeKey(it.heading), it]));
  for (const gk of groupKeys) {
    for (const h of toc.groups[gk] || []) {
      const key = normalizeKey(h);
      if (!candidateSet.has(key)) errors.push(`groups.${gk} contains non-candidate heading: ${h}`);
      const it = itemsByKey.get(key);
      if (!it) errors.push(`groups.${gk} contains heading missing from items: ${h}`);
    }
  }

  return { ok: errors.length === 0, errors };
}

function buildHeuristicFallback(headings) {
  // Deterministic fallback (keeps system usable if model fails)
  const hs = Array.isArray(headings) ? headings : [];
  const items = [];

  const groups = {
    chapters: [],
    study_sections: [],
    reference_sections: [],
    front_matter: [],
    junk: [],
  };

  function groupKeyForType(type) {
    if (type === "chapter") return "chapters";
    if (type === "study_section") return "study_sections";
    if (type === "reference_section") return "reference_sections";
    if (type === "front_matter") return "front_matter";
    if (type === "junk") return "junk";
    return "chapters";
  }

  function push(type, heading, why) {
    items.push({
      heading,
      type,
      confidence: 0.25,
      why,
    });
    groups[groupKeyForType(type)].push(heading);
  }

  for (const h of hs) {
    const s = String(h || "").trim();
    const lower = s.toLowerCase();

    if (!s) continue;
    if (/^\d+$/.test(s)) {
      push("junk", s, "Numeric-only heading (fallback).");
      continue;
    }
    if (s.length < 3 || s.length > 140) {
      push("junk", s, "Out-of-range heading length (fallback).");
      continue;
    }
    if (!/[a-zA-Z]/.test(s)) {
      push("junk", s, "No letters present (fallback).");
      continue;
    }

    if (lower === "contents" || lower === "table of contents") {
      push("front_matter", s, "Table-of-contents heading (fallback).");
      continue;
    }
    if (lower.includes("penguin classics") || lower.includes("penguin")) {
      push("front_matter", s, "Publisher imprint (fallback).");
      continue;
    }
    if (/\b(uk|usa|canada|ireland|australia|india|new zealand|south africa)\b/i.test(s) && s.includes("|")) {
      push("front_matter", s, "Distribution/country list (fallback).");
      continue;
    }
    if (lower === "the prince" || lower === "niccolò machiavelli" || lower === "niccolo machiavelli") {
      push("front_matter", s, "Title/author heading (fallback).");
      continue;
    }

    if (lower.startsWith("translator") || lower.includes("translator's note") || lower.includes("translator’s note")) {
      push("study_section", s, "Translator notes (fallback).");
      continue;
    }
    if (lower === "introduction" || lower.startsWith("introduction")) {
      push("study_section", s, "Introductory section (fallback).");
      continue;
    }
    if (lower.startsWith("letter to ")) {
      push("study_section", s, "Letter/preface section (fallback).");
      continue;
    }
    if (lower.includes("glossary") || lower.includes("index") || lower.includes("bibliography")) {
      push("reference_section", s, "Reference section (fallback).");
      continue;
    }

    push("chapter", s, "Default to chapter (fallback).");
  }

  return { version: "toc_v1", items, groups };
}

async function parseTocForDocument(documentId, { force = false } = {}) {
  ensureDir(TOC_DIR);

  const { docMeta, markdownText } = await loadDoclingMarkdownByDocumentId(documentId);
  const headings = extractH2Headings(markdownText);
  const headingsHash = sha256(JSON.stringify(headings));

  const outDir = path.join(TOC_DIR, documentId);
  ensureDir(outDir);
  const cachePath = path.join(outDir, "toc_v1.json");

  if (!force && fs.existsSync(cachePath)) {
    try {
      const raw = await fsPromises.readFile(cachePath, "utf8");
      const cached = JSON.parse(raw);
      if (cached?.meta?.headings_sha256 === headingsHash) {
        return { ...cached, reused: true };
      }
    } catch {
      // ignore cache read errors; rebuild
    }
  }

  const startedAt = new Date().toISOString();
  const title = String(docMeta?.originalFilename || "Unknown Document");

  let modelName = null;
  let toc = null;
  let modelError = null;
  const attempts = [];

  for (let attempt = 1; attempt <= 4; attempt++) {
    const last = attempts.length ? attempts[attempts.length - 1] : null;
    const fix =
      last && (last.parse_error || (Array.isArray(last.validation_errors) && last.validation_errors.length))
        ? `\n\nFIX REQUIRED:\n- Your previous output was invalid.\n${
            last.parse_error ? `- JSON parse error: ${last.parse_error}\n` : ""
          }${
            Array.isArray(last.validation_errors) && last.validation_errors.length
              ? `- Schema/validation errors:\n${last.validation_errors.map((e) => `  - ${e}`).join("\n")}\n`
              : ""
          }\nReturn STRICT JSON only. Do not include markdown code fences.\n`
        : "";

    const prompt = tocPrompt({ documentId, documentTitle: title, headings }) + fix;

    let res;
    try {
      res = await geminiGenerateText(prompt, { 
        temperature: 0.2, 
        maxOutputTokens: 8192,
        jsonMode: true,
      });
      modelName = res.modelName;
    } catch (e) {
      // Handle truncation errors
      if (e.finishReason) {
        attempts.push({ attempt, model: modelName, model_error: `Response truncated: ${e.finishReason}` });
        logger.warn(`[TOC] Gemini TOC response truncated for doc=${documentId}: ${e.finishReason}`);
        continue;
      }
      modelError = String(e?.message || e);
      attempts.push({ attempt, model: modelName, model_error: modelError });
      logger.warn(`[TOC] Gemini TOC parse attempt ${attempt} failed for doc=${documentId}: ${modelError}`);
      continue;
    }

    try {
      toc = parseJsonFromModelOutput(res.text);
    } catch (e) {
      const msg = String(e?.message || e);
      attempts.push({ attempt, model: modelName, parse_error: msg });
      toc = null;
      logger.warn(`[TOC] Gemini TOC parse attempt ${attempt} returned invalid JSON for doc=${documentId}: ${msg}`);
      continue;
    }

    const validation = validateToc(toc, headings);
    if (validation.ok) {
      attempts.push({ attempt, model: modelName, ok: true });
      break;
    }

    attempts.push({ attempt, model: modelName, validation_errors: validation.errors });
    toc = null;
  }

  if (!toc) {
    const fallback = buildHeuristicFallback(headings);
    const payload = {
      meta: {
        created_at: startedAt,
        generator: "api:tocService.parseTocForDocument",
        model: modelName,
        error: modelError,
        attempts,
        document: { id: documentId, originalFilename: title, markdownPath: docMeta.markdownPath },
        headings_sha256: headingsHash,
        source: "fallback",
      },
      toc: fallback,
      reused: false,
    };
    writeJson(cachePath, payload);
    return payload;
  }

  const payload = {
    meta: {
      created_at: startedAt,
      generator: "api:tocService.parseTocForDocument",
      model: modelName,
      attempts,
      document: { id: documentId, originalFilename: title, markdownPath: docMeta.markdownPath },
      headings_sha256: headingsHash,
      source: "ai",
    },
    toc,
    reused: false,
  };

  writeJson(cachePath, payload);
  return payload;
}

module.exports = {
  parseTocForDocument,
};

