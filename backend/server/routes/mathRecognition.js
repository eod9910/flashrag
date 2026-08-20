/**
 * Math Recognition Routes
 * Uses Windows Ink for recognition + local evaluation
 * Phase 2: Spatial pattern detection for fractions, sqrt, exponents
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const { recognizeStrokes } = require('../services/inkRecognitionService');
const unimumer = require('../services/unimumerService');
const { evaluateExpression } = require('../services/mathEvaluatorService');
const { analyzeStrokes, detectOperatorSymbols, isDiagonalLine, isVerticalLine, getBoundingBox } = require('../services/strokeAnalyzer');
const correctionStorage = require('../services/correctionStorageService');
const correctionMatcher = require('../services/correctionMatcher');
const symbolLearning = require('../services/symbolLearningService');
const structureLearning = require('../services/structureLearningService');
const segmentationLearning = require('../services/segmentationLearningService');
const recognitionMetrics = require('../services/recognitionMetricsService');
const neuralTrainingDataset = require('../services/neuralTrainingDatasetService');
const neuralModel = require('../services/neuralModelService');
const { joinColumnRows, repairMixedNumbers } = require('../services/columnReading');

/**
 * Fix common OCR misrecognitions for math
 * Windows Ink sometimes confuses letters with numbers
 * Preserves function names like sqrt, sin, cos, etc.
 * Preserves variable letters like x, y, z, n, a, b, c, t
 */
function fixMathRecognition(text) {
  if (!text) return text;
  
  // Preserve function names by temporarily replacing them
  const functions = ['sqrt', 'sin', 'cos', 'tan', 'log', 'ln', 'abs', 'pi'];
  const preserved = {};
  let fixed = text;
  
  // Replace function names with placeholders
  for (let i = 0; i < functions.length; i++) {
    const func = functions[i];
    const placeholder = `__FUNC${i}__`;
    if (fixed.includes(func)) {
      preserved[placeholder] = func;
      fixed = fixed.split(func).join(placeholder);
    }
  }
  
  // Preserve common variable letters by temporarily replacing them
  // These should NOT be converted to numbers
  const variables = ['x', 'y', 'z', 'n', 'a', 'b', 'c', 't', 'X', 'Y', 'N', 'A', 'C', 'T'];
  const varPreserved = {};
  
  for (let i = 0; i < variables.length; i++) {
    const v = variables[i];
    const placeholder = `__VAR${i}__`;
    if (fixed.includes(v)) {
      varPreserved[placeholder] = v.toLowerCase(); // Normalize to lowercase
      fixed = fixed.split(v).join(placeholder);
    }
  }
  
  // Common substitutions for math context (only for non-variable letters)
  const fixes = {
    'Z': '2',
    'O': '0',
    'o': '0',
    'l': '1',
    'I': '1',
    'S': '5',
    's': '5',
    'B': '8',
    'g': '9',
    'q': '9',
  };
  
  // Context-sensitive fix: "/" after an operator is likely "1"
  // Pattern: operator followed by "/" (e.g., "-/" becomes "-1")
  fixed = fixed.replace(/([+\-*])\/$/g, '$11');
  fixed = fixed.replace(/([+\-*])\/([^0-9])/g, '$11$2');
  
  for (const [wrong, right] of Object.entries(fixes)) {
    fixed = fixed.split(wrong).join(right);
  }
  
  // Restore variable letters
  for (const [placeholder, v] of Object.entries(varPreserved)) {
    fixed = fixed.split(placeholder).join(v);
  }
  
  // Restore function names
  for (const [placeholder, func] of Object.entries(preserved)) {
    fixed = fixed.split(placeholder).join(func);
  }
  
  // Handle implicit multiplication (e.g., "2x" -> "2*x", "xy" -> "x*y")
  // Insert * between number and variable
  fixed = fixed.replace(/(\d)([a-z])/gi, '$1*$2');
  // Insert * between variable and number
  fixed = fixed.replace(/([a-z])(\d)/gi, '$1*$2');
  // Insert * between two different variables
  fixed = fixed.replace(/([a-z])([a-z])/gi, '$1*$2');
  
  return fixed;
}

/**
 * Windows Ink often recognizes a handwritten "2" as "z". The evaluator
 * supports symbolic variables, so "8/z" can otherwise look successful even
 * though the arithmetic calculator cannot produce a numeric result.
 */
function getSymbolicDigitCandidates(text, evaluation) {
  if (!text || !evaluation?.isSymbolic || !Array.isArray(evaluation.missingVariables)) {
    return [];
  }

  const candidates = new Set();
  const missingVariables = new Set(evaluation.missingVariables.map(v => String(v).toLowerCase()));

  if (missingVariables.has('z')) {
    const zAsTwo = text.replace(/\bz\b/gi, '2');
    if (zAsTwo !== text) {
      candidates.add(zAsTwo);
    }

    const fixedText = fixMathRecognition(text);
    const fixedZAsTwo = fixedText.replace(/\bz\b/gi, '2');
    if (fixedZAsTwo !== text) {
      candidates.add(fixedZAsTwo);
    }
  }

  return [...candidates];
}

function trySymbolicDigitCorrection(recognizedText, evaluation) {
  for (const candidate of getSymbolicDigitCandidates(recognizedText, evaluation)) {
    console.log('[Math Recognition] Trying symbolic digit correction:', candidate);
    const candidateEvaluation = evaluateExpression(candidate);

    if (candidateEvaluation.success && !candidateEvaluation.isSymbolic) {
      console.log('[Math Recognition] Symbolic digit correction worked!');
      return {
        recognizedText: candidate,
        evaluation: candidateEvaluation
      };
    }
  }

  return null;
}

/**
 * Writes the operand row crops to disk so they can be looked at.
 *
 * A row that reads back as a Taylor series was never a reading of anything: it
 * is what the model returns when the picture holds nothing it recognises. That
 * says the crop is wrong, but not how - too tall, too thin, sliced between the
 * digits - and the text cannot say, because by then the picture is gone.
 * Overwritten each time; this is a bench instrument, not a record.
 */
function writeColumnRowDebug(rowImages) {
  try {
    const directory = path.join(__dirname, '..', '..', 'data', 'debug');
    fs.mkdirSync(directory, { recursive: true });

    rowImages.forEach((dataUrl, index) => {
      const base64 = String(dataUrl).replace(/^data:image\/\w+;base64,/, '');
      fs.writeFileSync(path.join(directory, `last-column-row-${index + 1}.png`), Buffer.from(base64, 'base64'));
    });

    console.log(`[Math Recognition] Wrote ${rowImages.length} row crop(s) to data/debug`);
  } catch (error) {
    console.warn('[Math Recognition] Could not write row crops:', error.message);
  }
}

function isPlainArithmeticRecognition(text, evaluation) {
  if (!text || !evaluation?.success || evaluation.isSymbolic) {
    return false;
  }

  const normalized = String(text).trim();
  const hasArithmeticShape =
    /\d\s*[\.,]\s*\d/.test(normalized) ||
    /[+\-*/×÷xX]/.test(normalized);

  return hasArithmeticShape && !/[√^]/.test(normalized) && !/\bsqrt\b/i.test(normalized);
}

