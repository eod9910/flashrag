/**
 * Stroke Analyzer Service
 * Analyzes stroke positions and patterns to detect math symbols
 * Phase 2: Spatial relationship detection
 * 
 * Enhanced with Seshat-style spatial features for better relationship detection
 * Reference: Álvaro et al., "An Integrated Grammar-based Approach for Mathematical Expression Recognition"
 */

// Spatial relationship types (from Seshat)
const SpatialRelation = {
  HORIZONTAL: 0,  // Left-to-right (normal reading order)
  SUBSCRIPT: 1,   // Below and right (subscript)
  SUPERSCRIPT: 2, // Above and right (exponent)
  VERTICAL: 3,    // Directly above/below (fraction)
  INSIDE: 4,      // Contained within (sqrt content)
  SQRT: 5         // Square root symbol relation
};

/**
 * Calculate bounding box for a stroke
 * @param {Array} points - Array of {x, y} points
 * @returns {Object} Bounding box {minX, minY, maxX, maxY, width, height, centerX, centerY}
 */
function getBoundingBox(points) {
  if (!points || points.length === 0) {
    return null;
  }
  
  let minX = Infinity, minY = Infinity;
  let maxX = -Infinity, maxY = -Infinity;
  
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2
  };
}

/**
 * Compute combined bounding box from multiple bboxes
 * @param {Array} bboxes - Array of bounding box objects
 * @returns {Object} Combined bounding box
 */
function combineBoundingBoxes(bboxes) {
  if (!bboxes || bboxes.length === 0) return null;
  
  let minX = Infinity, minY = Infinity;
  let maxX = -Infinity, maxY = -Infinity;
  
  for (const bbox of bboxes) {
    if (!bbox) continue;
    minX = Math.min(minX, bbox.minX);
    minY = Math.min(minY, bbox.minY);
    maxX = Math.max(maxX, bbox.maxX);
    maxY = Math.max(maxY, bbox.maxY);
  }
  
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2
  };
}

/**
 * Compute Seshat-style 9 spatial features between two regions
 * These features are normalized by the combined height of both regions
 * 
 * Reference: sparel.cc from Seshat
 * 
 * @param {Object} bboxA - Bounding box of region A (typically the base/left symbol)
 * @param {Object} bboxB - Bounding box of region B (typically the candidate superscript/subscript)
 * @returns {Object} Object with 9 features and derived probabilities
 */
function computeSpatialFeatures(bboxA, bboxB) {
  if (!bboxA || !bboxB) return null;
  
  // Combined height (normalization factor) - Seshat uses max(bottom) - min(top) + 1
  const F = Math.max(bboxA.maxY, bboxB.maxY) - Math.min(bboxA.minY, bboxB.minY) + 1;
  
  // Height of B relative to combined height
  const f0 = (bboxB.maxY - bboxB.minY + 1) / F;
  
  // Distance from right-center of A to left-center of B
  // rcen_a = right edge of A, lcen_b = left edge of B (approximation)
  const f1 = (bboxA.maxX - bboxB.minX) / F;
  
  // Horizontal center difference (A center - B center)
  const f2 = (bboxA.centerX - bboxB.centerX) / F;
  
  // Horizontal gap: left of B minus right of A (positive = gap, negative = overlap)
  const f3 = (bboxB.minX - bboxA.maxX) / F;
  
  // Left of B minus left of A (how far right B starts)
  const f4 = (bboxB.minX - bboxA.minX) / F;
  
  // Right of B minus right of A (how far right B ends)
  const f5 = (bboxB.maxX - bboxA.maxX) / F;
  
  // Vertical gap: top of B minus bottom of A (positive = B is below, negative = B is above)
  const f6 = (bboxB.minY - bboxA.maxY) / F;
  
  // Top of B minus top of A (positive = B starts lower, negative = B starts higher)
  const f7 = (bboxB.minY - bboxA.minY) / F;
  
  // Bottom of B minus bottom of A (positive = B ends lower, negative = B ends higher)
  const f8 = (bboxB.maxY - bboxA.maxY) / F;
  
  return {
    features: [f0, f1, f2, f3, f4, f5, f6, f7, f8],
    // Named features for readability
    heightRatioB: f0,
    rightAToLeftB: f1,
    centerDiffX: f2,
    horizontalGap: f3,
    leftBMinusLeftA: f4,
    rightBMinusRightA: f5,
    verticalGap: f6,
    topBMinusTopA: f7,
    bottomBMinusBottomA: f8,
    // Raw bboxes for reference
    bboxA,
    bboxB,
    normalizationFactor: F
  };
}

/**
 * Classify spatial relationship between A and B based on Seshat-style features
 * Uses rule-based thresholds instead of GMM (simpler but less accurate)
 * 
 * @param {Object} features - Output from computeSpatialFeatures
 * @returns {Object} Classification result with type and confidence
 */
