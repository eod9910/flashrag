export interface RetrievalResult {
  content: string;
  metadata: {
    source?: string;
    page?: number;
    score?: number;
    [key: string]: any;
  };
}

export interface RetrievalOptions {
  limit?: number;
  minScore?: number;
  filter?: {
    [key: string]: any;
  };
  reranker?: string;
}

export interface RetrieverService {
  /**
   * Retrieve relevant documents based on a query
   * @param query The search query string
   * @param options Optional parameters to control retrieval
   * @returns Promise resolving to array of retrieved documents
   */
  retrieve(query: string, options?: RetrievalOptions): Promise<RetrievalResult[]>;
  
  /**
   * Add documents to the retrieval system
   * @param documents Array of documents to add
   * @param metadata Optional metadata to associate with documents
   * @returns Promise resolving when documents are added
   */
  addDocuments(
    documents: string[], 
    metadata?: Array<Record<string, any>>
  ): Promise<void>;
  
  /**
   * Delete documents from the retrieval system
   * @param ids Optional array of document ids to delete
   * @param filter Optional filter to select documents for deletion
   * @returns Promise resolving when documents are deleted
   */
  deleteDocuments(
    ids?: string[],
    filter?: Record<string, any>
  ): Promise<void>;
  
  /**
   * Get the type of retrieval system being used
   */
  getRetrieverType(): string;
  
  /**
   * Get the count of documents in the retrieval system
   */
  getDocumentCount(): Promise<number>;
}

/**
 * Implementation examples would include:
 * - VectorDBRetriever
 * - KeywordRetriever
 * - HybridRetriever
 */ 