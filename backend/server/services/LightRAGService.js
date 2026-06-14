/**
 * LightRAGService.js
 * Service to interface with the LightRAG library
 */

const axios = require('axios');
const config = require('../config/config');
const fs = require('fs');
const FormData = require('form-data');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') }); // Load .env from root
const logger = require('../config/logger'); // Correct path

// Get LightRAG API URL from config
const LIGHTRAG_API_URL = config.lightrag.apiUrl;

// Use environment variable for the LightRAG service URL for consistency
const LIGHTRAG_SERVICE_URL = process.env.LIGHTRAG_SERVICE_URL || 'http://localhost:8000'; // Default if not set

if (!LIGHTRAG_SERVICE_URL || !LIGHTRAG_SERVICE_URL.startsWith('http')) {
    console.error('[LightRAG Service Config] Invalid or missing LIGHTRAG_SERVICE_URL in .env. Service calls will likely fail.');
} else {
    console.log(`[LightRAG Service Config] Using LightRAG service URL: ${LIGHTRAG_SERVICE_URL}`);
}

class LightRAGService {
  constructor() {
    this.client = axios.create({
      baseURL: LIGHTRAG_SERVICE_URL,
      timeout: 120000, // 120 second timeout (increased for potentially long processing)
      // Consider adding headers if LightRAG requires authentication later
      // headers: { 'Authorization': `Bearer ${YOUR_LIGHTRAG_API_KEY}` }
    });
    logger.info(`LightRAGService initialized. Base URL: ${LIGHTRAG_SERVICE_URL}`);
  }

  /**
   * Check if the LightRAG system is operational
   * @returns {Promise<Object>} Status information
   */
  async checkSystem() {
    const endpoint = '/health'; // Standard health check endpoint
    logger.info(`[LightRAGService] Checking LightRAG health at ${this.client.defaults.baseURL}${endpoint}`);
    try {
      const response = await this.client.get(endpoint);
      if (response.status === 200 && response.data.status === 'healthy') {
        logger.info('[LightRAGService] Health check successful.');
        return { status: 'healthy', ...response.data };
      } else {
        logger.warn(`[LightRAGService] Health check returned unexpected status or data. Status: ${response.status}, Data: ${JSON.stringify(response.data)}`);
        return { status: 'error', message: `Unexpected health status: ${response.status}` };
      }
    } catch (error) {
      logger.error(`[LightRAGService] Health check failed: ${error.message}`);
      return { status: 'error', message: this._formatErrorMessage(error) };
    }
  }

  // Removed duplicate static runQuery method - use the instance method below instead

  /**
   * Add a document to the LightRAG system using the two-pass approach.
   * Sends the file stream along with extracted metadata.
   * @param {string} filePath - Absolute path to the document file.
   * @param {string} uploadFilename - The filename to present to LightRAG (extension matters).
   * @param {object} metadata - The metadata object extracted previously (e.g., by Gemini).
   * @param {string} docId - The unique identifier for this document.
   * @returns {Promise<Object>} Result of the operation from LightRAG.
   */
  async addDocument(filePath, uploadFilename, metadata, docId) {
    const endpoint = '/documents/file'; // Correct endpoint
    logger.info(`[LightRAGService] Sending document (ID: ${docId}) to ${this.client.defaults.baseURL}${endpoint}`);
    logger.debug(`[LightRAGService] File path: ${filePath}, Upload name: ${uploadFilename}`);
    logger.debug(`[LightRAGService] Metadata: ${JSON.stringify(metadata)}`);

    if (!fs.existsSync(filePath)) {
      logger.error(`[LightRAGService] File not found at path: ${filePath}. Cannot send to LightRAG.`);
      throw new Error(`File not found for LightRAG ingestion: ${uploadFilename}`);
    }

    const form = new FormData();
    form.append('file', fs.createReadStream(filePath), uploadFilename);
    form.append('metadata', JSON.stringify(metadata || {})); // Ensure metadata is always a string
    // LightRAG uses this as the "effective filename" (controls file-type handling)
    form.append('original_filename', uploadFilename);
    form.append('doc_id', docId);

    try {
      const response = await this.client.post(endpoint, form, {
        headers: {
          ...form.getHeaders(),
          // Add content-length header? Axios might do this automatically with FormData
        },
        // Consider increasing max content length if handling very large files directly
        // maxContentLength: Infinity,
        // maxBodyLength: Infinity,
      });

      logger.info(`[LightRAGService] Add document response status: ${response.status}`);
      logger.debug(`[LightRAGService] Add document response data: ${JSON.stringify(response.data)}`);

      // LightRAG's /documents/file returns 200 on success
      if (response.status !== 200) {
        // This case might not be reached if axios throws for non-2xx status
        logger.warn(`[LightRAGService] Add document returned non-200 status: ${response.status}`);
        throw new Error(`LightRAG service returned status ${response.status}: ${response.data?.message || response.data?.detail || 'Unknown error'}`);
      }

      return response.data; // Contains { status: 'success', message: '...' }
    } catch (error) {
      logger.error(`[LightRAGService] Error sending document ${uploadFilename} to LightRAG: ${error.message}`);
      this._handleApiError(error, 'adding document');
    }
    // Note: No need to delete the temp file here. LightRAG handles it after receiving the stream.
  }

  // Removed duplicate static getDocuments and deleteDocument methods - use the instance methods below instead
  
