/**
 * tocController.js
 * Endpoints for AI-parsed table of contents (TOC) from Docling headings.
 */

const logger = require("../config/logger");
const tocService = require("../services/tocService");

/**
 * GET /api/documents/:id/toc/parse?force=true|false
 */
exports.parseToc = async (req, res) => {
  const documentId = req.params.id;
  const force = String(req.query?.force || "").toLowerCase() === "true";

  try {
    const out = await tocService.parseTocForDocument(documentId, { force });
    return res.status(200).json({ success: true, data: out });
  } catch (error) {
    logger.error(`[TOC] Error parsing TOC for ${documentId}:`, error);
    return res.status(500).json({ message: "Failed to parse TOC", error: error.message });
  }
};

