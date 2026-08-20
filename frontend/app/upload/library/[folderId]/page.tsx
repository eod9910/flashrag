"use client"

import { useState, useEffect, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { useLibrary } from "@/lib/library-context"
import { libraryApi, FolderTreeNode } from "@/lib/library-api"
import { FolderDialog } from "@/components/library/folder-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  ArrowLeft,
  FileText,
  Loader2,
  AlertCircle,
  BookMarked,
  Trash2,
  X,
  Folder,
  FolderPlus,
  Plus,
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
} from "lucide-react"
import Link from "next/link"
import { useToast } from "@/hooks/use-toast"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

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
  // Study materials info
  flashcardCount?: number
  synopsisCount?: number
  hasCrd?: boolean
}

export default function FolderDetailPage() {
  const params = useParams()
  const router = useRouter()
  const folderId = params.folderId as string
  const { toast } = useToast()
  const { folders, refreshFolders } = useLibrary()
  
  const [folder, setFolder] = useState<FolderTreeNode | null>(null)
  const [subfolders, setSubfolders] = useState<FolderTreeNode[]>([])
  const [documents, setDocuments] = useState<DocumentInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Dialog for creating subfolder
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [dialogLoading, setDialogLoading] = useState(false)
  
  // Find folder from context and get its subfolders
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
  
  // Fetch documents in this folder with study materials info
  const fetchDocuments = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      
      // Everything filed under this subject, including anything sitting in its
      // sub-subjects, so a parent is not shown as empty.
      const folderDocsResponse = await libraryApi.getFolderDocuments(folderId, true)
      if (!folderDocsResponse.success) {
        throw new Error("Failed to fetch folder documents")
      }
      
      const documentIds = folderDocsResponse.data
      
      if (documentIds.length === 0) {
        setDocuments([])
        return
      }
      
      // Fetch document details from backend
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
      
      // Filter to only documents in this folder
      const folderDocs = allDocs.filter((doc: DocumentInfo) => documentIds.includes(doc.id))
      
      // Fetch study materials info for each document
      const docsWithMaterials = await Promise.all(
        folderDocs.map(async (doc: DocumentInfo) => {
          try {
            const studyResponse = await fetch(`/api/documents/${doc.id}/study-materials`)
            if (studyResponse.ok) {
              const studyResult = await studyResponse.json()
              // The endpoint answers { success, data }, and counts are the
              // lengths of the arrays inside it. Reading counts off the
              // envelope produced 0 for documents that in fact had hundreds
              // of cards, so every one of them offered to generate again.
              const studyData = studyResult.data || studyResult

              const flashcards = Array.isArray(studyData.flashcards) ? studyData.flashcards : []
              const chapterSynopses = Array.isArray(studyData.chapterSynopses) ? studyData.chapterSynopses : []

              return {
                ...doc,
                flashcardCount: flashcards.length,
                synopsisCount: chapterSynopses.length,
                hasCrd: !!studyData.crd || !!studyData.crd_graph || studyData.metadata?.hasCrd === true,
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
  
  // Create subfolder
  const handleCreateSubfolder = async (data: { name: string; icon: string; color: string; description: string }) => {
    try {
      setDialogLoading(true)
      await libraryApi.createFolder({
        ...data,
        parentId: folderId,
      })
      setCreateDialogOpen(false)
      await refreshFolders()
      toast({
        title: "Subfolder created",
        description: `${data.name} has been created.`,
      })
    } catch (err) {
      console.error("Error creating subfolder:", err)
      toast({
        title: "Error",
        description: "Failed to create subfolder.",
        variant: "destructive",
      })
    } finally {
      setDialogLoading(false)
    }
  }
  
  // Remove document from folder
  const handleRemoveFromFolder = async (documentId: string, documentName: string) => {
    try {
      await libraryApi.untagDocument(folderId, documentId)
      toast({
        title: "Removed from folder",
        description: `${documentName} has been removed from this subject.`,
      })
      await fetchDocuments()
      await refreshFolders()
    } catch (err) {
      console.error("Error removing document:", err)
      toast({
        title: "Error",
        description: "Failed to remove document from folder.",
        variant: "destructive",
      })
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
      
      {/* Stats and Actions */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex gap-4">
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
        <Button onClick={() => setCreateDialogOpen(true)}>
          <FolderPlus className="h-4 w-4 mr-2" />
          New Subfolder
        </Button>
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
                  className="hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => router.push(`/upload/library/${subfolder.id}`)}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-3">
                      <div
                        className="h-8 w-8 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: subfolder.color + "20" }}
                      >
                        <SubfolderIcon className="h-4 w-4" style={{ color: subfolder.color }} />
                      </div>
                      <CardTitle className="text-base">{subfolder.name}</CardTitle>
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
      
      {/* Documents section */}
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
            Assign documents to this subject from the Document Library.
          </p>
          <Button asChild>
            <Link href="/upload/library">Go to Library</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {documents.map((doc) => {
            const docName = doc.metadata?.original_filename || doc.file_path
            const docTitle = doc.metadata?.suggestedTitle || docName
            return (
              <Card key={doc.id} className="hover:shadow-md transition-shadow">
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
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" title="Remove from subject">
                          <X className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Remove from subject?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will remove "{docName}" from {folder?.name || "this subject"}.
                            The document will not be deleted, just unassigned.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => handleRemoveFromFolder(doc.id, docName)}>
                            Remove
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </CardHeader>
                <CardContent className="pb-2">
                  {/* Study Materials Summary */}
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
                        <Plus className="h-4 w-4 mr-1" />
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
                        <Plus className="h-4 w-4 mr-1" />
                        Generate Synopsis
                      </Link>
                    </Button>
                  )}
                  
                  {/* Straight into the discussion with this document loaded,
                      rather than the module's front page. */}
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/query/chat?docId=${encodeURIComponent(doc.id)}`}>
                      Discuss
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}
      
      {/* Create Subfolder Dialog */}
      <FolderDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        mode="create"
        parentFolder={folder}
        onSubmit={handleCreateSubfolder}
        isLoading={dialogLoading}
      />
    </div>
  )
}