function classifySpatialRelation(features) {
  if (!features) return { type: null, confidence: 0 };
  
  const { 
    heightRatioB, 
    horizontalGap, 
    leftBMinusLeftA,
    verticalGap, 
    topBMinusTopA, 
    bottomBMinusBottomA,
    bboxA,
    bboxB
  } = features;
  
  const results = {
    [SpatialRelation.HORIZONTAL]: 0,
    [SpatialRelation.SUBSCRIPT]: 0,
    [SpatialRelation.SUPERSCRIPT]: 0,
    [SpatialRelation.VERTICAL]: 0
  };
  
  // --- Left-to-right constraint (required for horizontal/sub/sup) ---
  // B must start to the right of A's starting point
  const leftToRightOK = leftBMinusLeftA > 0;
  
  if (!leftToRightOK) {
    // If B is not to the right, it's not a typical sub/sup/horizontal relation
    return { type: null, confidence: 0, reason: 'B is not to the right of A' };
  }
  
  // --- Superscript detection ---
  // B should be: above A, smaller, to the right
  // topBMinusTopA < 0 means B starts higher (remember Y increases downward)
  // bottomBMinusBottomA < 0 means B ends higher
  // heightRatioB < 0.7 means B is smaller relative to combined height
  
  // Relaxed: B can start at roughly same level (topBMinusTopA < 0.1)
  // but must END significantly higher (bottomBMinusBottomA < -0.3)
  const bStartsHigherOrSame = topBMinusTopA < 0.1;
  const bEndsSignificantlyHigher = bottomBMinusBottomA < -0.2;
  const bIsSmaller = heightRatioB < 0.8;
  const bIsToRight = horizontalGap > -0.4; // Allow overlap for compact handwritten exponents
  
  // Primary condition: B ends much higher than A (key indicator of superscript)
  if (bEndsSignificantlyHigher && bIsSmaller && bIsToRight && bStartsHigherOrSame) {
    results[SpatialRelation.SUPERSCRIPT] = 0.85;
    
    // Boost confidence if B also starts clearly higher
    if (topBMinusTopA < -0.1 && bottomBMinusBottomA < -0.4) {
      results[SpatialRelation.SUPERSCRIPT] = 0.95;
    }
  }
  
  // --- Subscript detection ---
  // B should be: below A, smaller, to the right
  const bStartsLower = topBMinusTopA > 0.2;
  const bEndsLower = bottomBMinusBottomA > 0.1;
  
  if (bStartsLower && bEndsLower && bIsSmaller && bIsToRight) {
    results[SpatialRelation.SUBSCRIPT] = 0.8;
  }
  
  // --- Horizontal detection ---
  // B is roughly at same level as A
  const sameLevel = Math.abs(topBMinusTopA) < 0.2 && Math.abs(bottomBMinusBottomA) < 0.2;
  
  if (sameLevel && bIsToRight) {
    results[SpatialRelation.HORIZONTAL] = 0.9;
  }
  
  // --- Vertical (fraction) detection ---
  // B is directly below A with significant vertical gap
  const directlyBelow = Math.abs(features.centerDiffX * features.normalizationFactor) < bboxA.width * 0.5;
  const significantVerticalGap = verticalGap > 0.1;
  
  if (directlyBelow && significantVerticalGap) {
    results[SpatialRelation.VERTICAL] = 0.85;
  }
  
  // Find the highest scoring relation
  let bestType = null;
  let bestScore = 0;
  
  for (const [type, score] of Object.entries(results)) {
    if (score > bestScore) {
      bestScore = score;
      bestType = parseInt(type);
    }
  }
  
  return {
    type: bestType,
    confidence: bestScore,
    scores: results,
    features: features.features
  };
}

/**
 * Detect superscript (exponent) or subscript patterns using Seshat-style spatial features
 * Groups strokes into base and script based on spatial relationships
 * 
 * @param {Array} strokes - Array of stroke info objects with bbox
 * @returns {Object|null} Pattern object or null if not detected
 */
