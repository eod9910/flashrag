/**
 * crdService.js
 * Builds CRD graphs from Docling markdown (canonical text) and stores artifacts.
 * 
 * v1.4 - Added JSON mode and truncation detection for more reliable Gemini responses
 * v1.5 - Added per-chapter synopsis generation support
 */

const fs = require("fs");
const fsPromises = require("fs").promises;
const path = require("path");
const logger = require("../config/logger");

const {
  sha256,
  ensureDir,
  writeJson,
  writeText,
  parseJsonFromModelOutput,
  geminiGenerateText,
  validateCrdGraph,
  detectMinimumTypeCounts,
} = require("../scripts/crd_pilot_utils");

const METADATA_FILE_PATH = path.resolve(__dirname, "../../data/documents/metadata.json");
const CRD_DIR = path.resolve(__dirname, "../../data/crd");

function slugify(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "chapter";
}

async function readDocumentsMetadata() {
  const raw = await fsPromises.readFile(METADATA_FILE_PATH, "utf8");
  return JSON.parse(raw);
}

async function loadDoclingMarkdownByDocumentId(documentId) {
  const metadata = await readDocumentsMetadata();
  const docMeta = metadata?.[documentId];
  if (!docMeta) throw new Error(`Document not found: ${documentId}`);
  if (!docMeta.markdownPath) throw new Error("Document does not have processed markdown (markdownPath missing).");
  const markdownText = await fsPromises.readFile(docMeta.markdownPath, "utf8");
  return { docMeta, markdownText };
}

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
  // Deduplicate while preserving order
  const seen = new Set();
  return headings.filter((h) => {
    const key = h.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function guessChapterHeadings(allHeadings) {
  const badSubstrings = [
    "bull",
    "marriot",
    "translating",
    "gives:",
    "here is",
    "the second is",
  ];

  return (Array.isArray(allHeadings) ? allHeadings : []).filter((h) => {
    const s = String(h || "").trim();
    if (!s) return false;
    if (s.length < 3 || s.length > 120) return false;
    if (/^\d+$/.test(s)) return false; // OCR numeric junk
    if (!/[a-zA-Z]/.test(s)) return false;
    const lower = s.toLowerCase();
    if (badSubstrings.some((x) => lower.includes(x))) return false;
    return true;
  });
}

function extractChapterByHeading(markdownText, heading) {
  const text = String(markdownText || "");
  const lines = text.split(/\r?\n/);

  const headingNorm = String(heading || "").trim().toLowerCase();
  if (!headingNorm) return { chapterText: "", startIndex: -1, endIndex: -1, reason: "heading_empty" };

  // Find the start line index of "## {heading}" (case-insensitive, trimmed)
  let startLineIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.toLowerCase().startsWith("## ")) continue;
    const title = line.replace(/^##\s+/, "").trim().toLowerCase();
    if (title === headingNorm) {
      startLineIdx = i;
      break;
    }
  }

  if (startLineIdx === -1) {
    return { chapterText: "", startIndex: -1, endIndex: -1, reason: "heading_not_found" };
  }

  // Find next H2 heading after start
  let endLineIdx = lines.length;
  for (let i = startLineIdx + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i].trim())) {
      endLineIdx = i;
      break;
    }
  }

  const prefix = lines.slice(0, startLineIdx).join("\n");
  const body = lines.slice(startLineIdx, endLineIdx).join("\n");
  const startIndex = prefix.length ? prefix.length + 1 : 0;
  const endIndex = startIndex + body.length;

  return { chapterText: body.trim(), startIndex, endIndex, reason: "matched_next_heading" };
}

