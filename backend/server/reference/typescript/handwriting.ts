/**
 * HandwritingAnalyzer - TypeScript port of the original JavaScript class
 * Provides handwriting recognition capabilities using OpenAI's Vision model
 */

// Types for handwriting recognition
export interface MathResult {
  expression: string;
  latex: string;
  confidence: number;
}

export interface RecognitionResult {
  text: string;
  math: MathResult;
  confidence: number;
  raw?: any;
  error?: string;
}

export class HandwritingAnalyzer {
  private apiKey: string = '';
  private endpoint: string = 'https://api.openai.com/v1/chat/completions';
  private model: string = "gpt-4o"; // GPT-4o with vision capabilities
  private isInitialized: boolean = false;

  /**
   * Initialize the analyzer with an API key
   */
  async initialize(apiKey?: string): Promise<void> {
    try {
      // If an API key is provided, use it directly
      if (apiKey) {
        this.apiKey = apiKey;
        this.isInitialized = true;
        console.log("Handwriting analyzer initialized with provided API key");
        return;
      }

      // In browser environments, try to get from localStorage
      if (typeof window !== 'undefined' && window.localStorage) {
        const savedKey = localStorage.getItem('openai_api_key');
        if (savedKey) {
          this.apiKey = savedKey;
          this.isInitialized = true;
          console.log("Handwriting analyzer initialized with saved API key");
          return;
        }
      }

      // API key not found
      console.warn("No API key provided, handwriting recognition will not work");
      this.isInitialized = false;
    } catch (error) {
      console.error("Error initializing handwriting analyzer:", error);
      this.isInitialized = false;
      throw error;
    }
  }

  /**
   * Analyze handwriting from canvas data
   */
  async analyzeHandwriting(canvasData: string): Promise<RecognitionResult> {
    if (!this.isInitialized || !this.apiKey) {
      return {
        text: "",
        math: { expression: "", latex: "", confidence: 0 },
        confidence: 0,
        error: "API key not set. Please initialize the handwriting analyzer."
      };
    }

    try {
      // Prepare the image data
      const imageData = this.prepareImageData(canvasData);
      
      // Recognize text using OpenAI
      const textResult = await this.recognizeText(imageData);
      
      // For math expressions, we can ask OpenAI specifically
      const mathResult = textResult.text.includes('=') || 
                        /[\+\-\*\/\^\(\)\[\]\{\}]/.test(textResult.text) ?
                        await this.recognizeMathExpression(imageData) :
                        { expression: "", latex: "", confidence: 0 };
      
      return {
        text: textResult.text,
        math: mathResult,
        confidence: textResult.confidence,
        raw: textResult.raw
      };
    } catch (error) {
      console.error("Error analyzing handwriting:", error);
      return {
        text: "",
        math: { expression: "", latex: "", confidence: 0 },
        confidence: 0,
        error: error instanceof Error ? error.message : "Unknown error"
      };
    }
  }

  /**
   * Prepare image data for API
   */
  private prepareImageData(canvasData: string): string {
    // Process canvas data for optimal OCR
    // For OpenAI, we just need to ensure it's a valid base64 image
    // Remove the data URL prefix if present
    return canvasData.startsWith('data:') ? 
      canvasData : 
      `data:image/png;base64,${canvasData}`;
  }

