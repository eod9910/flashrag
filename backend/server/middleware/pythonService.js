const { PythonShell } = require('python-shell');
const path = require('path');
const fs = require('fs');

// Default paths (can be overridden from environment variables)
const PYTHON_PATH = process.env.PYTHON_PATH || 'python';
const LIGHTRAG_SCRIPT_PATH = process.env.LIGHTRAG_SCRIPT_PATH || '../../LightRAG/lightrag_service';

/**
 * Executes a Python command through the LightRAG service
 * @param {string} command - The command to execute (process, generate, verify)
 * @param {Object} args - The arguments for the command
 * @returns {Promise<Object>} - The result of the command
 */
async function executePythonCommand(command, args = {}) {
  return new Promise((resolve, reject) => {
    // Prepare arguments array based on the command
    let scriptArgs = [command];
    
    switch(command) {
      case 'process':
        if (!args.documentPath) {
          return reject(new Error('Document path is required'));
        }
        scriptArgs.push(args.documentPath);
        if (args.outputPath) {
          scriptArgs.push('--output', args.outputPath);
        }
        break;
        
      case 'generate':
        if (!args.documentPath) {
          return reject(new Error('Document path is required'));
        }
        scriptArgs.push(args.documentPath);
        if (args.numCards) {
          scriptArgs.push('--num-cards', args.numCards.toString());
        }
        break;
        
      case 'verify':
        if (!args.question || !args.answer) {
          return reject(new Error('Question and answer are required'));
        }
        scriptArgs.push(args.question, args.answer);
        if (args.context) {
          scriptArgs.push('--context', args.context);
        }
        break;
        
      default:
        return reject(new Error(`Unknown command: ${command}`));
    }
    
    // Configure Python Shell options
    const options = {
      mode: 'json',
      pythonPath: PYTHON_PATH,
      pythonOptions: ['-u'], // unbuffered output
      scriptPath: path.resolve(__dirname, LIGHTRAG_SCRIPT_PATH),
      args: scriptArgs
    };
    
    // Execute Python script
    PythonShell.run('app.py', options, (err, results) => {
      if (err) {
        return reject(err);
      }
      
      // Python script should return exactly one JSON object
      if (results && results.length > 0) {
        resolve(results[0]);
      } else {
        reject(new Error('No results returned from Python script'));
      }
    });
  });
}

/**
 * Process a document using LightRAG
 * @param {string} documentPath - Path to the document file
 * @param {string} outputPath - Optional path to save processed chunks
 * @returns {Promise<Object>} - Processing result
 */
async function processDocument(documentPath, outputPath) {
  return executePythonCommand('process', { documentPath, outputPath });
}

/**
 * Generate flashcards from a processed document
 * @param {string} documentPath - Path to the processed document
 * @param {number} numCards - Number of flashcards to generate
 * @returns {Promise<Object>} - Generated flashcards
 */
async function generateFlashcards(documentPath, numCards = 10) {
  return executePythonCommand('generate', { documentPath, numCards });
}

/**
 * Verify a user's answer to a flashcard question
 * @param {string} question - The flashcard question
 * @param {string} answer - User's answer
 * @param {string} context - Optional additional context
 * @returns {Promise<Object>} - Verification result
 */
async function verifyAnswer(question, answer, context) {
  return executePythonCommand('verify', { question, answer, context });
}

module.exports = {
  processDocument,
  generateFlashcards,
  verifyAnswer
}; 