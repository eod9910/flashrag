/**
 * documentController.js
 * Controller for document management operations
 */

const path = require('path');
const fs = require('fs');
const documentService = require('../services/documentServiceNew'); // Updated to use new async service
const lightragService = require('../services/LightRAGService'); // Fixed: Capital L to match actual filename
const { getDocumentStatus: getQueueStatus, getAllStatuses } = require('../services/documentQueue'); // Queue status
const logger = require('../config/logger'); // Correct path
const mime = require('mime-types'); // Import mime-types
const studyMaterialsStorageService = require('../services/studyMaterialsStorageService');
const crdService = require('../services/crdService');

const fsPromises = require('fs').promises;
const METADATA_FILE_PATH = path.resolve(__dirname, '../../data/documents/metadata.json');
const UPLOAD_DIR = path.resolve(__dirname, '../../data/documents/uploads');

/**
 * Where a document's file actually is now.
 *
 * Metadata records an absolute path from whichever checkout uploaded the file.
 * Those paths outlive the folder they were written in: documents uploaded under
 * an earlier project directory still point at it, so every one of them read as
 * "content file is missing" even though the file sits in this install's uploads
 * directory under the document's ID.
 *
 * @param {string|undefined} recordedPath - The path stored in metadata
 * @param {string} documentId
 * @param {string} format - 'markdown' or anything else for the original
 * @returns {string|null} A path that exists, or null
 */
function resolveDocumentFile(recordedPath, documentId, format) {
  if (recordedPath && fs.existsSync(recordedPath)) return recordedPath;

  // Uploads are stored as <documentId><ext>, so the ID is enough to find them.
  const extensions = format === 'markdown' ? ['.md'] : [];
  if (recordedPath) extensions.push(path.extname(recordedPath));
  extensions.push('.pdf', '.md');

  for (const ext of extensions) {
    if (!ext) continue;
    const candidate = path.join(UPLOAD_DIR, `${documentId}${ext}`);
    if (fs.existsSync(candidate)) return candidate;
  }

  return null;
}