function detectScriptPatternWithSpatialFeatures(strokes) {
  if (strokes.length < 2) return null;
  
  // Sort strokes by x position (left to right)
  const sortedByX = [...strokes].sort((a, b) => a.bbox.minX - b.bbox.minX);
  
  // Track best patterns for both superscript and subscript
  let bestPattern = null;
  let bestConfidence = 0;
  
  // For each possible split point (at least 1 stroke in base, at least 1 in script)
  for (let splitIdx = 1; splitIdx < sortedByX.length; splitIdx++) {
    const baseStrokes = sortedByX.slice(0, splitIdx);
    const scriptStrokes = sortedByX.slice(splitIdx);
    
    // Compute combined bounding boxes
    const baseBbox = combineBoundingBoxes(baseStrokes.map(s => s.bbox));
    const scriptBbox = combineBoundingBoxes(scriptStrokes.map(s => s.bbox));
    
    if (!baseBbox || !scriptBbox) continue;
    
    // Compute spatial features between base and script
    const spatialFeatures = computeSpatialFeatures(baseBbox, scriptBbox);
    const classification = classifySpatialRelation(spatialFeatures);
    
    console.log(`[StrokeAnalyzer] Split ${splitIdx}: base=[${baseStrokes.map(s=>s.index)}], script=[${scriptStrokes.map(s=>s.index)}]`);
    console.log(`[StrokeAnalyzer] Spatial features: topBMinusTopA=${spatialFeatures.topBMinusTopA.toFixed(3)}, bottomBMinusBottomA=${spatialFeatures.bottomBMinusBottomA.toFixed(3)}, heightRatioB=${spatialFeatures.heightRatioB.toFixed(3)}`);
    console.log(`[StrokeAnalyzer] Classification: type=${classification.type}, confidence=${classification.confidence.toFixed(3)}`);
    
    // Check for superscript (exponent)
    if (classification.type === SpatialRelation.SUPERSCRIPT && classification.confidence > bestConfidence) {
      bestConfidence = classification.confidence;
      bestPattern = {
        type: 'exponent',
        baseIndices: baseStrokes.map(s => s.index),
        exponentIndices: scriptStrokes.map(s => s.index),
        confidence: classification.confidence,
        spatialFeatures: spatialFeatures.features
      };
    }
    
    // Check for subscript
    if (classification.type === SpatialRelation.SUBSCRIPT && classification.confidence > bestConfidence) {
      bestConfidence = classification.confidence;
      bestPattern = {
        type: 'subscript',
        baseIndices: baseStrokes.map(s => s.index),
        subscriptIndices: scriptStrokes.map(s => s.index),
        confidence: classification.confidence,
        spatialFeatures: spatialFeatures.features
      };
    }
  }
  
  // Also try grouping by Y position (for cases where script strokes might not be rightmost)
  const combinedBbox = combineBoundingBoxes(strokes.map(s => s.bbox));
  
  if (combinedBbox) {
    // Try upper split for superscripts
    const upperMidY = combinedBbox.minY + combinedBbox.height * 0.4;
    const upperStrokes = strokes.filter(s => s.bbox.maxY < upperMidY);
    const lowerStrokesForSuper = strokes.filter(s => s.bbox.maxY >= upperMidY);
    
    if (upperStrokes.length > 0 && lowerStrokesForSuper.length > 0) {
      const upperBbox = combineBoundingBoxes(upperStrokes.map(s => s.bbox));
      const lowerBbox = combineBoundingBoxes(lowerStrokesForSuper.map(s => s.bbox));
      
      if (upperBbox && lowerBbox && upperBbox.minX > lowerBbox.minX) {
        const spatialFeatures = computeSpatialFeatures(lowerBbox, upperBbox);
        const classification = classifySpatialRelation(spatialFeatures);
        
        console.log(`[StrokeAnalyzer] Y-split (super): base=[${lowerStrokesForSuper.map(s=>s.index)}], exp=[${upperStrokes.map(s=>s.index)}]`);
        console.log(`[StrokeAnalyzer] Classification: type=${classification.type}, confidence=${classification.confidence.toFixed(3)}`);
        
        if (classification.type === SpatialRelation.SUPERSCRIPT && classification.confidence > bestConfidence) {
          bestConfidence = classification.confidence;
          bestPattern = {
            type: 'exponent',
            baseIndices: lowerStrokesForSuper.map(s => s.index),
            exponentIndices: upperStrokes.map(s => s.index),
            confidence: classification.confidence,
            spatialFeatures: spatialFeatures.features
          };
        }
      }
    }
    
    // Try lower split for subscripts
    const lowerMidY = combinedBbox.minY + combinedBbox.height * 0.6;
    const lowerStrokes = strokes.filter(s => s.bbox.minY > lowerMidY);
    const upperStrokesForSub = strokes.filter(s => s.bbox.minY <= lowerMidY);
    
    if (lowerStrokes.length > 0 && upperStrokesForSub.length > 0) {
      const lowerBbox = combineBoundingBoxes(lowerStrokes.map(s => s.bbox));
      const upperBbox = combineBoundingBoxes(upperStrokesForSub.map(s => s.bbox));
      
      if (lowerBbox && upperBbox && lowerBbox.minX > upperBbox.minX) {
        const spatialFeatures = computeSpatialFeatures(upperBbox, lowerBbox);
        const classification = classifySpatialRelation(spatialFeatures);
        
        console.log(`[StrokeAnalyzer] Y-split (sub): base=[${upperStrokesForSub.map(s=>s.index)}], sub=[${lowerStrokes.map(s=>s.index)}]`);
        console.log(`[StrokeAnalyzer] Classification: type=${classification.type}, confidence=${classification.confidence.toFixed(3)}`);
        
        if (classification.type === SpatialRelation.SUBSCRIPT && classification.confidence > bestConfidence) {
          bestConfidence = classification.confidence;
          bestPattern = {
            type: 'subscript',
            baseIndices: upperStrokesForSub.map(s => s.index),
            subscriptIndices: lowerStrokes.map(s => s.index),
            confidence: classification.confidence,
            spatialFeatures: spatialFeatures.features
          };
        }
      }
    }
  }
  
  // Require minimum confidence threshold
  if (bestPattern && bestConfidence >= 0.7) {
    console.log(`[StrokeAnalyzer] ${bestPattern.type} detected with confidence ${bestConfidence.toFixed(3)}`);
    return bestPattern;
  }
  
  console.log(`[StrokeAnalyzer] No script pattern detected (best confidence: ${bestConfidence.toFixed(3)})`);
  return null;
}

/**
 * Legacy function name for backwards compatibility
 * @deprecated Use detectScriptPatternWithSpatialFeatures instead
 */
function detectExponentWithSpatialFeatures(strokes) {
  return detectScriptPatternWithSpatialFeatures(strokes);
}

/**
 * Check if a stroke is primarily horizontal (likely a fraction bar or part of +)
 * @param {Object} bbox - Bounding box of the stroke
 * @returns {boolean}
 */
function isHorizontalLine(bbox) {
  if (!bbox) return false;
  
  // A horizontal line is much wider than it is tall
  const aspectRatio = bbox.width / (bbox.height + 1); // +1 to avoid division by zero
  return aspectRatio > 3 && bbox.height < 30; // Wide and thin
}

