/**
 * documentRoutes.js
 * Routes for document management
 */

const express = require('express');
const router = express.Router();
const documentController = require('../controllers/documentController');
const upload = require('../middleware/upload');

// Get all documents
router.get('/', documentController.getDocuments);

// Upload a document
router.post('/', upload.single('document'), documentController.uploadDocument);

// Get document processing status
router.get('/status/:docId', documentController.getDocumentStatus);

// Get all document statuses
router.get('/statuses/all', documentController.getAllDocumentStatuses);

// Delete a document
router.delete('/:id', documentController.deleteDocument);

module.exports = router; 