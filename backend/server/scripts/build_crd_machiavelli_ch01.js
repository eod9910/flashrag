/* eslint-disable no-console */
/**
 * Build a CRD pilot artifact for Machiavelli, Chapter 1.
 *
 * Deterministic, canonical-text-first version:
 * - Use Docling Markdown as the chapter source of truth (stable text + headings)
 * - Extract Chapter 1 span using deterministic headings
 * - Use Gemini to draft a compact CRD graph (nodes + edges + citation_quote)
 * - Validate citations against the canonical chapter text
 * - Writes artifacts to project-system/crd-pilot/machiavelli/ch01/
 */

const path = require("path");
const OUTPUT_DIR = path.resolve(
  __dirname,
  "../../../project-system/crd-pilot/machiavelli/ch01",
);

const {
  sha256,
  ensureDir,
  writeText,
  writeJson,
  removeFileIfExists,
  loadDoclingMarkdownForOriginalFilename,
  geminiGenerateText,
  parseJsonFromModelOutput,
  extractChapterSpan,
  validateCrdGraph,
  detectMinimumTypeCounts,
} = require("./crd_pilot_utils");

function buildDeckPlanFromNodes(nodes) {
  const counts = { Concept: 0, Claim: 0, Rule: 0, Discrimination: 0, Example: 0 };
  for (const n of Array.isArray(nodes) ? nodes : []) {
    const t = String(n?.type || "");
    if (counts[t] !== undefined) counts[t]++;
  }

  // Minimal “obligations” (v0) – deterministic and simple.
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

async function main() {
  ensureDir(OUTPUT_DIR);

  const startedAt = new Date().toISOString();

  const doc = loadDoclingMarkdownForOriginalFilename("Machiavelli The Prince.pdf");
  writeText(path.join(OUTPUT_DIR, "docling_markdown_raw.md"), doc.markdownText);

  const { chapterText, startIndex, endIndex, reason } = extractChapterSpan(doc.markdownText, {
    startPatterns: [
      /(^|\n)##\s*Different kinds of states and how to conquer them\s*(\n|$)/i,
    ],
    endPatterns: [
      /(^|\n)##\s*Hereditary monarchies\s*(\n|$)/i,
    ],
    fallbackWindowChars: 20000,
  });
  if (!chapterText) {
    throw new Error(
      `Failed to extract Chapter 1 span from Docling Markdown (reason=${reason}).`,
    );
  }

  const chapterTextPath = path.join(OUTPUT_DIR, "chapter_01_text.txt");
  writeText(chapterTextPath, chapterText);

  const chapterHash = sha256(chapterText);

  const chapterIndex = {
    source: "docling:markdown",
    documents_metadata_path: doc.metadataPath,
    document: {
      id: doc.id,
      originalFilename: doc.originalFilename,
      markdownPath: doc.markdownPath,
      usedDocling: doc.usedDocling,
      doclingMetadata: doc.doclingMetadata,
    },
    extraction: {
      start_marker: "## Different kinds of states and how to conquer them",
      end_marker: "## Hereditary monarchies",
      start_index_in_context: startIndex,
      end_index_in_context: endIndex,
      reason,
    },
    chapter: {
      id: "machiavelli.ch01",
      title: "Different kinds of states and how to conquer them",
      source_file_path: doc.originalFilename,
      sha256: chapterHash,
    },
    created_at: startedAt,
  };
  writeJson(path.join(OUTPUT_DIR, "chapter_index.json"), chapterIndex);

  const allowedNodeTypes = ["Concept", "Claim", "Rule", "Discrimination", "Example"];
  const allowedEdgeTypes = ["defines", "supports", "requires", "contrasts_with", "example_of"];
  const minTypeCounts = detectMinimumTypeCounts(chapterText);

  const basePrompt = `You are building a Competency Requirements Document (CRD) graph for a single chapter.

Return STRICT JSON only (no markdown, no commentary).

CRD GRAPH RULES:
- Node types MUST be one of: Concept, Claim, Rule, Discrimination, Example
- Edge types MUST be one of: defines, supports, requires, contrasts_with, example_of
- Keep the graph SMALL enough to fit in one response:
  - Output at most 10 nodes.
  - Output at most 10 edges.
  - If you would exceed the limits, keep only the most central/critical items.
- Every node MUST include:
  - id (stable, machine-friendly)
  - type
  - label (short human name)
  - statement (1-2 sentence definition/claim/rule)
  - citation_quote: (MUST be copied EXACTLY as a contiguous substring from the chapter text)
  - why_critical: short reason for competence
- Every edge MUST include:
  - source (node id)
  - target (node id)
  - type
  - why: short reason
  - citation_quote: (MUST be copied EXACTLY as a contiguous substring from the chapter text)

QUOTE REQUIREMENTS (non-negotiable):
- citation_quote MUST be a SINGLE contiguous snippet copied from the chapter text (do not concatenate fragments with "and")
- Do NOT use ellipses (...) in citation_quote
- Keep citation_quote length between 25 and 140 characters when possible (long enough to validate; short enough to be stable)
- Preserve the chapter text's original spacing/hyphenation (even if it looks odd)

CHAPTER METADATA:
- chapter_id: machiavelli.ch01
- chapter_title: Different kinds of states and how to conquer them

CHAPTER TEXT:
${chapterText}

OUTPUT JSON SHAPE:
{
  "chapter": { "id": "...", "title": "..." },
  "nodes": [ ... ],
  "edges": [ ... ]
}`;

  const attempts = [];
  let graph = null;
  let modelName = null;

  for (let attempt = 1; attempt <= 4; attempt++) {
    const extraFixInstructions = attempts.length
      ? `\n\nFIX REQUIRED:\n- Previous attempt failed validators:\n${attempts[attempts.length - 1].errors.map((e) => `- ${e}`).join("\n")}\n- You MUST fix these issues.\n`
      : "";

    const prompt = basePrompt + extraFixInstructions;
    const result = await geminiGenerateText(prompt, { temperature: 0.2, maxOutputTokens: 8192 });
    modelName = result.modelName;

    try {
      graph = parseJsonFromModelOutput(result.text);
    } catch (e) {
      attempts.push({ attempt, errors: [`JSON parse error: ${String(e?.message || e)}`], raw: result.text });
      continue;
    }

    const validation = validateCrdGraph(graph, {
      chapterText,
      allowedNodeTypes,
      allowedEdgeTypes,
      maxNodes: 10,
      maxEdges: 10,
      minTypeCounts,
    });

    if (validation.ok) break;
    attempts.push({ attempt, errors: validation.errors, raw: result.text });
    graph = null;
  }

  if (!graph) {
    writeJson(path.join(OUTPUT_DIR, "crd_graph_v0.parse_error.json"), {
      error: "Failed to produce a valid CRD graph after retries",
      model: modelName,
      attempts,
    });
    throw new Error("Failed to produce a valid CRD graph after retries. See crd_graph_v0.parse_error.json");
  }

  removeFileIfExists(path.join(OUTPUT_DIR, "crd_graph_v0.parse_error.json"));

  const meta = {
    created_at: startedAt,
    generator: "build_crd_machiavelli_ch01.js",
    model: modelName,
    chapter_sha256: chapterHash,
  };

  writeJson(path.join(OUTPUT_DIR, "crd_graph_v0.json"), { meta, ...graph, validation: { minTypeCounts } });

  const deckPlan = buildDeckPlanFromNodes(graph?.nodes);
  writeJson(path.join(OUTPUT_DIR, "deckplan_v0.json"), { meta, ...deckPlan });

  console.log(`Wrote CRD pilot artifacts to: ${OUTPUT_DIR}`);
  console.log(`- chapter sha256: ${chapterHash}`);
  console.log(`- gemini model: ${modelName}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