/**
 * Check if a stroke is primarily vertical (could be part of + or a digit like 1)
 * @param {Object} bbox - Bounding box of the stroke
 * @returns {boolean}
 */
function isVerticalLine(bbox) {
  if (!bbox) return false;
  
  // A vertical line is much taller than it is wide
  const aspectRatio = bbox.height / (bbox.width + 1);
  return aspectRatio > 3 && bbox.width < 30; // Tall and thin
}

/**
 * Detect plus/minus operator symbols by finding crossing horizontal and vertical lines
 * @param {Array} strokeInfo - Array of stroke info objects
 * @returns {Array} Array of operator patterns with indices
 */
/**
 * Check if a stroke is a diagonal line (for × detection)
 * @param {Object} stroke - Stroke info with bbox and points
 * @returns {Object|null} - Diagonal info with direction ('down-right' or 'down-left') or null
 */
function isDiagonalLine(stroke) {
  if (!stroke.bbox || !stroke.points || stroke.points.length < 3) return null;
  
  const { width, height } = stroke.bbox;
  
  // Diagonal lines should have roughly similar width and height
  // Not too horizontal (width >> height) or too vertical (height >> width)
  // A "/" division sign: aspect ratio ~0.5 to ~2.0 (close to 1.0)
  // A "1" digit: aspect ratio typically < 0.4 (much taller than wide)
  const aspectRatio = width / height;
  if (aspectRatio < 0.4 || aspectRatio > 2.5) {
    console.log(`[StrokeAnalyzer] Diagonal rejected: aspect ratio ${aspectRatio.toFixed(2)} out of range`);
    return null;
  }
  
  // Should be a simple stroke (not too big - operators are small)
  // Division signs can be up to 150 pixels when drawn large
  if (width > 150 || height > 150) return null;
  
  // Minimum size - too small strokes are likely noise or dots
  if (width < 10 || height < 10) return null;
  
  // Determine diagonal direction from start to end point
  const startPt = stroke.points[0];
  const endPt = stroke.points[stroke.points.length - 1];
  
  const dx = endPt.x - startPt.x;
  const dy = endPt.y - startPt.y;
  
  // Determine which type of diagonal
  // down-right: \ (start top-left, end bottom-right) - dx > 0, dy > 0
  // down-left: / (start top-right, end bottom-left) - dx < 0, dy > 0
  // But strokes can be drawn in either direction, so check based on bbox corners
  
  // Use the bounding box to determine diagonal type
  // Check which corners the stroke goes through
  const topLeftDist = Math.hypot(startPt.x - stroke.bbox.minX, startPt.y - stroke.bbox.minY);
  const topRightDist = Math.hypot(startPt.x - stroke.bbox.maxX, startPt.y - stroke.bbox.minY);
  const bottomLeftDist = Math.hypot(endPt.x - stroke.bbox.minX, endPt.y - stroke.bbox.maxY);
  const bottomRightDist = Math.hypot(endPt.x - stroke.bbox.maxX, endPt.y - stroke.bbox.maxY);
  
  // \ diagonal: goes from top-left to bottom-right (or reverse)
  const isBackslash = (topLeftDist < width * 0.4 && bottomRightDist < width * 0.4) ||
                      (topRightDist > width * 0.4 && bottomLeftDist > width * 0.4);
  
  // / diagonal: goes from top-right to bottom-left (or reverse)
  const isForwardSlash = (topRightDist < width * 0.4 && bottomLeftDist < width * 0.4) ||
                         (topLeftDist > width * 0.4 && bottomRightDist > width * 0.4);
  
  console.log(`[StrokeAnalyzer] Diagonal check: stroke ${stroke.index || '?'}, size=${width.toFixed(0)}x${height.toFixed(0)}, ratio=${aspectRatio.toFixed(2)}, backslash=${isBackslash}, forwardslash=${isForwardSlash}`);
  
  if (isBackslash) {
    return { direction: 'backslash', stroke };
  } else if (isForwardSlash) {
    return { direction: 'forwardslash', stroke };
  }
  
  // Fallback: use endpoint direction
  if (Math.abs(dx) > 5 && Math.abs(dy) > 5) {
    // Both have significant movement
    console.log(`[StrokeAnalyzer] Diagonal fallback: dx=${dx.toFixed(0)}, dy=${dy.toFixed(0)}`);
    if ((dx > 0 && dy > 0) || (dx < 0 && dy < 0)) {
      return { direction: 'backslash', stroke };
    } else {
      return { direction: 'forwardslash', stroke };
    }
  }
  
  console.log(`[StrokeAnalyzer] Diagonal rejected: not a clear diagonal`);
  return null;
}