function buildDeckPlanFromNodes(nodes) {
  const counts = { Concept: 0, Claim: 0, Rule: 0, Discrimination: 0, Example: 0 };
  for (const n of Array.isArray(nodes) ? nodes : []) {
    const t = String(n?.type || "");
    if (counts[t] !== undefined) counts[t]++;
  }

  return {
    rules: [
      { type: "Rule", cards_per_node: 2, note: "apply + boundary/failure-mode" },
      { type: "Discrimination", cards_per_node: 1, note: "X vs Y" },
      { type: "Claim", cards_per_node: 1, note: "state the claim or explain why" },
      { type: "Concept", cards_per_node: 1, note: "definition/meaning" },
      { type: "Example", cards_per_node: 1, note: "minimal example (if boundary matters)" },
    ],
    node_type_counts: counts,
    estimated_min_cards:
      2 * counts.Rule +
      1 * counts.Discrimination +
      1 * counts.Claim +
      1 * counts.Concept +
      1 * counts.Example,
  };
}

function crdPrompt({ chapterId, chapterTitle, chapterText, maxNodes = 12, maxEdges = 14 }) {
  return `You are building a Competency Requirements Document (CRD) graph for a single chapter.

Return STRICT JSON only (no markdown code fences, no commentary).

CRITICAL: You MUST output the COMPLETE JSON object. Do not stop mid-response.

CRD GRAPH RULES:
- Node types MUST be one of: Concept, Claim, Rule, Discrimination, Example
- Edge types MUST be one of: defines, supports, requires, contrasts_with, example_of
- Keep the graph SMALL and COMPLETE:
  - Output 6-${maxNodes} nodes maximum (prefer fewer, higher-quality nodes)
  - Output 5-${maxEdges} edges maximum
  - MUST include at least 1 Discrimination node (comparing/contrasting ideas)
- Every node MUST include:
  - id (short, snake_case)
  - type
  - label (short)
  - statement (1 sentence MAX)
  - citation_quote (50-100 chars from text)
  - why_critical (1 sentence MAX)
- Every edge MUST include:
  - source, target, type
  - why (1 sentence MAX)
  - citation_quote (50-100 chars from text)

QUOTE REQUIREMENTS:
- citation_quote MUST be copied EXACTLY from chapter text (contiguous, no ellipses)
- Keep quotes SHORT: 50-100 characters preferred

CHAPTER METADATA:
- chapter_id: ${chapterId}
- chapter_title: ${chapterTitle}

CHAPTER TEXT:
${chapterText}

OUTPUT (complete this JSON exactly):
{"chapter":{"id":"${chapterId}","title":"${chapterTitle}"},"nodes":[...],"edges":[...]}`;
}

async function listDoclingHeadings(documentId) {
  const { markdownText } = await loadDoclingMarkdownByDocumentId(documentId);
  const headings = extractH2Headings(markdownText);
  return {
    headings,
    chapterHeadings: guessChapterHeadings(headings),
  };
}

function withStatus(err, statusCode) {
  // attach an HTTP-ish status code that controllers can respect
  try {
    err.statusCode = statusCode;
  } catch {
    // ignore
  }
  return err;
}