async function readMetadataStoreSafe() {
  try {
    const data = await fsPromises.readFile(METADATA_FILE_PATH, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    // If file missing or invalid, treat as empty.
    return {};
  }
}

async function writeMetadataStoreSafe(store) {
  await fsPromises.writeFile(METADATA_FILE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

/**
 * Get all documents
 */
exports.getDocuments = async (req, res) => {
  try {
    // Check LightRAG system status
    const systemStatus = await lightragService.checkSystem();
    if (systemStatus.status === 'error') {
      return res.status(503).json({
        status: 'error',
        message: 'LightRAG service is not available: ' + systemStatus.message
      });
    }
    
    // Get documents from LightRAG
    const result = await lightragService.getDocuments();
    
    res.json({
      status: 'success',
      documents: result.documents || []
    });
  } catch (error) {
    console.error('Error getting documents:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to get documents',
      error: error.message
    });
  }
};

/**
 * Delete a document
 */
exports.deleteDocument = async (req, res) => {
  const documentId = req.params.id;
  logger.info(`Received request to delete document: ${documentId}`);

  if (!documentId) {
    return res.status(400).json({ message: 'Document ID is required.' });
  }

  try {
    // Read metadata to get file paths and check if document exists
    const metadataStore = await readMetadataStoreSafe();
    
    const docMeta = metadataStore[documentId];
    if (!docMeta) {
      logger.warn(`[Controller] Document ${documentId} not found in metadata`);
      return res.status(404).json({ message: 'Document not found.' });
    }
    
    // Delete physical files
    const filesToDelete = [docMeta.savedPath];
    if (docMeta.markdownPath) {
      filesToDelete.push(docMeta.markdownPath);
    }
    
    for (const filePath of filesToDelete) {
      if (filePath && fs.existsSync(filePath)) {
        try {
          await fsPromises.unlink(filePath);
          logger.info(`[Controller] Deleted file: ${filePath}`);
        } catch (fileError) {
          logger.error(`[Controller] Error deleting file ${filePath}: ${fileError.message}`);
        }
      }
    }
    
    // Remove from metadata
    delete metadataStore[documentId];
    await writeMetadataStoreSafe(metadataStore);
    logger.info(`[Controller] Removed document ${documentId} from metadata`);

    // Cascade-delete local derived artifacts (best-effort).
    try {
      await studyMaterialsStorageService.deleteStudyMaterials(documentId);
      logger.info(`[Controller] Deleted study materials for ${documentId}`);
    } catch (e) {
      logger.warn(`[Controller] Could not delete study materials for ${documentId} (continuing): ${e.message}`);
    }

    try {
      await crdService.deleteAllCrdsForDocument(documentId);
      logger.info(`[Controller] Deleted CRDs for ${documentId}`);
    } catch (e) {
      logger.warn(`[Controller] Could not delete CRDs for ${documentId} (continuing): ${e.message}`);
    }
    
    // Try to delete from LightRAG (don't fail if it's not found there).
    // NOTE: LightRAG uses its own internal doc IDs (e.g. "doc-..."), so we must lookup
    // by file_path (effective filename) rather than assuming our docId matches.
    try {
      const lr = await lightragService.getLibraryDocuments();
      const statuses = lr?.statuses || {};
      const all = [];
      Object.values(statuses).forEach((list) => {
        if (Array.isArray(list)) all.push(...list);
      });
      const effectiveFilePath = docMeta.lightragFilePath || docMeta.originalFilename;
      const match = all.find((d) => String(d?.file_path || '') === String(effectiveFilePath));
      if (match?.id) {
        await lightragService.deleteDocument(String(match.id));
        logger.info(`[Controller] Deleted LightRAG doc ${match.id} (file_path=${effectiveFilePath})`);
      } else {
        // Fallback: attempt delete by the provided ID (may still work in some setups)
        await lightragService.deleteDocument(documentId);
        logger.info(`[Controller] Attempted LightRAG delete using id ${documentId}`);
      }
    } catch (lightragError) {
      logger.warn(`[Controller] Could not delete from LightRAG (this is OK): ${lightragError.message}`);
      // Continue anyway - document is deleted from our system
    }
    
    res.status(200).json({ message: `Document ${documentId} deleted successfully.` }); 
  } catch (error) {
    logger.error(`Error deleting document ${documentId} in controller: ${error.message}`);
    logger.error(error.stack);
    
    res.status(500).json({ 
      message: `Failed to delete document ${documentId}.`, 
      error: error.message 
    });
  }
};

/**
 * Request cancellation of an in-progress document processing job.
 * Note: We can only stop *future* steps in the backend pipeline.
 * - If Docling is currently running, we can't interrupt it (but we will stop after it returns).
 * - If LightRAG indexing already started, we attempt best-effort deletion in LightRAG.
 */
exports.cancelDocument = async (req, res) => {
  const documentId = req.params.id;
  logger.info(`Received request to cancel document processing: ${documentId}`);

  if (!documentId) {
    return res.status(400).json({ message: 'Document ID is required.' });
  }

  try {
    const metadataStore = await readMetadataStoreSafe();
    const docMeta = metadataStore[documentId];

    if (!docMeta) {
      return res.status(404).json({ message: 'Document not found.' });
    }

    // If already terminal, no-op
    const currentStatus = String(docMeta.status || '').toLowerCase();
    if (currentStatus === 'processed' || currentStatus === 'failed' || currentStatus === 'cancelled') {
      return res.status(200).json({
        message: `Document is already ${currentStatus}.`,
        status: currentStatus,
        docId: documentId,
      });
    }

    // Mark cancellation requested
    metadataStore[documentId] = {
      ...docMeta,
      cancelRequested: true,
      stage: 'cancel_requested',
      message: 'Cancellation requested. Stopping processing as soon as possible...',
    };
    await writeMetadataStoreSafe(metadataStore);

    // Best-effort: if LightRAG already has a doc for this file_path, delete it.
    try {
      const lr = await lightragService.getLibraryDocuments();
      const statuses = lr?.statuses || {};
      const all = [];
      Object.values(statuses).forEach((list) => {
        if (Array.isArray(list)) all.push(...list);
      });
      const effectiveFilePath = docMeta.lightragFilePath || docMeta.originalFilename;
      const match = all.find((d) => String(d?.file_path || '') === String(effectiveFilePath));
      if (match?.id) {
        await lightragService.deleteDocument(String(match.id));
        logger.info(`[Controller] Cancel cleanup: deleted LightRAG doc ${match.id} (file_path=${effectiveFilePath})`);
      }
    } catch (e) {
      logger.warn(`[Controller] Cancel cleanup: could not delete from LightRAG (continuing): ${e.message}`);
    }

    return res.status(200).json({
      message: 'Cancellation requested.',
      status: 'cancel_requested',
      docId: documentId,
    });
  } catch (error) {
    logger.error(`Error cancelling document ${documentId}: ${error.message}`);
    logger.error(error.stack);
    return res.status(500).json({
      message: `Failed to cancel document ${documentId}.`,
      error: error.message,
    });
  }
};

// Controller function for uploading and processing a document
exports.uploadAndProcessDocument = async (req, res) => {
  let filePath = req.file?.path; // Define filePath early for use in catch block

  try {
    console.log('[Controller] Upload request received');
    
    if (!req.file) {
      console.log('[Controller] No file in request');
      return res.status(400).json({ success: false, error: 'No file uploaded.' });
    }
    
    // filePath is already defined above
    console.log('[Controller] File received:', req.file.originalname, 'Size:', req.file.size);
    console.log(`[Controller] Attempting to process file at path: ${filePath}`);

    // Start processing in background (don't await - return immediately)
    const docId = require('uuid').v4();
    
    // Send immediate response
    res.status(200).json({ 
      success: true, 
      message: 'Document received and processing started.', 
      docId: docId,
      status: 'processing'
    });
    
    // Process in background - PASS THE SAME docId to the service
    documentService.processDocument(req.file, docId).then(result => {
      console.log('[Controller] Background processing complete for', result.docId);
    }).catch(error => {
      console.error('[Controller] Background processing failed:', error);
    });

  } catch (error) {
    console.error(`[Controller] Error caught processing ${req.file?.filename || 'unknown file'}:`, error);
    console.error('[Controller] Error stack:', error.stack);

    // Attempt to clean up the file if filePath was defined
    if (filePath) {
        try {
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                logger.info(`Cleaned up temporary file: ${filePath}`);
            }
        } catch (cleanupError) {
            logger.error(`Error cleaning up file ${filePath}: ${cleanupError.message}`);
        }
    } else {
        logger.warn(`[Controller] Cannot cleanup file for ${req.file?.filename || 'unknown file'} as filePath was not available.`);
    }

    // Check if it's a file filter error
    if (error.message && error.message.includes('File type not supported')) {
      return res.status(400).json({ success: false, error: error.message });
    }
    // Check for Multer errors (e.g., file size limit)
    if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, error: 'File size exceeds the 10MB limit.' });
    }
    
    // Ensure we always return JSON
    const errorMessage = error.message || 'Internal server error during document processing.';
    console.log('[Controller] Sending error response:', errorMessage);
    return res.status(500).json({ success: false, error: errorMessage });
  }
};