  /**
   * Recognize text from image data
   */
  private async recognizeText(imageData: string): Promise<{ text: string; confidence: number; raw?: any }> {
    try {
      // Extract base64 data from the data URL
      const base64Image = imageData.replace(/^data:image\/\w+;base64,/, '');
      
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            {
              role: "user",
              content: [
                { 
                  type: "text", 
                  text: "What text or number is handwritten in this image? Only respond with the recognized text, nothing else." 
                },
                { 
                  type: "image_url", 
                  image_url: { 
                    url: `data:image/png;base64,${base64Image}` 
                  } 
                }
              ]
            }
          ],
          max_tokens: 300
        })
      });

      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(`API error: ${result.error?.message || 'Unknown error'}`);
      }

      // Extract the recognized text from the response
      const recognizedText = result.choices[0].message.content.trim();

      return {
        text: recognizedText,
        confidence: 0.9, // OpenAI doesn't provide confidence scores
        raw: result // Include the raw response for debugging
      };
    } catch (error) {
      console.error("Error recognizing text:", error);
      throw error;
    }
  }

  /**
   * Recognize math expression from image data
   */
  private async recognizeMathExpression(imageData: string): Promise<MathResult> {
    try {
      // Extract base64 data from the data URL
      const base64Image = imageData.replace(/^data:image\/\w+;base64,/, '');
      
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            {
              role: "user",
              content: [
                { 
                  type: "text", 
                  text: "This image contains a mathematical expression. Provide the expression in LaTeX format. Only return the LaTeX code, nothing else." 
                },
                { 
                  type: "image_url", 
                  image_url: { 
                    url: `data:image/png;base64,${base64Image}` 
                  } 
                }
              ]
            }
          ],
          max_tokens: 300
        })
      });

      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(`API error: ${result.error?.message || 'Unknown error'}`);
      }

      // Extract the LaTeX from the response
      const latexExpression = result.choices[0].message.content.trim()
        .replace(/^\$/, '').replace(/\$$/, ''); // Remove wrapping $ if present

      return {
        expression: latexExpression,
        latex: latexExpression,
        confidence: 0.9 // OpenAI doesn't provide confidence scores
      };
    } catch (error) {
      console.error("Error recognizing math expression:", error);
      return {
        expression: "",
        latex: "",
        confidence: 0
      };
    }
  }

  /**
   * Validate an answer against an expected answer
   */
  validateAnswer(recognized: string, expected: string): { 
    isCorrect: boolean; 
    similarity: number; 
    feedback: string 
  } {
    // Normalize both answers for comparison
    const normalizedRecognized = this.normalizeAnswer(recognized);
    const normalizedExpected = this.normalizeAnswer(expected);
    
    // Calculate similarity between answers
    const similarity = this.calculateSimilarity(normalizedRecognized, normalizedExpected);
    
    // Determine if the answer is correct based on similarity threshold
    const isCorrect = similarity > 0.8;
    
    // Generate feedback for the user
    const feedback = this.generateFeedback(normalizedRecognized, normalizedExpected, similarity);
    
    return { isCorrect, similarity, feedback };
  }

  /**
   * Normalize an answer for comparison
   */
  private normalizeAnswer(answer: string): string {
    // Convert to lowercase
    let normalized = answer.toLowerCase();
    
    // Remove punctuation and special characters
    normalized = normalized.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "");
    
    // Remove extra whitespace
    normalized = normalized.replace(/\s+/g, " ").trim();
    
    // Handle common equivalents (e.g., "=" and "equals")
    normalized = normalized.replace(/equals/g, "=");
    
    return normalized;
  }

  /**
   * Calculate similarity between two strings
   */
  private calculateSimilarity(a: string, b: string): number {
    // If strings are identical, return 1.0
    if (a === b) return 1.0;
    
    // If either string is empty, return 0.0
    if (a.length === 0 || b.length === 0) return 0.0;
    
    // Calculate Levenshtein distance
    const distance = this.levenshteinDistance(a, b);
    
    // Convert distance to similarity score (0.0 to 1.0)
    const maxLength = Math.max(a.length, b.length);
    return 1.0 - (distance / maxLength);
  }

  /**
   * Calculate Levenshtein distance between two strings
   */
  private levenshteinDistance(a: string, b: string): number {
    const matrix: number[][] = [];
    
    // Initialize matrix
    for (let i = 0; i <= b.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= a.length; j++) {
      matrix[0][j] = j;
    }
    
    // Fill the matrix
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        const cost = a[j - 1] === b[i - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1, // deletion
          matrix[i][j - 1] + 1, // insertion
          matrix[i - 1][j - 1] + cost // substitution
        );
      }
    }
    
    return matrix[b.length][a.length];
  }

  /**
   * Generate feedback based on recognized and expected answers
   */
  private generateFeedback(recognized: string, expected: string, similarity: number): string {
    if (similarity > 0.9) {
      return "Perfect! Your answer is correct.";
    } else if (similarity > 0.8) {
      return "Good job! Your answer is correct.";
    } else if (similarity > 0.6) {
      return `Close! The correct answer is "${expected}".`;
    } else if (similarity > 0.4) {
      return `Not quite. The correct answer is "${expected}".`;
    } else {
      return `Incorrect. The correct answer is "${expected}".`;
    }
  }
} 