export interface EmbeddingsService {
  /**
   * Generate embeddings for a given text
   * @param text The text to generate embeddings for
   * @returns Promise resolving to an array of floating point numbers representing the embedding
   */
  generateEmbedding(text: string): Promise<number[]>;
  
  /**
   * Generate embeddings for multiple texts in batch
   * @param texts Array of texts to generate embeddings for
   * @returns Promise resolving to a 2D array of embeddings
   */
  generateEmbeddings(texts: string[]): Promise<number[][]>;
  
  /**
   * Calculate similarity between two embeddings
   * @param embedding1 First embedding vector
   * @param embedding2 Second embedding vector
   * @returns Similarity score (typically between 0 and 1)
   */
  calculateSimilarity(embedding1: number[], embedding2: number[]): number;
  
  /**
   * Get the dimensionality of the embeddings this service generates
   */
  getDimensions(): number;
  
  /**
   * Get the name/type of embedding model being used (e.g., "openai", "huggingface")
   */
  getModelName(): string;
}

/**
 * Implementation examples would include:
 * - OpenAIEmbeddingsService
 * - HuggingFaceEmbeddingsService
 * - LocalEmbeddingsService
 */ 