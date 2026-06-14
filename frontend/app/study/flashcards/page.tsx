"use client"

import { useState, useEffect, useCallback } from "react"
import { useSearchParams } from "next/navigation"
import { StudyMaterialsViewer } from "@/components/study-materials-viewer"
import { Button } from "@/components/ui/button"
import { Loader2, FolderOpen, ArrowLeft } from "lucide-react"
import Link from "next/link"

interface TocItem {
  heading: string
  type: "chapter" | "study_section" | "reference_section" | "front_matter" | "junk"
}

export default function FlashcardStudyPage() {
  const searchParams = useSearchParams()
  const docId = searchParams.get("docId")
  
  const [loading, setLoading] = useState(true)
  const [documentTitle, setDocumentTitle] = useState<string>("")
  const [tocItems, setTocItems] = useState<TocItem[]>([])
  const [allChapters, setAllChapters] = useState<string[]>([])
  const [showViewer, setShowViewer] = useState(false)
  
  // Fetch document info and TOC
  const fetchDocumentInfo = useCallback(async () => {
    if (!docId) {
      setLoading(false)
      return
    }
    
    setLoading(true)
    
    try {
      // Fetch document metadata
      const metaResponse = await fetch(`/api/documents/${docId}`)
      if (metaResponse.ok) {
        const metaData = await metaResponse.json()
        setDocumentTitle(
          metaData.metadata?.suggestedTitle || 
          metaData.metadata?.original_filename || 
          "Study Materials"
        )
      }
      
      // Fetch TOC items
      const tocResponse = await fetch(`/api/documents/${docId}/docling-headings`)
      if (tocResponse.ok) {
        const tocData = await tocResponse.json()
        if (tocData.success && Array.isArray(tocData.data)) {
          setTocItems(tocData.data)
          // Extract chapter headings
          const chapters = tocData.data
            .filter((item: TocItem) => item.type === "chapter")
            .map((item: TocItem) => item.heading)
          setAllChapters(chapters)
        }
      }
      
      setShowViewer(true)
    } catch (err) {
      console.error("Error fetching document info:", err)
    } finally {
      setLoading(false)
    }
  }, [docId])
  
  useEffect(() => {
    fetchDocumentInfo()
  }, [fetchDocumentInfo])
  
  // No document selected
  if (!docId) {
    return (
      <div className="h-full w-full p-4 md:p-6 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-center">
          <FolderOpen className="h-12 w-12 text-muted-foreground" />
          <h2 className="text-xl font-semibold">No Document Selected</h2>
          <p className="text-muted-foreground max-w-md">
            Select a document from the Library to study its flashcards.
          </p>
          <Button asChild>
            <Link href="/library">Go to Library</Link>
          </Button>
        </div>
      </div>
    )
  }
  
  // Loading state
  if (loading) {
    return (
      <div className="h-full w-full p-4 md:p-6 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-muted-foreground">Loading flashcards...</p>
        </div>
      </div>
    )
  }
  
  // Show the viewer
  if (showViewer) {
    return (
      <div className="h-full w-full p-4 md:p-6">
        <div className="max-w-4xl mx-auto">
          {/* Back button */}
          <Button variant="ghost" size="sm" asChild className="mb-4">
            <Link href="/library">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Library
            </Link>
          </Button>
          
          {/* Study Materials Viewer */}
          <StudyMaterialsViewer
            documentId={docId}
            allChapters={allChapters}
            tocItems={tocItems}
            onClose={() => setShowViewer(false)}
          />
        </div>
      </div>
    )
  }
  
  return null
}
