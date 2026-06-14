/**
 * doclingService.js
 * Service client for Docling document preprocessing API
 */

const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const logger = require('../config/logger');

const DOCLING_API_URL = process.env.DOCLING_API_URL || 'http://localhost:8001';

class DoclingService {
  constructor() {
    this.client = axios.create({
      baseURL: DOCLING_API_URL,
      timeout: 300000  // 300 seconds (5 minutes) for large document processing
    });
    logger.info(`[Docling] Service initialized with base URL: ${DOCLING_API_URL}`);
  }

  /**
   * Check if Docling service is available
   * @returns {Promise<boolean>}
   */
  async checkHealth() {
    try {
      const response = await this.client.get('/health', { timeout: 5000 }); // 5 second timeout for health check
      if (response.status === 200 && response.data.status === 'healthy') {
        logger.info('[Docling] Health check passed');
        return true;
      }
      logger.warn('[Docling] Health check returned unexpected status');
      return false;
    } catch (error) {
      logger.warn(`[Docling] Health check failed (service may be busy): ${error.message}`);
      // If timeout or connection error, assume Docling is busy but available
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        logger.info('[Docling] Service appears busy, will attempt to use it anyway');
        return true; // Assume it's available but busy
      }
      return false;
    }
  }

  /**
   * Process a document with Docling
   * Extracts structured content, tables, and metadata
   * @param {string} filePath - Absolute path to the document
   * @returns {Promise<Object>} Processed document data
   */
  async processDocument(filePath) {
    logger.info(`[Docling] Processing document: ${filePath}`);
    
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    const form = new FormData();
    form.append('file', fs.createReadStream(filePath));

    try {
      const response = await this.client.post('/process', form, {
        headers: form.getHeaders(),
        maxContentLength: Infinity,
        maxBodyLength: Infinity
      });

      logger.info(`[Docling] Successfully processed document. Tables: ${response.data.metadata?.num_tables || 0}, Pages: ${response.data.metadata?.num_pages || 0}`);
      
      return {
        success: true,
        markdown: response.data.markdown,
        structured: response.data.structured,
        metadata: response.data.metadata
      };
    } catch (error) {
      logger.error(`[Docling] Error processing document: ${error.message}`);
      if (error.response) {
        logger.error(`[Docling] Response status: ${error.response.status}`);
        logger.error(`[Docling] Response data: ${JSON.stringify(error.response.data)}`);
        
        // Pass through detailed error from Docling
        const doclingDetail = error.response.data?.detail || error.response.data?.message || error.message;
        throw new Error(`Docling processing failed: ${doclingDetail}`);
      }
      throw new Error(`Docling processing failed: ${error.message}`);
    }
  }

  /**
   * Extract just tables from a document
   * Perfect for conjugation charts, frequency dictionaries, etc.
   * @param {string} filePath - Absolute path to the document
   * @returns {Promise<Object>} Extracted tables
   */
  async extractTables(filePath) {
    logger.info(`[Docling] Extracting tables from: ${filePath}`);
    
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    const form = new FormData();
    form.append('file', fs.createReadStream(filePath));

    try {
      const response = await this.client.post('/process/tables-only', form, {
        headers: form.getHeaders()
      });

      logger.info(`[Docling] Found ${response.data.num_tables} tables`);
      
      return {
        success: true,
        filename: response.data.filename,
        num_tables: response.data.num_tables,
        tables: response.data.tables
      };
    } catch (error) {
      logger.error(`[Docling] Error extracting tables: ${error.message}`);
      throw new Error(`Docling table extraction failed: ${error.message}`);
    }
  }

  /**
   * Quick metadata extraction without full processing
   * @param {string} filePath - Absolute path to the document
   * @returns {Promise<Object>} Document metadata
   */
  async extractMetadata(filePath) {
    logger.info(`[Docling] Extracting metadata from: ${filePath}`);
    
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    const form = new FormData();
    form.append('file', fs.createReadStream(filePath));

    try {
      const response = await this.client.post('/process/metadata-only', form, {
        headers: form.getHeaders()
      });

      logger.info(`[Docling] Metadata extracted successfully`);
      
      return {
        success: true,
        metadata: response.data.metadata
      };
    } catch (error) {
      logger.error(`[Docling] Error extracting metadata: ${error.message}`);
      throw new Error(`Docling metadata extraction failed: ${error.message}`);
    }
  }
}

module.exports = new DoclingService();