function shouldTryWholeRecognitionFirst(analysis) {
  const patterns = analysis?.patterns || [];
  if (patterns.length === 0) return false;

  const hasStructuralPattern = patterns.some(pattern =>
    pattern.type === 'sqrt' || pattern.type === 'fraction'
  );

  if (hasStructuralPattern) return false;

  const hasStrongScriptPattern = patterns.some(pattern =>
    (pattern.type === 'exponent' || pattern.type === 'subscript') &&
    (pattern.confidence || 0) >= 0.65
  );

  if (hasStrongScriptPattern) return false;

  return patterns.every(pattern =>
    pattern.type === 'plain' ||
    pattern.type === 'exponent' ||
    pattern.type === 'subscript'
  );
}

function applyLearnedSegmentationHints(strokes, analysis) {
  if (!segmentationLearning.hasLearnedPatterns()) {
    return null;
  }

  console.log('[Math Recognition] Checking learned segmentation...');
  const segmentationHints = segmentationLearning.suggestSegmentation(strokes);
  console.log('[Math Recognition] Segmentation hints:', JSON.stringify(segmentationHints.segments.filter(s => s.type === 'exponent')));

  if (segmentationHints && segmentationHints.segments) {
    for (const seg of segmentationHints.segments) {
      if (seg.type === 'exponent' && seg.confidence > 0.4) {
        const alreadyDetected = analysis.patterns.some(p =>
          p.type === 'exponent' &&
          p.exponentIndices &&
          p.exponentIndices.includes(seg.exponentIndex)
        );

        if (!alreadyDetected) {
          console.log(`[Math Recognition] Adding learned exponent: base=${seg.baseIndex}, exp=${seg.exponentIndex}`);
          analysis.patterns.push({
            type: 'exponent',
            baseIndices: [seg.baseIndex],
            exponentIndices: [seg.exponentIndex],
            confidence: seg.confidence,
            source: 'learned_segmentation'
          });
        }
      }
    }
  }

  return segmentationHints;
}

function getOperatorSymbol(type) {
  return type === 'plus' ? '+' :
         type === 'minus' ? '-' :
         type === 'times' ? '*' :
         type === 'divide' ? '/' : '';
}

function getCombinedStrokeBox(strokes) {
  const boxes = strokes
    .map(stroke => getBoundingBox(stroke.points || []))
    .filter(Boolean);

  if (boxes.length === 0) return null;

  const minX = Math.min(...boxes.map(b => b.minX));
  const minY = Math.min(...boxes.map(b => b.minY));
  const maxX = Math.max(...boxes.map(b => b.maxX));
  const maxY = Math.max(...boxes.map(b => b.maxY));

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY
  };
}

function fixExponentRecognition(text, exponentStrokes) {
  if (text !== '1') return text;

  const bbox = getCombinedStrokeBox(exponentStrokes);
  if (!bbox) return text;

  // A handwritten 2 can be misread as 1 by Windows Ink. A real 1 is usually
  // narrow; a broad exponent glyph is much more likely to be 2 in this module.
  if (bbox.width > bbox.height * 0.65 && bbox.width > 20) {
    return '2';
  }

  return text;
}

/**
 * True when a piece of a structured reading cannot be a real base, exponent or
 * subscript.
 *
 * Spatial analysis will split a single character into base plus script whenever
 * one stroke happens to sit higher and smaller than another, so a two-stroke 6
 * comes back as `(6)^(.)` and a flat `12-4` as `(12)^(.)-4`. The give-away is
 * always the same: the script recognizes as punctuation, because it was never a
 * symbol in the first place.
 *
 * Requiring one alphanumeric character is deliberately weak - it still admits
 * `-1`, `n-1` and `2n` - but it is enough to reject the fabrications, and
 * declining here falls through to the whole-expression read.
 */
function isImplausibleStructurePart(text) {
  return !/[a-z0-9]/i.test(String(text || ''));
}

function isWeakExponentBaseText(text) {
  const normalized = String(text || '').trim();
  if (!normalized) return true;
  if (/^[,.;:/\\|)\]}(]+$/.test(normalized)) return true;
  return normalized.length > 1 && /[,.;:/\\|()[\]{}]/.test(normalized);
}

async function recognizeBroadExponentBase(strokes, expIndices) {
  const expBoxes = expIndices
    .map(i => getBoundingBox(strokes[i]?.points || []))
    .filter(Boolean);

  if (expBoxes.length === 0) return null;

  const expLeft = Math.min(...expBoxes.map(box => box.minX));
  const baseStrokes = strokes.filter((stroke, index) => {
    if (expIndices.includes(index)) return false;
    const box = getBoundingBox(stroke?.points || []);
    return box && box.centerX < expLeft;
  });

  if (baseStrokes.length === 0) return null;

  const recognition = await recognizeStrokes(baseStrokes);
  if (!recognition.success || !recognition.text) return null;

  return recognition.text;
}

function getRightmostExponentPattern(patterns, strokes) {
  const exponentPatterns = patterns.filter(pattern =>
    pattern.type === 'exponent' &&
    pattern.exponentIndices?.length > 0
  );

  if (exponentPatterns.length !== 1) {
    return null;
  }

  for (const pattern of exponentPatterns) {
    const expBoxes = pattern.exponentIndices
      .map(i => getBoundingBox(strokes[i]?.points || []))
      .filter(Boolean);
    if (expBoxes.length === 0) continue;

    const expCenterX = Math.max(...expBoxes.map(box => box.centerX));
    const otherBoxes = strokes
      .map((stroke, index) => pattern.exponentIndices.includes(index) ? null : getBoundingBox(stroke?.points || []))
      .filter(Boolean);
    if (otherBoxes.length === 0) continue;

    const rightmostOtherX = Math.max(...otherBoxes.map(box => box.centerX));
    if (expCenterX > rightmostOtherX) {
      return pattern;
    }
  }

  return null;
}

async function recognizeSqrtTerm(pattern, strokes) {
  const contentIndices = expandSqrtContentIndices(pattern, strokes);
  const contentStrokes = contentIndices.map(i => strokes[i]);
  const contentAnalysis = analyzeStrokes(contentStrokes);
  const contentScript = contentAnalysis.patterns.find(p => p.type === 'exponent');

  if (
    contentScript &&
    contentIndices.length === 2 &&
    contentScript.baseIndices?.length === 1 &&
    contentScript.exponentIndices?.length === 1
  ) {
    const baseIndices = contentScript.baseIndices.map(i => contentIndices[i]);
    const exponentIndices = contentScript.exponentIndices.map(i => contentIndices[i]);
    const baseRecog = await recognizeStrokes(baseIndices.map(i => strokes[i]));
    const exponentRecog = await recognizeStrokes(exponentIndices.map(i => strokes[i]));

    if (baseRecog.success && exponentRecog.success) {
      const exponentText = fixExponentRecognition(exponentRecog.text, exponentIndices.map(i => strokes[i]));
      return {
        text: `(sqrt(${baseRecog.text}))^(${exponentText})`,
        usedIndices: [pattern.symbolIndex, ...baseIndices, ...exponentIndices]
      };
    }
  }

  const contentRecog = await recognizeStrokes(contentStrokes);
  if (!contentRecog.success) {
    return null;
  }

  return {
    text: `sqrt(${contentRecog.text})`,
    usedIndices: [pattern.symbolIndex, ...contentIndices]
  };
}

