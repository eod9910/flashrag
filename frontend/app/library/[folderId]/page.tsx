"use client"

import { useState, useEffect, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { useLibrary } from "@/lib/library-context"
import { libraryApi, FolderTreeNode } from "@/lib/library-api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  ArrowLeft,
  FileText,
  Loader2,
  AlertCircle,
  BookMarked,
  Folder,
  FolderOpen,
  BookOpen,
  FlaskConical,
  Calculator,
  Globe,
  GraduationCap,
  Music,
  Palette,
  Code,
  Cpu,
  Heart,
  Star,
  Bookmark,
  Lightbulb,
  Target,
  Trophy,
  Users,
  Briefcase,
  MessageSquare,
  MoreVertical,
  Trash2,
  FolderMinus,
  AlertTriangle,
} from "lucide-react"
import Link from "next/link"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

// Icon mapping
const iconMap: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  folder: Folder,
  "folder-open": FolderOpen,
  book: BookOpen,
  "book-open": BookOpen,
  flask: FlaskConical,
  calculator: Calculator,
  globe: Globe,
  "graduation-cap": GraduationCap,
  music: Music,
  palette: Palette,
  code: Code,
  cpu: Cpu,
  heart: Heart,
  star: Star,
  bookmark: Bookmark,
  "file-text": FileText,
  lightbulb: Lightbulb,
  target: Target,
  trophy: Trophy,
  users: Users,
  briefcase: Briefcase,
}

interface DocumentInfo {
  id: string
  file_path: string
  status: string
  content_summary?: string
  content_length?: number
  updated_at: string
  metadata?: {
    original_filename?: string
    suggestedTitle?: string
  }
  flashcardCount?: number
  synopsisCount?: number
  hasCrd?: boolean
}