  /**
   * Retrieves the document library status from the LightRAG service.
   * Uses the /documents endpoint.
   * @returns {Promise<object>} - The response data from LightRAG containing categorized document statuses.
   */
  async getLibraryDocuments() {
    const endpoint = '/documents';
    logger.info(`[LightRAGService] Fetching document library from ${this.client.defaults.baseURL}${endpoint}`);
    try {
      const response = await this.client.get(endpoint);
      logger.info(`[LightRAGService] Get library response status: ${response.status}`);
      logger.debug(`[LightRAGService] Get library response data: ${JSON.stringify(response.data)}`);
      // Expected structure: { statuses: { PROCESSED: [...], FAILED: [...], ... } }
      return response.data;
    } catch (error) {
      logger.error(`[LightRAGService] Error fetching document library from LightRAG: ${error.message}`);
      this._handleApiError(error, 'fetching library');
    }
  }

  /**
   * Format error messages in a more user-friendly way
   * @private
   * @param {Error} error - The error object
   * @returns {string} Formatted error message
   */
  _formatErrorMessage(error) {
    if (error.response) {
      return `LightRAG Error (${error.response.status}): ${error.response.data?.detail || error.message}`;
    } else if (error.request) {
      return 'Could not connect to LightRAG service. Is it running?';
    } else {
      return error.message || 'An unknown error occurred communicating with LightRAG';
    }
  }

  _handleApiError(error, contextAction) {
    // Generic error handling for API calls, re-throws a formatted error
    if (error.response) {
      logger.error(`[LightRAGService] Error Response (while ${contextAction}): Status ${error.response.status}, Data: ${JSON.stringify(error.response.data)}`);
      throw new Error(`LightRAG Error (${error.response.status}) while ${contextAction}: ${error.response.data?.detail || error.message}`);
    } else if (error.request) {
      logger.error(`[LightRAGService] No response received from LightRAG (while ${contextAction}). Is it running?`);
      throw new Error(`Could not connect to LightRAG service while ${contextAction}.`);
    } else {
      logger.error(`[LightRAGService] Error setting up request to LightRAG (while ${contextAction}): ${error.message}`);
      throw error; // Rethrow original error for unexpected issues
    }
  }

  /**
   * Runs a query against the LightRAG service.
   * Uses the /query endpoint.
   * @param {string} userQuery - The user's query text.
   * @param {Array<object>} [history=[]] - Optional conversation history.
   * @returns {Promise<string>} - The generated answer string from LightRAG.
   */
  async runQuery(userQuery, history = []) {
    const endpoint = '/query';
    logger.info(`[LightRAGService] Sending query to ${this.client.defaults.baseURL}${endpoint}`);
    logger.debug(`[LightRAGService] Query: ${userQuery}`);
    logger.debug(`[LightRAGService] History: ${JSON.stringify(history)}`);

    const payload = {
      query: userQuery,
      // Optional: Add history if your LightRAG setup uses it for context
      conversation_history: history.length > 0 ? history : undefined, 
      // Use hybrid mode for best results (combines entity + text retrieval)
      mode: "hybrid", 
      // Increase top_k for better context retrieval
      top_k: 10, 
    };

    try {
      const response = await this.client.post(endpoint, payload);

      logger.info(`[LightRAGService] Query response status: ${response.status}`);
      logger.debug(`[LightRAGService] Query response data: ${JSON.stringify(response.data)}`);

      if (response.status === 200 && response.data?.response) {
        return response.data.response; // Return the answer string
      } else {
        logger.warn(`[LightRAGService] Query returned unexpected status or data. Status: ${response.status}, Data: ${JSON.stringify(response.data)}`);
        throw new Error(`LightRAG query failed with status ${response.status}. Response: ${JSON.stringify(response.data)}`);
      }
    } catch (error) {
      logger.error(`[LightRAGService] Error querying LightRAG: ${error.message}`);
      this._handleApiError(error, 'running query');
      // Ensure a string is always thrown or returned for the controller
      throw new Error(this._formatErrorMessage(error)); 
    }
  }

  /**
   * Deletes a document from the LightRAG system by its ID.
   * Uses the DELETE /documents/{document_id} endpoint.
   * @param {string} documentId - The ID of the document to delete.
   * @returns {Promise<object>} - The response object from LightRAG.
   */
  async deleteDocument(documentId) {
    const endpoint = `/documents/${documentId}`;
    logger.info(`[LightRAGService] Sending DELETE request for document ${documentId} to ${this.client.defaults.baseURL}${endpoint}`);

    try {
      const response = await this.client.delete(endpoint);

      logger.info(`[LightRAGService] Delete document response status: ${response.status}`);
      logger.debug(`[LightRAGService] Delete document response data: ${JSON.stringify(response.data)}`);

      // Check for success status from the API response body if possible
      if (response.status === 200 && response.data?.status === 'success') {
        return response.data; // Return the success message
      } else {
        // Handle cases where status is 200 but operation might have failed according to response body
        const message = response.data?.message || `Delete failed with status ${response.status}`;
        logger.warn(`[LightRAGService] Delete operation returned unexpected status or data. Status: ${response.status}, Data: ${JSON.stringify(response.data)}`);
        throw new Error(message);
      }
    } catch (error) {
      logger.error(`[LightRAGService] Error deleting document ${documentId}: ${error.message}`);
      this._handleApiError(error, 'deleting document');
      // Ensure a string is always thrown or returned for the controller
      throw new Error(this._formatErrorMessage(error)); 
    }
  }
}

module.exports = new LightRAGService(); 