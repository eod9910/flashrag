/**
 * Math Recognition Routes
 * Uses Windows Ink for recognition + local evaluation
 * Phase 2: Spatial pattern detection for fractions, sqrt, exponents
 */
const express = require('express');
const router = express.Router();
const { recognizeStrokes } = require('../services/inkRecognitionService');
const { evaluateExpression } = require('../services/mathEvaluatorService');
const { analyzeStrokes, detectOperatorSymbols, isVerticalLine, getBoundingBox } = require('../services/strokeAnalyzer');
const correctionStorage = require('../services/correctionStorageService');
const correctionMatcher = require('../services/correctionMatcher');
const symbolLearning = require('../services/symbolLearningService');
const structureLearning = require('../services/structureLearningService');
const segmentationLearning = require('../services/segmentationLearningService');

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
 * POST /api/math/recognize
 * Recognize handwritten math and evaluate it
 */
router.post('/recognize', async (req, res) => {
  console.log('[Math Recognition] Request received');
  try {
    const { strokes } = req.body;
    console.log('[Math Recognition] Strokes count:', strokes?.length || 0);
    
    if (!strokes || !Array.isArray(strokes) || strokes.length === 0) {
      console.log('[Math Recognition] No strokes provided');
      return res.status(400).json({
        success: false,
        error: 'No strokes provided'
      });
    }
    
    // Phase 1.5: Check learned segmentation patterns
    // This helps identify exponents BEFORE spatial analysis
    let segmentationHints = null;
    if (segmentationLearning.hasLearnedPatterns()) {
      console.log('[Math Recognition] Checking learned segmentation...');
      segmentationHints = segmentationLearning.suggestSegmentation(strokes);
      console.log('[Math Recognition] Segmentation hints:', JSON.stringify(segmentationHints.segments.filter(s => s.type === 'exponent')));
    }
    
    // Phase 2: Analyze strokes for spatial patterns
    console.log('[Math Recognition] Analyzing stroke patterns...');
    const analysis = analyzeStrokes(strokes);
    console.log('[Math Recognition] Patterns found:', analysis.patterns.length);
    
    // Merge segmentation hints with spatial analysis
    if (segmentationHints && segmentationHints.segments) {
      for (const seg of segmentationHints.segments) {
        if (seg.type === 'exponent' && seg.confidence > 0.4) {
          // Check if spatial analysis missed this exponent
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
    
    // Check for special patterns
    if (analysis.patterns.length > 0) {
      console.log('[Math Recognition] Processing detected patterns:', JSON.stringify(analysis.patterns));
      
      // Check if we have segmented patterns (e.g., 10 - 2³ or 3² + 3²)
      const segmentedPatterns = analysis.patterns.filter(p => p.type === 'exponent' || p.type === 'plain');
      
      if (segmentedPatterns.length > 1 || (segmentedPatterns.length === 1 && segmentedPatterns[0].operatorBefore)) {
        // Multiple segments or segment with operator - process each and combine
        console.log('[Math Recognition] Processing segmented patterns:', segmentedPatterns.length);
        
        const parts = [];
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
              parts.push(`${opSymbol}(${baseRecog.text})^(${expRecog.text})`);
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
        
        if (parts.length > 0) {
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
            recognizedText = `(${numRecog.text})/(${denRecog.text})`;
            console.log('[Math Recognition] Fraction detected:', recognizedText);
          }
        } else if (pattern.type === 'sqrt') {
          // For sqrt, only recognize the strokes that are INSIDE the sqrt symbol
          // Any strokes outside (like + 3²) are handled separately
          const contentIndices = pattern.contentIndices || [];
          const contentStrokes = contentIndices.map(i => strokes[i]);
          
          console.log('[Math Recognition] Sqrt detected, recognizing content strokes:', contentIndices);
          console.log('[Math Recognition] Content stroke count:', contentStrokes.length);
          
          const contentRecog = await recognizeStrokes(contentStrokes);
          console.log('[Math Recognition] Content recognition:', JSON.stringify(contentRecog));
          
          if (contentRecog.success) {
            // Check if there are strokes OUTSIDE the sqrt that need to be recognized
            const usedIndices = new Set([pattern.symbolIndex, ...contentIndices]);
            const outsideIndices = [];
            for (let i = 0; i < strokes.length; i++) {
              if (!usedIndices.has(i)) {
                outsideIndices.push(i);
              }
            }
            
            if (outsideIndices.length > 0) {
              // Use analyzeStrokes which now handles operator segmentation
              const outsideStrokes = outsideIndices.map(i => strokes[i]);
              const outsideAnalysis = analyzeStrokes(outsideStrokes);
              
              console.log('[Math Recognition] Outside analysis patterns:', outsideAnalysis.patterns.length);
              
              let outsideText = '';
              
              // Check for segmented patterns (exponent, plain with operators)
              const segmentedPatterns = outsideAnalysis.patterns.filter(
                p => p.type === 'exponent' || p.type === 'plain'
              );
              
              if (segmentedPatterns.length > 0) {
                const parts = [];
                for (const pat of segmentedPatterns) {
                  const opSymbol = pat.operatorBefore === 'plus' ? '+' : 
                                  pat.operatorBefore === 'minus' ? '-' :
                                  pat.operatorBefore === 'times' ? '*' :
                                  pat.operatorBefore === 'divide' ? '/' : '';
                  
                  if (pat.type === 'exponent') {
                    const baseStrks = pat.baseIndices.map(i => outsideStrokes[i]);
                    const expStrks = pat.exponentIndices.map(i => outsideStrokes[i]);
                    
                    const baseRec = await recognizeStrokes(baseStrks);
                    const expRec = await recognizeStrokes(expStrks);
                    
                    if (baseRec.success && expRec.success) {
                      parts.push(`${opSymbol}(${baseRec.text})^(${expRec.text})`);
                    }
                  } else if (pat.type === 'plain') {
                    const plainStrks = pat.strokeIndices.map(i => outsideStrokes[i]);
                    const plainRec = await recognizeStrokes(plainStrks);
                    
                    if (plainRec.success) {
                      parts.push(`${opSymbol}${plainRec.text}`);
                    }
                  }
                }
                
                if (parts.length > 0) {
                  outsideText = parts.join('');
                  console.log('[Math Recognition] Outside segments:', outsideText);
                }
              }
              
              // Fallback: send all outside strokes to Windows Ink
              if (!outsideText) {
                console.log('[Math Recognition] Fallback: recognizing all outside strokes');
                const outsideRecog = await recognizeStrokes(outsideStrokes);
                if (outsideRecog.success && outsideRecog.text) {
                  outsideText = outsideRecog.text;
                }
              }
              
              if (outsideText) {
                recognizedText = `sqrt(${contentRecog.text})${outsideText}`;
                console.log('[Math Recognition] Square root with outside:', recognizedText);
              } else {
                recognizedText = `sqrt(${contentRecog.text})`;
              }
            } else {
              recognizedText = `sqrt(${contentRecog.text})`;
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
            let expText = expRecog.text;
            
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
            
            recognizedText = `(${baseRecog.text})^(${expText})`;
            console.log('[Math Recognition] Exponent detected:', recognizedText);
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
            recognizedText = `${baseRecog.text}_${subRecog.text}`;
            console.log('[Math Recognition] Subscript detected:', recognizedText);
            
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
    
    // If still failing, try alternatives from Windows Ink
    // This helps when the primary recognition is incomplete (e.g., "(3+4)*" instead of "(3+4)*2")
    if (!evaluation.success && alternatives && alternatives.length > 0) {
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
    
    // Check if any pattern was enhanced by learning
    const learnedPatterns = analysis.patterns.filter(p => p.source === 'learned_segmentation' || p.learnedMatch);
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
      expression: evaluation.expression,
      latex: evaluation.latex,
      result: evaluation.result,
      error: evaluation.error,
      patternsDetected: analysis.patterns.length,
      learning: {
        usedLearning: usedLearning,
        learningSource: learningSource,
        confidence: learningConfidence,
        structureHints: structureHints ? structureHints.structures.map(s => ({
          type: s.type,
          confidence: s.confidence
        })) : []
      },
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
    const { original, corrected, strokes, result } = req.body;
    
    if (!original || !corrected) {
      return res.status(400).json({
        success: false,
        error: 'Original and corrected expressions are required'
      });
    }
    
    // Don't save if nothing changed
    if (original === corrected) {
      return res.json({
        success: true,
        message: 'No correction needed - expressions are identical',
        saved: false
      });
    }
    
    const savedCorrection = correctionStorage.saveCorrection({
      original,
      corrected,
      strokes,
      result
    });
    
    // Learn symbols from this correction (whole expression matching)
    const learningResult = symbolLearning.learnFromCorrection(strokes, corrected);
    console.log('[Correction Storage] Symbol learning result:', learningResult);
    
    // Learn STRUCTURES from this correction (sqrt patterns, exponent arrangements)
    // This requires spatial analysis of the strokes
    const { analyzeStrokes } = require('../services/strokeAnalyzer');
    const analysis = analyzeStrokes(strokes);
    const structureResult = structureLearning.learnFromCorrection(strokes, corrected, analysis);
    console.log('[Correction Storage] Structure learning result:', structureResult);
    
    // Learn SEGMENTATION from this correction (how to group strokes)
    // This is key for learning that small elevated strokes are exponents
    const segmentationResult = segmentationLearning.learnFromCorrection(strokes, corrected);
    console.log('[Correction Storage] Segmentation learning result:', segmentationResult);
    
    // Invalidate the matcher cache so it picks up the new correction
    correctionMatcher.invalidateCache();
    
    res.json({
      success: true,
      saved: true,
      correction: savedCorrection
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
          created: correctionStats.created,
          lastUpdated: correctionStats.lastUpdated
        }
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
