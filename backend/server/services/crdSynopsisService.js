/**
 * crdSynopsisService.js
 * Generates detailed chapter synopses from CRD graphs (no extra LLM call needed).
 * 
 * Synopsis structure:
 * - Chapter Overview
 * - Key Concepts
 * - Core Rules
 * - Important Claims
 * - Key Distinctions
 * - Illustrative Examples
 * - How Concepts Connect
 * - Key Quotes
 */

function normalizeText(s) {
  return String(s || "").replace(/\s+/g, " ").trim();
}

/**
 * Group CRD nodes by type
 */
function groupNodesByType(nodes) {
  const groups = {
    Concept: [],
    Rule: [],
    Claim: [],
    Discrimination: [],
    Example: [],
  };

  for (const node of Array.isArray(nodes) ? nodes : []) {
    const type = String(node?.type || "").trim();
    if (groups[type]) {
      groups[type].push(node);
    }
  }

  return groups;
}

/**
 * Build a map of node ID to node for edge lookups
 */
function buildNodeMap(nodes) {
  const map = new Map();
  for (const node of Array.isArray(nodes) ? nodes : []) {
    if (node?.id) {
      map.set(node.id, node);
    }
  }
  return map;
}

/**
 * Format a single node as synopsis content
 */
function formatNode(node) {
  const label = normalizeText(node?.label || node?.id || "");
  const statement = normalizeText(node?.statement || "");
  const whyCritical = normalizeText(node?.why_critical || "");
  const quote = normalizeText(node?.citation_quote || "");

  return {
    label,
    statement,
    whyCritical,
    quote,
  };
}

/**
 * Format edges into relationship descriptions
 */
function formatConnections(edges, nodeMap) {
  const connections = [];

  for (const edge of Array.isArray(edges) ? edges : []) {
    const sourceNode = nodeMap.get(edge?.source);
    const targetNode = nodeMap.get(edge?.target);
    
    if (!sourceNode || !targetNode) continue;

    const sourceLabel = normalizeText(sourceNode.label || sourceNode.id);
    const targetLabel = normalizeText(targetNode.label || targetNode.id);
    const edgeType = String(edge?.type || "relates_to").trim();
    const why = normalizeText(edge?.why || "");

    // Create human-readable connection description
    let description;
    switch (edgeType) {
      case "requires":
        description = `"${sourceLabel}" requires understanding "${targetLabel}"`;
        break;
      case "defines":
        description = `"${sourceLabel}" defines or explains "${targetLabel}"`;
        break;
      case "supports":
        description = `"${sourceLabel}" supports or reinforces "${targetLabel}"`;
        break;
      case "contrasts_with":
        description = `"${sourceLabel}" contrasts with "${targetLabel}"`;
        break;
      case "example_of":
        description = `"${sourceLabel}" is an example of "${targetLabel}"`;
        break;
      default:
        description = `"${sourceLabel}" relates to "${targetLabel}"`;
    }

    connections.push({
      description,
      why,
      type: edgeType,
    });
  }

  return connections;
}

/**
 * Extract unique quotes from nodes
 */
function extractQuotes(nodes) {
  const quotes = [];
  const seen = new Set();

  for (const node of Array.isArray(nodes) ? nodes : []) {
    const quote = normalizeText(node?.citation_quote || "");
    if (quote && quote.length > 20 && !seen.has(quote.toLowerCase())) {
      seen.add(quote.toLowerCase());
      quotes.push({
        quote,
        context: normalizeText(node?.label || node?.id || ""),
      });
    }
  }

  return quotes;
}

/**
 * Generate a structured synopsis from a CRD graph
 * @param {Object} crdGraph - The CRD graph object with nodes and edges
 * @param {Object} options - Options like chapter title
 * @returns {Object} Structured synopsis
 */
function generateSynopsisFromCrd(crdGraph, { chapterTitle, reference } = {}) {
  const nodes = Array.isArray(crdGraph?.nodes) ? crdGraph.nodes : [];
  const edges = Array.isArray(crdGraph?.edges) ? crdGraph.edges : [];
  
  const title = chapterTitle || crdGraph?.chapter?.title || reference || "Chapter";
  const nodeGroups = groupNodesByType(nodes);
  const nodeMap = buildNodeMap(nodes);
  const connections = formatConnections(edges, nodeMap);
  const quotes = extractQuotes(nodes);

  // Build synopsis sections
  const synopsis = {
    reference: String(reference || title).trim(),
    chapterTitle: title,
    generatedAt: new Date().toISOString(),
    
    // Overview - synthesize from the nodes
    overview: generateOverview(title, nodeGroups),
    
    // Key Concepts
    keyConcepts: nodeGroups.Concept.map(formatNode),
    
    // Core Rules
    coreRules: nodeGroups.Rule.map(formatNode),
    
    // Important Claims
    claims: nodeGroups.Claim.map(formatNode),
    
    // Key Distinctions
    distinctions: nodeGroups.Discrimination.map(formatNode),
    
    // Examples
    examples: nodeGroups.Example.map(formatNode),
    
    // Connections
    connections,
    
    // Key Quotes
    keyQuotes: quotes,
    
    // Stats
    stats: {
      totalNodes: nodes.length,
      totalEdges: edges.length,
      conceptCount: nodeGroups.Concept.length,
      ruleCount: nodeGroups.Rule.length,
      claimCount: nodeGroups.Claim.length,
      distinctionCount: nodeGroups.Discrimination.length,
      exampleCount: nodeGroups.Example.length,
    },
  };

  return synopsis;
}

