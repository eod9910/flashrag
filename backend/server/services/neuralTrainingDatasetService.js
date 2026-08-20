/**
 * Neural Training Dataset Service
 * Builds a model-ready dataset from correction and attempt telemetry.
 *
 * This defines the stable data contract the neural recognizer consumes while
 * the current rule system remains the production fallback.
 */

const fs = require('fs');
const path = require('path');
const correctionStorage = require('./correctionStorageService');
const recognitionMetrics = require('./recognitionMetricsService');
const { extractFeatures, getGlobalBoundingBox } = require('./strokeFeatureExtractor');

const MODEL_PATH = path.join(__dirname, '../../data/neural_model.json');

function normalizeExpression(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/√(\d+)/g, 'sqrt($1)');
}

function getStrokeSummary(strokes) {
  if (!strokes || strokes.length === 0) {
    return null;
  }

  const bbox = getGlobalBoundingBox(strokes);
  return {
    strokeCount: strokes.length,
    pointCount: strokes.reduce((sum, stroke) => sum + (stroke.points?.length || 0), 0),
    bbox
  };
}

function buildExpressionSamples() {
  const corrections = correctionStorage.getAllCorrections();

  return corrections
    .filter(correction => correction.corrected && correction.strokes?.length)
    .map(correction => ({
      id: correction.id,
      kind: 'expression',
      label: normalizeExpression(correction.corrected),
      displayLabel: correction.corrected,
      rawRecognized: correction.rawRecognized || correction.original || null,
      interpretedExpression: correction.interpretedExpression || correction.original || null,
      source: correction.metadata?.source || 'correction',
      // How much this label can be trusted, and whether the sample is cleared
      // for training. A run that ships should drop anything without a consent
      // scope, and may want to weight corrections above key agreements.
      labelSource: correction.labelSource || 'student-corrected',
      consentScope: correction.provenance?.consentScope || null,
      schemaVersion: correction.schemaVersion || '1.0',
      createdAt: correction.timestamp,
      strokeSummary: getStrokeSummary(correction.strokes),
      features: extractFeatures(correction.strokes),
      strokes: correction.strokes
    }))
    .filter(sample => sample.features);
}

function buildStructureSamples() {
  const corrections = correctionStorage.getAllCorrections();
  const samples = [];

  for (const correction of corrections) {
    const patterns = correction.strokeAnalysis?.patterns || [];
    const strokes = correction.strokes || [];

    for (const [index, pattern] of patterns.entries()) {
      const indices = [
        ...(pattern.strokeIndices || []),
        ...(pattern.baseIndices || []),
        ...(pattern.exponentIndices || []),
        ...(pattern.subscriptIndices || []),
        ...(pattern.numeratorIndices || []),
        ...(pattern.denominatorIndices || []),
        ...(pattern.contentIndices || [])
      ];
      const uniqueIndices = [...new Set(indices)].filter(i => strokes[i]);
      const patternStrokes = uniqueIndices.map(i => strokes[i]);
      const features = extractFeatures(patternStrokes);

      if (!features || !pattern.type) continue;

      samples.push({
        id: `${correction.id}:pattern:${index}`,
        kind: 'structure',
        label: pattern.type,
        sourceExpression: normalizeExpression(correction.corrected),
        source: correction.metadata?.source || 'correction',
        labelSource: correction.labelSource || 'student-corrected',
        consentScope: correction.provenance?.consentScope || null,
        createdAt: correction.timestamp,
        confidence: pattern.confidence || null,
        strokeIndices: uniqueIndices,
        strokeSummary: getStrokeSummary(patternStrokes),
        features
      });
    }
  }

  return samples;
}

function deterministicSplit(samples) {
  return samples.map((sample, index) => ({
    ...sample,
    split: index % 5 === 0 ? 'validation' : 'train'
  }));
}

function summarizeLabels(samples) {
  return samples.reduce((acc, sample) => {
    acc[sample.label] = (acc[sample.label] || 0) + 1;
    return acc;
  }, {});
}