function expandSqrtContentIndices(pattern, strokes) {
  const contentIndices = new Set(pattern.contentIndices || []);
  const sqrtBox = getBoundingBox(strokes[pattern.symbolIndex]?.points || []);

  if (!sqrtBox) {
    return [...contentIndices];
  }

  for (let i = 0; i < strokes.length; i++) {
    if (i === pattern.symbolIndex || contentIndices.has(i)) continue;

    const box = getBoundingBox(strokes[i]?.points || []);
    if (!box) continue;

    const insideRootSpan =
      box.centerX > sqrtBox.minX &&
      box.centerX < sqrtBox.maxX &&
      box.centerY > sqrtBox.minY;

    if (insideRootSpan) {
      contentIndices.add(i);
    }
  }

  return [...contentIndices].sort((a, b) => a - b);
}

function getLeadingDivideIndices(strokes) {
  if (!strokes || strokes.length < 2) return null;

  const strokeInfo = strokes.map((stroke, index) => ({
    index,
    points: stroke.points || [],
    bbox: getBoundingBox(stroke.points || [])
  })).filter(s => s.bbox);

  if (strokeInfo.length < 2) return null;

  const sorted = [...strokeInfo].sort((a, b) => a.bbox.centerX - b.bbox.centerX);
  const first = sorted.find(s => s.bbox.width >= 8 || s.bbox.height >= 8);
  if (!first) return null;

  const diagonal = isDiagonalLine(first);
  const aspectRatio = first.bbox.width / (first.bbox.height || 1);
  const steepSlash = aspectRatio > 0.25 && aspectRatio < 0.8 && first.bbox.width > 20 && first.bbox.height > 40;

  if (diagonal?.direction !== 'forwardslash' && !steepSlash) {
    return null;
  }

  const operandIndices = sorted
    .filter(s => s.index !== first.index && s.bbox.centerX > first.bbox.centerX)
    .map(s => s.index);

  if (operandIndices.length === 0) {
    return null;
  }

  return {
    operatorIndex: first.index,
    operandIndices
  };
}

async function recognizeOutsideSqrtExpression(outsideStrokes, outsideAnalysis) {
  const sqrtPatterns = outsideAnalysis.patterns
    .filter(p => p.type === 'sqrt')
    .sort((a, b) => {
      const aBox = getBoundingBox(outsideStrokes[a.symbolIndex]?.points || []);
      const bBox = getBoundingBox(outsideStrokes[b.symbolIndex]?.points || []);
      return (aBox?.centerX || 0) - (bBox?.centerX || 0);
    });

  if (sqrtPatterns.length === 0) {
    return '';
  }

  const firstSqrt = sqrtPatterns[0];
  const sqrtBox = getBoundingBox(outsideStrokes[firstSqrt.symbolIndex]?.points || []);
  const operators = detectOperatorSymbols(outsideAnalysis.strokeInfo || []);
  const operatorBefore = operators
    .filter(op => !sqrtBox || op.centerX < sqrtBox.minX)
    .sort((a, b) => b.centerX - a.centerX)[0];
  const sqrtTerm = await recognizeSqrtTerm(firstSqrt, outsideStrokes);

  if (!sqrtTerm) {
    return '';
  }

  return `${getOperatorSymbol(operatorBefore?.type)}${sqrtTerm.text}`;
}

async function recognizeSegmentedPatternText(patterns, strokes) {
  const parts = [];

  for (const pattern of patterns) {
    const opSymbol = getOperatorSymbol(pattern.operatorBefore);

    if (pattern.type === 'exponent') {
      const baseStrokes = pattern.baseIndices.map(i => strokes[i]);
      const expStrokes = pattern.exponentIndices.map(i => strokes[i]);
      const baseRecog = await recognizeStrokes(baseStrokes);
      const expRecog = await recognizeStrokes(expStrokes);

      if (baseRecog.success && expRecog.success) {
        let baseText = baseRecog.text;
        let usedBroadBase = false;
        if (isWeakExponentBaseText(baseText)) {
          const broadBase = await recognizeBroadExponentBase(strokes, pattern.exponentIndices);
          if (broadBase) {
            baseText = broadBase;
            usedBroadBase = true;
          }
        }
        const expText = fixExponentRecognition(expRecog.text, expStrokes);
        if (isImplausibleStructurePart(baseText) || isImplausibleStructurePart(expText)) {
          console.log('[Math Recognition] Rejecting implausible exponent segment:', baseText, expText);
          return null;
        }
        if (usedBroadBase) {
          parts.length = 0;
        }
        parts.push(`${opSymbol}(${baseText})^(${expText})`);
      }
    } else if (pattern.type === 'plain') {
      const plainStrokes = pattern.strokeIndices.map(i => strokes[i]);
      const plainRecog = await recognizeStrokes(plainStrokes);

      if (plainRecog.success) {
        parts.push(`${opSymbol}${plainRecog.text}`);
      }
    }
  }

  return parts.join('');
}

async function recognizeOutsideSqrtText(outsideStrokes, options = {}) {
  if (!outsideStrokes || outsideStrokes.length === 0) {
    return '';
  }

  const outsideAnalysis = analyzeStrokes(outsideStrokes);
  applyLearnedSegmentationHints(outsideStrokes, outsideAnalysis);
  console.log('[Math Recognition] Outside analysis patterns:', outsideAnalysis.patterns.length);

  if (options.preferTrailingOperator) {
    const operators = detectOperatorSymbols(outsideAnalysis.strokeInfo || []);
    const trailingOperator = operators
      .filter(op => op.indices?.length > 0)
      .sort((a, b) => b.centerX - a.centerX)[0];

    if (trailingOperator) {
      const operandStrokes = outsideStrokes.filter((_, index) => !trailingOperator.indices.includes(index));
      const operandAnalysis = analyzeStrokes(operandStrokes);
      applyLearnedSegmentationHints(operandStrokes, operandAnalysis);
      const operandSegmentedPatterns = operandAnalysis.patterns.filter(
        p => p.type === 'exponent' || p.type === 'plain'
      );
      const operandSegmentedText = await recognizeSegmentedPatternText(operandSegmentedPatterns, operandStrokes);
      if (operandSegmentedText) {
        return `${operandSegmentedText}${getOperatorSymbol(trailingOperator.type)}`;
      }

      const operandRecog = await recognizeStrokes(operandStrokes);
      if (operandRecog.success && operandRecog.text) {
        return `${operandRecog.text}${getOperatorSymbol(trailingOperator.type)}`;
      }
    }
  }

  const leadingDivide = getLeadingDivideIndices(outsideStrokes);
  if (leadingDivide) {
    console.log('[Math Recognition] Leading divide near sqrt detected');
    const operandRecog = await recognizeStrokes(leadingDivide.operandIndices.map(i => outsideStrokes[i]));
    if (operandRecog.success && operandRecog.text) {
      return `/${operandRecog.text}`;
    }
  }

  const nestedSqrtText = await recognizeOutsideSqrtExpression(outsideStrokes, outsideAnalysis);
  if (nestedSqrtText) {
    return nestedSqrtText;
  }

  const segmentedPatterns = outsideAnalysis.patterns.filter(
    p => p.type === 'exponent' || p.type === 'plain'
  );
  const segmentedText = await recognizeSegmentedPatternText(segmentedPatterns, outsideStrokes);
  if (segmentedText) {
    console.log('[Math Recognition] Outside segments:', segmentedText);
    return segmentedText;
  }

  console.log('[Math Recognition] Fallback: recognizing all outside strokes');
  const outsideRecog = await recognizeStrokes(outsideStrokes);
  if (!outsideRecog.success || !outsideRecog.text) {
    return '';
  }

  return /^[._\s]+$/.test(outsideRecog.text) ? '' : outsideRecog.text;
}

