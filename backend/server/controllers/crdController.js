/**
 * crdController.js
 * CRD build endpoints (Docling-canonical)
 */

const logger = require("../config/logger");
const crdService = require("../services/crdService");
const crdFlashcardsService = require("../services/crdFlashcardsService");
const crdSynopsisService = require("../services/crdSynopsisService");
const storageService = require("../services/studyMaterialsStorageService");
const fsPromises = require("fs").promises;
const path = require("path");

const METADATA_FILE_PATH = path.resolve(__dirname, "../../data/documents/metadata.json");

async function loadDocumentTitle(documentId) {
  const raw = await fsPromises.readFile(METADATA_FILE_PATH, "utf8");
  const metadata = JSON.parse(raw);
  const docMeta = metadata?.[documentId];
  return String(docMeta?.originalFilename || "Unknown Document");
}

function emptySynopsis() {
  return {
    mainThemes: [],
    keyConcepts: [],
    importantQuotes: [],
    chapterSummaries: [],
    connections: [],
  };
}

exports.getDoclingHeadings = async (req, res) => {
  const documentId = req.params.id;
  try {
    const out = await crdService.listDoclingHeadings(documentId);
    res.status(200).json({ success: true, data: out });
  } catch (error) {
    logger.error(`[CRD] Error listing headings for ${documentId}:`, error);
    res.status(500).json({ message: "Failed to list Docling headings", error: error.message });
  }
};

exports.buildCrdForHeading = async (req, res) => {
  const documentId = req.params.id;
  const { heading, force } = req.body || {};

  if (!String(heading || "").trim()) {
    return res.status(400).json({ message: "heading is required" });
  }

  try {
    const result = await crdService.buildCrdForHeading(documentId, String(heading).trim(), {
      force: Boolean(force),
    });
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    logger.error(`[CRD] Error building CRD for ${documentId}:`, error);
    const status = Number(error?.statusCode) || 500;
    res.status(status).json({ message: "Failed to build CRD", error: error.message });
  }
};

exports.getCrdForHeading = async (req, res) => {
  const documentId = req.params.id;
  const heading = String(req.query?.heading || "").trim();
  if (!heading) return res.status(400).json({ message: "heading query param is required" });

  try {
    const out = await crdService.getStoredCrdForHeading(documentId, heading);
    if (!out) return res.status(404).json({ message: "CRD not found for that heading" });
    res.status(200).json({ success: true, data: out });
  } catch (error) {
    logger.error(`[CRD] Error fetching CRD for ${documentId}:`, error);
    res.status(500).json({ message: "Failed to fetch CRD", error: error.message });
  }
};

exports.appendFlashcardsFromCrd = async (req, res) => {
  const documentId = req.params.id;
  const { heading } = req.body || {};

  if (!String(heading || "").trim()) {
    return res.status(400).json({ message: "heading is required" });
  }

  const headingStr = String(heading).trim();

  try {
    // Ensure CRD exists (build if missing)
    let stored = await crdService.getStoredCrdForHeading(documentId, headingStr);
    if (!stored) {
      await crdService.buildCrdForHeading(documentId, headingStr);
      stored = await crdService.getStoredCrdForHeading(documentId, headingStr);
    }
    if (!stored?.crd_graph) {
      throw new Error("CRD graph missing after build");
    }

    // Ensure study materials exists (create if missing)
    let studyMaterials = await storageService.getStudyMaterials(documentId);
    if (!studyMaterials) {
      const documentTitle = await loadDocumentTitle(documentId);
      studyMaterials = await storageService.saveStudyMaterials(
        documentId,
        { synopsis: emptySynopsis(), flashcards: [] },
        { subject: "General", documentTitle, settings: {} },
      );
    }

    const existing = Array.isArray(studyMaterials?.flashcards) ? studyMaterials.flashcards : [];
    const generated = crdFlashcardsService.generateFlashcardsFromCrdGraph(stored.crd_graph, {
      reference: headingStr,
    });
    const merged = crdFlashcardsService.dedupeMergeFlashcards(existing, generated);

    const updated = await storageService.updateFlashcards(documentId, merged);

    res.status(200).json({
      success: true,
      message: "Appended CRD-based flashcards",
      data: {
        reference: headingStr,
        added: merged.length - existing.length,
        total: merged.length,
        flashcards: updated.flashcards,
      },
    });
  } catch (error) {
    logger.error(`[CRD] Error appending CRD flashcards for ${documentId}:`, error);
    res.status(500).json({ message: "Failed to append CRD flashcards", error: error.message });
  }
};

