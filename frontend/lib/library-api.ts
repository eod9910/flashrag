/**
 * Library API client for the virtual file system (folders, document tagging)
 */

import { API_BASE_URL, fetchJSON } from './api';

// Types
export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  icon: string;
  color: string;
  description: string;
  userId: string | null;
  createdAt: string;
  updatedAt: string;
  documentCount?: number;
  /** Documents in this folder and everything nested beneath it, without duplicates. */
  totalDocumentCount?: number;
  childFolderCount?: number;
  children?: FolderTreeNode[];
  path?: string;
}

export interface FolderTreeNode extends Folder {
  children: FolderTreeNode[];
  documentCount: number;
  totalDocumentCount: number;
}

export interface FolderDocument {
  folderId: string;
  documentId: string;
  addedAt: string;
}

export interface CreateFolderInput {
  name: string;
  parentId?: string | null;
  icon?: string;
  color?: string;
  description?: string;
}

export interface UpdateFolderInput {
  name?: string;
  parentId?: string | null;
  icon?: string;
  color?: string;
  description?: string;
}

// API client
export const libraryApi = {
  // Folder operations
  getFolderTree: (): Promise<{ success: boolean; data: FolderTreeNode[] }> =>
    fetchJSON(`${API_BASE_URL}/library/tree`),

  getAllFolders: (): Promise<{ success: boolean; data: Folder[] }> =>
    fetchJSON(`${API_BASE_URL}/library/folders`),

  getFolder: (id: string): Promise<{ success: boolean; data: Folder }> =>
    fetchJSON(`${API_BASE_URL}/library/folders/${id}`),

  createFolder: (input: CreateFolderInput): Promise<{ success: boolean; message: string; data: Folder }> =>
    fetchJSON(`${API_BASE_URL}/library/folders`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateFolder: (id: string, input: UpdateFolderInput): Promise<{ success: boolean; message: string; data: Folder }> =>
    fetchJSON(`${API_BASE_URL}/library/folders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  deleteFolder: (id: string, recursive = false): Promise<{ success: boolean; message: string; data: { deleted: boolean; documentsUntagged: number; childrenDeleted: number } }> =>
    fetchJSON(`${API_BASE_URL}/library/folders/${id}?recursive=${recursive}`, {
      method: 'DELETE',
    }),

  // Document tagging
  getFolderDocuments: (
    folderId: string,
    includeDescendants = false
  ): Promise<{ success: boolean; data: string[] }> =>
    fetchJSON(
      `${API_BASE_URL}/library/folders/${folderId}/documents${includeDescendants ? '?includeDescendants=true' : ''}`
    ),

  tagDocument: (folderId: string, documentId: string): Promise<{ success: boolean; message: string; data: FolderDocument }> =>
    fetchJSON(`${API_BASE_URL}/library/folders/${folderId}/documents`, {
      method: 'POST',
      body: JSON.stringify({ documentId }),
    }),

  untagDocument: (folderId: string, documentId: string): Promise<{ success: boolean; message: string }> =>
    fetchJSON(`${API_BASE_URL}/library/folders/${folderId}/documents/${documentId}`, {
      method: 'DELETE',
    }),

  getDocumentFolders: (documentId: string): Promise<{ success: boolean; data: Folder[] }> =>
    fetchJSON(`${API_BASE_URL}/library/documents/${documentId}/folders`),

  // Search
  searchFolders: (query: string): Promise<{ success: boolean; data: Folder[] }> =>
    fetchJSON(`${API_BASE_URL}/library/search?q=${encodeURIComponent(query)}`),

  // Constants
  getIcons: (): Promise<{ success: boolean; data: string[] }> =>
    fetchJSON(`${API_BASE_URL}/library/icons`),

  getColors: (): Promise<{ success: boolean; data: string[] }> =>
    fetchJSON(`${API_BASE_URL}/library/colors`),
};

export default libraryApi;