function splitOutsideStrokesAroundSqrt(outsideIndices, strokes, pattern) {
  const sqrtBox = getBoundingBox(strokes[pattern.symbolIndex]?.points || []);
  const beforeStrokes = [];
  const afterStrokes = [];

  for (const index of outsideIndices) {
    const stroke = strokes[index];
    const box = getBoundingBox(stroke?.points || []);

    if (sqrtBox && box && box.centerX < sqrtBox.minX) {
      beforeStrokes.push(stroke);
    } else {
      afterStrokes.push(stroke);
    }
  }

  return { beforeStrokes, afterStrokes };
}

/**
 * The strokes whose centre falls inside a region, used to read one row of a
 * column on its own. Centre rather than full containment, so a descender or a
 * slightly overhanging digit still counts as part of its row.
 */
function strokesWithin(strokes, region) {
  if (!region || !Number.isFinite(region.x) || !Number.isFinite(region.width)) return [];

  const right = region.x + region.width;
  const bottom = region.y + region.height;

  return strokes.filter((stroke) => {
    const points = stroke && Array.isArray(stroke.points) ? stroke.points : [];
    if (points.length === 0) return false;

    let sumX = 0;
    let sumY = 0;
    for (const point of points) {
      sumX += point.x;
      sumY += point.y;
    }

    const centreX = sumX / points.length;
    const centreY = sumY / points.length;

    return centreX >= region.x && centreX <= right && centreY >= region.y && centreY <= bottom;
  });
}

/**
 * POST /api/math/recognize
 * Recognize handwritten math and evaluate it
 */
