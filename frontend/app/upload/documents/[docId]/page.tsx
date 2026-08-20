"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import axios from "axios"
import { ArrowLeft, FileText, Loader2, MessageSquare, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { StudyMaterialsViewer } from "@/components/study-materials-viewer"

interface DocumentMeta {
  id: string
  file_path?: string
  metadata?: {
    original_filename?: string
    suggestedTitle?: string
  }
}

/**
 * A document: what it says, and what has been made from it.
 *
 * Reading a synopsis and building one are different jobs. The generator carries
 * model settings, chapter pickers, regenerate and delete; none of that belongs
 * in front of someone who only wants to read. This page is the reading side,
 * and links out to the generator when there is nothing to read yet.
 */
export default function DocumentPage() {
  const params = useParams()
  const docId = params.docId as string
  const searchParams = useSearchParams()
  const tab = searchParams.get("tab") === "flashcards" ? "flashcards" : "synopsis"

  const [document, setDocument] = useState<DocumentMeta | null>(null)
  const [hasMaterials, setHasMaterials] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      const [libraryResult, existsResult] = await Promise.allSettled([
        axios.get(`/api/documents/library`),
        axios.get(`/api/documents/${docId}/study-materials/exists`),
      ])

      if (cancelled) return

      if (libraryResult.status === "fulfilled") {
        const statuses = libraryResult.value.data?.statuses || {}
        const all: DocumentMeta[] = Object.values(statuses).flat() as DocumentMeta[]
        setDocument(all.find((d) => d.id === docId) || null)
      }

      setHasMaterials(
        existsResult.status === "fulfilled"
          ? Boolean(existsResult.value.data?.exists)
          : false
      )
    }

    load()
    return () => {
      cancelled = true
    }
  }, [docId])

  const title =
    document?.metadata?.suggestedTitle ||
    document?.metadata?.original_filename ||
    document?.file_path ||
    "Document"

  return (
    <div className="container max-w-screen-xl mx-auto py-8">
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/upload/library">
          <ArrowLeft className="h-4 w-4 mr-1" />
          Library
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold">{title}</h1>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <a
              href={`/api/documents/${encodeURIComponent(docId)}/content?format=original`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <FileText className="h-4 w-4 mr-2" />
              Read document
            </a>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/query/chat?docId=${encodeURIComponent(docId)}`}>
              <MessageSquare className="h-4 w-4 mr-2" />
              Discuss
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/upload/study-materials?docId=${encodeURIComponent(docId)}`}>
              <Sparkles className="h-4 w-4 mr-2" />
              Generate materials
            </Link>
          </Button>
        </div>
      </div>

      {hasMaterials === null && (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading study materials...
        </div>
      )}

      {hasMaterials === false && (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground mb-4">
            Nothing has been made from this document yet.
          </p>
          <Button asChild>
            <Link href={`/upload/study-materials?docId=${encodeURIComponent(docId)}`}>
              <Sparkles className="h-4 w-4 mr-2" />
              Generate a synopsis and flashcards
            </Link>
          </Button>
        </Card>
      )}

      {hasMaterials === true && (
        <StudyMaterialsViewer documentId={docId} defaultTab={tab} />
      )}
    </div>
  )
}
