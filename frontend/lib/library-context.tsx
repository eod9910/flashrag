"use client"

import React, { createContext, useContext, useState, useCallback, useEffect } from "react"
import { libraryApi, FolderTreeNode, Folder, CreateFolderInput, UpdateFolderInput } from "./library-api"

interface LibraryContextType {
  folders: FolderTreeNode[]
  loading: boolean
  error: string | null
  refreshFolders: () => Promise<void>
  createFolder: (input: CreateFolderInput) => Promise<Folder | null>
  updateFolder: (id: string, input: UpdateFolderInput) => Promise<Folder | null>
  deleteFolder: (id: string, recursive?: boolean) => Promise<boolean>
  tagDocument: (folderId: string, documentId: string) => Promise<boolean>
  untagDocument: (folderId: string, documentId: string) => Promise<boolean>
}

const LibraryContext = createContext<LibraryContextType | null>(null)

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [folders, setFolders] = useState<FolderTreeNode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Fetch all folders
  const refreshFolders = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await libraryApi.getFolderTree()
      if (response.success) {
        setFolders(response.data)
      }
    } catch (err) {
      console.error("Error fetching folders:", err)
      setError("Failed to load folders")
    } finally {
      setLoading(false)
    }
  }, [])

  // Initial fetch
  useEffect(() => {
    refreshFolders()
  }, [refreshFolders])

  // Create folder and refresh
  const createFolder = useCallback(async (input: CreateFolderInput): Promise<Folder | null> => {
    try {
      const response = await libraryApi.createFolder(input)
      if (response.success) {
        await refreshFolders() // Refresh after creation
        return response.data
      }
      return null
    } catch (err) {
      console.error("Error creating folder:", err)
      return null
    }
  }, [refreshFolders])

  // Update folder and refresh
  const updateFolder = useCallback(async (id: string, input: UpdateFolderInput): Promise<Folder | null> => {
    try {
      const response = await libraryApi.updateFolder(id, input)
      if (response.success) {
        await refreshFolders() // Refresh after update
        return response.data
      }
      return null
    } catch (err) {
      console.error("Error updating folder:", err)
      return null
    }
  }, [refreshFolders])

  // Delete folder and refresh
  const deleteFolder = useCallback(async (id: string, recursive = false): Promise<boolean> => {
    try {
      const response = await libraryApi.deleteFolder(id, recursive)
      if (response.success) {
        await refreshFolders() // Refresh after deletion
        return true
      }
      return false
    } catch (err) {
      console.error("Error deleting folder:", err)
      return false
    }
  }, [refreshFolders])

  // Tag document to folder and refresh
  const tagDocument = useCallback(async (folderId: string, documentId: string): Promise<boolean> => {
    try {
      const response = await libraryApi.tagDocument(folderId, documentId)
      if (response.success) {
        await refreshFolders() // Refresh to update document counts
        return true
      }
      return false
    } catch (err) {
      console.error("Error tagging document:", err)
      return false
    }
  }, [refreshFolders])

  // Untag document from folder and refresh
  const untagDocument = useCallback(async (folderId: string, documentId: string): Promise<boolean> => {
    try {
      const response = await libraryApi.untagDocument(folderId, documentId)
      if (response.success) {
        await refreshFolders() // Refresh to update document counts
        return true
      }
      return false
    } catch (err) {
      console.error("Error untagging document:", err)
      return false
    }
  }, [refreshFolders])

  return (
    <LibraryContext.Provider
      value={{
        folders,
        loading,
        error,
        refreshFolders,
        createFolder,
        updateFolder,
        deleteFolder,
        tagDocument,
        untagDocument,
      }}
    >
      {children}
    </LibraryContext.Provider>
  )
}

export function useLibrary() {
  const context = useContext(LibraryContext)
  if (!context) {
    throw new Error("useLibrary must be used within a LibraryProvider")
  }
  return context
}
