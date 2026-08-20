/**
 * conceptGraphService.js
 *
 * Reads the CRD chapter graphs on disk and presents them as one competency
 * graph: the knowledge objects the scheduler is meant to schedule.
 *
 * CRD is already a concept graph - typed nodes, a statement per node, citation
 * quotes, and `requires` edges - but the product has only ever used it as a
 * flashcard and synopsis factory. Nothing schedules a CRD node. This module is
 * the missing read side.
 *
 * Identity: a CRD node id is unique only inside its chapter, so ids here are
 * namespaced as `<chapterId>/<nodeId>`, which is unique across a document:
 *
 *   doc.52d585ba-....a-ruler-and-his-army/ruler_vocation_war
 *
 * Edge direction: CRD writes `source --requires--> target`, meaning the source
 * depends on the target. The target is therefore the prerequisite, and is what
 * must be practised first.
 */

const path = require('path');
const fs = require('fs');
const fsPromises = require('fs').promises;
const logger = require('../../config/logger');

const CRD_DIR = path.resolve(__dirname, '../../../data/crd');
const GRAPH_FILENAME = 'crd_graph_v0.json';

/**
 * How load-bearing each kind of node is, following the Model-First principle
 * that structure outranks instances. A Rule holds other knowledge up; an
 * Example hangs off it.
 */
const STRUCTURAL_WEIGHT = {
  Rule: 1.0,
  Discrimination: 0.9,
  Claim: 0.8,
  Concept: 0.7,
  Example: 0.4,
};

/**
 * Which nodes the recall engine should treat as structural load-bearers when
 * ordering a queue. Mirrors the engine's own rule-before-token priority.
 */
const STRUCTURAL_KINDS = new Set(['Rule', 'Discrimination', 'Claim']);

function structuralWeight(type) {
  return STRUCTURAL_WEIGHT[type] ?? 0.5;
}

function engineKind(type) {
  return STRUCTURAL_KINDS.has(type) ? 'rule' : 'token';
}

/** Document ids that have at least one built CRD chapter graph. */
async function listDocumentsWithGraphs() {
  if (!fs.existsSync(CRD_DIR)) return [];
  const entries = await fsPromises.readdir(CRD_DIR, { withFileTypes: true });
  const documentIds = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const chapters = await readChapterDirs(path.join(CRD_DIR, entry.name));
    if (chapters.length > 0) documentIds.push(entry.name);
  }
  return documentIds;
}

async function readChapterDirs(documentDir) {
  const entries = await fsPromises.readdir(documentDir, { withFileTypes: true });
  const chapters = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const graphPath = path.join(documentDir, entry.name, GRAPH_FILENAME);
    if (fs.existsSync(graphPath)) chapters.push(graphPath);
  }
  return chapters;
}

/**
 * Every concept in a document, with prerequisites resolved and ranked.
 *
 * @param {string} documentId
 * @returns {Promise<{documentId: string, concepts: object[], chapters: number, skipped: string[]}>}
 */
async function loadConceptGraph(documentId) {
  const documentDir = path.join(CRD_DIR, String(documentId));
  if (!fs.existsSync(documentDir)) {
    return { documentId, concepts: [], chapters: 0, skipped: [] };
  }

  const graphPaths = await readChapterDirs(documentDir);
  const byId = new Map();
  const skipped = [];
  let chapters = 0;

  for (const graphPath of graphPaths) {
    let graph;
    try {
      graph = JSON.parse(await fsPromises.readFile(graphPath, 'utf8'));
    } catch (error) {
      logger.warn(`[ConceptGraph] Unreadable CRD graph at ${graphPath}: ${error.message}`);
      skipped.push(graphPath);
      continue;
    }

    const chapterId = graph?.chapter?.id;
    if (!chapterId || !Array.isArray(graph.nodes)) {
      skipped.push(graphPath);
      continue;
    }
    chapters += 1;

    for (const node of graph.nodes) {
      if (!node?.id) continue;
      const conceptId = `${chapterId}/${node.id}`;
      byId.set(conceptId, {
        conceptId,
        documentId: String(documentId),
        chapterId,
        chapterTitle: graph.chapter.title || '',
        nodeId: node.id,
        type: node.type || 'Concept',
        label: node.label || node.id,
        statement: node.statement || '',
        citationQuote: node.citation_quote || '',
        whyCritical: node.why_critical || '',
        structuralWeight: structuralWeight(node.type),
        kind: engineKind(node.type),
        prerequisites: [],
        dependents: [],
        contrastsWith: [],
        examples: [],
      });
    }

    // Edges are chapter-local, so resolve them inside this chapter's namespace.
    for (const edge of Array.isArray(graph.edges) ? graph.edges : []) {
      const from = byId.get(`${chapterId}/${edge?.source}`);
      const to = byId.get(`${chapterId}/${edge?.target}`);
      if (!from || !to) continue;

      switch (edge.type) {
        case 'requires':
          // `source requires target`, so target must come first.
          if (!from.prerequisites.includes(to.conceptId)) from.prerequisites.push(to.conceptId);
          if (!to.dependents.includes(from.conceptId)) to.dependents.push(from.conceptId);
          break;
        case 'contrasts_with':
          // Mutual: either side is a fair comparison probe for the other.
          if (!from.contrastsWith.includes(to.conceptId)) from.contrastsWith.push(to.conceptId);
          if (!to.contrastsWith.includes(from.conceptId)) to.contrastsWith.push(from.conceptId);
          break;
        case 'example_of':
          if (!to.examples.includes(from.conceptId)) to.examples.push(from.conceptId);
          break;
        default:
          break;
      }
    }
  }

  const concepts = [...byId.values()];
  assignDepths(concepts, byId);

  return { documentId: String(documentId), concepts, chapters, skipped };
}

/**
 * Depth is the length of the longest prerequisite chain beneath a concept, so a
 * foundation is 0 and something resting on it is higher. The scheduler uses it
 * as `priorityRank`, which the recall engine orders ascending - foundations
 * first, which is what "load-bearing structures matter more" has to mean in a
 * queue.
 *
 * CRD graphs are model-generated and may contain cycles, so a node already on
 * the current path contributes no depth rather than recursing forever.
 */
function assignDepths(concepts, byId) {
  const depths = new Map();

  const depthOf = (conceptId, onPath) => {
    if (depths.has(conceptId)) return depths.get(conceptId);
    if (onPath.has(conceptId)) return 0;

    const concept = byId.get(conceptId);
    if (!concept || concept.prerequisites.length === 0) {
      depths.set(conceptId, 0);
      return 0;
    }

    onPath.add(conceptId);
    let deepest = 0;
    for (const prereq of concept.prerequisites) {
      deepest = Math.max(deepest, depthOf(prereq, onPath) + 1);
    }
    onPath.delete(conceptId);

    depths.set(conceptId, deepest);
    return deepest;
  };

  for (const concept of concepts) {
    concept.depth = depthOf(concept.conceptId, new Set());
  }
}

/** Concepts across every document that has a CRD graph. */
async function loadAllConcepts() {
  const documentIds = await listDocumentsWithGraphs();
  const graphs = await Promise.all(documentIds.map((id) => loadConceptGraph(id)));
  return graphs.flatMap((g) => g.concepts);
}

module.exports = {
  CRD_DIR,
  STRUCTURAL_WEIGHT,
  structuralWeight,
  engineKind,
  listDocumentsWithGraphs,
  loadConceptGraph,
  loadAllConcepts,
};
