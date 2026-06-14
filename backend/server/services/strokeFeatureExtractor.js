/**
 * Stroke Feature Extractor
 * Extracts normalized features from stroke data for comparison/matching
 */

/**
 * Get bounding box of all strokes
 */
function getGlobalBoundingBox(strokes) {
  let minX = Infinity, minY = Infinity;
  let maxX = -Infinity, maxY = -Infinity;
  
  for (const stroke of strokes) {
    for (const point of stroke.points || []) {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }
  }
  
  return {
    minX, minY, maxX, maxY,
    width: maxX - minX,
    height: maxY - minY,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2
  };
}

/**
 * Normalize a point to 0-1 range based on bounding box
 */
function normalizePoint(point, bbox) {
  const width = bbox.width || 1;
  const height = bbox.height || 1;
  
  return {
    x: (point.x - bbox.minX) / width,
    y: (point.y - bbox.minY) / height
  };
}

/**
 * Resample stroke to fixed number of points
 */
function resampleStroke(points, targetCount = 32) {
  if (points.length < 2) return points;
  
  // Calculate total path length
  let totalLength = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i-1].x;
    const dy = points[i].y - points[i-1].y;
    totalLength += Math.sqrt(dx * dx + dy * dy);
  }
  
  if (totalLength === 0) return points;
  
  const segmentLength = totalLength / (targetCount - 1);
  const resampled = [points[0]];
  let accumulatedLength = 0;
  let currentIndex = 0;
  
  for (let i = 1; i < targetCount; i++) {
    const targetLength = i * segmentLength;
    
    while (currentIndex < points.length - 1) {
      const dx = points[currentIndex + 1].x - points[currentIndex].x;
      const dy = points[currentIndex + 1].y - points[currentIndex].y;
      const segLen = Math.sqrt(dx * dx + dy * dy);
      
      if (accumulatedLength + segLen >= targetLength) {
        const ratio = (targetLength - accumulatedLength) / segLen;
        resampled.push({
          x: points[currentIndex].x + ratio * dx,
          y: points[currentIndex].y + ratio * dy
        });
        break;
      }
      
      accumulatedLength += segLen;
      currentIndex++;
    }
  }
  
  // Ensure we have exactly targetCount points
  while (resampled.length < targetCount) {
    resampled.push(points[points.length - 1]);
  }
  
  return resampled.slice(0, targetCount);
}

/**
 * Calculate direction histogram for a stroke
 */
function getDirectionHistogram(points, bins = 8) {
  const histogram = new Array(bins).fill(0);
  
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i-1].x;
    const dy = points[i].y - points[i-1].y;
    const angle = Math.atan2(dy, dx); // -PI to PI
    const normalizedAngle = (angle + Math.PI) / (2 * Math.PI); // 0 to 1
    const binIndex = Math.min(Math.floor(normalizedAngle * bins), bins - 1);
    const magnitude = Math.sqrt(dx * dx + dy * dy);
    histogram[binIndex] += magnitude;
  }
  
  // Normalize histogram
  const total = histogram.reduce((a, b) => a + b, 0);
  if (total > 0) {
    for (let i = 0; i < histogram.length; i++) {
      histogram[i] /= total;
    }
  }
  
  return histogram;
}

/**
 * Extract features from strokes
 * Returns a fixed-length feature vector for comparison
 */
function extractFeatures(strokes) {
  if (!strokes || strokes.length === 0) {
    return null;
  }
  
  const bbox = getGlobalBoundingBox(strokes);
  const features = [];
  
  // Feature 1: Stroke count (normalized)
  features.push(Math.min(strokes.length / 10, 1));
  
  // Feature 2: Aspect ratio
  const aspectRatio = bbox.width / (bbox.height || 1);
  features.push(Math.min(aspectRatio, 3) / 3); // Normalize to 0-1
  
  // Feature 3: Total point count (normalized)
  const totalPoints = strokes.reduce((sum, s) => sum + (s.points?.length || 0), 0);
  features.push(Math.min(totalPoints / 500, 1));
  
  // Feature 4-11: Direction histogram for all strokes combined
  const allPoints = [];
  for (const stroke of strokes) {
    if (stroke.points) {
      const normalizedPoints = stroke.points.map(p => normalizePoint(p, bbox));
      allPoints.push(...normalizedPoints);
    }
  }
  const dirHistogram = getDirectionHistogram(allPoints, 8);
  features.push(...dirHistogram);
  
  // Feature 12-43: Resampled path coordinates (normalized)
  // Take first 3 strokes, resample each to 16 points
  for (let s = 0; s < 3; s++) {
    if (s < strokes.length && strokes[s].points && strokes[s].points.length > 0) {
      const normalizedPoints = strokes[s].points.map(p => normalizePoint(p, bbox));
      const resampled = resampleStroke(normalizedPoints, 8);
      for (const point of resampled) {
        features.push(point.x, point.y);
      }
    } else {
      // Pad with zeros if stroke doesn't exist
      for (let i = 0; i < 16; i++) {
        features.push(0);
      }
    }
  }
  
  // Feature 44-51: Per-stroke bounding box info (first 4 strokes)
  for (let s = 0; s < 4; s++) {
    if (s < strokes.length && strokes[s].points && strokes[s].points.length > 0) {
      const strokeBbox = getGlobalBoundingBox([strokes[s]]);
      features.push(
        (strokeBbox.centerX - bbox.minX) / (bbox.width || 1),
        (strokeBbox.centerY - bbox.minY) / (bbox.height || 1)
      );
    } else {
      features.push(0.5, 0.5);
    }
  }
  
  return features;
}

/**
 * Calculate Euclidean distance between two feature vectors
 */
function euclideanDistance(features1, features2) {
  if (!features1 || !features2 || features1.length !== features2.length) {
    return Infinity;
  }
  
  let sum = 0;
  for (let i = 0; i < features1.length; i++) {
    const diff = features1[i] - features2[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

/**
 * Calculate cosine similarity between two feature vectors
 */
function cosineSimilarity(features1, features2) {
  if (!features1 || !features2 || features1.length !== features2.length) {
    return 0;
  }
  
  let dotProduct = 0;
  let norm1 = 0;
  let norm2 = 0;
  
  for (let i = 0; i < features1.length; i++) {
    dotProduct += features1[i] * features2[i];
    norm1 += features1[i] * features1[i];
    norm2 += features2[i] * features2[i];
  }
  
  const denominator = Math.sqrt(norm1) * Math.sqrt(norm2);
  if (denominator === 0) return 0;
  
  return dotProduct / denominator;
}

module.exports = {
  extractFeatures,
  euclideanDistance,
  cosineSimilarity,
  getGlobalBoundingBox,
  normalizePoint,
  resampleStroke
};
