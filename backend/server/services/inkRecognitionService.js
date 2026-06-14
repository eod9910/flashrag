/**
 * Windows Ink Recognition Service
 * Bridges Node.js to the C# Windows Ink recognizer
 */
const { spawn } = require('child_process');
const path = require('path');

// Try both Release and release (Windows is case-insensitive but dotnet output varies)
const fs = require('fs');
const RECOGNIZER_BASE = path.join(__dirname, '..', '..', 'ink-recognizer', 'bin');
const RECOGNIZER_PATH = fs.existsSync(path.join(RECOGNIZER_BASE, 'Release'))
  ? path.join(RECOGNIZER_BASE, 'Release', 'net6.0-windows10.0.19041.0', 'InkRecognizer.exe')
  : path.join(RECOGNIZER_BASE, 'release', 'net6.0-windows10.0.19041.0', 'InkRecognizer.exe');

/**
 * Recognize handwriting from stroke data using Windows Ink
 * @param {Array} strokes - Array of stroke objects with points
 * @returns {Promise<{success: boolean, text: string, alternatives: string[], error?: string}>}
 */
async function recognizeStrokes(strokes) {
  return new Promise((resolve, reject) => {
    // Prepare input data
    const input = JSON.stringify({ strokes });
    console.log('[InkRecognition] Input length:', input.length, 'strokes:', strokes.length);
    
    // Check if recognizer exists
    if (!fs.existsSync(RECOGNIZER_PATH)) {
      console.error('[InkRecognition] Recognizer not found at:', RECOGNIZER_PATH);
      resolve({
        success: false,
        text: '',
        alternatives: [],
        error: `Recognizer not found at ${RECOGNIZER_PATH}`
      });
      return;
    }
    
    // Spawn the C# recognizer
    const recognizer = spawn(RECOGNIZER_PATH, [], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    let stdout = '';
    let stderr = '';
    
    recognizer.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    recognizer.stderr.on('data', (data) => {
      stderr += data.toString();
      console.error('[InkRecognition] stderr:', data.toString());
    });
    
    recognizer.on('close', (code) => {
      console.log('[InkRecognition] Recognizer exited with code:', code);
      if (stderr) {
        console.error('[InkRecognition] Full stderr:', stderr);
      }
      
      // Try to parse stdout first - the recognition might succeed even if
      // the process crashes during cleanup (exit code 3221226505)
      if (stdout.trim()) {
        try {
          const result = JSON.parse(stdout.trim());
          if (result.success) {
            console.log('[InkRecognition] Recognition succeeded, ignoring exit code');
            resolve(result);
            return;
          }
        } catch (e) {
          // Failed to parse, continue to error handling
        }
      }
      
      if (code !== 0) {
        resolve({
          success: false,
          text: '',
          alternatives: [],
          error: stderr || `Recognizer exited with code ${code}`
        });
        return;
      }
      
      try {
        const result = JSON.parse(stdout.trim());
        resolve(result);
      } catch (e) {
        resolve({
          success: false,
          text: '',
          alternatives: [],
          error: `Failed to parse output: ${stdout}`
        });
      }
    });
    
    recognizer.on('error', (err) => {
      resolve({
        success: false,
        text: '',
        alternatives: [],
        error: `Failed to start recognizer: ${err.message}`
      });
    });
    
    // Send stroke data to recognizer
    recognizer.stdin.write(input);
    recognizer.stdin.end();
  });
}

/**
 * Compare recognized text with expected answer
 * @param {string} recognized - Recognized text from handwriting
 * @param {string} expected - Expected correct answer
 * @returns {{isCorrect: boolean, similarity: number, feedback: string}}
 */
function gradeAnswer(recognized, expected) {
  const normalizedRecognized = recognized.toLowerCase().trim();
  const normalizedExpected = expected.toLowerCase().trim();
  
  // Exact match
  if (normalizedRecognized === normalizedExpected) {
    return {
      isCorrect: true,
      similarity: 1.0,
      feedback: 'Correct!'
    };
  }
  
  // Calculate similarity (simple Levenshtein-based)
  const similarity = calculateSimilarity(normalizedRecognized, normalizedExpected);
  
  if (similarity >= 0.9) {
    return {
      isCorrect: true,
      similarity,
      feedback: 'Correct! (minor spelling variation accepted)'
    };
  } else if (similarity >= 0.7) {
    return {
      isCorrect: false,
      similarity,
      feedback: `Close! You wrote "${recognized}", expected "${expected}"`
    };
  } else {
    return {
      isCorrect: false,
      similarity,
      feedback: `Incorrect. You wrote "${recognized}", expected "${expected}"`
    };
  }
}

/**
 * Calculate similarity between two strings (0-1)
 */
function calculateSimilarity(a, b) {
  if (a === b) return 1.0;
  if (a.length === 0 || b.length === 0) return 0.0;
  
  const maxLen = Math.max(a.length, b.length);
  const distance = levenshteinDistance(a, b);
  return 1 - (distance / maxLen);
}

/**
 * Levenshtein distance calculation
 */
function levenshteinDistance(a, b) {
  const matrix = [];
  
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  return matrix[b.length][a.length];
}

module.exports = {
  recognizeStrokes,
  gradeAnswer
};