function detectOperatorSymbols(strokeInfo) {
  const operators = [];
  
  // Find horizontal and vertical lines
  const horizontals = strokeInfo.filter(s => s.isHorizontal);
  const verticals = strokeInfo.filter(s => isVerticalLine(s.bbox));
  
  // Find diagonal lines for × detection
  const diagonals = [];
  for (const s of strokeInfo) {
    if (s.isHorizontal) continue;
    if (isVerticalLine(s.bbox)) continue;
    const diag = isDiagonalLine(s);
    if (diag) {
      diagonals.push({ ...diag, index: s.index, bbox: s.bbox });
    }
  }
  
  // Check for × symbols (two crossing diagonal lines - one \ and one /)
  const backslashes = diagonals.filter(d => d.direction === 'backslash');
  const forwardslashes = diagonals.filter(d => d.direction === 'forwardslash');
  
  for (const bs of backslashes) {
    for (const fs of forwardslashes) {
      if (bs.index === fs.index) continue;
      
      // Check if they cross (centers are close together)
      const centerDistX = Math.abs(bs.bbox.centerX - fs.bbox.centerX);
      const centerDistY = Math.abs(bs.bbox.centerY - fs.bbox.centerY);
      
      // They should cross near their centers
      const avgSize = (bs.bbox.width + bs.bbox.height + fs.bbox.width + fs.bbox.height) / 4;
      const maxDist = avgSize * 0.6;
      
      if (centerDistX < maxDist && centerDistY < maxDist) {
        console.log(`[StrokeAnalyzer] Found × symbol: strokes ${bs.index} and ${fs.index}`);
        operators.push({
          type: 'times',
          indices: [bs.index, fs.index],
          centerX: (bs.bbox.centerX + fs.bbox.centerX) / 2,
          centerY: (bs.bbox.centerY + fs.bbox.centerY) / 2
        });
      }
    }
  }
  
  // Check for / (division) symbols - single forward slashes NOT part of ×
  // Must be after × detection so we know which slashes are used
  const usedInTimes = new Set();
  for (const op of operators) {
    if (op.type === 'times') {
      for (const idx of op.indices) {
        usedInTimes.add(idx);
      }
    }
  }

  // Detect + before / so a digit immediately after plus (for example +3^2)
  // is not mistaken for a division slash merely because the plus is on its left.
  for (const h of horizontals) {
    for (const v of verticals) {
      if (h.index === v.index) continue;
      
      const centerDistX = Math.abs(h.bbox.centerX - v.bbox.centerX);
      const centerDistY = Math.abs(h.bbox.centerY - v.bbox.centerY);
      const maxDistX = Math.max(h.bbox.width, v.bbox.width) * 0.4;
      const maxDistY = Math.max(h.bbox.height, v.bbox.height) * 0.4;
      
      if (centerDistX < maxDistX && centerDistY < maxDistY) {
        console.log(`[StrokeAnalyzer] Found + symbol: strokes ${v.index} and ${h.index}`);
        operators.push({
          type: 'plus',
          indices: [v.index, h.index],
          centerX: (h.bbox.centerX + v.bbox.centerX) / 2,
          centerY: (h.bbox.centerY + v.bbox.centerY) / 2
        });
      }
    }
  }
  
  for (const fs of forwardslashes) {
    if (usedInTimes.has(fs.index)) continue;
    
    // Division slash should be a standalone diagonal
    // Check that it's reasonably sized (not too small or too large)
    const size = Math.max(fs.bbox.width, fs.bbox.height);
    if (size < 20 || size > 150) continue;
    
    // Additional check: division must have strokes on BOTH sides (left and right)
    // This prevents detecting the "1" in "16" as a division
    const slashCenterX = fs.bbox.centerX;
    let hasStrokesLeft = false;
    let hasStrokesRight = false;
    const usedInOperators = new Set(operators.flatMap(op => op.indices));
    
    for (const s of strokeInfo) {
      if (s.index === fs.index) continue;
      if (usedInOperators.has(s.index)) continue;
      // Check if this stroke is clearly to the left or right of the slash
      if (s.bbox.maxX < slashCenterX - 10) {
        hasStrokesLeft = true;
      }
      if (s.bbox.minX > slashCenterX + 10) {
        hasStrokesRight = true;
      }
    }
    
    if (hasStrokesLeft && hasStrokesRight) {
      console.log(`[StrokeAnalyzer] Found / symbol: stroke ${fs.index} (has strokes on both sides)`);
      operators.push({
        type: 'divide',
        indices: [fs.index],
        centerX: fs.bbox.centerX,
        centerY: fs.bbox.centerY
      });
    } else {
      console.log(`[StrokeAnalyzer] Rejected / candidate: stroke ${fs.index} (left=${hasStrokesLeft}, right=${hasStrokesRight})`);
    }
  }
  
  // Check for + symbols (crossing horizontal and vertical lines)
  for (const h of horizontals) {
    for (const v of verticals) {
      if (h.index === v.index) continue;
      if (operators.some(op => op.type === 'plus' && op.indices.includes(h.index) && op.indices.includes(v.index))) continue;
      
      // Check if they cross (centers are close together)
      const centerDistX = Math.abs(h.bbox.centerX - v.bbox.centerX);
      const centerDistY = Math.abs(h.bbox.centerY - v.bbox.centerY);
      
      // They should cross near their centers
      const maxDistX = Math.max(h.bbox.width, v.bbox.width) * 0.4;
      const maxDistY = Math.max(h.bbox.height, v.bbox.height) * 0.4;
      
      if (centerDistX < maxDistX && centerDistY < maxDistY) {
        console.log(`[StrokeAnalyzer] Found + symbol: strokes ${v.index} and ${h.index}`);
        operators.push({
          type: 'plus',
          indices: [v.index, h.index],
          centerX: (h.bbox.centerX + v.bbox.centerX) / 2,
          centerY: (h.bbox.centerY + v.bbox.centerY) / 2
        });
      }
    }
  }
  
  // Single horizontal lines (without crossing vertical) could be minus signs
  for (const h of horizontals) {
    const isPartOfPlus = operators.some(op => op.indices.includes(h.index));
    if (!isPartOfPlus) {
      console.log(`[StrokeAnalyzer] Found - symbol: stroke ${h.index}`);
      operators.push({
        type: 'minus',
        indices: [h.index],
        centerX: h.bbox.centerX,
        centerY: h.bbox.centerY
      });
    }
  }
  
  return operators;
}

