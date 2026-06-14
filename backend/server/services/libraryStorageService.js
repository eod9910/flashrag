/**
 * libraryStorageService.js
 * Low-level JSON file operations for the virtual file system (folders, folder-document relationships).
 * This layer handles reading/writing JSON files. Business logic is in libraryService.js.
 */

const path = require('path');
const fs = require('fs');
const fsPromises = require('fs').promises;
const logger = require('../config/logger');

// Configuration
const LIBRARY_DIR = path.resolve(__dirname, '../../data/library');
const FOLDERS_FILE = path.join(LIBRARY_DIR, 'folders.json');
const FOLDER_DOCUMENTS_FILE = path.join(LIBRARY_DIR, 'folder-documents.json');

// Ensure directory exists
if (!fs.existsSync(LIBRARY_DIR)) {
  fs.mkdirSync(LIBRARY_DIR, { recursive: true });
  logger.info(`[LibraryStorage] Created library directory: ${LIBRARY_DIR}`);
}

// Initialize files if they don't exist
function initializeFiles() {
  if (!fs.existsSync(FOLDERS_FILE)) {
    fs.writeFileSync(FOLDERS_FILE, '[]', 'utf8');
    logger.info(`[LibraryStorage] Initialized folders.json`);
  }
  if (!fs.existsSync(FOLDER_DOCUMENTS_FILE)) {
    fs.writeFileSync(FOLDER_DOCUMENTS_FILE, '[]', 'utf8');
    logger.info(`[LibraryStorage] Initialized folder-documents.json`);
  }
}
initializeFiles();

// ============================================================
// FOLDERS
// ============================================================

/**
 * Read all folders from JSON file
 * @returns {Promise<Array>} Array of folder objects
 */
