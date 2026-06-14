/**
 * documentQueue.js
 * Background job queue for document processing
 * Uses Bull for Redis-based job queue management
 */

const Queue = require('bull');
const logger = require('../config/logger');
const lightragService = require('./LightRAGService');
const doclingService = require('./doclingService');
const path = require('path');

// Document status storage (in-memory for now, could use Redis or DB)
const documentStatus = new Map();

// Create Bull queue
const documentQueue = new Queue('document-processing', {
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    // Optional: add password if Redis requires auth
    // password: process.env.REDIS_PASSWORD
  },
  defaultJobOptions: {
    attempts: 3,  // Retry up to 3 times on failure
    backoff: {
      type: 'exponential',
      delay: 2000  // Start with 2 second delay, doubles each retry
    },
    removeOnComplete: 100,  // Keep last 100 completed jobs
    removeOnFail: 200  // Keep last 200 failed jobs for debugging
  }
});

/**
 * Queue a document for background processing
 * @param {Object} jobData - Job data
 * @param {string} jobData.docId - Document ID
 * @param {string} jobData.filePath - Path to saved file
 * @param {string} jobData.originalFilename - Original filename
 * @param {Object} jobData.doclingResult - Docling preprocessing result
 * @returns {Promise<Object>}
 */
async function queueDocument(jobData) {
  const { docId } = jobData;
  
  logger.info(`[Queue] Adding document ${docId} to processing queue`);
  
  // Initialize status
  updateDocumentStatus(docId, {
    status: 'queued',
    progress: 0,
    message: 'Document queued for processing'
  });
  
  // Add job to queue
  const job = await documentQueue.add('process-document', jobData, {
    jobId: docId  // Use docId as job ID for easy tracking
  });
  
  logger.info(`[Queue] Document ${docId} queued successfully. Job ID: ${job.id}`);
  
  return {
    docId,
    jobId: job.id,
    status: 'queued'
  };
}

/**
 * Process a document job
 * This is the worker function that processes jobs from the queue
 */
documentQueue.process('process-document', async (job) => {
  const { docId, filePath, originalFilename, doclingResult } = job.data;
  
  logger.info(`[Queue Worker] Starting processing for document ${docId}`);
  
  try {
    // Phase 1: Initial processing (10%)
    job.progress(10);
    updateDocumentStatus(docId, {
      status: 'processing',
      progress: 10,
      message: 'Starting document processing'
    });
    
    // Phase 2: Send to LightRAG (20-90%)
    job.progress(20);
    updateDocumentStatus(docId, {
      status: 'processing',
      progress: 20,
      message: 'Building knowledge graph'
    });
    
    logger.info(`[Queue Worker] Sending document ${docId} to LightRAG`);
    
    // Send structured content to LightRAG
    const lightragMetadata = {
      ...doclingResult.metadata,
      originalFilename,
      docId,
      processedAt: new Date().toISOString()
    };
    
    const lightragResult = await lightragService.addDocument(
      filePath,
      originalFilename,
      lightragMetadata,
      docId
    );
    
    job.progress(90);
    updateDocumentStatus(docId, {
      status: 'processing',
      progress: 90,
      message: 'Finalizing knowledge graph'
    });
    
    // Phase 3: Complete (100%)
    job.progress(100);
    updateDocumentStatus(docId, {
      status: 'fully_indexed',
      progress: 100,
      message: 'Document fully processed',
      lightragResult
    });
    
    logger.info(`[Queue Worker] Successfully processed document ${docId}`);
    
    return {
      success: true,
      docId,
      lightragResult
    };
    
  } catch (error) {
    logger.error(`[Queue Worker] Error processing document ${docId}: ${error.message}`);
    
    updateDocumentStatus(docId, {
      status: 'failed',
      progress: 0,
      message: `Processing failed: ${error.message}`,
      error: error.message
    });
    
    throw error;  // Bull will handle retry logic
  }
});

/**
 * Update document processing status
 * @param {string} docId - Document ID
 * @param {Object} status - Status update
 */
function updateDocumentStatus(docId, status) {
  const currentStatus = documentStatus.get(docId) || {};
  const updatedStatus = {
    ...currentStatus,
    ...status,
    updatedAt: new Date().toISOString()
  };
  documentStatus.set(docId, updatedStatus);
  logger.debug(`[Queue] Status updated for ${docId}: ${status.status} (${status.progress}%)`);
}

/**
 * Get document processing status
 * @param {string} docId - Document ID
 * @returns {Object|null}
 */
function getDocumentStatus(docId) {
  return documentStatus.get(docId) || null;
}

/**
 * Get all document statuses
 * @returns {Object}
 */
function getAllStatuses() {
  return Object.fromEntries(documentStatus);
}

// Event handlers for monitoring
documentQueue.on('completed', (job, result) => {
  logger.info(`[Queue] Job ${job.id} completed successfully`);
});

documentQueue.on('failed', (job, err) => {
  logger.error(`[Queue] Job ${job.id} failed: ${err.message}`);
});

documentQueue.on('stalled', (job) => {
  logger.warn(`[Queue] Job ${job.id} stalled`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('[Queue] Received SIGTERM, closing queue gracefully...');
  await documentQueue.close();
  logger.info('[Queue] Queue closed');
});

module.exports = {
  queueDocument,
  getDocumentStatus,
  getAllStatuses,
  updateDocumentStatus,
  documentQueue
};

