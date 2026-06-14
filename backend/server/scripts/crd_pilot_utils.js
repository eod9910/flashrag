/* eslint-disable no-console */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const axios = require("axios");
const dotenv = require("dotenv");
const { GoogleGenerativeAI } = require("@google/generative-ai");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

function sha256(s) {
  return crypto.createHash("sha256").update(String(s || ""), "utf8").digest("hex");
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeText(filePath, content) {
  fs.writeFileSync(filePath, String(content || ""), "utf8");
}

function writeJson(filePath, obj) {
  fs.writeFileSync(filePath, JSON.stringify(obj, null, 2), "utf8");
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function removeFileIfExists(filePath) {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // best-effort cleanup only
  }
}

function loadDoclingMarkdownForOriginalFilename(originalFilename) {
  const metaPath = path.resolve(__dirname, "../../data/documents/metadata.json");
  const metadata = readJson(metaPath);

  const wanted = String(originalFilename || "").trim();
  if (!wanted) throw new Error("originalFilename is required");

  for (const [id, entry] of Object.entries(metadata || {})) {
    if (!entry) continue;
    if (String(entry.originalFilename || "") !== wanted) continue;

    const markdownPath = String(entry.markdownPath || "").trim();
    if (!markdownPath) {
      throw new Error(
        `Document ${wanted} found (id=${id}) but markdownPath missing in metadata.json`,
      );
    }
    const markdownText = fs.readFileSync(markdownPath, "utf8");

    return {
      id,
      originalFilename: entry.originalFilename,
      savedPath: entry.savedPath,
      markdownPath,
      usedDocling: Boolean(entry.usedDocling),
      hasMarkdown: Boolean(entry.hasMarkdown),
      doclingMetadata: entry.doclingMetadata || null,
      markdownText,
      metadataPath: metaPath,
    };
  }

  throw new Error(
    `No document with originalFilename=${JSON.stringify(wanted)} found in ${metaPath}`,
  );
}

function stripMarkdownCodeFences(text) {
  let s = String(text || "").trim();
  if (s.startsWith("```")) {
    const firstNewline = s.indexOf("\n");
    if (firstNewline !== -1) s = s.slice(firstNewline + 1);
    s = s.replace(/\n?```$/m, "").trim();
  }
  return s.trim();
}

function extractFirstJsonSubstring(text) {
  const s = String(text || "");
  let start = -1;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "{" || ch === "[") {
      start = i;
      break;
    }
  }
  if (start === -1) return null;

  const open = s[start];
  const close = open === "{" ? "}" : "]";

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === "\"") inString = false;
      continue;
    }
    if (ch === "\"") {
      inString = true;
      continue;
    }
    if (ch === open) depth++;
    if (ch === close) {
      depth--;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }
  return null;
}

function parseJsonFromModelOutput(text) {
  const cleaned = stripMarkdownCodeFences(text);
  const extracted = extractFirstJsonSubstring(cleaned) || cleaned;
  return JSON.parse(extracted);
}

function extractChapterSpan(contextText, { startPatterns, endPatterns, fallbackWindowChars = 12000 } = {}) {
  const text = String(contextText || "");
  const starts = Array.isArray(startPatterns) ? startPatterns : [];
  const ends = Array.isArray(endPatterns) ? endPatterns : [];

  let startMatch = null;
  for (const re of starts) {
    const m = re.exec(text);
    if (m) {
      startMatch = m;
      break;
    }
  }
  if (!startMatch) {
    return { chapterText: "", startIndex: -1, endIndex: -1, reason: "start_not_found" };
  }

  const startIndex = startMatch.index;
  const afterStart = text.slice(startIndex);

  let endMatch = null;
  for (const re of ends) {
    const m = re.exec(afterStart);
    if (m) {
      endMatch = m;
      break;
    }
  }

  const endIndex = endMatch ? startIndex + endMatch.index : Math.min(text.length, startIndex + fallbackWindowChars);
  const chapterText = text.slice(startIndex, endIndex).trim();

  return {
    chapterText,
    startIndex,
    endIndex,
    reason: endMatch ? "matched_end_marker" : "end_not_found_used_fallback_window",
  };
}

async function lightragContext(baseUrl, query, { mode = "naive", onlyNeedContext = true, topK = 30, maxTokenForTextUnit = 2400 } = {}) {
  const body = {
    query,
    mode,
    only_need_context: Boolean(onlyNeedContext),
    top_k: topK,
    max_token_for_text_unit: maxTokenForTextUnit,
  };

  const res = await axios.post(`${baseUrl}/query`, body, {
    timeout: 90_000,
    headers: { "Content-Type": "application/json" },
  });

  const responseText = res?.data?.response;
  if (!responseText) throw new Error("LightRAG /query returned no response text.");
  return String(responseText);
}

async function geminiGenerateText(prompt, { temperature = 0.2, maxOutputTokens = 16384, jsonMode = false } = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set in backend/.env");

  const genAI = new GoogleGenerativeAI(apiKey);

  const candidates = [
    (process.env.GEMINI_MODEL || "").trim(),
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-1.5-flash",
    "gemini-1.5-pro",
  ].filter(Boolean);

  let lastErr = null;
  for (const modelName of candidates) {
    try {
      const generationConfig = {
        temperature,
        topK: 40,
        topP: 0.95,
        maxOutputTokens,
      };

      // Enable JSON response mode if requested (guarantees valid JSON structure)
      if (jsonMode) {
        generationConfig.responseMimeType = "application/json";
      }

      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig,
      });

      const result = await model.generateContent(prompt);
      const response = await result.response;

      // Check finish reason to detect truncation
      const candidate = response.candidates?.[0];
      const finishReason = candidate?.finishReason;
      
      // STOP = normal completion, MAX_TOKENS = truncated, SAFETY = blocked, OTHER = unknown
      if (finishReason && finishReason !== "STOP") {
        const truncationError = new Error(`Gemini response truncated: finishReason=${finishReason}`);
        truncationError.finishReason = finishReason;
        truncationError.partialText = response.text();
        throw truncationError;
      }

      return { modelName, text: response.text(), finishReason };
    } catch (e) {
      // If this is a truncation error on a specific model, don't try fallback models
      // (they'll likely have the same issue)
      if (e.finishReason) {
        throw e;
      }
      lastErr = e;
    }
  }

  throw lastErr || new Error("Gemini generation failed");
}

function validateCrdGraph(graph, { chapterText, allowedNodeTypes, allowedEdgeTypes, maxNodes, maxEdges, minTypeCounts } = {}) {
  const errors = [];

  const nodes = Array.isArray(graph?.nodes) ? graph.nodes : null;
  const edges = Array.isArray(graph?.edges) ? graph.edges : null;
  if (!graph || typeof graph !== "object") errors.push("graph is not an object");
  if (!graph?.chapter?.id) errors.push("missing chapter.id");
  if (!graph?.chapter?.title) errors.push("missing chapter.title");
  if (!nodes) errors.push("nodes must be an array");
  if (!edges) errors.push("edges must be an array");
  if (errors.length) return { ok: false, errors };

  if (typeof maxNodes === "number" && nodes.length > maxNodes) errors.push(`too many nodes: ${nodes.length} > ${maxNodes}`);
  if (typeof maxEdges === "number" && edges.length > maxEdges) errors.push(`too many edges: ${edges.length} > ${maxEdges}`);

  const allowedNode = new Set(Array.isArray(allowedNodeTypes) ? allowedNodeTypes : []);
  const allowedEdge = new Set(Array.isArray(allowedEdgeTypes) ? allowedEdgeTypes : []);
  function normalizeForMatch(s) {
    return String(s || "")
      // normalize curly quotes/apostrophes
      .replace(/[“”]/g, "\"")
      .replace(/[‘’]/g, "'")
      // normalize common ligatures / weird encodings
      .replace(/ﬁ/g, "fi")
      .replace(/ﬂ/g, "fl")
      // normalize ellipsis and dashes
      .replace(/…/g, "...")
      .replace(/[–—]/g, "-")
      // collapse whitespace
      .replace(/\s+/g, " ")
      .trim();
  }

  function looseMatchKey(s) {
    return normalizeForMatch(s)
      .toLowerCase()
      // remove all separators so "Anexample" matches "An example", "well-established" matches "wellestablished"
      .replace(/[^a-z0-9]+/g, "");
  }

  const chapterNorm = normalizeForMatch(chapterText);
  const chapterLoose = looseMatchKey(chapterText);

  const ids = new Set();
  const typeCounts = {};

  for (const n of nodes) {
    const id = String(n?.id || "").trim();
    const type = String(n?.type || "").trim();
    if (!id) errors.push("node missing id");
    if (id && ids.has(id)) errors.push(`duplicate node id: ${id}`);
    if (id) ids.add(id);
    if (!type) errors.push(`node ${id || "(unknown)"} missing type`);
    if (type && allowedNode.size && !allowedNode.has(type)) errors.push(`node ${id} has invalid type: ${type}`);
    if (!String(n?.label || "").trim()) errors.push(`node ${id} missing label`);
    if (!String(n?.statement || "").trim()) errors.push(`node ${id} missing statement`);
    if (!String(n?.why_critical || "").trim()) errors.push(`node ${id} missing why_critical`);

    const quote = String(n?.citation_quote || "").trim();
    if (!quote) errors.push(`node ${id} missing citation_quote`);
    else {
      const qNorm = normalizeForMatch(quote);
      // Use a stable deterministic match with normalization; also tolerate truncation/ellipsis by
      // matching a prefix when the quote is long.
      const probe = qNorm.length > 120 ? qNorm.slice(0, 120) : qNorm;
      const probeLoose = (() => {
        const qLoose = looseMatchKey(quote);
        // Keep it long enough to avoid accidental matches
        return qLoose.length > 160 ? qLoose.slice(0, 160) : qLoose;
      })();
      if (probe.length < 12) {
        errors.push(`node ${id} citation_quote too short to validate reliably`);
      } else if (chapterNorm.includes(probe)) {
        // ok
      } else if (probeLoose.length >= 40 && chapterLoose.includes(probeLoose)) {
        // ok via loose match (handles missing spaces/hyphens from OCR/Docling artifacts)
      } else {
        errors.push(`node ${id} citation_quote not found in chapter text`);
      }
    }

    typeCounts[type] = (typeCounts[type] || 0) + 1;
  }

  for (const e of edges) {
    const src = String(e?.source || "").trim();
    const tgt = String(e?.target || "").trim();
    const type = String(e?.type || "").trim();
    if (!src || !tgt) errors.push("edge missing source/target");
    if (src && !ids.has(src)) errors.push(`edge source not in nodes: ${src}`);
    if (tgt && !ids.has(tgt)) errors.push(`edge target not in nodes: ${tgt}`);
    if (!type) errors.push(`edge ${src}->${tgt} missing type`);
    if (type && allowedEdge.size && !allowedEdge.has(type)) errors.push(`edge ${src}->${tgt} invalid type: ${type}`);
    if (!String(e?.why || "").trim()) errors.push(`edge ${src}->${tgt} missing why`);
    const quote = String(e?.citation_quote || "").trim();
    if (!quote) errors.push(`edge ${src}->${tgt} missing citation_quote`);
    else {
      const qNorm = normalizeForMatch(quote);
      const probe = qNorm.length > 120 ? qNorm.slice(0, 120) : qNorm;
      const probeLoose = (() => {
        const qLoose = looseMatchKey(quote);
        return qLoose.length > 160 ? qLoose.slice(0, 160) : qLoose;
      })();
      if (probe.length < 12) {
        errors.push(`edge ${src}->${tgt} citation_quote too short to validate reliably`);
      } else if (chapterNorm.includes(probe)) {
        // ok
      } else if (probeLoose.length >= 40 && chapterLoose.includes(probeLoose)) {
        // ok via loose match
      } else {
        errors.push(`edge ${src}->${tgt} citation_quote not found in chapter text`);
      }
    }
  }

  if (minTypeCounts && typeof minTypeCounts === "object") {
    for (const [t, min] of Object.entries(minTypeCounts)) {
      const have = typeCounts[t] || 0;
      if (have < min) errors.push(`requires at least ${min} node(s) of type ${t}, got ${have}`);
    }
  }

  return { ok: errors.length === 0, errors };
}

function detectMinimumTypeCounts(chapterText) {
  const t = String(chapterText || "");
  const min = {};

  // If there's clearly guidance / instruction language, require Rules.
  if (/(all a .* need do|avoid\s+\w+|do not|must|should|trim\s+polic)/i.test(t)) {
    min.Rule = 1;
  }
  // If there's comparative / causal / strong assertion language, require Claims.
  if (/(easier|harder|better|worse|only|therefore|as a result|because)/i.test(t)) {
    min.Claim = 1;
  }
  // If the text explicitly contrasts forms (often "than"), require discrimination.
  if (/\bthan\b/i.test(t) || /\bversus\b/i.test(t)) {
    min.Discrimination = 1;
  }

  return min;
}

module.exports = {
  sha256,
  ensureDir,
  writeText,
  writeJson,
  readJson,
  removeFileIfExists,
  loadDoclingMarkdownForOriginalFilename,
  stripMarkdownCodeFences,
  extractFirstJsonSubstring,
  parseJsonFromModelOutput,
  extractChapterSpan,
  lightragContext,
  geminiGenerateText,
  validateCrdGraph,
  detectMinimumTypeCounts,
};

