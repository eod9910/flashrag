// Load environment variables first!
// require('dotenv').config(); // Default assumes .env in current dir
// Load .env from the parent directory (backend)
require('dotenv').config({ path: '../.env' });
// Legacy image-based calculator routes removed - using Windows Ink via /api/math now 

/**
 * server.js
 * Entry point for the FlashRAG backend server
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const http = require('http');
const { exec } = require('child_process');

// Initialize app
const app = express();
const PRIMARY_PORT = 3001; // Always try to use this port first
const ENV_PORT = process.env.PORT ? Number(process.env.PORT) : null;
const FALLBACK_PORT = ENV_PORT && Number.isFinite(ENV_PORT) && ENV_PORT !== PRIMARY_PORT ? ENV_PORT : 3002; // Fallback if 3001 is in use

// Import available route handlers
const documentsRoutes = require('./routes/documents');
const settingsRoutes = require('./routes/settings');
const ragRoutes = require('./routes/rag');
const chatRoutes = require('./routes/chat');
const codeGradingRoutes = require('./routes/codeGrading');
const servicesRoutes = require('./routes/services');
const studyMaterialsRoutes = require('./routes/studyMaterials');
const crdRoutes = require('./routes/crd');
const tocRoutes = require('./routes/toc');
const socraticRoutes = require('./routes/socratic');
const handwritingRoutes = require('./routes/handwriting');
const mathRecognitionRoutes = require('./routes/mathRecognition');
const trainingDataRoutes = require('./routes/trainingData');
const libraryRoutes = require('./routes/library');
const recognitionBenchmarkRoutes = require('./routes/recognitionBenchmark');
const glyphCaptureRoutes = require('./routes/glyphCapture');
const competencyRoutes = require('./routes/competency');

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files
app.use('/public', express.static(path.join(__dirname, 'public')));

// API routes
app.use('/api/documents', documentsRoutes);
app.use('/api/documents', studyMaterialsRoutes); // Study materials routes (uses same /api/documents prefix)
app.use('/api/documents', crdRoutes); // CRD build + retrieval
app.use('/api/documents', tocRoutes); // AI-parsed TOC (headings classification)
app.use('/api/settings', settingsRoutes);
app.use('/api/rag', ragRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/code-grading', codeGradingRoutes);
app.use('/api/services', servicesRoutes);
app.use('/api/socratic', socraticRoutes); // Socratic learning system
app.use('/api/handwriting', handwritingRoutes); // Windows Ink handwriting recognition
app.use('/api/math', mathRecognitionRoutes); // Math expression recognition + evaluation
app.use('/api/training', trainingDataRoutes); // Training data export/import
app.use('/api/library', libraryRoutes); // Virtual file system (folders, document tagging)
app.use('/api/recognition-benchmark', recognitionBenchmarkRoutes); // Labelled handwriting samples for measuring recognizer accuracy
app.use('/api/glyphs', glyphCaptureRoutes); // Single handwritten symbols, composed into training data that no public corpus contains
app.use('/api/competency', competencyRoutes); // Concept graph, competency matrix, per-channel scheduling

// General info endpoint
app.get('/api/info', (req, res) => {
  res.json({
    name: 'FlashRAG Backend',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development'
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: 'Something went wrong!',
    message: err.message
  });
});

// Create HTTP server
const server = http.createServer(app);

// Increase timeouts for large file uploads and processing
server.timeout = 600000; // 10 minutes
server.keepAliveTimeout = 610000; // 10 minutes + 10 seconds
server.headersTimeout = 620000; // 10 minutes + 20 seconds

/**
 * Load the handwriting model in the background so the first answer of a
 * session does not pay the eight second load. Failure is silent by design:
 * recognition falls back to stroke reading when the model is unavailable.
 */
function warmUpRecognizer() {
  const unimumer = require('./services/unimumerService');
  const startedAt = Date.now();

  unimumer
    .warmUp()
    .then((loaded) => {
      if (loaded) {
        console.log(
          `[Uni-MuMER] Model resident in ${Date.now() - startedAt}ms, held for ${unimumer.KEEP_ALIVE}`
        );
      } else {
        console.log('[Uni-MuMER] Not available; recognition will fall back to stroke reading');
      }
    })
    .catch(() => {});
}

// Start server (do NOT attempt to kill processes on ports).
// The previous "killProcessOnPort" approach relied on PowerShell cmdlets that can hang on some systems.
async function startServer() {
  try {
    let triedFallback = false;

    server.listen(PRIMARY_PORT, () => {
      console.log(`Server running on http://localhost:${PRIMARY_PORT}`);
      warmUpRecognizer();
    });

    server.on('error', (e) => {
      if (e.code === 'EADDRINUSE') {
        if (triedFallback) {
          console.error(`Port ${FALLBACK_PORT} is also in use. Cannot start server.`);
          process.exit(1);
          return;
        }

        triedFallback = true;
        console.log(`Port ${PRIMARY_PORT} is in use, trying fallback port...`);
        server.listen(FALLBACK_PORT, () => {
          console.warn(`⚠️ Using fallback port! Server running on http://localhost:${FALLBACK_PORT}`);
          console.warn(`⚠️ Note: The frontend expects the backend on port ${PRIMARY_PORT}, which may cause issues.`);
        });
        return;
      }

      console.error('Server error:', e);
      process.exit(1);
    });
  } catch (error) {
    console.error('Failed to start server on primary port:', error);
    // Try fallback port
    server.listen(FALLBACK_PORT, () => {
      console.warn(`⚠️ Using fallback port! Server running on http://localhost:${FALLBACK_PORT}`);
      console.warn(`⚠️ Note: The frontend expects the backend on port ${PRIMARY_PORT}, which may cause issues.`);
    });
  }
}

// Start the server
startServer(); 