/**
 * Retrieve the content of a saved document
 */
exports.getDocumentContent = async (req, res) => {
  const documentId = req.params.id;
  const format = req.query.format || 'markdown'; // Default to markdown
  logger.info(`Received request to get content for document: ${documentId} (format: ${format})`);

  if (!documentId) {
    return res.status(400).json({ message: 'Document ID is required.' });
  }

  try {
    // Get the document metadata to find the appropriate file
    const path = require('path');
    const metadataStore = await readMetadataStoreSafe();
    
    const docMeta = metadataStore[documentId];
    if (!docMeta) {
      logger.warn(`[Controller] No metadata found for document ID: ${documentId}`);
      return res.status(404).json({ message: 'Document not found.' });
    }

    // Prefer markdown if available, fallback to original file
    const recordedPath = format === 'markdown' && docMeta.markdownPath ? docMeta.markdownPath : docMeta.savedPath;
    const filePath = resolveDocumentFile(recordedPath, documentId, format);

    if (!filePath) {
      logger.warn(`[Controller] File not found for document ID: ${documentId} (recorded: ${recordedPath})`);
      return res.status(404).json({ message: 'Document content file is missing.' });
    }

    // Determine content type
    const contentType = filePath.endsWith('.md') ? 'text/markdown' : (mime.lookup(filePath) || 'application/octet-stream');
    logger.info(`[Controller] Serving file ${filePath} with content type ${contentType}`);

    // Set header and stream the file
    res.setHeader('Content-Type', contentType);
    const fileStream = fs.createReadStream(filePath);
    
    // Handle stream errors
    fileStream.on('error', (streamError) => {
        logger.error(`[Controller] Error streaming file ${filePath}: ${streamError.message}`);
        if (!res.headersSent) {
            res.status(500).json({ message: 'Error reading document content.' });
        }
    });

    fileStream.pipe(res);

  } catch (error) {
    logger.error(`[Controller] Error getting content for document ${documentId}: ${error.message}`);
    logger.error(error.stack);
    res.status(500).json({ 
      message: `Failed to get content for document ${documentId}.`, 
      error: error.message 
    });
  }
};

