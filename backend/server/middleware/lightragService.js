/**
 * LightRAG Service Integration
 * 
 * This module provides integration with the LightRAG system from the Python-based
 * implementation. It manages communication between the Node.js server and the
 * LightRAG Python scripts.
 */

const { PythonShell } = require('python-shell');
const path = require('path');
const fs = require('fs');
const { promisify } = require('util');
const exec = promisify(require('child_process').exec);

class LightRAGService {
  constructor() {
    this.lightragPath = path.resolve(__dirname, '../../../LightRAG');
    this.pythonEnvPath = path.join(this.lightragPath, 'venv', process.platform === 'win32' ? 'Scripts/python' : 'bin/python');
    this.maxRetries = 2;
    this.retryDelay = 1000; // ms
    this.isInitialized = false;
    
    // Check if python environment exists
    if (!fs.existsSync(this.pythonEnvPath)) {
      console.warn('Python environment not found at:', this.pythonEnvPath);
      console.warn('You may need to create a virtual environment and install LightRAG requirements');
    }
  }

  /**
   * Initialize the LightRAG service and verify it's working correctly
   * @returns {Promise<boolean>} - True if initialization is successful
   */
  async initialize() {
    if (this.isInitialized) {
      return true;
    }

    try {
      // Check if the Python environment exists and is accessible
      const { stdout } = await exec(`"${this.pythonEnvPath}" --version`);
      console.log('Python environment detected:', stdout.trim());
      
      // Check if LightRAG is installed and functioning
      const checkOptions = {
        mode: 'json',
        pythonPath: this.pythonEnvPath,
        scriptPath: path.join(this.lightragPath, 'lightrag', 'tools'),
        args: ['--check']
      };
      
      const results = await PythonShell.run('system_check.py', checkOptions);
      if (results && results[0] && results[0].status === 'ok') {
        this.isInitialized = true;
        console.log('LightRAG service initialized successfully');
        return true;
      } else {
        throw new Error('LightRAG system check failed');
      }
    } catch (error) {
      console.error('Failed to initialize LightRAG service:', error);
      this.isInitialized = false;
      return false;
    }
  }

  /**
   * Execute a Python script with retry logic
   * @param {string} scriptName - Name of the script to run
   * @param {Object} options - PythonShell options
   * @returns {Promise<any>} - Script execution result
   */
  async executePythonScript(scriptName, options) {
    let attempt = 0;
    let lastError = null;

    while (attempt <= this.maxRetries) {
      try {
        if (attempt > 0) {
          console.log(`Retry attempt ${attempt} for script: ${scriptName}`);
          await new Promise(resolve => setTimeout(resolve, this.retryDelay));
        }

        const results = await PythonShell.run(scriptName, options);
        return results[0]; // Successfully executed
      } catch (error) {
        lastError = error;
        console.error(`Error running ${scriptName} (attempt ${attempt + 1}/${this.maxRetries + 1}):`, error);
        attempt++;
      }
    }

    // All retries failed
    throw new Error(`Failed to execute ${scriptName} after ${this.maxRetries + 1} attempts: ${lastError.message}`);
  }

  /**
   * Process a document and add it to the LightRAG knowledge base
   * @param {Object} document - Document object with text content and metadata
   * @returns {Promise<Object>} - Processing result
   */
  async processDocument(document) {
    await this.initialize();
    
    const options = {
      mode: 'json',
      pythonPath: this.pythonEnvPath,
      scriptPath: path.join(this.lightragPath, 'lightrag', 'tools'),
      args: ['--process', JSON.stringify(document)]
    };

    try {
      return await this.executePythonScript('document_processor.py', options);
    } catch (error) {
      console.error('Error processing document with LightRAG:', error);
      throw new Error(`LightRAG document processing failed: ${error.message}`);
    }
  }

  /**
   * Perform a RAG query using LightRAG
   * @param {string} query - User's query text
   * @param {Object} options - Query options (filters, etc.)
   * @returns {Promise<Object>} - Query results
   */
  async performQuery(query, options = {}) {
    await this.initialize();
    
    const pythonOptions = {
      mode: 'json',
      pythonPath: this.pythonEnvPath,
      scriptPath: path.join(this.lightragPath, 'lightrag', 'api'),
      args: [
        '--query', query,
        '--options', JSON.stringify(options)
      ]
    };

    try {
      return await this.executePythonScript('query.py', pythonOptions);
    } catch (error) {
      console.error('Error performing query with LightRAG:', error);
      throw new Error(`LightRAG query failed: ${error.message}`);
    }
  }

