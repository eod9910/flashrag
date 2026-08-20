/**
 * Recognition Metrics Service
 * Tracks recognition attempts so training can be measured instead of guessed.
 */

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DATA_DIR = path.join(__dirname, '../../data');
const METRICS_FILE = path.join(DATA_DIR, 'recognition_metrics.json');

function initializeStorage() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(METRICS_FILE)) {
    const initialData = {
      version: '1.0',
      created: new Date().toISOString(),
      attempts: []
    };
    fs.writeFileSync(METRICS_FILE, JSON.stringify(initialData, null, 2));
    console.log('[RecognitionMetrics] Initialized recognition_metrics.json');
  }
}

function loadMetrics() {
  initializeStorage();

  try {
    return JSON.parse(fs.readFileSync(METRICS_FILE, 'utf8'));
  } catch (error) {
    console.error('[RecognitionMetrics] Error loading metrics:', error);
    return { version: '1.0', attempts: [] };
  }
}

function saveMetrics(data) {
  data.lastUpdated = new Date().toISOString();
  fs.writeFileSync(METRICS_FILE, JSON.stringify(data, null, 2));
}

function normalizeExpression(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/√(\d+)/g, 'sqrt($1)');
}

function recordAttempt({
  source = 'unknown',
  targetExpression,
  recognized,
  interpretedExpression,
  correctedExpression,
  result,
  userConfirmedCorrect,
  usedLearning,
  learningSource,
  confidence,
  metadata
}) {
  const data = loadMetrics();
  const target = normalizeExpression(targetExpression);
  const interpreted = normalizeExpression(interpretedExpression || recognized);
  const corrected = normalizeExpression(correctedExpression);
  const correct = typeof userConfirmedCorrect === 'boolean'
    ? userConfirmedCorrect
    : Boolean(target && interpreted && target === interpreted);

  const attempt = {
    id: uuidv4(),
    timestamp: new Date().toISOString(),
    source,
    targetExpression: targetExpression || null,
    recognized: recognized || null,
    interpretedExpression: interpretedExpression || null,
    correctedExpression: correctedExpression || null,
    result,
    correct,
    matchedTarget: Boolean(target && interpreted && target === interpreted),
    correctedToTarget: Boolean(target && corrected && target === corrected),
    usedLearning: Boolean(usedLearning),
    learningSource: learningSource || null,
    confidence: typeof confidence === 'number' ? confidence : null,
    metadata: metadata || {}
  };

  data.attempts.push(attempt);
  saveMetrics(data);
  return attempt;
}

function getRate(attempts) {
  if (!attempts.length) return null;
  const correct = attempts.filter(a => a.correct).length;
  return Math.round((correct / attempts.length) * 100);
}

function getTopFailures(attempts) {
  const failures = attempts.filter(a => !a.correct);
  const grouped = failures.reduce((acc, attempt) => {
    const key = attempt.targetExpression || attempt.correctedExpression || 'unknown';
    if (!acc[key]) {
      acc[key] = {
        targetExpression: key,
        count: 0,
        examples: {}
      };
    }

    acc[key].count += 1;
    const read = attempt.interpretedExpression || attempt.recognized || 'unreadable';
    acc[key].examples[read] = (acc[key].examples[read] || 0) + 1;
    return acc;
  }, {});

  return Object.values(grouped)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map(item => ({
      targetExpression: item.targetExpression,
      count: item.count,
      commonReads: Object.entries(item.examples)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
        .map(([recognized, count]) => ({ recognized, count }))
    }));
}

function getStats() {
  const data = loadMetrics();
  const attempts = [...(data.attempts || [])].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const total = attempts.length;
  const correct = attempts.filter(a => a.correct).length;
  const learnedAttempts = attempts.filter(a => a.usedLearning);
  const recentWindow = attempts.slice(-20);
  const firstWindow = attempts.slice(0, Math.min(20, total));
  const lastWindow = attempts.slice(-Math.min(20, total));
  const firstRate = getRate(firstWindow);
  const recentRate = getRate(lastWindow);

  return {
    totalAttempts: total,
    correctAttempts: correct,
    correctionAttempts: total - correct,
    overallAccuracy: getRate(attempts),
    firstWindowAccuracy: firstRate,
    recentAccuracy: recentRate,
    improvementDelta: firstRate === null || recentRate === null ? null : recentRate - firstRate,
    recentWindowSize: lastWindow.length,
    learningReuseCount: learnedAttempts.length,
    learningReuseAccuracy: getRate(learnedAttempts),
    topFailures: getTopFailures(attempts),
    recentAttempts: recentWindow.reverse(),
    created: data.created,
    lastUpdated: data.lastUpdated
  };
}

initializeStorage();

module.exports = {
  recordAttempt,
  getStats,
  loadMetrics
};
