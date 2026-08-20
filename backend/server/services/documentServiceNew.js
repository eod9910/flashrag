/**
 * documentServiceNew.js
 * Updated document processing service with Docling preprocessing and async queue
 */

const path = require('path');
const fsPromises = require('fs').promises;
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const logger = require('../config/logger');
const doclingService = require('./doclingService');
const lightragService = require('./LightRAGService'); // Added for direct processing
const { assessExtraction } = require('./extractionQuality');
// const { queueDocument, getDocumentStatus } = require('./documentQueue'); // Commented out - Redis not required

// Configuration
const UPLOAD_DIR = path.resolve(__dirname, '../../data/documents/uploads');
const METADATA_FILE_PATH = path.resolve(__dirname, '../../data/documents/metadata.json');

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  logger.info(`[DocService] Created upload directory: ${UPLOAD_DIR}`);
}

/**
 * Read metadata file
 */
async function readMetadataFile() {
  try {
    if (!fs.existsSync(METADATA_FILE_PATH)) {
      return {};
    }
    const data = await fsPromises.readFile(METADATA_FILE_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    logger.error(`[DocService] Error reading metadata file:`, error);
    return {};
  }
}

/**
 * Write metadata file
 */
async function writeMetadataFile(metadata) {
  try {
    await fsPromises.writeFile(METADATA_FILE_PATH, JSON.stringify(metadata, null, 2), 'utf8');
  } catch (error) {
    logger.error(`[DocService] Error writing metadata file:`, error);
  }
}

async function isCancelRequested(docId) {
  try {
    const store = await readMetadataFile();
    return Boolean(store?.[docId]?.cancelRequested);
  } catch {
    return false;
  }
}

async function markCancelled(docId, overrides = {}) {
  const store = await readMetadataFile();
  if (!store[docId]) return;
  store[docId] = {
    ...(store[docId] || {}),
    status: 'cancelled',
    stage: 'cancelled',
    progress: 100,
    message: 'Cancelled.',
    doclingStatus: store[docId].doclingStatus || 'cancelled',
    lightragStatus: store[docId].lightragStatus || 'cancelled',
    ...overrides,
  };
  await writeMetadataFile(store);
}

/**
 * Process uploaded document with Docling preprocessing and async queue
 * Fast response: ~5-10 seconds
 * @param {Object} fileObject - Multer file object
 * @param {string} docId - Optional document ID (if not provided, generates a new one)
 * @returns {Promise<Object>} Processing result with docId and status
 */
exports.processDocument = async (fileObject, docId = null) => {
  if (!fileObject || !fileObject.filename || !fileObject.path) {
    logger.error('[DocService] Invalid file object received');
    throw new Error('Invalid file object provided');
  }

  const tempFilePath = fileObject.path;
  const originalFilename = fileObject.originalname;
  // Use provided docId or generate a new one
  const finalDocId = docId || uuidv4();

  logger.info(`[DocService] Starting processing for ${originalFilename} (ID: ${finalDocId})`);

  try {
    // Write initial metadata immediately so UI can track progress.
    const initialMetadataStore = await readMetadataFile();
    initialMetadataStore[finalDocId] = {
      originalFilename,
      savedPath: null,
      markdownPath: null,
      uploadTimestamp: new Date().toISOString(),
      status: 'processing',
      progress: 10,
      stage: 'uploaded',
      message: 'Upload received. Saving file...',
      doclingStatus: 'pending',
      lightragStatus: 'pending',
      usedDocling: null,
      hasMarkdown: false,
    };
    await writeMetadataFile(initialMetadataStore);

    if (await isCancelRequested(finalDocId)) {
      await markCancelled(finalDocId, { message: 'Cancelled before processing started.' });
      return { success: false, docId: finalDocId, status: 'cancelled' };
    }

    // Step 1: Save file (fast)
    const fileExtension = path.extname(originalFilename);
    const savedFilename = `${finalDocId}${fileExtension}`;
    const savedFilePath = path.join(UPLOAD_DIR, savedFilename);

    logger.info(`[DocService] Saving file to: ${savedFilePath}`);
    await fsPromises.copyFile(tempFilePath, savedFilePath);

    // Update metadata with saved path
    {
      const metadataStore = await readMetadataFile();
      metadataStore[finalDocId] = {
        ...(metadataStore[finalDocId] || {}),
        originalFilename,
        savedPath: savedFilePath,
        status: 'processing',
        progress: 20,
        stage: 'saved',
        message: 'File saved. Preparing Docling preprocessing...',
      };
      await writeMetadataFile(metadataStore);
    }

    if (await isCancelRequested(finalDocId)) {
      await markCancelled(finalDocId, { savedPath: savedFilePath, message: 'Cancelled after upload save.' });
      return { success: false, docId: finalDocId, status: 'cancelled' };
    }

    // Step 2: Check if Docling is available
    const doclingHealthy = await doclingService.checkHealth();
    
    if (!doclingHealthy) {
      logger.warn('[DocService] Docling service unavailable, sending directly to LightRAG');
      
      if (await isCancelRequested(finalDocId)) {
        await markCancelled(finalDocId, { savedPath: savedFilePath, doclingStatus: 'skipped', message: 'Cancelled before LightRAG ingest.' });
        return { success: false, docId: finalDocId, status: 'cancelled' };
      }

      // Fallback: Send directly to LightRAG without Docling preprocessing
      try {
        {
          const metadataStore = await readMetadataFile();
          metadataStore[finalDocId] = {
            ...(metadataStore[finalDocId] || {}),
            usedDocling: false,
            doclingStatus: 'skipped',
            status: 'processing',
            progress: 60,
            stage: 'lightrag_processing',
            message: 'Docling unavailable. Indexing in LightRAG...',
            lightragFilePath: originalFilename,
          };
          await writeMetadataFile(metadataStore);
        }

        const lightragMetadata = {
          originalFilename,
          docId: finalDocId,
          processedAt: new Date().toISOString(),
          usedDocling: false
        };
        
        await lightragService.addDocument(
          savedFilePath,
          originalFilename,
          lightragMetadata,
          finalDocId
        );
        
        logger.info(`[DocService] LightRAG processing complete for ${finalDocId} (no Docling)`);
      } catch (lightragError) {
        logger.error(`[DocService] LightRAG processing failed for ${finalDocId}:`, lightragError);
        // Continue anyway - document is saved
      }

      // Update metadata
      const metadataStore = await readMetadataFile();
      metadataStore[finalDocId] = {
        originalFilename,
        savedPath: savedFilePath,
        uploadTimestamp: new Date().toISOString(),
        status: 'processing',
        progress: 75,
        stage: 'lightrag_submitted',
        message: 'Submitted to LightRAG. Waiting for indexing to complete...',
        usedDocling: false,
        doclingStatus: 'skipped',
        lightragStatus: 'processing',
        hasMarkdown: false,
        lightragFilePath: originalFilename,
      };
      await writeMetadataFile(metadataStore);

      return {
        success: true,
        docId: finalDocId,
        status: 'processing',
        message: 'Document processed (Docling unavailable)',
        metadata: {
          filename: originalFilename,
          usedDocling: false
        }
      };
    }

    // Step 3: Process with Docling (structure extraction - 5-10 seconds)
    logger.info(`[DocService] Processing with Docling...`);
    {
      const metadataStore = await readMetadataFile();
      metadataStore[finalDocId] = {
        ...(metadataStore[finalDocId] || {}),
        usedDocling: true,
        doclingStatus: 'processing',
        status: 'processing',
        progress: 35,
        stage: 'docling_processing',
        message: 'Docling is extracting text/tables...',
      };
      await writeMetadataFile(metadataStore);
    }

    if (await isCancelRequested(finalDocId)) {
      await markCancelled(finalDocId, { savedPath: savedFilePath, message: 'Cancelled before Docling started.' });
      return { success: false, docId: finalDocId, status: 'cancelled' };
    }

    const doclingResult = await doclingService.processDocument(savedFilePath);

    logger.info(`[DocService] Docling processing complete:`, {
      tables: doclingResult.metadata?.num_tables || 0,
      pages: doclingResult.metadata?.num_pages || 0,
      hasTables: doclingResult.metadata?.has_tables || false
    });

    // Docling reports success even when most pages failed to process, so a
    // conversion has to be judged on what came back rather than on its status.
    // Storing a near-empty extraction would poison every study material built
    // from it later, and would do so silently.
    const quality = assessExtraction({
      markdown: doclingResult.markdown,
      metadata: doclingResult.metadata
    });

    if (!quality.ok) {
      logger.error(`[DocService] Rejecting Docling output for ${finalDocId}: ${quality.reason}`);
      const metadataStore = await readMetadataFile();
      metadataStore[finalDocId] = {
        ...(metadataStore[finalDocId] || {}),
        usedDocling: true,
        doclingStatus: 'failed',
        doclingMetadata: doclingResult.metadata,
        status: 'failed',
        progress: 100,
        stage: 'docling_extraction_rejected',
        message: quality.reason,
        extractionQuality: quality,
        hasMarkdown: false,
      };
      await writeMetadataFile(metadataStore);
      return { success: false, docId: finalDocId, status: 'failed', error: quality.reason };
    }

    // Step 4: Save markdown content to a separate file for viewing (and fast LightRAG ingest)
    let markdownPath = null;
    if (doclingResult.markdown) {
      markdownPath = path.join(UPLOAD_DIR, `${finalDocId}.md`);
      try {
        await fsPromises.writeFile(markdownPath, doclingResult.markdown, 'utf8');
        logger.info(`[DocService] Saved markdown to: ${markdownPath}`);
      } catch (mdError) {
        logger.error(`[DocService] Failed to save markdown:`, mdError);
        markdownPath = null;
      }
    }

    if (await isCancelRequested(finalDocId)) {
      await markCancelled(finalDocId, {
        savedPath: savedFilePath,
        markdownPath,
        usedDocling: true,
        doclingStatus: 'done',
        lightragStatus: 'cancelled',
        message: 'Cancelled after Docling completed (skipping LightRAG ingest).',
      });
      return { success: false, docId: finalDocId, status: 'cancelled' };
    }

    // Step 5: Send to LightRAG (prefer markdown to avoid PDF parsing)
    logger.info(`[DocService] Sending document to LightRAG...`);
    
    try {
      {
        const metadataStore = await readMetadataFile();
        metadataStore[finalDocId] = {
          ...(metadataStore[finalDocId] || {}),
          doclingStatus: 'done',
          doclingMetadata: doclingResult.metadata,
          markdownPath: markdownPath,
          status: 'processing',
          progress: 60,
          stage: 'docling_done',
          message: 'Docling complete. Indexing in LightRAG...',
          hasMarkdown: !!markdownPath,
        };
        await writeMetadataFile(metadataStore);
      }

      const lightragMetadata = {
        ...doclingResult.metadata,
        originalFilename,
        docId: finalDocId,
        processedAt: new Date().toISOString(),
        usedDocling: true,
        hasMarkdown: !!markdownPath,
      };
      
      // IMPORTANT: The filename we send controls how LightRAG loads the document.
      // Send markdown with a .md filename so LightRAG treats it as text (fast),
      // while preserving the original filename in metadata.
      const ingestPath = markdownPath || savedFilePath;
      const ingestFilename = markdownPath ? `${finalDocId}.md` : originalFilename;

      if (await isCancelRequested(finalDocId)) {
        await markCancelled(finalDocId, { savedPath: savedFilePath, markdownPath, message: 'Cancelled before LightRAG ingest.' });
        return { success: false, docId: finalDocId, status: 'cancelled' };
      }

      // Persist the effective LightRAG "file_path" we are about to index so we can
      // reliably match/delete later (LightRAG uses its own internal doc IDs).
      {
        const metadataStore = await readMetadataFile();
        if (metadataStore[finalDocId]) {
          metadataStore[finalDocId] = {
            ...(metadataStore[finalDocId] || {}),
            lightragFilePath: ingestFilename,
          };
          await writeMetadataFile(metadataStore);
        }
      }

      const lightragResult = await lightragService.addDocument(
        ingestPath,
        ingestFilename,
        lightragMetadata,
        finalDocId
      );
      
      logger.info(`[DocService] LightRAG processing complete for ${finalDocId}`);
    } catch (lightragError) {
      logger.error(`[DocService] LightRAG processing failed for ${finalDocId}:`, lightragError);
      // Continue anyway - document is saved and can be reprocessed later
    }

    // Step 6: Update metadata with Docling results
    const metadataStore = await readMetadataFile();
    metadataStore[finalDocId] = {
      originalFilename,
      savedPath: savedFilePath,
      markdownPath: markdownPath,
      uploadTimestamp: new Date().toISOString(),
      status: 'processing',
      progress: 75,
      stage: 'lightrag_submitted',
      message: 'Submitted to LightRAG. Waiting for indexing to complete...',
      usedDocling: true,
      doclingStatus: 'done',
      lightragStatus: 'processing',
      doclingMetadata: doclingResult.metadata,
      hasMarkdown: !!markdownPath,
      lightragFilePath: markdownPath ? `${finalDocId}.md` : originalFilename,
    };
    await writeMetadataFile(metadataStore);

    // Step 6: Return success
    logger.info(`[DocService] Document ${finalDocId} processed successfully`);

    return {
      success: true,
      docId: finalDocId,
      status: 'processing',
      message: 'Document processed and added to knowledge graph.',
      metadata: {
        filename: originalFilename,
        ...doclingResult.metadata,
        usedDocling: true
      }
    };

  } catch (error) {
    logger.error(`[DocService] Error processing ${originalFilename}:`, error);

    // Cleanup saved file if it exists
    const savedFilePath = path.join(UPLOAD_DIR, `${finalDocId}${path.extname(originalFilename)}`);
    if (fs.existsSync(savedFilePath)) {
      try {
        await fsPromises.unlink(savedFilePath);
        logger.info(`[DocService] Cleaned up saved file after error`);
      } catch (cleanupError) {
        logger.error(`[DocService] Error cleaning up file:`, cleanupError);
      }
    }

    // Cleanup metadata
    try {
      const metadataStore = await readMetadataFile();
      delete metadataStore[finalDocId];
      await writeMetadataFile(metadataStore);
    } catch (metadataError) {
      logger.error(`[DocService] Error cleaning up metadata:`, metadataError);
    }

    throw error;
  }
};

/**
 * Get document processing status
 * @param {string} docId - Document ID
 * @returns {Promise<Object|null>}
 */
exports.getDocumentStatus = async (docId) => {
  const metadataStore = await readMetadataFile();
  if (metadataStore[docId]) {
    return {
      docId,
      status: metadataStore[docId].status || 'unknown',
      filename: metadataStore[docId].originalFilename,
      uploadedAt: metadataStore[docId].uploadTimestamp
    };
  }
  return null;
};

/**
 * Get saved document path
 * @param {string} docId - Document ID
 * @returns {Promise<string|null>}
 */
exports.getSavedDocumentPath = async (docId) => {
  const metadataStore = await readMetadataFile();
  if (metadataStore[docId] && metadataStore[docId].savedPath) {
    if (fs.existsSync(metadataStore[docId].savedPath)) {
      return metadataStore[docId].savedPath;
    } else {
      logger.warn(`[DocService] File missing for docId ${docId}`);
      return null;
    }
  }
  return null;
};