async function readFolders() {
  try {
    const data = await fsPromises.readFile(FOLDERS_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    logger.error(`[LibraryStorage] Error reading folders:`, error);
    return [];
  }
}

/**
 * Write all folders to JSON file
 * @param {Array} folders - Array of folder objects
 */
async function writeFolders(folders) {
  try {
    await fsPromises.writeFile(FOLDERS_FILE, JSON.stringify(folders, null, 2), 'utf8');
  } catch (error) {
    logger.error(`[LibraryStorage] Error writing folders:`, error);
    throw error;
  }
}

/**
 * Get a single folder by ID
 * @param {string} folderId
 * @returns {Promise<Object|null>}
 */
async function getFolderById(folderId) {
  const folders = await readFolders();
  return folders.find(f => f.id === folderId) || null;
}

/**
 * Create a new folder
 * @param {Object} folder - Folder object with id, name, parentId, etc.
 * @returns {Promise<Object>} Created folder
 */
async function createFolder(folder) {
  const folders = await readFolders();
  folders.push(folder);
  await writeFolders(folders);
  logger.info(`[LibraryStorage] Created folder: ${folder.id} - ${folder.name}`);
  return folder;
}

/**
 * Update a folder
 * @param {string} folderId
 * @param {Object} updates - Fields to update
 * @returns {Promise<Object|null>} Updated folder or null if not found
 */
async function updateFolder(folderId, updates) {
  const folders = await readFolders();
  const index = folders.findIndex(f => f.id === folderId);
  if (index === -1) return null;
  
  folders[index] = {
    ...folders[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  await writeFolders(folders);
  logger.info(`[LibraryStorage] Updated folder: ${folderId}`);
  return folders[index];
}

/**
 * Delete a folder
 * @param {string} folderId
 * @returns {Promise<boolean>} True if deleted, false if not found
 */
async function deleteFolder(folderId) {
  const folders = await readFolders();
  const index = folders.findIndex(f => f.id === folderId);
  if (index === -1) return false;
  
  folders.splice(index, 1);
  await writeFolders(folders);
  logger.info(`[LibraryStorage] Deleted folder: ${folderId}`);
  return true;
}

/**
 * Get child folders of a parent
 * @param {string|null} parentId - null for root folders
 * @returns {Promise<Array>}
 */
async function getChildFolders(parentId) {
  const folders = await readFolders();
  return folders.filter(f => f.parentId === parentId);
}

// ============================================================
// FOLDER-DOCUMENT RELATIONSHIPS
// ============================================================

/**
 * Read all folder-document relationships
 * @returns {Promise<Array>}
 */
async function readFolderDocuments() {
  try {
    const data = await fsPromises.readFile(FOLDER_DOCUMENTS_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    logger.error(`[LibraryStorage] Error reading folder-documents:`, error);
    return [];
  }
}

/**
 * Write all folder-document relationships
 * @param {Array} relations
 */
async function writeFolderDocuments(relations) {
  try {
    await fsPromises.writeFile(FOLDER_DOCUMENTS_FILE, JSON.stringify(relations, null, 2), 'utf8');
  } catch (error) {
    logger.error(`[LibraryStorage] Error writing folder-documents:`, error);
    throw error;
  }
}

/**
 * Add document to folder (tag)
 * @param {string} folderId
 * @param {string} documentId
 * @returns {Promise<Object>} The created relationship
 */
async function addDocumentToFolder(folderId, documentId) {
  const relations = await readFolderDocuments();
  
  // Check if already exists
  const existing = relations.find(r => r.folderId === folderId && r.documentId === documentId);
  if (existing) return existing;
  
  const relation = {
    folderId,
    documentId,
    addedAt: new Date().toISOString(),
  };
  relations.push(relation);
  await writeFolderDocuments(relations);
  logger.info(`[LibraryStorage] Added document ${documentId} to folder ${folderId}`);
  return relation;
}

/**
 * Remove document from folder (untag)
 * @param {string} folderId
 * @param {string} documentId
 * @returns {Promise<boolean>} True if removed, false if not found
 */
async function removeDocumentFromFolder(folderId, documentId) {
  const relations = await readFolderDocuments();
  const index = relations.findIndex(r => r.folderId === folderId && r.documentId === documentId);
  if (index === -1) return false;
  
  relations.splice(index, 1);
  await writeFolderDocuments(relations);
  logger.info(`[LibraryStorage] Removed document ${documentId} from folder ${folderId}`);
  return true;
}

/**
 * Get all documents in a folder
 * @param {string} folderId
 * @returns {Promise<Array>} Array of documentIds
 */
async function getDocumentsInFolder(folderId) {
  const relations = await readFolderDocuments();
  return relations
    .filter(r => r.folderId === folderId)
    .map(r => r.documentId);
}

/**
 * Get all folders containing a document
 * @param {string} documentId
 * @returns {Promise<Array>} Array of folderIds
 */
async function getFoldersForDocument(documentId) {
  const relations = await readFolderDocuments();
  return relations
    .filter(r => r.documentId === documentId)
    .map(r => r.folderId);
}

/**
 * Remove all relationships for a folder (when deleting folder)
 * @param {string} folderId
 * @returns {Promise<number>} Number of relationships removed
 */
async function removeAllDocumentsFromFolder(folderId) {
  const relations = await readFolderDocuments();
  const before = relations.length;
  const filtered = relations.filter(r => r.folderId !== folderId);
  await writeFolderDocuments(filtered);
  const removed = before - filtered.length;
  if (removed > 0) {
    logger.info(`[LibraryStorage] Removed ${removed} document(s) from folder ${folderId}`);
  }
  return removed;
}

/**
 * Remove all folder relationships for a document (when deleting document)
 * @param {string} documentId
 * @returns {Promise<number>} Number of relationships removed
 */
async function removeDocumentFromAllFolders(documentId) {
  const relations = await readFolderDocuments();
  const before = relations.length;
  const filtered = relations.filter(r => r.documentId !== documentId);
  await writeFolderDocuments(filtered);
  const removed = before - filtered.length;
  if (removed > 0) {
    logger.info(`[LibraryStorage] Removed document ${documentId} from ${removed} folder(s)`);
  }
  return removed;
}

module.exports = {
  // Folders
  readFolders,
  writeFolders,
  getFolderById,
  createFolder,
  updateFolder,
  deleteFolder,
  getChildFolders,
  
  // Folder-Document relationships
  readFolderDocuments,
  writeFolderDocuments,
  addDocumentToFolder,
  removeDocumentFromFolder,
  getDocumentsInFolder,
  getFoldersForDocument,
  removeAllDocumentsFromFolder,
  removeDocumentFromAllFolders,
};