export default function LibraryFolderPage() {
  const params = useParams()
  const router = useRouter()
  const folderId = params.folderId as string
  const { folders, deleteFolder, refreshFolders } = useLibrary()
  
  const [folder, setFolder] = useState<FolderTreeNode | null>(null)
  const [subfolders, setSubfolders] = useState<FolderTreeNode[]>([])
  const [documents, setDocuments] = useState<DocumentInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Delete state
  const [folderToDelete, setFolderToDelete] = useState<FolderTreeNode | null>(null)
  const [documentToRemove, setDocumentToRemove] = useState<DocumentInfo | null>(null) // Remove from folder only
  const [documentToDelete, setDocumentToDelete] = useState<DocumentInfo | null>(null) // Permanent delete
  const [isDeleting, setIsDeleting] = useState(false)
  
  // Find folder from context
  useEffect(() => {
    const findFolder = (nodes: FolderTreeNode[], id: string): FolderTreeNode | null => {
      for (const node of nodes) {
        if (node.id === id) return node
        if (node.children) {
          const found = findFolder(node.children, id)
          if (found) return found
        }
      }
      return null
    }
    
    const found = findFolder(folders, folderId)
    setFolder(found)
    setSubfolders(found?.children || [])
  }, [folders, folderId])
  
  // Fetch documents with study materials info
  const fetchDocuments = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      
      const folderDocsResponse = await libraryApi.getFolderDocuments(folderId)
      if (!folderDocsResponse.success) {
        throw new Error("Failed to fetch folder documents")
      }
      
      const documentIds = folderDocsResponse.data
      
      if (documentIds.length === 0) {
        setDocuments([])
        return
      }
      
      const response = await fetch('/api/documents/library')
      if (!response.ok) {
        throw new Error("Failed to fetch document library")
      }
      
      const libraryData = await response.json()
      const allDocs = [
        ...(libraryData.statuses?.QUEUED || []),
        ...(libraryData.statuses?.PROCESSING || []),
        ...(libraryData.statuses?.PROCESSED || []),
        ...(libraryData.statuses?.FAILED || []),
      ]
      
      const folderDocs = allDocs.filter((doc: DocumentInfo) => documentIds.includes(doc.id))
      
      // Fetch study materials info
      const docsWithMaterials = await Promise.all(
        folderDocs.map(async (doc: DocumentInfo) => {
          try {
            const studyResponse = await fetch(`/api/documents/${doc.id}/study-materials`)
            if (studyResponse.ok) {
              const studyResult = await studyResponse.json()
              const studyData = studyResult.data || studyResult
              
              // Count flashcards from array
              const flashcards = Array.isArray(studyData.flashcards) ? studyData.flashcards : []
              
              // Count chapter synopses from array
              const chapterSynopses = Array.isArray(studyData.chapterSynopses) ? studyData.chapterSynopses : []
              
              // Check for CRD (stored CRDs are in a separate location, check via metadata or crd field)
              const hasCrd = !!studyData.crd || !!studyData.crd_graph || (studyData.metadata?.hasCrd === true)
              
              return {
                ...doc,
                flashcardCount: flashcards.length,
                synopsisCount: chapterSynopses.length,
                hasCrd,
              }
            }
          } catch (err) {
            console.error(`Error fetching study materials for ${doc.id}:`, err)
          }
          return doc
        })
      )
      
      setDocuments(docsWithMaterials)
      
    } catch (err: any) {
      console.error("Error fetching folder documents:", err)
      setError(err.message || "Failed to load documents")
    } finally {
      setLoading(false)
    }
  }, [folderId])
  
  useEffect(() => {
    fetchDocuments()
  }, [fetchDocuments])
  
  // Handle subfolder deletion
  const handleDeleteSubfolder = async () => {
    if (!folderToDelete) return
    
    setIsDeleting(true)
    try {
      await deleteFolder(folderToDelete.id)
      setFolderToDelete(null)
    } catch (err) {
      console.error("Failed to delete subfolder:", err)
    } finally {
      setIsDeleting(false)
    }
  }
  
  // Handle removing document from folder (untag only, document remains in system)
  const handleRemoveFromFolder = async () => {
    if (!documentToRemove) return
    
    setIsDeleting(true)
    try {
      await libraryApi.untagDocument(folderId, documentToRemove.id)
      
      // Remove from local state
      setDocuments(prev => prev.filter(d => d.id !== documentToRemove.id))
      setDocumentToRemove(null)
      
      // Refresh folders to update counts
      refreshFolders()
    } catch (err) {
      console.error("Failed to remove document from folder:", err)
    } finally {
      setIsDeleting(false)
    }
  }
  
  // Handle document deletion (permanently deletes the document and all study materials)
  const handleDeleteDocument = async () => {
    if (!documentToDelete) return
    
    setIsDeleting(true)
    try {
      // First untag from this folder
      await libraryApi.untagDocument(folderId, documentToDelete.id)
      
      // Then permanently delete the document
      const response = await fetch(`/api/documents/${documentToDelete.id}`, {
        method: 'DELETE',
      })
      
      if (!response.ok) {
        throw new Error("Failed to delete document")
      }
      
      // Remove from local state
      setDocuments(prev => prev.filter(d => d.id !== documentToDelete.id))
      setDocumentToDelete(null)
      
      // Refresh folders to update counts
      refreshFolders()
    } catch (err) {
      console.error("Failed to delete document:", err)
    } finally {
      setIsDeleting(false)
    }
  }
  
  const IconComponent = folder ? (iconMap[folder.icon] || FileText) : FileText
  
  return (
    <div className="container py-6">
      {/* Back button and header */}
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        
        {folder ? (
          <div className="flex items-center gap-3">
            <div
              className="h-12 w-12 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: folder.color + "20" }}
            >
              <IconComponent className="h-6 w-6" style={{ color: folder.color }} />
            </div>
            <div>
              <h1 className="text-3xl font-bold">{folder.name}</h1>
              {folder.description && (
                <p className="text-muted-foreground">{folder.description}</p>
              )}
            </div>
          </div>
        ) : (
          <h1 className="text-3xl font-bold">Subject</h1>
        )}
      </div>
      
      {/* Stats */}
      <div className="flex gap-4 mb-6">
        <Card className="w-40">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardDescription className="text-xs">Subfolders</CardDescription>
            <CardTitle className="text-xl">{subfolders.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="w-40">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardDescription className="text-xs">Documents</CardDescription>
            <CardTitle className="text-xl">{documents.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>
      
      {/* Subfolders */}
      {subfolders.length > 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold mb-4">Subfolders</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {subfolders.map((subfolder) => {
              const SubfolderIcon = iconMap[subfolder.icon] || Folder
              return (
                <Card 
                  key={subfolder.id} 
                  className="group hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => router.push(`/library/${subfolder.id}`)}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="h-8 w-8 rounded-lg flex items-center justify-center"
                          style={{ backgroundColor: subfolder.color + "20" }}
                        >
                          <SubfolderIcon className="h-4 w-4" style={{ color: subfolder.color }} />
                        </div>
                        <CardTitle className="text-base">{subfolder.name}</CardTitle>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setFolderToDelete(subfolder)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardHeader>
                  <CardFooter className="pt-0 pb-3">
                    <span className="text-xs text-muted-foreground">
                      {subfolder.documentCount || 0} documents
                    </span>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        </div>
      )}
      
      {/* Documents */}
      <h2 className="text-lg font-semibold mb-4">Documents</h2>
      {loading ? (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <span className="ml-2 text-muted-foreground">Loading documents...</span>
        </div>
      ) : error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : documents.length === 0 ? (
        <div className="text-center py-12">
          <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">No documents in this subject</h3>
          <p className="text-muted-foreground mb-4">
            Add documents from the Document Module to start studying.
          </p>
          <Button asChild>
            <Link href="/upload/library">Go to Document Module</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {documents.map((doc) => {
            const docName = doc.metadata?.original_filename || doc.file_path
            const docTitle = doc.metadata?.suggestedTitle || docName
            return (
              <Card key={doc.id} className="group hover:shadow-md transition-shadow">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center">
                        <FileText className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">
                          <Link
                            href={`/upload/documents/${encodeURIComponent(doc.id)}`}
                            className="hover:underline"
                          >
                            {docTitle}
                          </Link>
                        </CardTitle>
                        <CardDescription className="text-xs">{docName}</CardDescription>
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => setDocumentToRemove(doc)}
                        >
                          <FolderMinus className="h-4 w-4 mr-2" />
                          Remove from Subject
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => setDocumentToDelete(doc)}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete Permanently
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>
                <CardContent className="pb-2">
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1.5">
                      <BookMarked className="h-4 w-4 text-blue-500" />
                      <span className={doc.flashcardCount ? "font-medium" : "text-muted-foreground"}>
                        {doc.flashcardCount || 0} flashcards
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <FileText className="h-4 w-4 text-green-500" />
                      <span className={doc.synopsisCount ? "font-medium" : "text-muted-foreground"}>
                        {doc.synopsisCount || 0} synopses
                      </span>
                    </div>
                    {doc.hasCrd && (
                      <Badge variant="outline" className="text-xs">CRD Ready</Badge>
                    )}
                  </div>
                </CardContent>
                <CardFooter className="pt-2 flex flex-wrap gap-2">
                  {/* Study Flashcards - goes to Flashcard Module */}
                  {doc.flashcardCount && doc.flashcardCount > 0 ? (
                    <Button asChild size="sm">
                      <Link href={`/study/flashcards?docId=${encodeURIComponent(doc.id)}`}>
                        <BookMarked className="h-4 w-4 mr-1" />
                        Study Flashcards
                      </Link>
                    </Button>
                  ) : (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/upload/study-materials?docId=${encodeURIComponent(doc.id)}`}>
                        Generate Flashcards
                      </Link>
                    </Button>
                  )}
                  
                  {/* Viewing goes to the document; only generating goes to the
                      generator. */}
                  {doc.synopsisCount && doc.synopsisCount > 0 ? (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/upload/documents/${encodeURIComponent(doc.id)}?tab=synopsis`}>
                        <FileText className="h-4 w-4 mr-1" />
                        View Synopsis
                      </Link>
                    </Button>
                  ) : (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/upload/study-materials?docId=${encodeURIComponent(doc.id)}`}>
                        Generate Synopsis
                      </Link>
                    </Button>
                  )}
                  
                  {/* Straight into the discussion with this document loaded,
                      rather than the module's front page. */}
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/query/chat?docId=${encodeURIComponent(doc.id)}`}>
                      <MessageSquare className="h-4 w-4 mr-1" />
                      Discuss
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}

      {/* Delete Subfolder Confirmation Dialog */}
      <AlertDialog open={!!folderToDelete} onOpenChange={(open) => !open && setFolderToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Subfolder</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{folderToDelete?.name}"? This will permanently remove the subfolder 
              and all its contents. Documents will be untagged but not deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSubfolder}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Remove from Subject Confirmation Dialog */}
      <AlertDialog open={!!documentToRemove} onOpenChange={(open) => !open && setDocumentToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove from Subject</AlertDialogTitle>
            <AlertDialogDescription>
              Remove "{documentToRemove?.metadata?.suggestedTitle || documentToRemove?.metadata?.original_filename || documentToRemove?.file_path}" from this subject?
              <br /><br />
              The document will still exist in the Document Module and can be re-added to any subject later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveFromFolder}
              disabled={isDeleting}
            >
              {isDeleting ? "Removing..." : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Document PERMANENTLY Confirmation Dialog */}
      <AlertDialog open={!!documentToDelete} onOpenChange={(open) => !open && setDocumentToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Permanent Deletion Warning
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              <p>
                <strong>You are about to permanently delete:</strong>
              </p>
              <p className="font-medium text-foreground">
                "{documentToDelete?.metadata?.suggestedTitle || documentToDelete?.metadata?.original_filename || documentToDelete?.file_path}"
              </p>
              <div className="bg-destructive/10 border border-destructive/20 rounded-md p-3 text-sm">
                <p className="font-semibold text-destructive mb-1">This action cannot be undone!</p>
                <p>The following will be permanently deleted:</p>
                <ul className="list-disc list-inside mt-1 space-y-0.5">
                  <li>The document file</li>
                  <li>All flashcards ({documentToDelete?.flashcardCount || 0})</li>
                  <li>All synopses ({documentToDelete?.synopsisCount || 0})</li>
                  <li>All CRD data</li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteDocument}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Yes, Delete Permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