/**
 * Check if a stroke matches the square root symbol pattern
 * The √ symbol typically has:
 * - A small downward stroke (the hook on the left)
 * - A longer upward diagonal stroke (the main body)
 * - A horizontal line extending right (the top bar)
 * @param {Array} points - Stroke points
 * @param {Object} bbox - Bounding box
 * @returns {boolean}
 */
function isSquareRootSymbol(points, bbox) {
  if (!points || points.length < 10 || !bbox) return false;
  
  // Square root symbol requirements:
  // - Minimum size: at least 100px wide and 50px tall (sqrt must be big enough to contain content)
  // - Should be wider than tall (the horizontal bar makes it wide)
  if (bbox.width < 100 || bbox.height < 50) {
    console.log(`[StrokeAnalyzer] sqrt rejected: too small (${bbox.width.toFixed(0)}x${bbox.height.toFixed(0)})`);
    return false;
  }
  
  // Sqrt symbol should be wider than tall
  if (bbox.width < bbox.height * 1.2) {
    console.log(`[StrokeAnalyzer] sqrt rejected: not wide enough (ratio: ${(bbox.width/bbox.height).toFixed(2)})`);
    return false;
  }
  
  // Analyze the stroke direction changes
  // √ has a characteristic pattern: down (hook), then up-right (rise), then right (bar)
  // The ORDER matters - down must come BEFORE up, which must come BEFORE the final right
  const segments = analyzeStrokeDirection(points);
  
  console.log(`[StrokeAnalyzer] Stroke directions: ${JSON.stringify(segments.map(s => s.direction))}`);
  
  // Find indices of first down, first up (after down), and first right (after up)
  let firstDownIdx = -1;
  let firstUpAfterDownIdx = -1;
  let rightAfterUpIdx = -1;
  
  for (let i = 0; i < segments.length; i++) {
    const dir = segments[i].direction;
    
    // Find first down segment
    if (firstDownIdx === -1 && (dir === 'down' || dir === 'down-right' || dir === 'down-left')) {
      firstDownIdx = i;
    }
    
    // Find first up segment AFTER the down segment
    if (firstDownIdx !== -1 && firstUpAfterDownIdx === -1 && (dir === 'up-right' || dir === 'up')) {
      firstUpAfterDownIdx = i;
    }
    
    // Find right segment AFTER the up segment (the horizontal bar)
    if (firstUpAfterDownIdx !== -1 && rightAfterUpIdx === -1 && dir === 'right') {
      rightAfterUpIdx = i;
    }
  }
  
  // Must have the pattern in ORDER: down -> up -> right
  const hasCorrectOrder = firstDownIdx !== -1 && firstUpAfterDownIdx !== -1 && rightAfterUpIdx !== -1;
  
  // Additional check: the right segments should be near the end (the horizontal bar)
  // Count right segments near the end (allow up to 2 trailing non-right segments for hooks)
  let rightNearEnd = 0;
  let nonRightCount = 0;
  for (let i = segments.length - 1; i >= 0 && nonRightCount <= 2; i--) {
    if (segments[i].direction === 'right') {
      rightNearEnd++;
    } else {
      nonRightCount++;
    }
  }
  
  const hasLongBar = rightNearEnd >= 2; // At least 2 right segments near the end
  
  const isSqrt = hasCorrectOrder && hasLongBar;
  console.log(`[StrokeAnalyzer] sqrt check: order=${hasCorrectOrder} (down@${firstDownIdx}, up@${firstUpAfterDownIdx}, right@${rightAfterUpIdx}), longBar=${hasLongBar} (${rightNearEnd} rights near end) => ${isSqrt}`);
  
  return isSqrt;
}

/**
 * Analyze stroke direction changes
 * @param {Array} points - Stroke points
 * @returns {Array} Array of direction segments
 */
function analyzeStrokeDirection(points) {
  if (points.length < 5) return [];
  
  const segments = [];
  const sampleRate = Math.max(1, Math.floor(points.length / 10)); // Sample ~10 points
  
  for (let i = sampleRate; i < points.length; i += sampleRate) {
    const prev = points[i - sampleRate];
    const curr = points[i];
    
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    
    let direction;
    if (Math.abs(dx) > Math.abs(dy) * 2) {
      direction = dx > 0 ? 'right' : 'left';
    } else if (Math.abs(dy) > Math.abs(dx) * 2) {
      direction = dy > 0 ? 'down' : 'up';
    } else if (dx > 0 && dy < 0) {
      direction = 'up-right';
    } else if (dx > 0 && dy > 0) {
      direction = 'down-right';
    } else if (dx < 0 && dy < 0) {
      direction = 'up-left';
    } else {
      direction = 'down-left';
    }
    
    segments.push({ direction, dx, dy });
  }
  
  return segments;
}

/**
 * Analyze all strokes to detect spatial relationships
 * @param {Array} strokes - Array of stroke objects with points
 * @returns {Object} Analysis result with detected patterns
 */