router.post('/recognize', async (req, res) => {
  console.log('[Math Recognition] Request received');
  try {
    const { strokes, imageDataUrl, answerImageDataUrl, answerRegion, operandRowImages } = req.body;

    // What the client made of the layout. Without this a column that was never
    // detected looks identical in the log to one the server ignored - both are
    // simply an absence - and the difference is the whole diagnosis.
    console.log(
      '[Math Recognition] Layout from client:',
      JSON.stringify({
        wholeImage: Boolean(imageDataUrl),
        answerRow: Boolean(answerImageDataUrl),
        operandRows: Array.isArray(operandRowImages) ? operandRowImages.length : 0
      })
    );
    console.log('[Math Recognition] Strokes count:', strokes?.length || 0);
    
    if (!strokes || !Array.isArray(strokes) || strokes.length === 0) {
      console.log('[Math Recognition] No strokes provided');
      return res.status(400).json({
        success: false,
        error: 'No strokes provided'
      });
    }
    
    // Phase 2: Analyze strokes for spatial patterns
    console.log('[Math Recognition] Analyzing stroke patterns...');
    const analysis = analyzeStrokes(strokes);
    console.log('[Math Recognition] Patterns found:', analysis.patterns.length);

    // Phase 2.1: Merge learned segmentation hints with spatial analysis.
    applyLearnedSegmentationHints(strokes, analysis);
    
    // Phase 2.5: Get structure hints from learned patterns
    let structureHints = null;
    if (structureLearning.hasLearnedStructures()) {
      structureHints = structureLearning.getStructureHints(strokes);
      console.log('[Math Recognition] Structure hints:', JSON.stringify({
        hasSqrt: structureHints.hasSqrt,
        hasExponent: structureHints.hasExponent,
        structureCount: structureHints.structures.length
      }));
      
      // If we detected structures from learning that weren't in spatial analysis, add them
      for (const struct of structureHints.structures) {
        if (struct.learnedMatch) {
          const existingPattern = analysis.patterns.find(p => p.type === struct.type);
          if (!existingPattern) {
            console.log(`[Math Recognition] Adding learned structure: ${struct.type}`);
            analysis.patterns.push(struct);
          } else {
            // Boost confidence of existing pattern
            existingPattern.confidence = Math.max(existingPattern.confidence || 0.5, struct.confidence);
            existingPattern.learnedMatch = true;
          }
        }
      }
    }
    
    let recognizedText = '';
    let alternatives = [];
    let preferredWholeRecognition = false;
    let recognizer = 'math-pipeline';
    let layout = 'inline';
    let workingRead = '';

    // The maths-specific image model reads two-dimensional notation far better
    // than the stroke layers below, which measured worse than raw Windows Ink
    // on our own samples. When it answers, take its reading and skip the
    // structure parsing entirely rather than letting those layers rewrite it.
    //
    // Windows Ink still runs, but only to populate `alternatives`: the image
    // model returns a single reading, and the confirmation panel needs a list
    // of candidates to offer as one-tap corrections.
    // Working set out in a column is three rows of digits with a rule across
    // them, which is indistinguishable from stacked fraction bars to a model
    // trained on inline notation: 12 over 27 over 39 reads back as 12/27/39 and
    // evaluates to 0.0113. The client detects the layout from the stroke
    // geometry and sends the answer row cropped out on its own, so the rule is
    // no longer in the picture and the answer can be read for what it is.
    if (answerImageDataUrl) {
      const answerRead = await unimumer.recognizeImage(answerImageDataUrl, { mixedNumbers: true });
      if (answerRead && answerRead.text) {
        console.log('[Math Recognition] Column answer row read:', answerRead.text);
        // Repaired on the same terms as the operand rows: an answer of 1½ is
        // misread as a power exactly as an operand is, and this is a column, so
        // the mixed number is the reading that was meant.
        recognizedText = repairMixedNumbers(answerRead.text);
        recognizer = 'unimumer';
        layout = 'column';

        // The rows above the rule are the student's working. Kept for display
        // and telemetry, but deliberately not graded: they are how the answer
        // was reached, not the answer.
        const wholeRead = imageDataUrl ? await unimumer.recognizeImage(imageDataUrl) : null;
        if (wholeRead && wholeRead.text) workingRead = wholeRead.text;

        // Alternatives have to come from the answer row alone. Read over the
        // whole surface they would describe the working, and offering the
        // student "12 27 93" as a correction for an answer of 39 is noise.
        const answerStrokes = strokesWithin(strokes, answerRegion);
        if (answerStrokes.length > 0) {
          try {
            const inkRecognition = await recognizeStrokes(answerStrokes);
            if (inkRecognition.success) {
              alternatives = [inkRecognition.text, ...(inkRecognition.alternatives || [])].filter(
                (candidate) => candidate && candidate !== recognizedText
              );
            }
          } catch (error) {
            console.warn('[Math Recognition] Column alternatives unavailable:', error.message);
          }
        }
      }
    }

    // A column with nothing under the rule is a sum still to be done. Read
    // whole it is a stack of rows with a bar through it, which is a fraction:
    // 1½ over 1½ came back as one half divided by one half and evaluated to 1.
    // Each row is read separately instead and the readings joined back into the
    // expression the column stands for.
    if (!recognizedText && Array.isArray(operandRowImages) && operandRowImages.length >= 2) {
      writeColumnRowDebug(operandRowImages);

      const rows = [];
      for (const rowImage of operandRowImages) {
        // One row of a column is a line of written arithmetic, so `3 1 / 2` is
        // three and a half. Read inline the same digits would be thirty-one
        // halves, which is what the row crops came back as before this.
        const rowRead = await unimumer.recognizeImage(rowImage, { mixedNumbers: true });
        rows.push(rowRead && rowRead.text ? rowRead.text.trim() : '');
        if (rowRead) console.log('[Math Recognition] Column row raw:', rowRead.raw);
      }
      console.log('[Math Recognition] Column operand rows read:', JSON.stringify(rows));

      const joined = joinColumnRows(rows);
      if (joined) {
        recognizedText = joined;
        recognizer = 'unimumer';
        layout = 'column';
        workingRead = rows.join(' ; ');
        console.log('[Math Recognition] Column joined to:', recognizedText);
      } else {
        console.log('[Math Recognition] Column rows carry no operator; not guessing one');

        // Refusing has to end the request. Falling through to the whole-image
        // read puts back exactly the misreading this path exists to prevent -
        // 3½ over 1½ returned as a fraction worth 2.33 - and a guess that
        // overwrites a refusal is worse than never refusing at all, because it
        // is indistinguishable from having understood.
        const readRows = rows.filter(Boolean);
        return res.json({
          success: false,
          recognized: readRows.join(' ; '),
          recognizer: 'unimumer',
          layout: 'column',
          working: readRows.join(' ; '),
          expression: readRows.join(' ; '),
          alternatives: [],
          error: readRows.length
            ? `I can read ${readRows.join(' and ')}, but there is no sign between the rows, ` +
              'so I cannot tell whether to add or subtract. Write the operation to the left of a row.'
            : 'I could not read the rows of that column.',
          patternsDetected: analysis.patterns.length
        });
      }
    }

    if (!recognizedText && imageDataUrl) {
      const imageRead = await unimumer.recognizeImage(imageDataUrl);
      if (imageRead) {
        console.log('[Math Recognition] Uni-MuMER read:', imageRead.text, '<-', imageRead.raw);
        recognizedText = imageRead.text;
        recognizer = 'unimumer';

        try {
          const inkRecognition = await recognizeStrokes(strokes);
          if (inkRecognition.success) {
            alternatives = [inkRecognition.text, ...(inkRecognition.alternatives || [])].filter(
              (candidate) => candidate && candidate !== recognizedText
            );
          }
        } catch (error) {
          console.warn('[Math Recognition] Ink alternatives unavailable:', error.message);
        }
      }
    }

    if (!recognizedText && shouldTryWholeRecognitionFirst(analysis)) {
      console.log('[Math Recognition] Trying whole-expression recognition before structure parsing');
      const wholeRecognition = await recognizeStrokes(strokes);

      if (wholeRecognition.success && wholeRecognition.text) {
        const wholeEvaluation = evaluateExpression(wholeRecognition.text);

        if (isPlainArithmeticRecognition(wholeRecognition.text, wholeEvaluation)) {
          console.log('[Math Recognition] Whole-expression arithmetic preferred:', wholeRecognition.text);
          recognizedText = wholeRecognition.text;
          alternatives = wholeRecognition.alternatives || [];
          preferredWholeRecognition = true;
        }
      }
    }
    
    // Check for special patterns
    if (analysis.patterns.length > 0 && !recognizedText) {
      console.log('[Math Recognition] Processing detected patterns:', JSON.stringify(analysis.patterns));
      
      // Check if we have segmented patterns (e.g., 10 - 2³ or 3² + 3²)
      const hasSqrtPattern = analysis.patterns.some(p => p.type === 'sqrt');
      const rightmostExponent = !hasSqrtPattern
        ? getRightmostExponentPattern(analysis.patterns, strokes)
        : null;

      if (rightmostExponent) {
        const broadBase = await recognizeBroadExponentBase(strokes, rightmostExponent.exponentIndices);
        const expStrokes = rightmostExponent.exponentIndices.map(i => strokes[i]);
        const expRecog = await recognizeStrokes(expStrokes);

        if (broadBase && expRecog.success && expRecog.text) {
          const expText = fixExponentRecognition(expRecog.text, expStrokes);
          if (isImplausibleStructurePart(broadBase) || isImplausibleStructurePart(expText)) {
            console.log('[Math Recognition] Rejecting implausible rightmost exponent:', broadBase, expText);
          } else {
            recognizedText = `(${broadBase})^(${expText})`;
            console.log('[Math Recognition] Rightmost expression exponent detected:', recognizedText);
          }
        }
      }
      const segmentedPatterns = hasSqrtPattern
        ? []
        : analysis.patterns.filter(p => p.type === 'exponent' || p.type === 'plain');
      
      if (!recognizedText && (segmentedPatterns.length > 1 || (segmentedPatterns.length === 1 && segmentedPatterns[0].operatorBefore))) {
        // Multiple segments or segment with operator - process each and combine
        console.log('[Math Recognition] Processing segmented patterns:', segmentedPatterns.length);
        
        const parts = [];
        // One fabricated segment poisons the whole join, so abandon the
        // segmented reading entirely rather than emitting something like
        // "12-4(2)^(-)".
        let segmentsUsable = true;
        for (const pattern of segmentedPatterns) {
          const opSymbol = pattern.operatorBefore === 'plus' ? '+' : 
                          pattern.operatorBefore === 'minus' ? '-' :
                          pattern.operatorBefore === 'times' ? '*' :
                          pattern.operatorBefore === 'divide' ? '/' : '';
          
          if (pattern.type === 'exponent') {
            const baseIndices = pattern.baseIndices || [];
            const expIndices = pattern.exponentIndices || [];
            
            const baseStrokes = baseIndices.map(i => strokes[i]);
            const expStrokes = expIndices.map(i => strokes[i]);
            
            const baseRecog = await recognizeStrokes(baseStrokes);
            const expRecog = await recognizeStrokes(expStrokes);
            
            if (baseRecog.success && expRecog.success) {
              const expText = fixExponentRecognition(expRecog.text, expStrokes);
              if (isImplausibleStructurePart(baseRecog.text) || isImplausibleStructurePart(expText)) {
                console.log('[Math Recognition] Rejecting implausible segment:', baseRecog.text, expText);
                segmentsUsable = false;
                break;
              }
              parts.push(`${opSymbol}(${baseRecog.text})^(${expText})`);
            }
          } else if (pattern.type === 'plain') {
            // Plain segment (no exponent)
            const plainStrokes = pattern.strokeIndices.map(i => strokes[i]);
            const plainRecog = await recognizeStrokes(plainStrokes);
            
            if (plainRecog.success) {
              parts.push(`${opSymbol}${plainRecog.text}`);
            }
          }
        }
        
        if (segmentsUsable && parts.length > 0) {
          recognizedText = parts.join('');
          console.log('[Math Recognition] Combined segments:', recognizedText);
        }
      }
      
      // Process patterns one by one (for single patterns or non-exponent patterns)
      for (const pattern of analysis.patterns) {
        if (recognizedText) break; // Already found a valid pattern
        
        if (pattern.type === 'fraction') {
          // Recognize numerator and denominator separately
          const numStrokes = pattern.numeratorIndices.map(i => strokes[i]);
          const denStrokes = pattern.denominatorIndices.map(i => strokes[i]);
          
          const numRecog = await recognizeStrokes(numStrokes);
          const denRecog = await recognizeStrokes(denStrokes);
          
          if (numRecog.success && denRecog.success) {
            if (isImplausibleStructurePart(numRecog.text) || isImplausibleStructurePart(denRecog.text)) {
              console.log('[Math Recognition] Rejecting implausible fraction:', numRecog.text, denRecog.text);
            } else {
              recognizedText = `(${numRecog.text})/(${denRecog.text})`;
              console.log('[Math Recognition] Fraction detected:', recognizedText);
            }
          }
        } else if (pattern.type === 'sqrt') {
          // For sqrt, only recognize the strokes that are INSIDE the sqrt symbol
          // Any strokes outside (like + 3²) are handled separately
          const sqrtTerm = await recognizeSqrtTerm(pattern, strokes);
          console.log('[Math Recognition] Sqrt term recognition:', JSON.stringify(sqrtTerm));
          
          if (sqrtTerm) {
            // Check if there are strokes OUTSIDE the sqrt that need to be recognized
            const usedIndices = new Set(sqrtTerm.usedIndices);
            const outsideIndices = [];
            for (let i = 0; i < strokes.length; i++) {
              if (!usedIndices.has(i)) {
                outsideIndices.push(i);
              }
            }
            
            if (outsideIndices.length > 0) {
              const { beforeStrokes, afterStrokes } = splitOutsideStrokesAroundSqrt(outsideIndices, strokes, pattern);
              const beforeText = await recognizeOutsideSqrtText(beforeStrokes, { preferTrailingOperator: true });
              const afterText = await recognizeOutsideSqrtText(afterStrokes);

              if (beforeText || afterText) {
                recognizedText = `${beforeText}${sqrtTerm.text}${afterText}`;
                console.log('[Math Recognition] Square root with outside:', recognizedText);
              } else {
                recognizedText = sqrtTerm.text;
              }
            } else {
              recognizedText = sqrtTerm.text;
            }
            console.log('[Math Recognition] Final sqrt expression:', recognizedText);
          }
        } else if (pattern.type === 'exponent') {
          // Recognize base and exponent separately
          // Handle both old format (single index) and new format (arrays)
          const baseIndices = pattern.baseIndices || [pattern.baseIndex];
          const expIndices = pattern.exponentIndices || [pattern.exponentIndex];
          
          const baseStrokes = baseIndices.map(i => strokes[i]);
          const expStrokes = expIndices.map(i => strokes[i]);
          
          console.log('[Math Recognition] Recognizing base strokes:', baseIndices.length);
          console.log('[Math Recognition] Recognizing exponent strokes:', expIndices.length);
          
          const baseRecog = await recognizeStrokes(baseStrokes);
          const expRecog = await recognizeStrokes(expStrokes);
          
          if (baseRecog.success && expRecog.success) {
            let baseText = baseRecog.text;
            let expText = fixExponentRecognition(expRecog.text, expStrokes);

            if (isWeakExponentBaseText(baseText)) {
              const broadBase = await recognizeBroadExponentBase(strokes, expIndices);
              if (broadBase) {
                baseText = broadBase;
              }
            }
            
            // Check if the "exponent" is actually a caret symbol (^)
            if (expText === '^' || expText === 'A' || expText === '/\\') {
              console.log('[Math Recognition] Caret detected, looking for actual exponent...');
              
              // Find strokes that haven't been used yet
              const usedIndices = new Set([...baseIndices, ...expIndices]);
              
              // Look for unused strokes
              for (let k = 0; k < strokes.length; k++) {
                if (usedIndices.has(k)) continue;
                
                const actualExpRecog = await recognizeStrokes([strokes[k]]);
                if (actualExpRecog.success && actualExpRecog.text) {
                  expText = actualExpRecog.text;
                  console.log('[Math Recognition] Found actual exponent:', expText);
                  break;
                }
              }
            }
            
            if (isImplausibleStructurePart(baseText) || isImplausibleStructurePart(expText)) {
              // Leaving recognizedText empty falls through to the
              // whole-expression read below, which is the better answer here.
              console.log('[Math Recognition] Rejecting implausible exponent:', baseText, expText);
            } else {
              recognizedText = `(${baseText})^(${expText})`;
              console.log('[Math Recognition] Exponent detected:', recognizedText);
            }
          }
        } else if (pattern.type === 'subscript') {
          // Recognize base and subscript separately
          const baseIndices = pattern.baseIndices || [];
          const subIndices = pattern.subscriptIndices || [];
          
          const baseStrokes = baseIndices.map(i => strokes[i]);
          const subStrokes = subIndices.map(i => strokes[i]);
          
          console.log('[Math Recognition] Recognizing base strokes:', baseIndices.length);
          console.log('[Math Recognition] Recognizing subscript strokes:', subIndices.length);
          
          const baseRecog = await recognizeStrokes(baseStrokes);
          const subRecog = await recognizeStrokes(subStrokes);
          
          if (baseRecog.success && subRecog.success) {
            // Format as base_subscript (e.g., x_2)
            // For pure math evaluation, subscripts are often just concatenated
            // But for display, we use underscore notation
            if (isImplausibleStructurePart(baseRecog.text) || isImplausibleStructurePart(subRecog.text)) {
              console.log('[Math Recognition] Rejecting implausible subscript:', baseRecog.text, subRecog.text);
            } else {
              recognizedText = `${baseRecog.text}_${subRecog.text}`;
              console.log('[Math Recognition] Subscript detected:', recognizedText);
            }
            
            // Note: The evaluator may not handle subscripts directly
            // For variables like x₁, x₂, treat as variable names
            // For numeric subscripts on numbers, this is less common in basic math
          }
        }
      }
    }
    
    // If no patterns detected or pattern processing failed, use Windows Ink on all strokes
    if (!recognizedText) {
      console.log('[Math Recognition] No patterns, using Windows Ink...');
      const recognition = await recognizeStrokes(strokes);
      
      if (!recognition.success) {
        console.log('[Math Recognition] Recognition failed');
        return res.json({
          success: false,
          error: recognition.error || 'Recognition failed'
        });
      }
      
      recognizedText = recognition.text;
      alternatives = recognition.alternatives || [];
    }
    
    console.log('[Math Recognition] Final recognized text:', recognizedText);
    
    // Check for learned patterns from user feedback
    // NOTE: We now use STRUCTURE learning (sqrt patterns, etc.) to boost detection
    // NOT whole-expression matching which was causing wrong matches
    let usedLearning = false;
    let originalRecognized = recognizedText;
    let learningSource = null;
    
    // Whole-expression matching is now DISABLED by default
    // It was matching "√49" to "sqrt(25)+3^2" incorrectly
    // Structure learning handles individual pattern recognition
    // Only enable for EXACT matches (very high similarity + same stroke count)
    const ENABLE_WHOLE_EXPRESSION_MATCHING = false;
    
    if (ENABLE_WHOLE_EXPRESSION_MATCHING && symbolLearning.hasEnoughData()) {
      console.log('[Math Recognition] Checking learned symbols...');
      const symbolMatch = symbolLearning.findBestSymbolMatch(strokes, {
        maxDistance: 0.5,  // Much stricter - nearly identical only
        minSimilarity: 0.95,  // 95% similar required
        minCount: 2  // Need to have seen it at least twice
      });
      
      // Also require same stroke count for whole-expression matching
      if (symbolMatch && symbolMatch.confidence > 0.9 && symbolMatch.strokeCount === strokes.length) {
        console.log(`[Math Recognition] Found learned symbol: "${symbolMatch.label}" (confidence: ${symbolMatch.confidence.toFixed(3)})`);
        recognizedText = symbolMatch.label;
        usedLearning = true;
        learningSource = 'symbol';
      }
    }
    
    // Parse and evaluate the expression
    console.log('[Math Recognition] Evaluating expression...');
    let evaluation = evaluateExpression(recognizedText);
    
    // If evaluation fails, try with OCR fixes (Z->2, O->0, etc.)
    // This allows variables like "z" to work, but also handles misrecognitions
    if (!evaluation.success) {
      const fixedText = fixMathRecognition(recognizedText);
      if (fixedText !== recognizedText) {
        console.log('[Math Recognition] Trying with OCR fixes:', fixedText);
        const fixedEvaluation = evaluateExpression(fixedText);
        if (fixedEvaluation.success) {
          evaluation = fixedEvaluation;
          recognizedText = fixedText; // Update for response
          console.log('[Math Recognition] OCR fix worked!');
        }
      }
    }

    // If the evaluator produced a symbolic expression because a likely digit
    // was read as a variable, try a numeric correction before treating it as
    // a valid calculator result.
    if (evaluation.success && evaluation.isSymbolic) {
      const correction = trySymbolicDigitCorrection(recognizedText, evaluation);
      if (correction) {
        recognizedText = correction.recognizedText;
        evaluation = correction.evaluation;
      }
    }
    
    // If still failing, try alternatives from Windows Ink
    // This helps when the primary recognition is incomplete (e.g., "(3+4)*" instead of "(3+4)*2")
    //
    // Skipped for image-model reads. Plenty of correct maths does not evaluate
    // to a number - an integral or a limit is a valid reading with no result -
    // and swapping in a stroke-recognizer guess there would replace a correct
    // reading with a worse one. The alternatives still reach the UI as
    // suggested corrections; they just no longer override silently.
    if (!evaluation.success && alternatives && alternatives.length > 0 && recognizer !== 'unimumer') {
      console.log('[Math Recognition] Primary failed, trying alternatives:', alternatives);
      
      for (const alt of alternatives) {
        // Try the alternative directly
        let altEval = evaluateExpression(alt);
        
        if (altEval.success) {
          evaluation = altEval;
          recognizedText = alt;
          console.log('[Math Recognition] Alternative worked:', alt);
          break;
        }
        
        // Also try with OCR fixes on the alternative
        const fixedAlt = fixMathRecognition(alt);
        if (fixedAlt !== alt) {
          altEval = evaluateExpression(fixedAlt);
          if (altEval.success) {
            evaluation = altEval;
            recognizedText = fixedAlt;
            console.log('[Math Recognition] Alternative with OCR fix worked:', fixedAlt);
            break;
          }
        }
      }
    }
    
    console.log('[Math Recognition] Evaluation result:', JSON.stringify(evaluation));
    
    // Check if any pattern was enhanced by learning. The spatial analysis runs
    // for every request, but its patterns only shaped the answer when the
    // structure layers actually produced it.
    const usedPipelineLayers = recognizer === 'math-pipeline' && !preferredWholeRecognition;
    const learnedPatterns = usedPipelineLayers
      ? analysis.patterns.filter(p => p.source === 'learned_segmentation' || p.learnedMatch)
      : [];
    if (learnedPatterns.length > 0) {
      usedLearning = true;
      if (learnedPatterns.some(p => p.source === 'learned_segmentation')) {
        learningSource = 'segmentation';
      } else if (learnedPatterns.some(p => p.learnedMatch)) {
        learningSource = 'structure';
      }
    }
    
    // Calculate overall confidence from patterns
    let learningConfidence = undefined;
    if (learnedPatterns.length > 0) {
      const confidences = learnedPatterns.map(p => p.confidence || 0.5);
      learningConfidence = confidences.reduce((a, b) => a + b, 0) / confidences.length;
    }
    
    const response = {
      success: evaluation.success,
      recognized: recognizedText,
      alternatives,
      recognizer,
      layout,
      working: workingRead || undefined,
      expression: evaluation.expression,
      latex: evaluation.latex,
      result: evaluation.result,
      isSymbolic: evaluation.isSymbolic || false,
      variables: evaluation.variables,
      missingVariables: evaluation.missingVariables,
      message: evaluation.message,
      error: evaluation.error,
      patternsDetected: analysis.patterns.length,
      learning: {
        usedLearning: usedLearning,
        learningSource: learningSource,
        confidence: learningConfidence,
        structureHints: structureHints && usedPipelineLayers ? structureHints.structures.map(s => ({
          type: s.type,
          confidence: s.confidence
        })) : []
      },
      neural: neuralModel.getNeuralCandidate(strokes),
      // Keep flat fields for backward compatibility
      usedLearning: usedLearning,
      learningSource: learningSource,
      originalRecognized: usedLearning ? originalRecognized : undefined
    };
    console.log('[Math Recognition] Sending response:', JSON.stringify(response));
    res.json(response);
    
  } catch (error) {
    console.error('[Math Recognition] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/math/evaluate
 * Evaluate a text expression directly (no recognition needed)
 * Useful for testing the parser
 */
router.post('/evaluate', (req, res) => {
  try {
    const { expression } = req.body;
    
    if (!expression) {
      return res.status(400).json({
        success: false,
        error: 'No expression provided'
      });
    }
    
    const result = evaluateExpression(expression);
    res.json(result);
    
  } catch (error) {
    console.error('[Math Evaluation] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Save a user correction for training data
 * POST /api/math/corrections
 */
router.post('/corrections', (req, res) => {
  try {
    const {
      original,
      corrected,
      strokes,
      result,
      recognized,
      rawRecognized,
      interpretedExpression,
      metadata,
      labelSource,
      provenance
    } = req.body;

    if (!original || !corrected) {
      return res.status(400).json({
        success: false,
        error: 'Original and corrected expressions are required'
      });
    }

    const isAgreement = correctionStorage.AGREEMENT_SOURCES.has(labelSource);

    // A sample where the label matches the reading is only worthless if nobody
    // vouched for it. When a student confirmed the reading, or it agreed with
    // the answer key, the two being identical is the whole point: it is a
    // stroke sequence with a label known to be right, and discarding it threw
    // away every sample the recognizer handled correctly.
    if (original === corrected && !isAgreement) {
      return res.json({
        success: true,
        message: 'No correction needed - expressions are identical',
        saved: false
      });
    }
    
    const { analyzeStrokes } = require('../services/strokeAnalyzer');
    const hasStrokeData = Array.isArray(strokes) && strokes.length > 0;
    const analysis = hasStrokeData ? analyzeStrokes(strokes) : { patterns: [], strokeInfo: [] };
    const strokeAnalysis = {
      strokeCount: hasStrokeData ? strokes.length : 0,
      patterns: (analysis.patterns || []).map(pattern => ({
        type: pattern.type,
        confidence: pattern.confidence,
        strokeIndices: pattern.strokeIndices,
        baseIndices: pattern.baseIndices,
        exponentIndices: pattern.exponentIndices,
        subscriptIndices: pattern.subscriptIndices,
        numeratorIndices: pattern.numeratorIndices,
        denominatorIndices: pattern.denominatorIndices,
        contentIndices: pattern.contentIndices,
        operatorBefore: pattern.operatorBefore,
        source: pattern.source
      })),
      strokes: (analysis.strokeInfo || []).map(info => ({
        index: info.index,
        bbox: info.bbox,
        isHorizontal: info.isHorizontal,
        isSquareRoot: info.isSquareRoot,
        operator: info.operator
      }))
    };

    const savedCorrection = correctionStorage.saveCorrection({
      original,
      corrected,
      strokes,
      result,
      rawRecognized: rawRecognized || recognized,
      interpretedExpression,
      metadata,
      strokeAnalysis,
      labelSource,
      provenance
    });

    // The learners take a stroke sequence and the label it should produce, so a
    // verified-correct reading teaches them just as well as a fixed one.
    const learningResult = hasStrokeData
      ? symbolLearning.learnFromCorrection(strokes, corrected)
      : { success: false, error: 'No stroke data' };
    console.log('[Correction Storage] Symbol learning result:', learningResult);
    
    // Learn STRUCTURES from this correction (sqrt patterns, exponent arrangements)
    // This requires spatial analysis of the strokes
    const structureResult = hasStrokeData
      ? structureLearning.learnFromCorrection(strokes, corrected, analysis)
      : { success: false, error: 'No stroke data' };
    console.log('[Correction Storage] Structure learning result:', structureResult);
    
    // Learn SEGMENTATION from this correction (how to group strokes)
    // This is key for learning that small elevated strokes are exponents
    const segmentationResult = hasStrokeData
      ? segmentationLearning.learnFromCorrection(strokes, corrected)
      : { success: false, error: 'No stroke data' };
    console.log('[Correction Storage] Segmentation learning result:', segmentationResult);
    
    // Invalidate the matcher cache so it picks up the new correction
    correctionMatcher.invalidateCache();
    
    res.json({
      success: true,
      saved: true,
      correction: savedCorrection,
      learning: {
        symbol: learningResult,
        structure: structureResult,
        segmentation: segmentationResult
      }
    });
    
  } catch (error) {
    console.error('[Correction Storage] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get all corrections (for review/export)
 * GET /api/math/corrections
 */
router.get('/corrections', (req, res) => {
  try {
    const corrections = correctionStorage.getAllCorrections();
    res.json({
      success: true,
      count: corrections.length,
      corrections
    });
  } catch (error) {
    console.error('[Correction Storage] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get correction statistics
 * GET /api/math/corrections/stats
 */
router.get('/corrections/stats', (req, res) => {
  try {
    const stats = correctionStorage.getStats();
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('[Correction Storage] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Delete a specific correction
 * DELETE /api/math/corrections/:id
 */
router.delete('/corrections/:id', (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'Correction ID is required'
      });
    }
    
    const deleted = correctionStorage.deleteCorrection(id);
    
    if (deleted) {
      // Invalidate matcher cache after deletion
      correctionMatcher.invalidateCache();
      
      res.json({
        success: true,
        message: 'Correction deleted successfully'
      });
    } else {
      res.status(404).json({
        success: false,
        error: 'Correction not found'
      });
    }
  } catch (error) {
    console.error('[Correction Storage] Delete error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Record a recognition attempt for effectiveness tracking
 * POST /api/math/learning/attempts
 */
router.post('/learning/attempts', (req, res) => {
  try {
    const attempt = recognitionMetrics.recordAttempt(req.body || {});

    res.json({
      success: true,
      attempt
    });
  } catch (error) {
    console.error('[Recognition Metrics] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get learning/matcher statistics
 * GET /api/math/learning/stats
 */
router.get('/learning/stats', (req, res) => {
  try {
    const matcherStats = correctionMatcher.getMatcherStats();
    const symbolStats = symbolLearning.getStats();
    const structureStats = structureLearning.getStats();
    const segmentationStats = segmentationLearning.getStats();
    const correctionStats = correctionStorage.getStats();
    const effectivenessStats = recognitionMetrics.getStats();
    const neuralStats = neuralTrainingDataset.getStats();
    
    res.json({
      success: true,
      learning: {
        enabled: symbolLearning.hasEnoughData() || structureLearning.hasLearnedStructures() || segmentationLearning.hasLearnedPatterns(),
        symbolLearning: {
          totalSymbols: symbolStats.totalSymbols,
          uniqueLabels: symbolStats.uniqueLabels,
          labelCounts: symbolStats.labelCounts
        },
        structureLearning: {
          totalPatterns: structureStats.totalPatterns,
          byType: structureStats.byType
        },
        segmentationLearning: {
          totalCorrections: segmentationStats.totalCorrections,
          exponentPatterns: segmentationStats.exponentPatterns,
          groupedPatterns: segmentationStats.groupedPatterns,
          separatedPatterns: segmentationStats.separatedPatterns,
          lastUpdated: segmentationStats.lastUpdated
        },
        expressionLearning: {
          totalExamples: matcherStats.totalCorrections,
          uniqueExpressions: matcherStats.uniqueExpressions,
          expressionCounts: matcherStats.expressionCounts
        },
        corrections: {
          total: correctionStats.total,
          v2Corrections: correctionStats.v2Corrections,
          created: correctionStats.created,
          lastUpdated: correctionStats.lastUpdated
        },
        effectiveness: effectivenessStats,
        neural: neuralStats
      }
    });
  } catch (error) {
    console.error('[Learning Stats] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
