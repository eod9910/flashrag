/* eslint-disable no-console */
/**
 * Build a CRD pilot artifact for Machiavelli, Chapter 2.
 *
 * Same pipeline shape as Chapter 1:
 * - Use Docling Markdown as the canonical text source
 * - Extract Chapter 2 span using deterministic headings
 * - Use Gemini to draft a compact CRD graph (nodes + edges + citation_quote)
 * - Write artifacts to project-system/crd-pilot/machiavelli/ch02/
 */

const path = require("path");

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

const OUTPUT_DIR = path.resolve(
  __dirname,
  "../../../project-system/crd-pilot/machiavelli/ch02",
);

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

async function main() {
  ensureDir(OUTPUT_DIR);

  const startedAt = new Date().toISOString();

  const doc = loadDoclingMarkdownForOriginalFilename("Machiavelli The Prince.pdf");
  writeText(path.join(OUTPUT_DIR, "docling_markdown_raw.md"), doc.markdownText);

  const { chapterText, startIndex, endIndex, reason } = extractChapterSpan(doc.markdownText, {
    startPatterns: [
      /(^|\n)##\s*Hereditary monarchies\s*(\n|$)/i,
    ],
    endPatterns: [
      /(^|\n)##\s*Mixed monarchies\s*(\n|$)/i,
    ],
    fallbackWindowChars: 14000,
  });
  if (!chapterText) {
    throw new Error(
      `Failed to extract Chapter 2 span from Docling Markdown (reason=${reason}).`,
    );
  }

  writeText(path.join(OUTPUT_DIR, "chapter_02_text.txt"), chapterText);
  const chapterHash = sha256(chapterText);

  writeJson(path.join(OUTPUT_DIR, "chapter_index.json"), {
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
      start_marker: "## Hereditary monarchies",
      end_marker: "## Mixed monarchies",
      start_index_in_context: startIndex,
      end_index_in_context: endIndex,
      reason,
    },
    chapter: {
      id: "machiavelli.ch02",
      title: "Hereditary monarchies",
      source_file_path: doc.originalFilename,
      sha256: chapterHash,
    },
    created_at: startedAt,
  });

  const allowedNodeTypes = ["Concept", "Claim", "Rule", "Discrimination", "Example"];
  const allowedEdgeTypes = ["defines", "supports", "requires", "contrasts_with", "example_of"];
  const minTypeCounts = detectMinimumTypeCounts(chapterText);

  const basePrompt = `You are building a Competency Requirements Document (CRD) graph for a single chapter.

Return STRICT JSON only (no markdown, no commentary).

CRD GRAPH RULES:
- Node types MUST be one of: Concept, Claim, Rule, Discrimination, Example
- Edge types MUST be one of: defines, supports, requires, contrasts_with, example_of
- Keep the graph SMALL enough to fit in one response:
  - Output at most 12 nodes.
  - Output at most 14 edges.
- This chapter contains governance advice. If present in the text, include at least:
  - 1 Rule node (actionable guidance)
  - 1 Claim node (assertion about what is easier/harder or why)
  - 1 Discrimination node (a key boundary like "hereditary" vs "new")
- Every node MUST include:
  - id (stable, machine-friendly)
  - type
  - label
  - statement (1-2 sentences)
  - citation_quote (MUST be copied EXACTLY as a contiguous substring from the chapter text)
  - why_critical (short reason for competence)
- Every edge MUST include:
  - source
  - target
  - type
  - why
  - citation_quote

QUOTE REQUIREMENTS (non-negotiable):
- citation_quote MUST be a SINGLE contiguous snippet copied from the chapter text (do not concatenate fragments with "and")
- Do NOT use ellipses (...) in citation_quote
- Keep citation_quote length between 25 and 140 characters when possible (long enough to validate; short enough to be stable)
- Preserve the chapter text's original spacing/hyphenation (even if it looks odd)

CHAPTER METADATA:
- chapter_id: machiavelli.ch02
- chapter_title: Hereditary monarchies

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
      maxNodes: 12,
      maxEdges: 14,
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
    generator: "build_crd_machiavelli_ch02.js",
    model: modelName,
    chapter_sha256: chapterHash,
  };

  writeJson(path.join(OUTPUT_DIR, "crd_graph_v0.json"), { meta, ...graph, validation: { minTypeCounts } });
  writeJson(path.join(OUTPUT_DIR, "deckplan_v0.json"), { meta, ...buildDeckPlanFromNodes(graph?.nodes) });

  console.log(`Wrote CRD pilot artifacts to: ${OUTPUT_DIR}`);
  console.log(`- chapter sha256: ${chapterHash}`);
  console.log(`- gemini model: ${modelName}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

