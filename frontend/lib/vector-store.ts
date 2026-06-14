export interface VectorData {
  id: string;
  values: number[];
  metadata: Record<string, any>;
}

export interface VectorUpsertRequest {
  vectors: VectorData[];
}

export interface VectorSearchFilter {
  [key: string]: any;
}

export interface VectorSearchOptions {
  filter?: VectorSearchFilter;
  sort?: Record<string, 1 | -1>;
  limit?: number;
}

export interface VectorStore {
  /**
   * Initialize the vector store with configuration
   */
  initialize(config: Record<string, any>): Promise<void>;
  
  /**
   * Insert or update vectors in the store
   */
  upsert(request: VectorUpsertRequest): Promise<void>;
  
  /**
   * Search for vectors by similarity
   * If query vector is null, search based on metadata only
   */
  search(queryVector: number[] | null, options: VectorSearchOptions): Promise<any[]>;
  
  /**
   * Delete vectors by IDs or filter
   */
  delete(ids: string[] | VectorSearchFilter): Promise<void>;
}

/**
 * Implementation for specific vector database providers
 * would extend this interface. Examples:
 * - PineconeVectorStore
 * - ChromaVectorStore
 * - FaissVectorStore
 */ 