async function buildCrdForHeading(documentId, heading, { force = false } = {}) {
  ensureDir(CRD_DIR);

  const startedAt = new Date().toISOString();
  const { docMeta, markdownText } = await loadDoclingMarkdownByDocumentId(documentId);

  const { chapterText, startIndex, endIndex, reason } = extractChapterByHeading(markdownText, heading);
  if (!chapterText) {
    throw withStatus(new Error(`Failed to extract chapter for heading=${JSON.stringify(heading)} (${reason})`), 404);
  }

  const chapterHash = sha256(chapterText);
  const chapterSlug = slugify(heading);
  const chapterId = `doc.${documentId}.${chapterSlug}`;

  const outDir = path.join(CRD_DIR, documentId, chapterSlug);
  ensureDir(outDir);

  // Fast path: if CRD already exists and caller didn't request rebuild, return summary without LLM call.
  if (!force) {
    const existing = await getStoredCrdForHeading(documentId, heading);
    if (existing?.crd_graph) {
      const nodes = Array.isArray(existing.crd_graph?.nodes) ? existing.crd_graph.nodes : [];
      const edges = Array.isArray(existing.crd_graph?.edges) ? existing.crd_graph.edges : [];
      const deckplan = existing.deckplan || buildDeckPlanFromNodes(nodes);
      logger.info(`[CRD] Reusing existing CRD for doc=${documentId} heading=${JSON.stringify(heading)} -> ${outDir}`);
      return {
        chapter: {
          id: existing.chapter_index?.chapter?.id || chapterId,
          title: existing.chapter_index?.chapter?.title || heading,
          sha256: existing.chapter_index?.chapter?.sha256 || chapterHash,
        },
        counts: { nodes: nodes.length, edges: edges.length },
        deckplan,
        storage: { dir: outDir },
        reused: true,
      };
    }
  }

  writeText(path.join(outDir, "chapter_text.md"), chapterText);

  const chapterIndex = {
    source: "docling:markdown",
    documents_metadata_path: METADATA_FILE_PATH,
    document: {
      id: documentId,
      originalFilename: docMeta.originalFilename,
      markdownPath: docMeta.markdownPath,
      usedDocling: Boolean(docMeta.usedDocling),
      doclingMetadata: docMeta.doclingMetadata || null,
    },
    extraction: {
      start_marker: `## ${heading}`,
      end_marker: "next ## heading",
      start_index_in_context: startIndex,
      end_index_in_context: endIndex,
      reason,
    },
    chapter: {
      id: chapterId,
      title: heading,
      sha256: chapterHash,
    },
    created_at: startedAt,
  };
  writeJson(path.join(outDir, "chapter_index.json"), chapterIndex);

  const allowedNodeTypes = ["Concept", "Claim", "Rule", "Discrimination", "Example"];
  const allowedEdgeTypes = ["defines", "supports", "requires", "contrasts_with", "example_of"];
  const minTypeCounts = detectMinimumTypeCounts(chapterText);

  const attempts = [];
  let graph = null;
  let modelName = null;

  // Guardrail: very large chapters can exceed model context and cause opaque failures.
  // Keep this conservative; we can implement smarter chunking later.
  const maxChapterChars = Number(process.env.CRD_MAX_CHAPTER_CHARS || 120_000);
  if (Number.isFinite(maxChapterChars) && maxChapterChars > 0 && chapterText.length > maxChapterChars) {
    throw withStatus(
      new Error(
        `Chapter text is too large for CRD build right now (${chapterText.length.toLocaleString()} chars > ${maxChapterChars.toLocaleString()}). Pick a smaller heading or raise CRD_MAX_CHAPTER_CHARS.`,
      ),
      413,
    );
  }

  for (let attempt = 1; attempt <= 4; attempt++) {
    const extraFixInstructions = attempts.length
      ? `\n\nFIX REQUIRED:\n- Previous attempt failed validators:\n${attempts[attempts.length - 1].errors.map((e) => `- ${e}`).join("\n")}\n- You MUST fix these issues.\n`
      : "";

    const prompt = crdPrompt({ chapterId, chapterTitle: heading, chapterText }) + extraFixInstructions;
    let result;
    try {
      // Use JSON mode for more reliable structured output
      result = await geminiGenerateText(prompt, { 
        temperature: 0.2, 
        maxOutputTokens: 16384,
        jsonMode: true,
      });
      modelName = result.modelName;
    } catch (e) {
      // Handle truncation errors specially
      if (e.finishReason) {
        const partialText = e.partialText || "(no partial text)";
        attempts.push({ 
          attempt, 
          errors: [`Response truncated: ${e.message}`], 
          raw: partialText.slice(0, 2000) + "..." 
        });
        continue;
      }
      // Surface Gemini/config problems as a gateway-style failure, not a generic 500.
      const msg = String(e?.message || e);
      const status = msg.includes("GEMINI_API_KEY") ? 500 : 502;
      throw withStatus(new Error(`CRD generation failed (${status}): ${msg}`), status);
    }

    try {
      graph = parseJsonFromModelOutput(result.text);
    } catch (e) {
      attempts.push({ attempt, errors: [`JSON parse error: ${String(e?.message || e)}`], raw: result.text });
      graph = null;
      continue;
    }

    const validation = validateCrdGraph(graph, {
      chapterText,
      allowedNodeTypes,
      allowedEdgeTypes,
      maxNodes: 12,
      maxEdges: 14,
      minTypeCounts,
    });

    if (validation.ok) break;
    attempts.push({ attempt, errors: validation.errors, raw: result.text });
    graph = null;
  }

  if (!graph) {
    writeJson(path.join(outDir, "crd_graph_v0.parse_error.json"), {
      error: "Failed to produce a valid CRD graph after retries",
      model: modelName,
      attempts,
    });
    throw withStatus(
      new Error("Failed to produce a valid CRD graph after retries. See crd_graph_v0.parse_error.json"),
      502,
    );
  }

  // best-effort: remove stale parse error file
  try {
    const parseErrPath = path.join(outDir, "crd_graph_v0.parse_error.json");
    if (fs.existsSync(parseErrPath)) fs.unlinkSync(parseErrPath);
  } catch {
    // ignore
  }

  const meta = {
    created_at: startedAt,
    generator: "api:crdService.buildCrdForHeading",
    model: modelName,
    chapter_sha256: chapterHash,
  };

  const deckplan = buildDeckPlanFromNodes(graph?.nodes);
  writeJson(path.join(outDir, "crd_graph_v0.json"), { meta, ...graph, validation: { minTypeCounts } });
  writeJson(path.join(outDir, "deckplan_v0.json"), { meta, ...deckplan });

  logger.info(`[CRD] Built CRD for doc=${documentId} heading=${JSON.stringify(heading)} -> ${outDir}`);

  return {
    chapter: { id: chapterId, title: heading, sha256: chapterHash },
    counts: { nodes: Array.isArray(graph?.nodes) ? graph.nodes.length : 0, edges: Array.isArray(graph?.edges) ? graph.edges.length : 0 },
    deckplan,
    storage: { dir: outDir },
  };
}