// Function to get the document library from our metadata (not LightRAG)
exports.getLibrary = async (req, res) => {
    console.log("[CONTROLLER HIT] getLibrary function called!"); 
    logger.info("Received request to get document library.");
    try {
        // Read from our metadata file instead of LightRAG
        const metadataStoreRaw = await readMetadataStoreSafe();
        const metadataStore = (metadataStoreRaw && typeof metadataStoreRaw === 'object') ? metadataStoreRaw : {};

        // Best-effort: pull LightRAG statuses so UI reflects actual indexing readiness
        let lightragDocs = [];
        try {
            const lr = await lightragService.getLibraryDocuments();
            const statuses = lr?.statuses || {};
            Object.values(statuses).forEach((list) => {
                if (Array.isArray(list)) lightragDocs = lightragDocs.concat(list);
            });
        } catch (e) {
            logger.warn(`[Controller] Could not fetch LightRAG library (continuing with metadata only): ${e.message}`);
        }

        // Build a fast lookup by our docId when available (preferred),
        // falling back to matching by file_path (legacy behavior).
        const lightragByDocId = new Map();
        const lightragByFilePath = new Map();
        for (const d of lightragDocs) {
            const metaDocId = d?.metadata?.docId ? String(d.metadata.docId) : null;
            if (metaDocId) lightragByDocId.set(metaDocId, d);
            const filePath = d?.file_path ? String(d.file_path) : null;
            if (filePath) lightragByFilePath.set(filePath, d);
        }
        
        // Convert metadata to the format frontend expects
        const documents = {
            statuses: {
                QUEUED: [],
                PROCESSED: [],
                PROCESSING: [],
                FAILED: []
            }
        };
        
        // Transform each document in metadata to library format
        Object.entries(metadataStore).forEach(([docId, meta]) => {
            if (!meta || typeof meta !== 'object') {
                return;
            }

            const originalFilename =
                (typeof meta.originalFilename === 'string' && meta.originalFilename.trim())
                    ? meta.originalFilename.trim()
                    : (typeof meta.file_path === 'string' && meta.file_path.trim())
                        ? meta.file_path.trim()
                        : (typeof meta.savedPath === 'string' && meta.savedPath.trim())
                            ? path.basename(meta.savedPath.trim())
                            : String(docId);

            const lrMatch =
                lightragByDocId.get(String(docId)) ||
                lightragByFilePath.get(String(meta.lightragFilePath || meta.originalFilename || originalFilename));
            const lrStatus = lrMatch?.status ? String(lrMatch.status).toUpperCase() : null;

            // Try to provide sizes/timestamps for UIs that expect them.
            let contentLength = 0;
            try {
                if (meta.savedPath && fs.existsSync(meta.savedPath)) {
                    contentLength = fs.statSync(meta.savedPath).size || 0;
                }
            } catch (e) {
                // best-effort; ignore fs errors
            }

            const createdAt = meta.uploadTimestamp || new Date().toISOString();
            const updatedAt = meta.updatedAt || meta.uploadTimestamp || createdAt;

            const suggestedTitle = (() => {
                const base = originalFilename;
                if (typeof base !== 'string') return String(docId);
                return base.replace(/\+/g, ' ').replace(/\.[^/.]+$/, '');
            })();

            const doc = {
                id: docId, // Use OUR docId, not LightRAG's
                file_path: originalFilename,
                content_summary: `${meta.doclingMetadata?.num_pages || 0} pages`,
                // Status should reflect LightRAG readiness when available
                status: lrStatus || String((meta.status || 'processing')).toUpperCase(),
                metadata: {
                    suggestedTitle,
                    summary: `Document with ${meta.doclingMetadata?.num_pages || 0} pages`,
                    uploadedAt: meta.uploadTimestamp
                },
                created_at: createdAt,
                updated_at: updatedAt,
                content_length: contentLength,
                pipeline: {
                    doclingStatus: meta.doclingStatus || (meta.usedDocling ? 'unknown' : 'skipped'),
                    lightragStatus: lrMatch?.status || meta.lightragStatus || 'unknown',
                }
            };
            
            // Add to appropriate status category
            const statusKey = doc.status === 'PROCESSED'
                ? 'PROCESSED'
                : doc.status === 'FAILED'
                    ? 'FAILED'
                    : doc.status === 'QUEUED'
                        ? 'QUEUED'
                        : 'PROCESSING';
            documents.statuses[statusKey].push(doc);
        });
        
        const totalDocs = Object.keys(metadataStore).length;
        logger.info(`Successfully retrieved ${totalDocs} documents from metadata.`);
        res.status(200).json(documents);
    } catch (error) {
        logger.error(`Error retrieving document library: ${error.message}`);
        logger.error(error.stack);
        res.status(500).json({ message: 'Failed to retrieve document library.', error: error.message });
    }
};

