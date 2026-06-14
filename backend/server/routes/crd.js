/**
 * crd.js
 * Routes for CRD (Competency Requirements Document) build + retrieval
 *
 * Mounted under /api/documents
 */

const express = require("express");
const router = express.Router();
const crdController = require("../controllers/crdController");

// List Docling markdown headings (chapters/sections)
// GET /api/documents/:id/docling-headings
router.get("/:id/docling-headings", crdController.getDoclingHeadings);

// Build (or rebuild) CRD for a chapter heading
// POST /api/documents/:id/crd/build
router.post("/:id/crd/build", crdController.buildCrdForHeading);

// Get stored CRD for a heading (if present)
// GET /api/documents/:id/crd?heading=...
router.get("/:id/crd", crdController.getCrdForHeading);

// Delete stored CRD for a heading (if present)
// DELETE /api/documents/:id/crd?heading=...
router.delete("/:id/crd", crdController.deleteCrdForHeading);

// Delete all stored CRDs for a document
// DELETE /api/documents/:id/crd/all
router.delete("/:id/crd/all", crdController.deleteAllCrdsForDocument);

// Append deterministic flashcards generated from CRD into study materials
// POST /api/documents/:id/crd/append-flashcards
router.post("/:id/crd/append-flashcards", crdController.appendFlashcardsFromCrd);

// Generate and store a chapter synopsis from CRD (no LLM call)
// POST /api/documents/:id/crd/append-synopsis
router.post("/:id/crd/append-synopsis", crdController.appendSynopsisFromCrd);

// Get chapter synopsis for a heading
// GET /api/documents/:id/crd/synopsis?heading=...
router.get("/:id/crd/synopsis", crdController.getChapterSynopsis);

// Delete chapter synopsis for a heading
// DELETE /api/documents/:id/crd/synopsis?heading=...
router.delete("/:id/crd/synopsis", crdController.deleteChapterSynopsis);

// Delete all chapter synopses for a document
// DELETE /api/documents/:id/crd/synopsis/all
router.delete("/:id/crd/synopsis/all", crdController.deleteAllChapterSynopses);

module.exports = router;