  /**
   * Generate flashcards from a document using LightRAG
   * @param {string} documentId - ID of the document to process
   * @param {Object} options - Flashcard generation options
   * @returns {Promise<Array>} - Generated flashcards
   */
  async generateFlashcards(documentId, options = {}) {
    await this.initialize();
    
    const defaultOptions = {
      numCards: 10,
      difficulty: 'mixed',
      topics: [],
      format: 'standard' // standard, cloze, multiple-choice
    };
    
    const mergedOptions = { ...defaultOptions, ...options };
    
    const pythonOptions = {
      mode: 'json',
      pythonPath: this.pythonEnvPath,
      scriptPath: path.join(this.lightragPath, 'lightrag', 'tools'),
      args: [
        '--document', documentId,
        '--options', JSON.stringify(mergedOptions)
      ]
    };

    try {
      return await this.executePythonScript('flashcard_generator.py', pythonOptions);
    } catch (error) {
      console.error('Error generating flashcards with LightRAG:', error);
      throw new Error(`LightRAG flashcard generation failed: ${error.message}`);
    }
  }

  /**
   * Generate flashcards in batches to handle large documents
   * @param {string} documentId - ID of the document to process
   * @param {number} totalCards - Total number of flashcards to generate
   * @param {Object} options - Flashcard generation options
   * @returns {Promise<Array>} - Generated flashcards
   */
  async generateFlashcardsInBatches(documentId, totalCards = 50, options = {}) {
    await this.initialize();
    
    const batchSize = options.batchSize || 10;
    const batches = Math.ceil(totalCards / batchSize);
    const allFlashcards = [];
    
    console.log(`Generating ${totalCards} flashcards in ${batches} batches of ${batchSize}`);
    
    for (let i = 0; i < batches; i++) {
      const remainingCards = totalCards - allFlashcards.length;
      const currentBatchSize = Math.min(batchSize, remainingCards);
      
      console.log(`Generating batch ${i + 1}/${batches} (${currentBatchSize} cards)`);
      
      const batchOptions = {
        ...options,
        numCards: currentBatchSize,
        offset: i * batchSize // Skip already generated cards
      };
      
      try {
        const batchFlashcards = await this.generateFlashcards(documentId, batchOptions);
        allFlashcards.push(...batchFlashcards);
        
        // Delay between batches to avoid overwhelming the Python service
        if (i < batches - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (error) {
        console.error(`Error generating batch ${i + 1}:`, error);
        // Continue with next batch even if one fails
      }
    }
    
    return allFlashcards;
  }

  /**
   * Verify a student's handwritten answer against the expected answer
   * @param {string} question - The flashcard question
   * @param {string} expectedAnswer - The correct answer
   * @param {string} userAnswer - Student's handwritten answer
   * @returns {Promise<Object>} - Verification result
   */
  async verifyAnswer(question, expectedAnswer, userAnswer) {
    await this.initialize();
    
    const pythonOptions = {
      mode: 'json',
      pythonPath: this.pythonEnvPath,
      scriptPath: path.join(this.lightragPath, 'lightrag', 'tools'),
      args: [
        '--question', question,
        '--expected', expectedAnswer,
        '--answer', userAnswer
      ]
    };

    try {
      return await this.executePythonScript('answer_verifier.py', pythonOptions);
    } catch (error) {
      console.error('Error verifying answer with LightRAG:', error);
      throw new Error(`LightRAG answer verification failed: ${error.message}`);
    }
  }

  /**
   * Initialize or update the knowledge graph using LightRAG
   * @param {Array} documents - Document IDs to include in the graph
   * @returns {Promise<Object>} - Knowledge graph data
   */
  async updateKnowledgeGraph(documents = []) {
    await this.initialize();
    
    const pythonOptions = {
      mode: 'json',
      pythonPath: this.pythonEnvPath,
      scriptPath: path.join(this.lightragPath, 'lightrag', 'kg'),
      args: ['--documents', JSON.stringify(documents)]
    };

    try {
      return await this.executePythonScript('knowledge_graph.py', pythonOptions);
    } catch (error) {
      console.error('Error updating knowledge graph with LightRAG:', error);
      throw new Error(`LightRAG knowledge graph update failed: ${error.message}`);
    }
  }
  
  /**
   * Get LightRAG service status and statistics
   * @returns {Promise<Object>} - Service status information
   */
  async getServiceStatus() {
    await this.initialize();
    
    const pythonOptions = {
      mode: 'json',
      pythonPath: this.pythonEnvPath,
      scriptPath: path.join(this.lightragPath, 'lightrag', 'tools'),
      args: ['--status']
    };

    try {
      return await this.executePythonScript('system_check.py', pythonOptions);
    } catch (error) {
      console.error('Error getting LightRAG service status:', error);
      return {
        status: 'error',
        error: error.message,
        isRunning: false
      };
    }
  }
}

// Export singleton instance
module.exports = new LightRAGService(); 