async function getStoredCrdForHeading(documentId, heading) {
  const chapterSlug = slugify(heading);
  const outDir = path.join(CRD_DIR, documentId, chapterSlug);
  const graphPath = path.join(outDir, "crd_graph_v0.json");
  const deckPath = path.join(outDir, "deckplan_v0.json");
  const indexPath = path.join(outDir, "chapter_index.json");
  if (!fs.existsSync(graphPath) || !fs.existsSync(deckPath) || !fs.existsSync(indexPath)) return null;

  const [graphRaw, deckRaw, idxRaw] = await Promise.all([
    fsPromises.readFile(graphPath, "utf8"),
    fsPromises.readFile(deckPath, "utf8"),
    fsPromises.readFile(indexPath, "utf8"),
  ]);

  return {
    chapter_index: JSON.parse(idxRaw),
    crd_graph: JSON.parse(graphRaw),
    deckplan: JSON.parse(deckRaw),
    storage: { dir: outDir },
  };
}

async function deleteStoredCrdForHeading(documentId, heading) {
  const chapterSlug = slugify(heading);
  const outDir = path.join(CRD_DIR, documentId, chapterSlug);
  if (!fs.existsSync(outDir)) return false;
  await fsPromises.rm(outDir, { recursive: true, force: true });
  return true;
}

async function deleteAllCrdsForDocument(documentId) {
  const outDir = path.join(CRD_DIR, documentId);
  if (!fs.existsSync(outDir)) return false;
  await fsPromises.rm(outDir, { recursive: true, force: true });
  return true;
}

module.exports = {
  listDoclingHeadings,
  buildCrdForHeading,
  getStoredCrdForHeading,
  deleteStoredCrdForHeading,
  deleteAllCrdsForDocument,
  // Exported so the newer structure index can be checked against the extractor
  // that produced the CRD graphs already on disk. If the two ever disagree about
  // where a chapter starts, stored citation quotes stop being verifiable.
  extractChapterByHeading,
  extractH2Headings,
};

