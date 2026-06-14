/**
 * crdFlashcardsService.js
 * Deterministic flashcard generation from CRD nodes (no extra LLM calls).
 */

function normalizeText(s) {
  return String(s || "")
    .replace(/\s+/g, " ")
    .trim();
}

function flashcardKey(c) {
  return `${String(c?.type || "").trim()}::${normalizeText(c?.front || "").toLowerCase()}`;
}

function dedupeMergeFlashcards(existing, incoming) {
  const out = Array.isArray(existing) ? [...existing] : [];
  const seen = new Set(out.map(flashcardKey));
  for (const c of Array.isArray(incoming) ? incoming : []) {
    const key = flashcardKey(c);
    if (!key || seen.has(key)) continue;
    out.push(c);
    seen.add(key);
  }
  return out;
}

function difficultyForNodeType(t) {
  switch (t) {
    case "Rule":
      return "hard";
    case "Discrimination":
      return "medium";
    case "Claim":
      return "medium";
    case "Concept":
      return "easy";
    case "Example":
      return "easy";
    default:
      return "medium";
  }
}

function tagsForNode(node) {
  const t = String(node?.type || "").trim();
  const label = normalizeText(node?.label || "");
  const tags = ["CRD"];
  if (t) tags.push(t);
  if (label) tags.push(label);
  return tags.slice(0, 8);
}

function backWithCitation(statement, citationQuote) {
  const s = normalizeText(statement);
  const q = normalizeText(citationQuote);
  if (q) return `${s}\n\nSource: "${q}"`;
  return s;
}

function cardsForNode(node, reference) {
  const type = String(node?.type || "").trim();
  const label = normalizeText(node?.label || node?.id || "");
  const statement = normalizeText(node?.statement || "");
  const citationQuote = normalizeText(node?.citation_quote || "");

  const base = {
    difficulty: difficultyForNodeType(type),
    tags: tagsForNode(node),
    reference: String(reference || "").trim() || "CRD",
  };

  if (!label || !statement) return [];

  if (type === "Concept") {
    return [
      {
        ...base,
        type: "term-definition",
        front: label,
        back: backWithCitation(statement, citationQuote),
      },
    ];
  }

  if (type === "Rule") {
    return [
      {
        ...base,
        type: "problem-solution",
        front: `Rule: ${label} — what should you do?`,
        back: backWithCitation(statement, citationQuote),
      },
      {
        ...base,
        type: "question-answer",
        front: `When should you apply the rule "${label}"?`,
        back: backWithCitation(statement, citationQuote),
      },
    ];
  }

  if (type === "Discrimination") {
    return [
      {
        ...base,
        type: "question-answer",
        front: `Differentiate: ${label}`,
        back: backWithCitation(statement, citationQuote),
      },
    ];
  }

  if (type === "Claim") {
    return [
      {
        ...base,
        type: "question-answer",
        front: `State the claim: ${label}`,
        back: backWithCitation(statement, citationQuote),
      },
    ];
  }

  if (type === "Example") {
    return [
      {
        ...base,
        type: "concept-example",
        front: `Example: ${label} — what does it illustrate?`,
        back: backWithCitation(statement, citationQuote),
      },
    ];
  }

  return [
    {
      ...base,
      type: "question-answer",
      front: label,
      back: backWithCitation(statement, citationQuote),
    },
  ];
}

function generateFlashcardsFromCrdGraph(crdGraph, { reference } = {}) {
  const nodes = Array.isArray(crdGraph?.nodes) ? crdGraph.nodes : [];
  const out = [];
  for (const n of nodes) {
    out.push(...cardsForNode(n, reference));
  }
  return out;
}

module.exports = {
  generateFlashcardsFromCrdGraph,
  dedupeMergeFlashcards,
};

