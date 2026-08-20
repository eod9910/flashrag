/**
 * Lightweight Neural Model Service
 *
 * Trains a small one-hidden-layer classifier from the existing handwriting
 * correction dataset. This is intentionally local and dependency-free so the
 * rule recognizer can remain the production fallback while we prove the
 * training loop.
 */

const fs = require('fs');
const path = require('path');
const neuralTrainingDataset = require('./neuralTrainingDatasetService');
const { extractFeatures } = require('./strokeFeatureExtractor');

const DATA_DIR = path.join(__dirname, '../../data');
const MODEL_PATH = path.join(DATA_DIR, 'neural_model.json');
const MODEL_VERSION = 'math-handwriting-mlp-v1';

function makeRandom(seed = 1337) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function readModel() {
  if (!fs.existsSync(MODEL_PATH)) return null;
  try {
    return JSON.parse(fs.readFileSync(MODEL_PATH, 'utf8'));
  } catch (error) {
    console.warn('[Neural Model] Could not read saved model:', error.message);
    return null;
  }
}

function writeModel(model) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(MODEL_PATH, JSON.stringify(model, null, 2));
}

function countLabels(samples) {
  return samples.reduce((acc, sample) => {
    acc[sample.label] = (acc[sample.label] || 0) + 1;
    return acc;
  }, {});
}

function computeScaler(samples) {
  const inputSize = samples[0]?.features?.length || 0;
  const mean = new Array(inputSize).fill(0);
  const std = new Array(inputSize).fill(0);

  for (const sample of samples) {
    for (let i = 0; i < inputSize; i++) {
      mean[i] += sample.features[i] || 0;
    }
  }

  for (let i = 0; i < inputSize; i++) {
    mean[i] /= samples.length || 1;
  }

  for (const sample of samples) {
    for (let i = 0; i < inputSize; i++) {
      const diff = (sample.features[i] || 0) - mean[i];
      std[i] += diff * diff;
    }
  }

  for (let i = 0; i < inputSize; i++) {
    std[i] = Math.sqrt(std[i] / (samples.length || 1)) || 1;
  }

  return { mean, std };
}

function normalize(features, scaler) {
  return features.map((value, index) => ((value || 0) - scaler.mean[index]) / scaler.std[index]);
}

function softmax(logits) {
  const max = Math.max(...logits);
  const exps = logits.map(value => Math.exp(value - max));
  const sum = exps.reduce((acc, value) => acc + value, 0) || 1;
  return exps.map(value => value / sum);
}

function forward(model, features) {
  const x = normalize(features, model.scaler);
  const hidden = model.weights1.map((row, h) => {
    let value = model.bias1[h];
    for (let i = 0; i < model.inputSize; i++) value += row[i] * x[i];
    return Math.max(0, value);
  });

  const logits = model.weights2.map((row, o) => {
    let value = model.bias2[o];
    for (let h = 0; h < model.hiddenSize; h++) value += row[h] * hidden[h];
    return value;
  });

  return { x, hidden, probabilities: softmax(logits) };
}

function predict(model, features) {
  if (!model || !features || features.length !== model.inputSize) return null;

  const { probabilities } = forward(model, features);
  const ranked = probabilities
    .map((confidence, index) => ({ label: model.labels[index], confidence }))
    .sort((a, b) => b.confidence - a.confidence);

  return {
    label: ranked[0]?.label || null,
    confidence: ranked[0] ? Number(ranked[0].confidence.toFixed(4)) : null,
    top: ranked.slice(0, 3).map(item => ({
      label: item.label,
      confidence: Number(item.confidence.toFixed(4))
    }))
  };
}

function accuracy(model, samples) {
  if (!model || samples.length === 0) return null;
  let correct = 0;

  for (const sample of samples) {
    const prediction = predict(model, sample.features);
    if (prediction?.label === sample.label) correct++;
  }

  return Number(((correct / samples.length) * 100).toFixed(1));
}

function prepareSamples(samples, minLabelCount) {
  const labelCounts = countLabels(samples);
  const allowedLabels = Object.entries(labelCounts)
    .filter(([, count]) => count >= minLabelCount)
    .map(([label]) => label)
    .sort();

  const filtered = samples.filter(sample => allowedLabels.includes(sample.label));
  const train = filtered.filter(sample => sample.split === 'train');
  const validation = filtered.filter(sample => sample.split === 'validation');

  return { allowedLabels, filtered, train, validation };
}

