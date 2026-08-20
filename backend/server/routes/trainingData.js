/**
 * Training Data Routes
 * Export/import training data for backup and portability
 */
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const neuralTrainingDataset = require('../services/neuralTrainingDatasetService');
const neuralModel = require('../services/neuralModelService');

const DATA_DIR = path.join(__dirname, '../../data');

// Data files to include in export
const DATA_FILES = [
  'corrections.json',
  'learned_structures.json',
  'learned_segmentation.json',
  'learned_symbols.json',
  'recognition_metrics.json',
  'neural_model.json'
];

/**
 * GET /api/training/neural/stats
 * Show neural dataset readiness without exporting all stroke data.
 */
router.get('/neural/stats', (req, res) => {
  try {
    res.json({
      success: true,
      neural: neuralTrainingDataset.getStats()
    });
  } catch (error) {
    console.error('[Neural Training Stats] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/training/neural/dataset
 * Export model-ready samples for an external neural training runner.
 */
router.get('/neural/dataset', (req, res) => {
  try {
    const dataset = neuralTrainingDataset.getDataset();
    res.json({
      success: true,
      dataset
    });
  } catch (error) {
    console.error('[Neural Training Dataset] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/training/neural/model
 * Return the saved neural model summary without exposing weights/stroke data.
 */
router.get('/neural/model', (req, res) => {
  try {
    res.json({
      success: true,
      model: neuralModel.getModelSummary()
    });
  } catch (error) {
    console.error('[Neural Model] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/training/neural/train
 * Train the local prototype neural classifier from collected labels.
 */
router.post('/neural/train', (req, res) => {
  try {
    const model = neuralModel.trainModel();
    res.json({
      success: true,
      model
    });
  } catch (error) {
    console.error('[Neural Training] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/training/export
 * Export all training data as JSON
 */
router.get('/export', (req, res) => {
  try {
    const exportData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      platform: 'FlashRAG Math Recognition',
      data: {}
    };
    
    // Read each data file
    for (const filename of DATA_FILES) {
      const filepath = path.join(DATA_DIR, filename);
      if (fs.existsSync(filepath)) {
        try {
          const content = fs.readFileSync(filepath, 'utf8');
          const key = filename.replace('.json', '');
          exportData.data[key] = JSON.parse(content);
        } catch (err) {
          console.warn(`[Training Export] Could not read ${filename}:`, err.message);
        }
      }
    }
    
    // Send as downloadable JSON file
    const exportJson = JSON.stringify(exportData, null, 2);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="training-data-${timestamp}.json"`);
    res.send(exportJson);
    
  } catch (error) {
    console.error('[Training Export] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/training/export/stats
 * Get export file statistics without downloading
 */
router.get('/export/stats', (req, res) => {
  try {
    const stats = {
      files: [],
      totalSize: 0
    };
    
    for (const filename of DATA_FILES) {
      const filepath = path.join(DATA_DIR, filename);
      if (fs.existsSync(filepath)) {
        const fileStat = fs.statSync(filepath);
        stats.files.push({
          name: filename,
          size: fileStat.size,
          modified: fileStat.mtime
        });
        stats.totalSize += fileStat.size;
      } else {
        stats.files.push({
          name: filename,
          exists: false
        });
      }
    }
    
    res.json({
      success: true,
      stats
    });
    
  } catch (error) {
    console.error('[Training Export Stats] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/training/import
 * Import training data from uploaded JSON
 */
router.post('/import', express.json({ limit: '50mb' }), (req, res) => {
  try {
    const { data, mode = 'merge' } = req.body;
    
    if (!data) {
      return res.status(400).json({
        success: false,
        error: 'No data provided'
      });
    }
    
    // Validate the import data structure
    if (!data.data || typeof data.data !== 'object') {
      return res.status(400).json({
        success: false,
        error: 'Invalid data format: missing data object'
      });
    }
    
    const results = {
      imported: [],
      skipped: [],
      errors: []
    };
    
    // Ensure data directory exists
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    
    // Process each data file
    for (const [key, importedContent] of Object.entries(data.data)) {
      const filename = `${key}.json`;
      const filepath = path.join(DATA_DIR, filename);
      
      try {
        if (mode === 'replace') {
          // Replace existing data
          fs.writeFileSync(filepath, JSON.stringify(importedContent, null, 2));
          results.imported.push(key);
        } else {
          // Merge mode: combine with existing data
          let existingData = {};
          if (fs.existsSync(filepath)) {
            existingData = JSON.parse(fs.readFileSync(filepath, 'utf8'));
          }
          
          // Smart merge based on data type
          const mergedData = mergeData(existingData, importedContent, key);
          fs.writeFileSync(filepath, JSON.stringify(mergedData, null, 2));
          results.imported.push(key);
        }
      } catch (err) {
        results.errors.push({ file: key, error: err.message });
      }
    }
    
    res.json({
      success: true,
      mode,
      results,
      message: `Imported ${results.imported.length} data files`
    });
    
  } catch (error) {
    console.error('[Training Import] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Merge imported data with existing data
 */
function mergeData(existing, imported, dataType) {
  // Update lastUpdated/version
  const merged = {
    ...existing,
    lastUpdated: new Date().toISOString(),
    importedAt: new Date().toISOString()
  };
  
  switch (dataType) {
    case 'corrections':
      // Merge corrections arrays, avoiding duplicates by ID
      const existingCorrs = existing.corrections || [];
      const importedCorrs = imported.corrections || [];
      const existingIds = new Set(existingCorrs.map(c => c.id));
      const newCorrs = importedCorrs.filter(c => !existingIds.has(c.id));
      merged.corrections = [...existingCorrs, ...newCorrs];
      break;
      
    case 'learned_structures':
      // Merge structure patterns by type
      if (!merged.structures) merged.structures = {};
      for (const [type, patterns] of Object.entries(imported.structures || {})) {
        if (!merged.structures[type]) merged.structures[type] = [];
        const existingPatternIds = new Set(merged.structures[type].map(p => p.id));
        const newPatterns = patterns.filter(p => !existingPatternIds.has(p.id));
        merged.structures[type] = [...merged.structures[type], ...newPatterns];
      }
      break;
      
    case 'learned_segmentation':
      // Merge segmentation patterns
      if (!merged.patterns) merged.patterns = { exponentPatterns: [], groupedPatterns: [], separatedPatterns: [], subscriptPatterns: [] };
      for (const [type, patterns] of Object.entries(imported.patterns || {})) {
        if (!merged.patterns[type]) merged.patterns[type] = [];
        const existingPatternIds = new Set(merged.patterns[type].map(p => p.id));
        const newPatterns = patterns.filter(p => !existingPatternIds.has(p.id));
        merged.patterns[type] = [...merged.patterns[type], ...newPatterns];
      }
      break;
      
    case 'learned_symbols':
      // Merge symbol patterns
      const existingSymbols = existing.symbols || [];
      const importedSymbols = imported.symbols || [];
      const existingSymbolIds = new Set(existingSymbols.map(s => s.id));
      const newSymbols = importedSymbols.filter(s => !existingSymbolIds.has(s.id));
      merged.symbols = [...existingSymbols, ...newSymbols];
      break;
      
    default:
      // Default: just overwrite with imported
      Object.assign(merged, imported);
  }
  
  return merged;
}

/**
 * DELETE /api/training/reset
 * Reset all training data (with confirmation)
 */
router.delete('/reset', (req, res) => {
  try {
    const { confirm } = req.body;
    
    if (confirm !== 'RESET_ALL_TRAINING_DATA') {
      return res.status(400).json({
        success: false,
        error: 'Confirmation required: send { confirm: "RESET_ALL_TRAINING_DATA" }'
      });
    }
    
    const deleted = [];
    
    for (const filename of DATA_FILES) {
      const filepath = path.join(DATA_DIR, filename);
      if (fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
        deleted.push(filename);
      }
    }
    
    res.json({
      success: true,
      deleted,
      message: `Deleted ${deleted.length} training data files`
    });
    
  } catch (error) {
    console.error('[Training Reset] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
