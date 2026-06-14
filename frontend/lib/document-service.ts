/**
 * Document Service
 * Handles document upload and management with LightRAG
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

/**
 * Upload a document to LightRAG system
 * @param file - File to upload
 * @param subject - Subject category for the document
 * @returns Promise with the upload result
 */
export const uploadDocument = async (file: File, subject: string): Promise<any> => {
  try {
    // Create FormData for file upload
    const formData = new FormData();
    formData.append('document', file);
    formData.append('subject', subject);
    
    // Add optional metadata
    formData.append('metadata', JSON.stringify({
      filename: file.name,
      type: file.type,
      size: file.size,
      lastModified: file.lastModified,
    }));
    
    // Upload the document
    const response = await fetch(`${API_BASE_URL}/documents`, {
      method: 'POST',
      body: formData,
      // Note: Don't set Content-Type header when using FormData
      // The browser will automatically set the appropriate boundary
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP error ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error uploading document:', error);
    throw error;
  }
};

/**
 * Get documents from LightRAG system
 * @returns Promise with the documents
 */
export const getDocuments = async (): Promise<any> => {
  try {
    const response = await fetch(`${API_BASE_URL}/documents`, {
      method: 'GET',
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP error ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error getting documents:', error);
    throw error;
  }
};

/**
 * Delete a document from LightRAG system
 * @param documentId - ID of the document to delete
 * @returns Promise with the deletion result
 */
export const deleteDocument = async (documentId: string): Promise<any> => {
  try {
    const response = await fetch(`${API_BASE_URL}/documents/${documentId}`, {
      method: 'DELETE',
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP error ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error deleting document:', error);
    throw error;
  }
}; 