function trainClassifier(samples, options) {
  const {
    kind,
    minLabelCount = 2,
    epochs = 400,
    learningRate = 0.035,
    hiddenSize = 24,
    seed = 1337
  } = options;

  const prepared = prepareSamples(samples, minLabelCount);
  const labels = prepared.allowedLabels;
  const trainSamples = prepared.train;
  const validationSamples = prepared.validation;
  const inputSize = trainSamples[0]?.features?.length || 0;

  if (labels.length < 2 || trainSamples.length < labels.length || inputSize === 0) {
    return {
      kind,
      trained: false,
      reason: 'not_enough_reusable_labeled_samples',
      labels,
      trainSamples: trainSamples.length,
      validationSamples: validationSamples.length
    };
  }

  const rng = makeRandom(seed);
  const scaler = computeScaler(trainSamples);
  const model = {
    kind,
    version: MODEL_VERSION,
    inputSize,
    hiddenSize,
    labels,
    scaler,
    weights1: Array.from({ length: hiddenSize }, () =>
      Array.from({ length: inputSize }, () => (rng() - 0.5) * 0.18)
    ),
    bias1: new Array(hiddenSize).fill(0),
    weights2: Array.from({ length: labels.length }, () =>
      Array.from({ length: hiddenSize }, () => (rng() - 0.5) * 0.18)
    ),
    bias2: new Array(labels.length).fill(0)
  };

  const labelIndex = new Map(labels.map((label, index) => [label, index]));

  for (let epoch = 0; epoch < epochs; epoch++) {
    for (const sample of trainSamples) {
      const target = labelIndex.get(sample.label);
      const { x, hidden, probabilities } = forward(model, sample.features);

      const gradLogits = probabilities.slice();
      gradLogits[target] -= 1;

      const gradHidden = new Array(hiddenSize).fill(0);
      for (let o = 0; o < labels.length; o++) {
        for (let h = 0; h < hiddenSize; h++) {
          gradHidden[h] += gradLogits[o] * model.weights2[o][h];
          model.weights2[o][h] -= learningRate * gradLogits[o] * hidden[h];
        }
        model.bias2[o] -= learningRate * gradLogits[o];
      }

      for (let h = 0; h < hiddenSize; h++) {
        const reluGrad = hidden[h] > 0 ? gradHidden[h] : 0;
        for (let i = 0; i < inputSize; i++) {
          model.weights1[h][i] -= learningRate * reluGrad * x[i];
        }
        model.bias1[h] -= learningRate * reluGrad;
      }
    }
  }

  return {
    ...model,
    trained: true,
    trainSamples: trainSamples.length,
    validationSamples: validationSamples.length,
    metrics: {
      trainAccuracy: accuracy(model, trainSamples),
      validationAccuracy: accuracy(model, validationSamples),
      validationAvailable: validationSamples.length > 0
    }
  };
}

function trainModel() {
  const dataset = neuralTrainingDataset.getDataset();
  const expressionClassifier = trainClassifier(dataset.samples.expressions, {
    kind: 'expression',
    minLabelCount: 2,
    epochs: 500,
    learningRate: 0.025,
    hiddenSize: 32,
    seed: 4101
  });
  const structureClassifier = trainClassifier(dataset.samples.structures, {
    kind: 'structure',
    minLabelCount: 2,
    epochs: 500,
    learningRate: 0.035,
    hiddenSize: 20,
    seed: 7103
  });

  const trainedClassifiers = [expressionClassifier, structureClassifier].filter(classifier => classifier.trained);
  const model = {
    version: MODEL_VERSION,
    trained: trainedClassifiers.length > 0,
    status: trainedClassifiers.length > 0 ? 'trained_prototype' : 'not_enough_data',
    trainedAt: new Date().toISOString(),
    sourceDataset: {
      version: dataset.version,
      expressionSamples: dataset.summary.expressionSamples,
      structureSamples: dataset.summary.structureSamples,
      trainSamples: dataset.summary.trainSamples,
      validationSamples: dataset.summary.validationSamples
    },
    confidenceThresholds: {
      expression: 0.82,
      structure: 0.72
    },
    classifiers: {
      expression: expressionClassifier,
      structure: structureClassifier
    }
  };

  writeModel(model);
  return getModelSummary(model);
}

function getModelSummary(model = readModel()) {
  if (!model) {
    return {
      enabled: false,
      trained: false,
      status: 'not_trained',
      message: 'Neural model training is not enabled yet. Current system is collecting labeled examples.'
    };
  }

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
}

function getNeuralCandidate(strokes) {
  const model = readModel();
  const features = extractFeatures(strokes);

  if (!model?.trained || !features) {
    return {
      enabled: Boolean(model?.trained),
      trained: Boolean(model?.trained),
      status: model?.status || 'not_trained',
      expression: null,
      confidence: null
    };
  }

  const expressionPrediction = model.classifiers?.expression?.trained
    ? predict(model.classifiers.expression, features)
    : null;
  const structurePrediction = model.classifiers?.structure?.trained
    ? predict(model.classifiers.structure, features)
    : null;

  return {
    enabled: true,
    trained: true,
    status: model.status,
    expression: expressionPrediction?.confidence >= model.confidenceThresholds.expression
      ? expressionPrediction.label
      : null,
    confidence: expressionPrediction?.confidence || null,
    expressionPrediction,
    structurePrediction,
    accepted: {
      expression: Boolean(expressionPrediction && expressionPrediction.confidence >= model.confidenceThresholds.expression),
      structure: Boolean(structurePrediction && structurePrediction.confidence >= model.confidenceThresholds.structure)
    }
  };
}

module.exports = {
  MODEL_PATH,
  trainModel,
  getModelSummary,
  getNeuralCandidate,
  readModel
};
