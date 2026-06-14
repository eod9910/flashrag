/**
 * toc.js
 * Routes for AI-parsed TOC (headings classification)
 *
 * Mounted under /api/documents
 */

const express = require("express");
const router = express.Router();
const tocController = require("../controllers/tocController");

// Parse headings into structured TOC (cached unless force=true)
// GET /api/documents/:id/toc/parse?force=true|false
router.get("/:id/toc/parse", tocController.parseToc);

module.exports = router;

