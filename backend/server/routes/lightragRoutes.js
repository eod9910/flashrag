/**
 * lightragRoutes.js
 * Routes for LightRAG integration
 */

const express = require('express');
const router = express.Router();
const lightragController = require('../controllers/lightragController');

// Check LightRAG system status
router.get('/status', lightragController.checkSystemStatus);

// Run a query through LightRAG
router.post('/query', lightragController.runQuery);

// Add a document to LightRAG
router.post('/documents', lightragController.addDocument);

module.exports = router; 