function getReadiness(expressionSamples, structureSamples) {
  const expressionLabelCounts = summarizeLabels(expressionSamples);
  const structureLabelCounts = summarizeLabels(structureSamples);
  const reusableExpressionLabels = Object.values(expressionLabelCounts).filter(count => count >= 3).length;
  const reusableStructureLabels = Object.values(structureLabelCounts).filter(count => count >= 10).length;

  return {
    expressionClassifierReady: expressionSamples.length >= 100 && reusableExpressionLabels >= 10,
    structureClassifierReady: structureSamples.length >= 200 && reusableStructureLabels >= 4,
    minimumExpressionSamples: 100,
    minimumStructureSamples: 200,
    reusableExpressionLabels,
    reusableStructureLabels
  };
}

function getSavedModelStatus() {
  if (!fs.existsSync(MODEL_PATH)) {
    return {
      enabled: false,
      trained: false,
      status: 'not_trained',
      message: 'Neural model training is not enabled yet. Current system is collecting labeled examples.'
    };
  }

  try {
    const model = JSON.parse(fs.readFileSync(MODEL_PATH, 'utf8'));
    const expression = model.classifiers?.expression;
    const structure = model.classifiers?.structure;

    return {
      enabled: Boolean(model.trained),
      trained: Boolean(model.trained),
      status: model.status,
      message: model.trained
        ? 'Prototype neural recognizer trained locally. The rule recognizer remains the fallback until neural accuracy beats the baseline.'
        : 'Saved neural training run did not have enough reusable labels yet.',
      version: model.version,
      trainedAt: model.trainedAt,
      confidenceThresholds: model.confidenceThresholds,
      classifiers: {
        expression: expression ? {
          trained: Boolean(expression.trained),
          labels: expression.labels || [],
          trainSamples: expression.trainSamples || 0,
          validationSamples: expression.validationSamples || 0,
          metrics: expression.metrics || null,
          reason: expression.reason || null
        } : null,
        structure: structure ? {
          trained: Boolean(structure.trained),
          labels: structure.labels || [],
          trainSamples: structure.trainSamples || 0,
          validationSamples: structure.validationSamples || 0,
          metrics: structure.metrics || null,
          reason: structure.reason || null
        } : null
      }
    };
  } catch (error) {
    return {
      enabled: false,
      trained: false,
      status: 'model_unreadable',
      message: `Saved neural model could not be read: ${error.message}`
    };
  }
}

function getDataset() {
  const expressionSamples = deterministicSplit(buildExpressionSamples());
  const structureSamples = deterministicSplit(buildStructureSamples());
  const metrics = recognitionMetrics.getStats();
  const readiness = getReadiness(expressionSamples, structureSamples);

  return {
    version: 'neural-training-v1',
    generatedAt: new Date().toISOString(),
    modelStatus: getSavedModelStatus(),
    readiness,
    summary: {
      expressionSamples: expressionSamples.length,
      structureSamples: structureSamples.length,
      totalSamples: expressionSamples.length + structureSamples.length,
      trainSamples: expressionSamples.filter(s => s.split === 'train').length + structureSamples.filter(s => s.split === 'train').length,
      validationSamples: expressionSamples.filter(s => s.split === 'validation').length + structureSamples.filter(s => s.split === 'validation').length,
      expressionLabels: summarizeLabels(expressionSamples),
      structureLabels: summarizeLabels(structureSamples),
      measuredRuleAccuracy: metrics.overallAccuracy,
      recentRuleAccuracy: metrics.recentAccuracy
    },
    samples: {
      expressions: expressionSamples,
      structures: structureSamples
    }
  };
}

function getStats() {
  const dataset = getDataset();
  const { samples, ...withoutSamples } = dataset;
  return withoutSamples;
}

module.exports = {
  getDataset,
  getStats,
  normalizeExpression
};
