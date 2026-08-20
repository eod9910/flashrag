/**
 * libraryService.js
 * Business logic for the virtual file system (folders, tags, tree operations).
 * Uses libraryStorageService for persistence.
 */

const { v4: uuidv4 } = require('uuid');
const logger = require('../config/logger');
const storage = require('./libraryStorageService');

// Default icons and colors for folders
const DEFAULT_ICON = 'folder';
const DEFAULT_COLOR = '#6366f1'; // Indigo

// Predefined icon options
const FOLDER_ICONS = [
  'folder', 'book', 'book-open', 'graduation-cap', 'flask', 'calculator',
  'globe', 'music', 'palette', 'code', 'cpu', 'heart', 'star', 'bookmark',
  'file-text', 'lightbulb', 'target', 'trophy', 'users', 'briefcase'
];

// Predefined color options
const FOLDER_COLORS = [
  '#ef4444', // Red
  '#f97316', // Orange
  '#eab308', // Yellow
  '#22c55e', // Green
  '#14b8a6', // Teal
  '#06b6d4', // Cyan
  '#3b82f6', // Blue
  '#6366f1', // Indigo
  '#8b5cf6', // Violet
  '#d946ef', // Fuchsia
  '#ec4899', // Pink
  '#64748b', // Slate
];

// ============================================================
// FOLDER OPERATIONS
// ============================================================

/**
 * Create a new folder
 * @param {Object} params
 * @param {string} params.name - Folder name (required)
 * @param {string|null} params.parentId - Parent folder ID or null for root
 * @param {string} params.icon - Icon name (optional)
 * @param {string} params.color - Hex color (optional)
 * @param {string} params.description - Description (optional)
 * @param {string|null} params.userId - User ID for multi-user (optional, null for now)
 * @returns {Promise<Object>} Created folder
 */