function analyzeStrokes(strokes) {
  if (!strokes || strokes.length === 0) {
    return { patterns: [], strokeInfo: [] };
  }
  
  // Calculate bounding boxes for all strokes
  const strokeInfo = strokes.map((stroke, index) => {
    const points = stroke.points || [];
    const bbox = getBoundingBox(points);
    const isHoriz = isHorizontalLine(bbox);
    const isSqrt = isSquareRootSymbol(points, bbox);
    
    console.log(`[StrokeAnalyzer] Stroke ${index}: bbox=${JSON.stringify(bbox)}, isHorizontal=${isHoriz}, isSquareRoot=${isSqrt}`);
    
    return {
      index,
      points,
      bbox,
      isHorizontal: isHoriz,
      isSquareRoot: isSqrt
    };
  });
  
  const patterns = [];
  
  // Detect fraction patterns (horizontal line with strokes above and below)
  const horizontalLines = strokeInfo.filter(s => s.isHorizontal);
  
  for (const hLine of horizontalLines) {
    const above = [];
    const below = [];
    const aboveDistances = [];
    const belowDistances = [];
    
    for (const other of strokeInfo) {
      if (other.index === hLine.index || !other.bbox) continue;
      
      // Check if stroke is within the horizontal extent of the line
      // Be more lenient to catch numerator/denominator strokes
      const horizontalOverlap = 
        other.bbox.centerX >= hLine.bbox.minX - 30 &&
        other.bbox.centerX <= hLine.bbox.maxX + 30;
      
      if (!horizontalOverlap) continue;
      
      // Check if above or below with clear separation
      const verticalGap = 5; // Minimum gap between fraction bar and content
      
      if (other.bbox.maxY < hLine.bbox.centerY - verticalGap) {
        above.push(other.index);
        aboveDistances.push(hLine.bbox.centerY - other.bbox.maxY);
      } else if (other.bbox.minY > hLine.bbox.centerY + verticalGap) {
        below.push(other.index);
        belowDistances.push(other.bbox.minY - hLine.bbox.centerY);
      }
    }
    
    if (above.length > 0 && below.length > 0) {
      // Calculate confidence based on:
      // 1. Line is clearly horizontal (aspect ratio)
      // 2. Both numerator and denominator are centered on the line
      // 3. Reasonable vertical gap
      const lineAspectRatio = hLine.bbox.width / (hLine.bbox.height + 1);
      const avgAboveDistance = aboveDistances.reduce((a, b) => a + b, 0) / aboveDistances.length;
      const avgBelowDistance = belowDistances.reduce((a, b) => a + b, 0) / belowDistances.length;
      
      // Confidence: higher for thinner lines, closer gaps
      let confidence = 0.5;
      if (lineAspectRatio > 5) confidence += 0.2;
      if (lineAspectRatio > 10) confidence += 0.1;
      if (avgAboveDistance < 30 && avgBelowDistance < 30) confidence += 0.2;
      
      patterns.push({
        type: 'fraction',
        lineIndex: hLine.index,
        numeratorIndices: above,
        denominatorIndices: below,
        confidence: Math.min(confidence, 1.0)
      });
      
      console.log(`[StrokeAnalyzer] Detected fraction: ${above.length} strokes above, ${below.length} below, confidence: ${confidence.toFixed(2)}`);
    }
  }
  
  // Detect square root patterns
  const sqrtStrokes = strokeInfo.filter(s => s.isSquareRoot);
  console.log(`[StrokeAnalyzer] Found ${sqrtStrokes.length} potential sqrt strokes`);
  
  for (const sqrt of sqrtStrokes) {
    // Find strokes that are inside the sqrt symbol (under the horizontal bar)
    const inside = [];
    
    // Calculate the "content zone" of the sqrt more precisely
    // The sqrt has: hook (left ~20%), vertical rise, and horizontal bar
    // Content should be under the horizontal bar
    // Be generous: the user might draw the bar shorter than the content
    const sqrtContentLeft = sqrt.bbox.minX + sqrt.bbox.width * 0.20;  // After the hook
    const sqrtContentRight = sqrt.bbox.maxX + sqrt.bbox.width * 0.15; // Allow content to extend slightly past the bar
    
    for (const other of strokeInfo) {
      if (other.index === sqrt.index || !other.bbox) continue;
      
      // STRICT check: the ENTIRE stroke must be contained within the sqrt content zone
      // This prevents "+3²" from being included when only partially overlapping
      
      // Horizontally: stroke must start after the hook AND end before the bar ends
      const startsAfterHook = other.bbox.minX >= sqrtContentLeft;
      const centerUnderBar = other.bbox.centerX <= sqrtContentRight;
      const isInsideHorizontally = startsAfterHook && centerUnderBar;
      
      // Vertically: stroke should be mostly below the top of the sqrt
      // (the top is the horizontal bar, content is below it)
      const isInsideVertically = 
        other.bbox.minY > sqrt.bbox.minY - 10 &&  // Can be slightly above the bar
        other.bbox.centerY < sqrt.bbox.maxY;       // But center must be inside
      
      console.log(`[StrokeAnalyzer] Checking stroke ${other.index} inside sqrt: startsAfterHook=${startsAfterHook}, centerUnderBar=${centerUnderBar}, vert=${isInsideVertically}`);
      console.log(`[StrokeAnalyzer]   stroke: minX=${other.bbox.minX.toFixed(0)}, maxX=${other.bbox.maxX.toFixed(0)} | sqrt zone: ${sqrtContentLeft.toFixed(0)} to ${sqrtContentRight.toFixed(0)}`);
      
      if (isInsideHorizontally && isInsideVertically) {
        inside.push(other.index);
      }
    }
    
    console.log(`[StrokeAnalyzer] Sqrt stroke ${sqrt.index} has ${inside.length} strokes inside: ${JSON.stringify(inside)}`);
    
    if (inside.length > 0) {
      patterns.push({
        type: 'sqrt',
        symbolIndex: sqrt.index,
        contentIndices: inside
      });
    }
  }
  
  // Detect exponent/subscript patterns using Seshat-style spatial features
  // First, detect operators (+, -) to segment the expression
  // Then detect exponents in each segment separately
  if (strokeInfo.length >= 2 && strokeInfo.length <= 12 && patterns.length === 0) {
    const validStrokes = strokeInfo.filter(s => s.bbox && !s.isSquareRoot);
    
    // Detect operator symbols
    const operators = detectOperatorSymbols(validStrokes);
    console.log(`[StrokeAnalyzer] Found ${operators.length} operator symbols`);
    
    // Get operator stroke indices
    // Note: op.indices already contains the original stroke indices, not array indices
    const operatorStrokeIndices = new Set();
    for (const op of operators) {
      for (const idx of op.indices) {
        operatorStrokeIndices.add(idx);
      }
    }
    console.log(`[StrokeAnalyzer] Operator stroke indices: ${[...operatorStrokeIndices].join(', ')}`)
    
    // Exclude operator strokes and horizontal lines from exponent detection
    const nonOpStrokes = validStrokes.filter(s => !operatorStrokeIndices.has(s.index) && !s.isHorizontal);
    
    if (nonOpStrokes.length >= 2) {
      // If we have operators, segment strokes by X position relative to operators
      if (operators.length > 0) {
        // Sort operators by X position
        const sortedOps = [...operators].sort((a, b) => a.centerX - b.centerX);
        
        // Find segments between operators
        const segments = [];
        let currentSegment = [];
        let opIdx = 0;
        
        const sortedNonOp = [...nonOpStrokes].sort((a, b) => a.bbox.centerX - b.bbox.centerX);
        
        for (const stroke of sortedNonOp) {
          // Check if we've passed the next operator
          while (opIdx < sortedOps.length && stroke.bbox.centerX > sortedOps[opIdx].centerX) {
            if (currentSegment.length > 0) {
              segments.push({ strokes: currentSegment, operatorBefore: opIdx > 0 ? sortedOps[opIdx - 1] : null });
              currentSegment = [];
            }
            opIdx++;
          }
          currentSegment.push(stroke);
        }
        if (currentSegment.length > 0) {
          segments.push({ strokes: currentSegment, operatorBefore: opIdx > 0 ? sortedOps[opIdx - 1] : null });
        }
        
        console.log(`[StrokeAnalyzer] Found ${segments.length} segments separated by operators`);
        
        // Process each segment - detect exponents or mark as plain segment
        for (const segment of segments) {
          if (segment.strokes.length >= 2) {
            // Try to detect exponent pattern
            const scriptResult = detectScriptPatternWithSpatialFeatures(segment.strokes);
            if (scriptResult) {
              // Add operator info if present
              if (segment.operatorBefore) {
                scriptResult.operatorBefore = segment.operatorBefore.type;
              }
              patterns.push(scriptResult);
            } else {
              // No exponent pattern - store as plain segment
              patterns.push({
                type: 'plain',
                strokeIndices: segment.strokes.map(s => s.index),
                operatorBefore: segment.operatorBefore ? segment.operatorBefore.type : null
              });
            }
          } else if (segment.strokes.length === 1) {
            // Single stroke segment - store as plain
            patterns.push({
              type: 'plain',
              strokeIndices: [segment.strokes[0].index],
              operatorBefore: segment.operatorBefore ? segment.operatorBefore.type : null
            });
          }
        }
      } else {
        // No operators, try regular exponent detection
        const scriptResult = detectScriptPatternWithSpatialFeatures(nonOpStrokes);
        if (scriptResult) {
          patterns.push(scriptResult);
        }
      }
    }
  }
  
  return { patterns, strokeInfo };
}

/**
 * Pre-process strokes before sending to Windows Ink
 * Detects math patterns and potentially restructures the expression
 * @param {Array} strokes - Original strokes
 * @returns {Object} { strokes, detectedPatterns, preprocessedExpression }
 */
function preprocessStrokes(strokes) {
  const analysis = analyzeStrokes(strokes);
  
  return {
    originalStrokes: strokes,
    analysis,
    hasPatterns: analysis.patterns.length > 0
  };
}

module.exports = {
  // Core functions
  getBoundingBox,
  combineBoundingBoxes,
  isHorizontalLine,
  isVerticalLine,
  isSquareRootSymbol,
  analyzeStrokes,
  preprocessStrokes,
  
  // Operator detection
  detectOperatorSymbols,
  isDiagonalLine,
  
  // Seshat-style spatial analysis
  SpatialRelation,
  computeSpatialFeatures,
  classifySpatialRelation,
  detectScriptPatternWithSpatialFeatures,
  detectExponentWithSpatialFeatures  // Legacy alias
};