exports.deleteCrdForHeading = async (req, res) => {
  const documentId = req.params.id;
  const heading = String(req.query?.heading || "").trim();
  if (!heading) return res.status(400).json({ message: "heading query param is required" });

  try {
    const deleted = await crdService.deleteStoredCrdForHeading(documentId, heading);
    if (!deleted) return res.status(404).json({ message: "CRD not found for that heading" });
    return res.status(200).json({ success: true, message: "CRD deleted successfully" });
  } catch (error) {
    logger.error(`[CRD] Error deleting CRD for ${documentId}:`, error);
    return res.status(500).json({ message: "Failed to delete CRD", error: error.message });
  }
};

exports.deleteAllCrdsForDocument = async (req, res) => {
  const documentId = req.params.id;
  try {
    const deleted = await crdService.deleteAllCrdsForDocument(documentId);
    if (!deleted) return res.status(404).json({ message: "No CRDs found for this document" });
    return res.status(200).json({ success: true, message: "All CRDs deleted successfully" });
  } catch (error) {
    logger.error(`[CRD] Error deleting all CRDs for ${documentId}:`, error);
    return res.status(500).json({ message: "Failed to delete CRDs", error: error.message });
  }
};

/**
 * Generate and store a chapter synopsis from an existing CRD
 */
exports.appendSynopsisFromCrd = async (req, res) => {
  const documentId = req.params.id;
  const { heading } = req.body || {};

  if (!String(heading || "").trim()) {
    return res.status(400).json({ message: "heading is required" });
  }

  const headingStr = String(heading).trim();

  try {
    // Ensure CRD exists (build if missing)
    let stored = await crdService.getStoredCrdForHeading(documentId, headingStr);
    if (!stored) {
      await crdService.buildCrdForHeading(documentId, headingStr);
      stored = await crdService.getStoredCrdForHeading(documentId, headingStr);
    }
    if (!stored?.crd_graph) {
      throw new Error("CRD graph missing after build");
    }

    // Generate synopsis from the CRD (no LLM call needed)
    const synopsis = crdSynopsisService.generateSynopsisFromCrd(stored.crd_graph, {
      chapterTitle: headingStr,
      reference: headingStr,
    });

    // Store the chapter synopsis
    const updated = await storageService.appendChapterSynopsis(documentId, synopsis);

    res.status(200).json({
      success: true,
      message: "Generated and stored chapter synopsis from CRD",
      data: {
        reference: headingStr,
        synopsis,
        totalChapterSynopses: updated.chapterSynopses?.length || 0,
      },
    });
  } catch (error) {
    logger.error(`[CRD] Error generating synopsis for ${documentId}:`, error);
    res.status(500).json({ message: "Failed to generate synopsis", error: error.message });
  }
};

/**
 * Get a chapter synopsis by heading
 */
exports.getChapterSynopsis = async (req, res) => {
  const documentId = req.params.id;
  const heading = String(req.query?.heading || "").trim();
  if (!heading) return res.status(400).json({ message: "heading query param is required" });

  try {
    const synopsis = await storageService.getChapterSynopsis(documentId, heading);
    if (!synopsis) return res.status(404).json({ message: "Synopsis not found for that heading" });
    res.status(200).json({ success: true, data: synopsis });
  } catch (error) {
    logger.error(`[CRD] Error fetching synopsis for ${documentId}:`, error);
    res.status(500).json({ message: "Failed to fetch synopsis", error: error.message });
  }
};

/**
 * Delete a chapter synopsis by heading
 */
exports.deleteChapterSynopsis = async (req, res) => {
  const documentId = req.params.id;
  const heading = String(req.query?.heading || "").trim();
  if (!heading) return res.status(400).json({ message: "heading query param is required" });

  try {
    const { removed } = await storageService.deleteChapterSynopsis(documentId, heading);
    if (!removed) return res.status(404).json({ message: "Synopsis not found for that heading" });
    return res.status(200).json({ success: true, message: "Chapter synopsis deleted successfully" });
  } catch (error) {
    logger.error(`[CRD] Error deleting synopsis for ${documentId}:`, error);
    return res.status(500).json({ message: "Failed to delete synopsis", error: error.message });
  }
};

/**
 * Delete all chapter synopses for a document
 */
exports.deleteAllChapterSynopses = async (req, res) => {
  const documentId = req.params.id;
  try {
    const result = await storageService.deleteAllChapterSynopses(documentId);
    if (!result) return res.status(404).json({ message: "No study materials found for this document" });
    return res.status(200).json({ success: true, message: "All chapter synopses deleted successfully" });
  } catch (error) {
    logger.error(`[CRD] Error deleting all synopses for ${documentId}:`, error);
    return res.status(500).json({ message: "Failed to delete synopses", error: error.message });
  }
};

