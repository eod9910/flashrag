/**
 * Correction Matcher Service
 * Uses K-Nearest Neighbors to match new strokes against stored corrections
 */

const { extractFeatures, euclideanDistance, cosineSimilarity } = require('./strokeFeatureExtractor');
const correctionStorage = require('./correctionStorageService');

// Cache for precomputed features
let featureCache = null;
let lastCacheUpdate = 0;
const CACHE_TTL = 5000; // Refresh cache every 5 seconds

/**
 * Build/refresh the feature cache from stored corrections
 */
function refreshFeatureCache() {
  const now = Date.now();
  
  if (featureCache && (now - lastCacheUpdate) < CACHE_TTL) {
    return featureCache;
  }
  
  const corrections = correctionStorage.getAllCorrections();
  featureCache = [];
  
  for (const correction of corrections) {
    if (correction.strokes && correction.strokes.length > 0) {
      const features = extractFeatures(correction.strokes);
      if (features) {
        featureCache.push({
          id: correction.id,
          original: correction.original,
          corrected: correction.corrected,
          features: features,
          strokeCount: correction.strokeCount
        });
      }
    }
  }
  
  lastCacheUpdate = now;
  console.log(`[CorrectionMatcher] Cache refreshed with ${featureCache.length} corrections`);
  
  return featureCache;
}

/**
 * Find the best matching correction for given strokes
 * @param {Array} strokes - The stroke data to match
 * @param {Object} options - Matching options
 * @param {number} options.k - Number of neighbors to consider (default: 3)
 * @param {number} options.maxDistance - Maximum distance threshold (default: 2.0)
 * @param {number} options.minSimilarity - Minimum cosine similarity (default: 0.7)
 * @returns {Object|null} Best match or null if no good match found
 */
function findBestMatch(strokes, options = {}) {
  const {
    k = 3,
    maxDistance = 2.0,
    minSimilarity = 0.7
  } = options;
  
  if (!strokes || strokes.length === 0) {
    return null;
  }
  
  const inputFeatures = extractFeatures(strokes);
  if (!inputFeatures) {
    return null;
  }
  
  const cache = refreshFeatureCache();
  if (cache.length === 0) {
    return null;
  }
  
  // Calculate distances to all cached corrections
  const distances = cache.map(cached => ({
    ...cached,
    distance: euclideanDistance(inputFeatures, cached.features),
    similarity: cosineSimilarity(inputFeatures, cached.features)
  }));
  
  // Sort by distance (ascending)
  distances.sort((a, b) => a.distance - b.distance);
  
  // Get k nearest neighbors
  const neighbors = distances.slice(0, k);
  
  // Log for debugging
  console.log(`[CorrectionMatcher] Top ${k} matches:`);
  neighbors.forEach((n, i) => {
    console.log(`  ${i + 1}. "${n.corrected}" (dist: ${n.distance.toFixed(3)}, sim: ${n.similarity.toFixed(3)})`);
  });
  
  // Check if best match is good enough
  const best = neighbors[0];
  if (!best) {
    return null;
  }
  
  // Apply thresholds
  if (best.distance > maxDistance) {
    console.log(`[CorrectionMatcher] Best match distance ${best.distance.toFixed(3)} exceeds threshold ${maxDistance}`);
    return null;
  }
  
  if (best.similarity < minSimilarity) {
    console.log(`[CorrectionMatcher] Best match similarity ${best.similarity.toFixed(3)} below threshold ${minSimilarity}`);
    return null;
  }
  
  // Check if there's consensus among neighbors (voting)
  const correctionVotes = {};
  for (const neighbor of neighbors) {
    if (neighbor.distance <= maxDistance && neighbor.similarity >= minSimilarity * 0.8) {
      const key = neighbor.corrected;
      correctionVotes[key] = (correctionVotes[key] || 0) + 1;
    }
  }
  
  // Find the correction with most votes
  let bestCorrection = best.corrected;
  let maxVotes = 0;
  for (const [correction, votes] of Object.entries(correctionVotes)) {
    if (votes > maxVotes) {
      maxVotes = votes;
      bestCorrection = correction;
    }
  }
  
  console.log(`[CorrectionMatcher] Selected: "${bestCorrection}" with ${maxVotes} votes`);
  
  return {
    corrected: bestCorrection,
    confidence: best.similarity,
    distance: best.distance,
    votes: maxVotes,
    totalNeighbors: neighbors.length
  };
}

/**
 * Check if we have enough corrections to make reliable predictions
 */
function hasEnoughData() {
  const cache = refreshFeatureCache();
  return cache.length >= 3; // Minimum 3 corrections needed
}

/**
 * Get statistics about the correction database
 */
function getMatcherStats() {
  const cache = refreshFeatureCache();
  
  // Group by corrected expression
  const expressionCounts = {};
  for (const item of cache) {
    expressionCounts[item.corrected] = (expressionCounts[item.corrected] || 0) + 1;
  }
  
  return {
    totalCorrections: cache.length,
    uniqueExpressions: Object.keys(expressionCounts).length,
    expressionCounts,
    hasEnoughData: cache.length >= 3
  };
}

/**
 * Force cache refresh (call after adding new corrections)
 */
function invalidateCache() {
  featureCache = null;
  lastCacheUpdate = 0;
}

module.exports = {
  findBestMatch,
  hasEnoughData,
  getMatcherStats,
  invalidateCache,
  refreshFeatureCache
};
