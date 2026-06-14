/**
 * API client for communicating with backend services
 */

// API base URL
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

// Helper function for fetch with JSON
export async function fetchJSON(url: string, options: RequestInit = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  
  const response = await fetch(url, {
    ...options,
    headers,
  });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `API call failed with status ${response.status}`);
  }
  
  return response.json();
}

// API client for adaptive recall
export const adaptiveRecallApi = {
  getSchedule: (userId: string) => 
    fetchJSON(`${API_BASE_URL}/services/adaptive-recall/${userId}`),
};

// API client for AI tutor
export const aiTutorApi = {
  getExplanation: (topic: string, difficulty: string) => 
    fetchJSON(`${API_BASE_URL}/services/ai-tutor/explain`, {
      method: 'POST',
      body: JSON.stringify({ topic, difficulty }),
    }),
};

// API client for curriculum generation
export const curriculumApi = {
  generateCurriculum: (subject: string, level: string, duration: number) => 
    fetchJSON(`${API_BASE_URL}/services/curriculum/generate`, {
      method: 'POST',
      body: JSON.stringify({ subject, level, duration }),
    }),
};

// API client for documents
export const documentsApi = {
  uploadDocument: (formData: FormData) => 
    fetch(`${API_BASE_URL}/documents/upload`, {
      method: 'POST',
      body: formData,
    }).then(response => response.json()),
  
  getDocuments: () => 
    fetchJSON(`${API_BASE_URL}/documents`),
  
  getDocument: (id: string) => 
    fetchJSON(`${API_BASE_URL}/documents/${id}`),
  
  deleteDocument: (id: string) => 
    fetchJSON(`${API_BASE_URL}/documents/${id}`, {
      method: 'DELETE',
    }),
  
  generateFlashcards: (documentId: string) => 
    fetchJSON(`${API_BASE_URL}/documents/${documentId}/flashcards`, {
      method: 'POST',
    }),
};

// API client for calculator assistance
export const calculatorApi = {
  solveProblem: (problem: string) => 
    fetchJSON(`${API_BASE_URL}/calculator/solve`, {
      method: 'POST',
      body: JSON.stringify({ problem }),
    }),
  
  generatePractice: (topic: string, difficulty: string) => 
    fetchJSON(`${API_BASE_URL}/calculator/practice`, {
      method: 'POST',
      body: JSON.stringify({ topic, difficulty }),
    }),
};

// API client for handwriting analysis
export const handwritingApi = {
  analyzeHandwriting: (imageData: string) => 
    fetchJSON(`${API_BASE_URL}/services/handwriting/analyze`, {
      method: 'POST',
      body: JSON.stringify({ imageData }),
    }),
};

// API client for settings
export const settingsApi = {
  getSettings: () => 
    fetchJSON(`${API_BASE_URL}/settings`),
  
  saveApiKeys: (keys: { 
    openaiApiKey?: string, 
    geminiApiKey?: string,
    huggingfaceApiKey?: string 
  }) => 
    fetchJSON(`${API_BASE_URL}/settings/apikeys`, {
      method: 'POST',
      body: JSON.stringify(keys),
    }),
    
  saveServiceProviders: (serviceProviders: {
    rag?: string,
    embeddings?: string,
    handwriting?: string,
    [key: string]: string | undefined
  }) =>
    fetchJSON(`${API_BASE_URL}/settings/service-providers`, {
      method: 'POST',
      body: JSON.stringify({ serviceProviders }),
    }),
};

// API client for RAG system
export const ragApi = {
  query: (query: string, options?: any) => 
    fetchJSON(`${API_BASE_URL}/services/rag/query`, {
      method: 'POST',
      body: JSON.stringify({ query, options }),
    }),
  
  processDocument: (document: any) =>
    fetchJSON(`${API_BASE_URL}/services/rag/document`, {
      method: 'POST',
      body: JSON.stringify(document),
    }),

  generateFlashcards: (documentId: string, options?: any) =>
    fetchJSON(`${API_BASE_URL}/services/rag/flashcards`, {
      method: 'POST',
      body: JSON.stringify({ documentId, options }),
    }),

  updateKnowledgeGraph: (documents: string[]) =>
    fetchJSON(`${API_BASE_URL}/services/rag/knowledge-graph`, {
      method: 'POST',
      body: JSON.stringify({ documents }),
    }),
};

// Export a combined API object
const api = {
  adaptiveRecall: adaptiveRecallApi,
  aiTutor: aiTutorApi,
  curriculum: curriculumApi,
  handwriting: handwritingApi,
  documents: documentsApi,
  calculator: calculatorApi,
  settings: settingsApi,
  rag: ragApi,
};

export default api; 