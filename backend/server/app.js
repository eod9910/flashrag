/**
 * app.js
 * Main Express application for FlashRAG backend
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const morgan = require('morgan');

// Import routes
const lightragRoutes = require('./routes/lightragRoutes');
const documentRoutes = require('./routes/documentRoutes');
const libraryRoutes = require('./routes/library');

// Create Express app
const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev')); // Logging

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// API routes
app.use('/api/lightrag', lightragRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/library', libraryRoutes);

// Root route
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to LightRAG Educational Platform API'
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    status: 'error',
    message: err.message || 'Internal Server Error',
  });
});

module.exports = app; 