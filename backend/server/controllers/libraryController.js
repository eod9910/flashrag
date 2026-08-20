/**
 * libraryController.js
 * API handlers for the virtual file system (folders, document tagging).
 */

const logger = require('../config/logger');
const libraryService = require('../services/libraryService');

// ============================================================
// FOLDER ENDPOINTS
// ============================================================

/**
 * GET /api/library/folders
 * Get all folders (flat list with paths)
 */
exports.getAllFolders = async (req, res) => {
  try {
    const folders = await libraryService.getAllFoldersFlat();
    res.status(200).json({
      success: true,
      data: folders,
    });
  } catch (error) {
    logger.error('[LibraryController] Error getting folders:', error);
    res.status(500).json({ message: 'Failed to get folders', error: error.message });
  }
};

/**
 * GET /api/library/tree
 * Get folder tree structure
 */
exports.getFolderTree = async (req, res) => {
  try {
    const tree = await libraryService.getFolderTree();
    res.status(200).json({
      success: true,
      data: tree,
    });
  } catch (error) {
    logger.error('[LibraryController] Error getting folder tree:', error);
    res.status(500).json({ message: 'Failed to get folder tree', error: error.message });
  }
};

/**
 * GET /api/library/folders/:id
 * Get single folder with metadata
 */
exports.getFolder = async (req, res) => {
  try {
    const folder = await libraryService.getFolder(req.params.id);
    if (!folder) {
      return res.status(404).json({ message: 'Folder not found' });
    }
    res.status(200).json({
      success: true,
      data: folder,
    });
  } catch (error) {
    logger.error('[LibraryController] Error getting folder:', error);
    res.status(500).json({ message: 'Failed to get folder', error: error.message });
  }
};

/**
 * POST /api/library/folders
 * Create a new folder
 * Body: { name, parentId?, icon?, color?, description? }
 */
exports.createFolder = async (req, res) => {
  try {
    const { name, parentId, icon, color, description } = req.body;
    
    if (!name) {
      return res.status(400).json({ message: 'Folder name is required' });
    }

    const folder = await libraryService.createFolder({
      name,
      parentId,
      icon,
      color,
      description,
    });

    res.status(201).json({
      success: true,
      message: 'Folder created',
      data: folder,
    });
  } catch (error) {
    logger.error('[LibraryController] Error creating folder:', error);
    const status = error.message.includes('not found') ? 400 : 500;
    res.status(status).json({ message: 'Failed to create folder', error: error.message });
  }
};

/**
 * PATCH /api/library/folders/:id
 * Update a folder
 * Body: { name?, parentId?, icon?, color?, description? }
 */
exports.updateFolder = async (req, res) => {
  try {
    const { name, parentId, icon, color, description } = req.body;
    
    const folder = await libraryService.updateFolder(req.params.id, {
      name,
      parentId,
      icon,
      color,
      description,
    });

    if (!folder) {
      return res.status(404).json({ message: 'Folder not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Folder updated',
      data: folder,
    });
  } catch (error) {
    logger.error('[LibraryController] Error updating folder:', error);
    const isRejected = error.message.includes('not found') || error.message.includes('Cannot');
    // A refused move ("Cannot move folder into its own descendant") is shown to
    // the person who attempted it, so the reason has to survive as the message.
    res.status(isRejected ? 400 : 500).json({
      message: isRejected ? error.message : 'Failed to update folder',
      error: error.message,
    });
  }
};

/**
 * DELETE /api/library/folders/:id
 * Delete a folder
 * Query: ?recursive=true to delete children too
 */
exports.deleteFolder = async (req, res) => {
  try {
    const recursive = req.query.recursive === 'true';
    const result = await libraryService.deleteFolder(req.params.id, recursive);

    if (!result.deleted) {
      return res.status(404).json({ message: 'Folder not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Folder deleted',
      data: result,
    });
  } catch (error) {
    logger.error('[LibraryController] Error deleting folder:', error);
    res.status(500).json({ message: 'Failed to delete folder', error: error.message });
  }
};

// ============================================================
// DOCUMENT TAGGING ENDPOINTS
// ============================================================

/**
 * GET /api/library/folders/:id/documents
 * Get document IDs in a folder
 * Query: ?includeDescendants=true to also include documents in nested folders
 */
exports.getFolderDocuments = async (req, res) => {
  try {
    const includeDescendants = req.query.includeDescendants === 'true';
    const documentIds = await libraryService.getFolderDocuments(req.params.id, { includeDescendants });
    res.status(200).json({
      success: true,
      data: documentIds,
    });
  } catch (error) {
    logger.error('[LibraryController] Error getting folder documents:', error);
    res.status(500).json({ message: 'Failed to get folder documents', error: error.message });
  }
};

/**
 * POST /api/library/folders/:id/documents
 * Tag a document to a folder
 * Body: { documentId }
 */
exports.tagDocument = async (req, res) => {
  try {
    const { documentId } = req.body;
    
    if (!documentId) {
      return res.status(400).json({ message: 'documentId is required' });
    }

    const relation = await libraryService.tagDocument(req.params.id, documentId);

    res.status(201).json({
      success: true,
      message: 'Document tagged to folder',
      data: relation,
    });
  } catch (error) {
    logger.error('[LibraryController] Error tagging document:', error);
    const status = error.message.includes('not found') ? 404 : 500;
    res.status(status).json({ message: 'Failed to tag document', error: error.message });
  }
};

/**
 * DELETE /api/library/folders/:id/documents/:docId
 * Untag a document from a folder
 */
exports.untagDocument = async (req, res) => {
  try {
    const removed = await libraryService.untagDocument(req.params.id, req.params.docId);

    if (!removed) {
      return res.status(404).json({ message: 'Document not found in folder' });
    }

    res.status(200).json({
      success: true,
      message: 'Document untagged from folder',
    });
  } catch (error) {
    logger.error('[LibraryController] Error untagging document:', error);
    res.status(500).json({ message: 'Failed to untag document', error: error.message });
  }
};

/**
 * GET /api/library/documents/:id/folders
 * Get all folders containing a document
 */
exports.getDocumentFolders = async (req, res) => {
  try {
    const folders = await libraryService.getDocumentFolders(req.params.id);
    res.status(200).json({
      success: true,
      data: folders,
    });
  } catch (error) {
    logger.error('[LibraryController] Error getting document folders:', error);
    res.status(500).json({ message: 'Failed to get document folders', error: error.message });
  }
};

// ============================================================
// SEARCH ENDPOINTS
// ============================================================

/**
 * GET /api/library/search?q=...
 * Search folders by name/description
 */
exports.searchFolders = async (req, res) => {
  try {
    const query = req.query.q || '';
    const folders = await libraryService.searchFolders(query);
    res.status(200).json({
      success: true,
      data: folders,
    });
  } catch (error) {
    logger.error('[LibraryController] Error searching folders:', error);
    res.status(500).json({ message: 'Failed to search folders', error: error.message });
  }
};

// ============================================================
// CONSTANTS ENDPOINTS
// ============================================================

/**
 * GET /api/library/icons
 * Get available folder icons
 */
exports.getIcons = async (req, res) => {
  res.status(200).json({
    success: true,
    data: libraryService.FOLDER_ICONS,
  });
};

/**
 * GET /api/library/colors
 * Get available folder colors
 */
exports.getColors = async (req, res) => {
  res.status(200).json({
    success: true,
    data: libraryService.FOLDER_COLORS,
  });
};