/**
 * Generate an overview paragraph from the node groups
 */
function generateOverview(title, nodeGroups) {
  const parts = [];
  
  parts.push(`This chapter, "${title}", covers the following key areas:`);
  
  if (nodeGroups.Concept.length > 0) {
    const conceptLabels = nodeGroups.Concept.map(n => n.label).slice(0, 3).join(", ");
    parts.push(`Key concepts include ${conceptLabels}.`);
  }
  
  if (nodeGroups.Rule.length > 0) {
    const ruleLabels = nodeGroups.Rule.map(n => n.label).slice(0, 2).join(" and ");
    parts.push(`Important rules discussed are ${ruleLabels}.`);
  }
  
  if (nodeGroups.Claim.length > 0) {
    parts.push(`The chapter makes ${nodeGroups.Claim.length} significant claim(s) about the topic.`);
  }
  
  if (nodeGroups.Discrimination.length > 0) {
    parts.push(`Key distinctions are drawn to help understand nuanced differences.`);
  }
  
  if (nodeGroups.Example.length > 0) {
    const exampleLabels = nodeGroups.Example.map(n => n.label).join(", ");
    parts.push(`Examples provided include: ${exampleLabels}.`);
  }
  
  return parts.join(" ");
}

/**
 * Render synopsis as markdown text for display
 */
function renderSynopsisAsMarkdown(synopsis) {
  const lines = [];
  
  lines.push(`# ${synopsis.chapterTitle}`);
  lines.push("");
  
  // Overview
  lines.push("## Overview");
  lines.push(synopsis.overview);
  lines.push("");
  
  // Key Concepts
  if (synopsis.keyConcepts.length > 0) {
    lines.push("## Key Concepts");
    for (const c of synopsis.keyConcepts) {
      lines.push(`### ${c.label}`);
      lines.push(c.statement);
      if (c.whyCritical) {
        lines.push(`*Why it matters: ${c.whyCritical}*`);
      }
      if (c.quote) {
        lines.push(`> "${c.quote}"`);
      }
      lines.push("");
    }
  }
  
  // Core Rules
  if (synopsis.coreRules.length > 0) {
    lines.push("## Core Rules");
    for (const r of synopsis.coreRules) {
      lines.push(`### ${r.label}`);
      lines.push(r.statement);
      if (r.whyCritical) {
        lines.push(`*Why it matters: ${r.whyCritical}*`);
      }
      if (r.quote) {
        lines.push(`> "${r.quote}"`);
      }
      lines.push("");
    }
  }
  
  // Important Claims
  if (synopsis.claims.length > 0) {
    lines.push("## Important Claims");
    for (const cl of synopsis.claims) {
      lines.push(`### ${cl.label}`);
      lines.push(cl.statement);
      if (cl.whyCritical) {
        lines.push(`*Why it matters: ${cl.whyCritical}*`);
      }
      if (cl.quote) {
        lines.push(`> "${cl.quote}"`);
      }
      lines.push("");
    }
  }
  
  // Key Distinctions
  if (synopsis.distinctions.length > 0) {
    lines.push("## Key Distinctions");
    for (const d of synopsis.distinctions) {
      lines.push(`### ${d.label}`);
      lines.push(d.statement);
      if (d.whyCritical) {
        lines.push(`*Why it matters: ${d.whyCritical}*`);
      }
      if (d.quote) {
        lines.push(`> "${d.quote}"`);
      }
      lines.push("");
    }
  }
  
  // Examples
  if (synopsis.examples.length > 0) {
    lines.push("## Illustrative Examples");
    for (const e of synopsis.examples) {
      lines.push(`### ${e.label}`);
      lines.push(e.statement);
      if (e.whyCritical) {
        lines.push(`*What it illustrates: ${e.whyCritical}*`);
      }
      if (e.quote) {
        lines.push(`> "${e.quote}"`);
      }
      lines.push("");
    }
  }
  
  // Connections
  if (synopsis.connections.length > 0) {
    lines.push("## How Concepts Connect");
    for (const conn of synopsis.connections) {
      lines.push(`- ${conn.description}`);
      if (conn.why) {
        lines.push(`  - *${conn.why}*`);
      }
    }
    lines.push("");
  }
  
  // Key Quotes
  if (synopsis.keyQuotes.length > 0) {
    lines.push("## Key Quotes");
    for (const q of synopsis.keyQuotes) {
      lines.push(`> "${q.quote}"`);
      lines.push(`— *${q.context}*`);
      lines.push("");
    }
  }
  
  return lines.join("\n");
}

module.exports = {
  generateSynopsisFromCrd,
  renderSynopsisAsMarkdown,
  groupNodesByType,
  formatNode,
  formatConnections,
  extractQuotes,
};
