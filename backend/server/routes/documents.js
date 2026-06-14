const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const documentController = require('../controllers/documentController');
// const { protect } = require('../middleware/authMiddleware'); // Assuming auth middleware exists (Keep commented if not used)

const router = express.Router();

// --- Define absolute upload path robustly --- 
const absoluteUploadDir = path.resolve(__dirname, '..', '..', 'data', 'documents', 'uploads');
console.log(`[Multer Config] Resolved absolute upload directory: ${absoluteUploadDir}`);

// Ensure upload directory exists (using absolute path)
if (!fs.existsSync(absoluteUploadDir)) {
  try {
    console.log(`[Multer Config] Upload directory does not exist. Creating: ${absoluteUploadDir}`);
    fs.mkdirSync(absoluteUploadDir, { recursive: true });
    console.log(`[Multer Config] Successfully created upload directory.`);
  } catch (err) {
      console.error(`[Multer Config] CRITICAL ERROR: Failed to create upload directory ${absoluteUploadDir}`, err);
  }
}

// Configure storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    console.log(`[Multer Destination] Called for file: ${file.originalname}`);
    console.log(`[Multer Destination] Calculated destination: ${absoluteUploadDir}`);
    cb(null, absoluteUploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const calculatedFilename = uniqueSuffix + '-' + file.originalname;
    console.log(`[Multer Filename] Original name: ${file.originalname}`);
    console.log(`[Multer Filename] Calculated filename: ${calculatedFilename}`);
    cb(null, calculatedFilename);
  }
});

// File filter (Ensure consistent allowed types with frontend/docs)
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['.pdf', '.docx', '.txt']; // Added .txt, removed .doc
  const ext = path.extname(file.originalname).toLowerCase();
  
  if (allowedTypes.includes(ext)) {
    cb(null, true);
  } else {
    // Provide a specific error message for Multer
    cb(new Error(`File type not supported. Allowed: ${allowedTypes.join(', ')}`), false);
  }
};

// Configure upload middleware instance
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 15 * 1024 * 1024, // Increased limit to 15MB
  }
});

// --- Routes using documentController --- 

// POST /api/documents/upload - Handles file upload and processing initiation
// Note: Assuming frontend form field name is 'document'
router.post('/upload', upload.single('document'), documentController.uploadAndProcessDocument);

// GET /api/documents/library - Fetches the list of documents from LightRAG
router.get('/library', documentController.getLibrary);

// DELETE /api/documents/:id - Deletes a document from LightRAG
router.delete('/:id', documentController.deleteDocument);

// POST /api/documents/:id/cancel - Requests cancellation of in-progress processing
router.post('/:id/cancel', documentController.cancelDocument);

// GET /api/documents/:id/content - Retrieves the saved content of a document
router.get('/:id/content', documentController.getDocumentContent);

// GET /api/documents/:id/status - Get document processing status
router.get('/:id/status', documentController.getDocumentStatus);

// GET /api/documents/ - Route for getting all documents (If needed, use controller)
// router.get('/', documentController.getDocuments);


// --- Removed old routes and local handlers ---
// router.post('/upload-process', upload.single('document'), documentController.uploadAndProcessDocument);
// router.get('/', getAllDocuments);
// router.get('/:name', getDocumentByName);
// router.delete('/:name', deleteDocument);
// Removed local handlers: uploadDocument, getAllDocuments, getDocumentByName, deleteDocument

module.exports = router; 