/**
 * Get document processing status
 * Returns the current status of a document from metadata
 */
exports.getDocumentStatus = async (req, res) => {
  const documentId = req.params.id;
  logger.info(`Received request to get status for document: ${documentId}`);

  if (!documentId) {
    return res.status(400).json({ message: 'Document ID is required.' });
  }

  try {
    // Read from metadata
    const metadataStore = await readMetadataStoreSafe();
    
    const docMeta = metadataStore[documentId];
    if (!docMeta) {
      logger.warn(`[Controller] No metadata found for document ID: ${documentId}`);
      return res.status(404).json({ message: 'Document not found.' });
    }

    // Best-effort: refresh LightRAG status by matching file_path
    let lightragStatus = docMeta.lightragStatus || 'unknown';
    try {
      const lr = await lightragService.getLibraryDocuments();
      const statuses = lr?.statuses || {};
      const all = [];
      Object.values(statuses).forEach((list) => {
        if (Array.isArray(list)) all.push(...list);
      });
      const match =
        all.find((d) => d?.file_path === (docMeta.lightragFilePath || docMeta.originalFilename));
      if (match?.status) {
        lightragStatus = String(match.status).toLowerCase();
      }
    } catch (e) {
      // ignore LightRAG lookup errors; we still return metadata status
    }

    // Compute a combined progress value (step-based).
    let progress = typeof docMeta.progress === 'number' ? docMeta.progress : 0;
    let stage = docMeta.stage || 'unknown';
    let overallStatus = (docMeta.status || 'unknown').toLowerCase();

    // Cancellation state (best-effort).
    if (docMeta.cancelRequested && overallStatus !== 'processed' && overallStatus !== 'failed') {
      // If backend has already marked cancelled, report it; otherwise report "cancelling"
      if (overallStatus !== 'cancelled') {
        overallStatus = 'cancelling';
        stage = stage === 'cancel_requested' ? 'cancel_requested' : 'cancelling';
        if (progress > 95) progress = 95;
      } else {
        stage = 'cancelled';
        progress = 100;
      }
    }

    if (lightragStatus === 'processed') {
      overallStatus = 'processed';
      stage = 'ready';
      progress = 100;
    } else if (lightragStatus === 'failed') {
      overallStatus = 'failed';
      stage = 'failed';
      progress = 100;
    } else if (lightragStatus === 'processing') {
      if (progress < 75) progress = 75;
      if (progress > 95) progress = 95;
      stage = 'lightrag_indexing';
      overallStatus = 'processing';
    }

    // Persist latest LightRAG status back to metadata so UI stays consistent.
    metadataStore[documentId] = {
      ...docMeta,
      status: overallStatus,
      stage,
      progress,
      lightragStatus,
    };
    await writeMetadataStoreSafe(metadataStore);

    res.status(200).json({
      docId: documentId,
      filename: docMeta.originalFilename,
      status: overallStatus,
      stage,
      progress,
      message:
        overallStatus === 'processed'
          ? 'Ready for Q&A (LightRAG indexing complete).'
          : overallStatus === 'failed'
            ? 'Failed.'
            : overallStatus === 'cancelled'
              ? 'Cancelled.'
              : overallStatus === 'cancelling'
                ? (docMeta.message || 'Cancellation requested. Stopping processing as soon as possible...')
            : stage === 'lightrag_indexing'
              ? 'Indexing in LightRAG...'
              : (docMeta.message || 'Processing...'),
      uploadedAt: docMeta.uploadTimestamp,
      hasMarkdown: docMeta.hasMarkdown || false,
      pipeline: {
        doclingStatus: docMeta.doclingStatus || (docMeta.usedDocling ? 'unknown' : 'skipped'),
        lightragStatus,
      },
      metadata: docMeta.doclingMetadata || {}
    });
  } catch (error) {
    logger.error(`Error getting status for document ${documentId}: ${error.message}`);
    res.status(500).json({ 
      message: `Failed to get status for document ${documentId}.`, 
      error: error.message 
    });
  }
};

/**
 * Get document processing status (legacy - using queue)
 * Returns the current status of a document in the processing queue
 */
exports.getDocumentStatusQueue = async (req, res) => {
  const { docId } = req.params;
  
  logger.info(`[Controller] Status check for document: ${docId}`);
  
  if (!docId) {
    return res.status(400).json({ 
      success: false, 
      message: 'Document ID is required' 
    });
  }
  
  try {
    const status = getQueueStatus(docId);
    
    if (!status) {
      return res.status(404).json({ 
        success: false,
        message: 'Document not found or not yet processed',
        docId
      });
    }
    
    res.json({
      success: true,
      docId,
      ...status
    });
  } catch (error) {
    logger.error(`[Controller] Error getting status for ${docId}:`, error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get document status',
      error: error.message 
    });
  }
};

/**
 * Get all document statuses
 * Returns processing status for all documents
 */
exports.getAllDocumentStatuses = async (req, res) => {
  logger.info('[Controller] Getting all document statuses');
  
  try {
    const statuses = getAllStatuses();
    
    res.json({
      success: true,
      count: Object.keys(statuses).length,
      statuses
    });
  } catch (error) {
    logger.error('[Controller] Error getting all statuses:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get document statuses',
      error: error.message 
    });
  }
}; 