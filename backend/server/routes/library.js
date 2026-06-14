/**
 * library.js
 * Routes for the virtual file system (folders, document tagging).
 * 
 * Mounted under /api/library
 */

const express = require('express');
const router = express.Router();
const libraryController = require('../controllers/libraryController');

// ============================================================
// FOLDER ROUTES
// ============================================================

// Get folder tree (for sidebar)
// GET /api/library/tree
router.get('/tree', libraryController.getFolderTree);

// Get all folders (flat list with paths)
// GET /api/library/folders
router.get('/folders', libraryController.getAllFolders);

// Create a new folder
// POST /api/library/folders
router.post('/folders', libraryController.createFolder);

// Get single folder
// GET /api/library/folders/:id
router.get('/folders/:id', libraryController.getFolder);

// Update a folder
// PATCH /api/library/folders/:id
router.patch('/folders/:id', libraryController.updateFolder);

// Delete a folder
// DELETE /api/library/folders/:id
router.delete('/folders/:id', libraryController.deleteFolder);

// ============================================================
// DOCUMENT TAGGING ROUTES
// ============================================================

// Get documents in a folder
// GET /api/library/folders/:id/documents
router.get('/folders/:id/documents', libraryController.getFolderDocuments);

// Tag a document to a folder
// POST /api/library/folders/:id/documents
router.post('/folders/:id/documents', libraryController.tagDocument);

// Untag a document from a folder
// DELETE /api/library/folders/:id/documents/:docId
router.delete('/folders/:id/documents/:docId', libraryController.untagDocument);

// Get all folders containing a document
// GET /api/library/documents/:id/folders
router.get('/documents/:id/folders', libraryController.getDocumentFolders);

// ============================================================
// SEARCH & CONSTANTS ROUTES
// ============================================================

// Search folders
// GET /api/library/search?q=...
router.get('/search', libraryController.searchFolders);

// Get available icons
// GET /api/library/icons
router.get('/icons', libraryController.getIcons);

// Get available colors
// GET /api/library/colors
router.get('/colors', libraryController.getColors);

module.exports = router;