async function createFolder({ name, parentId = null, icon, color, description = '', userId = null }) {
  if (!name || !String(name).trim()) {
    throw new Error('Folder name is required');
  }

  // Validate parent exists if specified
  if (parentId) {
    const parent = await storage.getFolderById(parentId);
    if (!parent) {
      throw new Error(`Parent folder not found: ${parentId}`);
    }
  }

  const folder = {
    id: `folder-${uuidv4()}`,
    name: String(name).trim(),
    parentId: parentId || null,
    icon: icon || DEFAULT_ICON,
    color: color || DEFAULT_COLOR,
    description: String(description || '').trim(),
    userId: userId || null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  await storage.createFolder(folder);
  logger.info(`[LibraryService] Created folder: ${folder.name} (${folder.id})`);
  return folder;
}

/**
 * Get a folder by ID with metadata
 * @param {string} folderId
 * @returns {Promise<Object|null>}
 */
async function getFolder(folderId) {
  const folder = await storage.getFolderById(folderId);
  if (!folder) return null;

  // Get document count
  const documentIds = await storage.getDocumentsInFolder(folderId);
  
  // Get child folder count
  const children = await storage.getChildFolders(folderId);

  const subtreeDocumentIds = await getFolderDocuments(folderId, { includeDescendants: true });

  return {
    ...folder,
    documentCount: documentIds.length,
    totalDocumentCount: subtreeDocumentIds.length,
    childFolderCount: children.length,
  };
}

/**
 * Update a folder
 * @param {string} folderId
 * @param {Object} updates - Fields to update (name, icon, color, description, parentId)
 * @returns {Promise<Object|null>}
 */
async function updateFolder(folderId, updates) {
  const folder = await storage.getFolderById(folderId);
  if (!folder) return null;

  // Validate new parent if changing
  if (updates.parentId !== undefined && updates.parentId !== folder.parentId) {
    if (updates.parentId) {
      const parent = await storage.getFolderById(updates.parentId);
      if (!parent) {
        throw new Error(`Parent folder not found: ${updates.parentId}`);
      }
      // Prevent circular reference
      if (updates.parentId === folderId) {
        throw new Error('Cannot set folder as its own parent');
      }
      // Check for deeper circular reference
      if (await isDescendant(updates.parentId, folderId)) {
        throw new Error('Cannot move folder into its own descendant');
      }
    }
  }

  const allowedUpdates = {};
  if (updates.name !== undefined) allowedUpdates.name = String(updates.name).trim();
  if (updates.icon !== undefined) allowedUpdates.icon = updates.icon;
  if (updates.color !== undefined) allowedUpdates.color = updates.color;
  if (updates.description !== undefined) allowedUpdates.description = String(updates.description || '').trim();
  if (updates.parentId !== undefined) allowedUpdates.parentId = updates.parentId || null;

  return storage.updateFolder(folderId, allowedUpdates);
}

/**
 * Delete a folder and all its document relationships
 * @param {string} folderId
 * @param {boolean} recursive - If true, delete child folders too
 * @returns {Promise<{deleted: boolean, documentsUntagged: number, childrenDeleted: number}>}
 */
async function deleteFolder(folderId, recursive = false) {
  const folder = await storage.getFolderById(folderId);
  if (!folder) {
    return { deleted: false, documentsUntagged: 0, childrenDeleted: 0 };
  }

  let childrenDeleted = 0;

  // Handle children
  const children = await storage.getChildFolders(folderId);
  if (children.length > 0) {
    if (recursive) {
      // Delete all children recursively
      for (const child of children) {
        const result = await deleteFolder(child.id, true);
        childrenDeleted += 1 + result.childrenDeleted;
      }
    } else {
      // Move children to parent (or root if no parent)
      for (const child of children) {
        await storage.updateFolder(child.id, { parentId: folder.parentId });
      }
    }
  }

  // Remove all document relationships
  const documentsUntagged = await storage.removeAllDocumentsFromFolder(folderId);

  // Delete the folder
  await storage.deleteFolder(folderId);
  logger.info(`[LibraryService] Deleted folder: ${folder.name} (${folderId})`);

  return { deleted: true, documentsUntagged, childrenDeleted };
}

/**
 * Check if a folder is a descendant of another folder
 * @param {string} folderId - The folder to check
 * @param {string} potentialAncestorId - The potential ancestor
 * @returns {Promise<boolean>}
 */
async function isDescendant(folderId, potentialAncestorId) {
  const folder = await storage.getFolderById(folderId);
  if (!folder) return false;
  if (!folder.parentId) return false;
  if (folder.parentId === potentialAncestorId) return true;
  return isDescendant(folder.parentId, potentialAncestorId);
}

// ============================================================
// TREE OPERATIONS
// ============================================================

/**
 * Get the full folder tree
 * @param {string|null} userId - Filter by user (null = all)
 * @returns {Promise<Array>} Nested tree structure
 */
async function getFolderTree(userId = null) {
  const allFolders = await storage.readFolders();
  const folderDocuments = await storage.readFolderDocuments();
  
  // Filter by user if specified
  const folders = userId 
    ? allFolders.filter(f => f.userId === userId)
    : allFolders;

  // Documents tagged directly to each folder
  const docsByFolder = {};
  for (const rel of folderDocuments) {
    (docsByFolder[rel.folderId] = docsByFolder[rel.folderId] || new Set()).add(rel.documentId);
  }

  // Build tree recursively
  function buildTree(parentId) {
    return folders
      .filter(f => f.parentId === parentId)
      .map(f => ({
        ...f,
        documentCount: docsByFolder[f.id] ? docsByFolder[f.id].size : 0,
        children: buildTree(f.id),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  const tree = buildTree(null);

  // A subject holds whatever its sub-subjects hold: Languages contains
  // Spanish's documents. Counted as a set of IDs rather than a sum, so a
  // document tagged to both a subject and its parent is not counted twice.
  function rollUp(node) {
    const ids = new Set(docsByFolder[node.id] || []);
    for (const child of node.children) {
      for (const id of rollUp(child)) ids.add(id);
    }
    node.totalDocumentCount = ids.size;
    return ids;
  }
  tree.forEach(rollUp);

  return tree;
}

/**
 * A folder's ID plus every folder nested beneath it.
 * @param {string} folderId
 * @param {Array} allFolders - Pre-read folder list
 * @returns {Set<string>}
 */
function collectSubtreeIds(folderId, allFolders) {
  const ids = new Set([folderId]);
  let frontier = [folderId];

  while (frontier.length > 0) {
    const next = [];
    for (const folder of allFolders) {
      if (folder.parentId && frontier.includes(folder.parentId) && !ids.has(folder.id)) {
        ids.add(folder.id);
        next.push(folder.id);
      }
    }
    frontier = next;
  }

  return ids;
}

/**
 * Get flat list of all folders with breadcrumb paths
 * @returns {Promise<Array>}
 */
async function getAllFoldersFlat() {
  const allFolders = await storage.readFolders();
  const folderDocuments = await storage.readFolderDocuments();

  // Count documents per folder
  const docCounts = {};
  for (const rel of folderDocuments) {
    docCounts[rel.folderId] = (docCounts[rel.folderId] || 0) + 1;
  }

  // Build path for each folder
  function getPath(folder) {
    const parts = [folder.name];
    let current = folder;
    while (current.parentId) {
      current = allFolders.find(f => f.id === current.parentId);
      if (current) parts.unshift(current.name);
    }
    return parts.join(' / ');
  }

  return allFolders.map(f => ({
    ...f,
    path: getPath(f),
    documentCount: docCounts[f.id] || 0,
  })).sort((a, b) => a.path.localeCompare(b.path));
}

// ============================================================
// DOCUMENT TAGGING
// ============================================================

/**
 * Tag a document to a folder
 * @param {string} folderId
 * @param {string} documentId
 * @returns {Promise<Object>} The relationship
 */
async function tagDocument(folderId, documentId) {
  const folder = await storage.getFolderById(folderId);
  if (!folder) {
    throw new Error(`Folder not found: ${folderId}`);
  }
  return storage.addDocumentToFolder(folderId, documentId);
}

/**
 * Untag a document from a folder
 * @param {string} folderId
 * @param {string} documentId
 * @returns {Promise<boolean>}
 */
async function untagDocument(folderId, documentId) {
  return storage.removeDocumentFromFolder(folderId, documentId);
}

/**
 * Get all folders containing a document
 * @param {string} documentId
 * @returns {Promise<Array>} Array of folder objects
 */
async function getDocumentFolders(documentId) {
  const folderIds = await storage.getFoldersForDocument(documentId);
  const allFolders = await storage.readFolders();
  return allFolders.filter(f => folderIds.includes(f.id));
}

/**
 * Get all documents in a folder (just IDs)
 * @param {string} folderId
 * @param {Object} [options]
 * @param {boolean} [options.includeDescendants=false] - Also return documents
 *   held by nested folders, so asking a parent subject for its documents
 *   returns everything under it rather than making it look empty.
 * @returns {Promise<Array>} Array of document IDs, without duplicates
 */
async function getFolderDocuments(folderId, { includeDescendants = false } = {}) {
  if (!includeDescendants) {
    return storage.getDocumentsInFolder(folderId);
  }

  const allFolders = await storage.readFolders();
  const wanted = collectSubtreeIds(folderId, allFolders);
  const relations = await storage.readFolderDocuments();

  const documentIds = new Set();
  for (const rel of relations) {
    if (wanted.has(rel.folderId)) documentIds.add(rel.documentId);
  }

  return [...documentIds];
}

// ============================================================
// SEARCH
// ============================================================

/**
 * Search folders by name
 * @param {string} query
 * @returns {Promise<Array>}
 */
async function searchFolders(query) {
  const allFolders = await storage.readFolders();
  const q = String(query || '').toLowerCase().trim();
  if (!q) return allFolders;
  
  return allFolders.filter(f => 
    f.name.toLowerCase().includes(q) ||
    (f.description && f.description.toLowerCase().includes(q))
  );
}

// ============================================================
// EXPORTS
// ============================================================

module.exports = {
  // Folder CRUD
  createFolder,
  getFolder,
  updateFolder,
  deleteFolder,
  
  // Tree operations
  getFolderTree,
  getAllFoldersFlat,
  
  // Document tagging
  tagDocument,
  untagDocument,
  getDocumentFolders,
  getFolderDocuments,
  
  // Search
  searchFolders,
  
  // Constants
  FOLDER_ICONS,
  FOLDER_COLORS,
};
