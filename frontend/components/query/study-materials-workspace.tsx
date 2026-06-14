"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import axios from "axios"
import Link from "next/link"
import {
  BookMarked,
  RefreshCcw,
  Search,
  Sparkles,
  ExternalLink,
  Trash2,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { StudyMaterialsViewer } from "@/components/study-materials-viewer"

export interface LibraryDocument {
  id: string
  file_path: string
  content_summary: string
  status: string
  metadata?: {
    suggestedTitle?: string
    summary?: string
    keywords?: string[]
  }
}

export function StudyMaterialsWorkspace({ initialDocumentId }: { initialDocumentId?: string }) {
  const [libraryDocs, setLibraryDocs] = useState<LibraryDocument[]>([])
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(false)
  const [libraryError, setLibraryError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")

  const [activeDocument, setActiveDocument] = useState<LibraryDocument | null>(null)

  // Study materials state
  const [hasStudyMaterials, setHasStudyMaterials] = useState(false)
  const [isGeneratingMaterials, setIsGeneratingMaterials] = useState(false)
  const [showStudyMaterials, setShowStudyMaterials] = useState(false)
  const [viewerKey, setViewerKey] = useState(0)

  // Flashcard sets (chapters/sections) for scoped generation + viewing
  const [flashcardSets, setFlashcardSets] = useState<Array<{ reference: string; count: number }>>([])
  const [activeFlashcardSet, setActiveFlashcardSet] = useState<string>("all")

  // CRD build (Docling-canonical chapter headings)
  const [doclingChapterHeadings, setDoclingChapterHeadings] = useState<string[]>([])
  const [tocChapters, setTocChapters] = useState<string[]>([])
  const [tocStudySections, setTocStudySections] = useState<string[]>([])
  const [tocItems, setTocItems] = useState<
    Array<{
      heading: string
      type: "chapter" | "study_section" | "reference_section" | "front_matter" | "junk"
      confidence: number
      why: string
    }>
  >([])
  const [includeStudySections, setIncludeStudySections] = useState<boolean>(true)
  const [tocForcedOnceForDocId, setTocForcedOnceForDocId] = useState<string | null>(null)
  const [crdHeading, setCrdHeading] = useState<string>("")
  const [isBuildingCrd, setIsBuildingCrd] = useState(false)
  const [isAppendingCrdFlashcards, setIsAppendingCrdFlashcards] = useState(false)
  const [lastCrdSummary, setLastCrdSummary] = useState<
    | null
    | {
        chapter: { id: string; title: string; sha256: string }
        counts: { nodes: number; edges: number }
        deckplan: { estimated_min_cards?: number; node_type_counts?: Record<string, number> }
      }
  >(null)

  // Bulk CRD + flashcards
  const [bulkSelected, setBulkSelected] = useState<Record<string, boolean>>({})
  const [bulkForceRebuild, setBulkForceRebuild] = useState(false)
  const [isBulkRunning, setIsBulkRunning] = useState(false)
  const [bulkStep, setBulkStep] = useState<"none" | "crd_only" | "crd_and_flashcards">("none")
  const [bulkStatusByHeading, setBulkStatusByHeading] = useState<
    Record<
      string,
      {
        status:
          | "idle"
          | "queued"
          | "building_crd"
          | "crd_done"
          | "adding_flashcards"
          | "adding_synopsis"
          | "done"
          | "failed"
          | "skipped"
        message?: string
        counts?: { nodes?: number; edges?: number; added?: number; total?: number }
      }
    >
  >({})
  const bulkAbortRef = useRef(false)

  // Study material settings (should always be visible here)
  const [studySubject, setStudySubject] = useState<string>("General")
  const [studyFlashcardTypes, setStudyFlashcardTypes] = useState<string[]>(["question-answer", "term-definition"])
  const [studyDifficultyLevel, setStudyDifficultyLevel] = useState<"beginner" | "intermediate" | "advanced" | "mixed">(
    "mixed",
  )
  const [studyCardsToGenerate, setStudyCardsToGenerate] = useState<number>(30)
  const [studyNotesDetail, setStudyNotesDetail] = useState<"brief" | "standard" | "comprehensive">("standard")

  const toggleFlashcardType = (t: string) => {
    setStudyFlashcardTypes((prev) => {
      const set = new Set(prev)
      if (set.has(t)) set.delete(t)
      else set.add(t)
      const next = Array.from(set)
      return next.length ? next : prev
    })
  }

  const fetchLibrary = useCallback(async () => {
    setIsLoadingLibrary(true)
    setLibraryError(null)
    try {
      const response = await axios.get("/api/documents/library")
      const fetchedStatuses = response.data?.statuses
      let allDocs: LibraryDocument[] = []
      if (fetchedStatuses && typeof fetchedStatuses === "object") {
        Object.values(fetchedStatuses).forEach((statusList: any) => {
          if (Array.isArray(statusList)) {
            allDocs = allDocs.concat(statusList as LibraryDocument[])
          }
        })
        setLibraryDocs(allDocs)
      } else {
        setLibraryDocs([])
        setLibraryError("Received invalid library data format.")
      }
    } catch (error: any) {
      setLibraryError(error.message || "Failed to load library.")
      setLibraryDocs([])
    } finally {
      setIsLoadingLibrary(false)
    }
  }, [])

  useEffect(() => {
    fetchLibrary()
  }, [fetchLibrary])

  // Preselect doc from query string (if provided)
  useEffect(() => {
    if (!initialDocumentId) return
    if (!libraryDocs.length) return
    const match = libraryDocs.find((d) => String(d.id) === String(initialDocumentId))
    if (match) setActiveDocument(match)
    // intentionally do not include setActiveDocument in deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDocumentId, libraryDocs])

  const filteredDocuments = useMemo(() => {
    return libraryDocs.filter((doc) => {
      const title = doc.metadata?.suggestedTitle || doc.file_path
      const q = searchQuery.trim().toLowerCase()
      if (!q) return true
      return title.toLowerCase().includes(q) || doc.id.toLowerCase().includes(q)
    })
  }, [libraryDocs, searchQuery])

  const checkStudyMaterialsExist = useCallback(async (docId: string) => {
    try {
      const response = await axios.get(`/api/documents/${docId}/study-materials/exists`)
      setHasStudyMaterials(Boolean(response.data?.exists))
    } catch {
      setHasStudyMaterials(false)
    }
  }, [])

  const fetchFlashcardSets = useCallback(async (docId: string) => {
    try {
      const res = await axios.get(`/api/documents/${docId}/flashcard-sets`, { timeout: 15_000 })
      const sets = res.data?.data?.sets
      setFlashcardSets(Array.isArray(sets) ? sets : [])
    } catch {
      setFlashcardSets([])
    }
  }, [])

  const fetchDoclingHeadings = useCallback(async (docId: string) => {
    try {
      // Prefer AI-parsed TOC (more accurate than heuristics)
      const res = await axios.get(`/api/documents/${docId}/toc/parse`, { timeout: 60_000 })
      const payload = res.data?.data
      const toc = payload?.toc
      const source = String(payload?.meta?.source || "")

      // If we previously cached a fallback (e.g., backend was down / model unavailable),
      // force one rebuild attempt to try to get a real AI classification.
      if (source === "fallback" && tocForcedOnceForDocId !== docId) {
        setTocForcedOnceForDocId(docId)
        const retry = await axios.get(`/api/documents/${docId}/toc/parse?force=true`, { timeout: 60_000 })
        const retryPayload = retry.data?.data
        const retryToc = retryPayload?.toc
        const retryItems = retryToc?.items
        const retryChapters = retryToc?.groups?.chapters
        const retryStudy = retryToc?.groups?.study_sections
        setTocItems(Array.isArray(retryItems) ? retryItems : [])
        setTocChapters(Array.isArray(retryChapters) ? retryChapters : [])
        setTocStudySections(Array.isArray(retryStudy) ? retryStudy : [])
        return
      }

      const items = toc?.items
      const chapters = toc?.groups?.chapters
      const study = toc?.groups?.study_sections
      setTocItems(Array.isArray(items) ? items : [])
      setTocChapters(Array.isArray(chapters) ? chapters : [])
      setTocStudySections(Array.isArray(study) ? study : [])
    } catch {
      // Fallback to heuristic chapter headings
      try {
        const res = await axios.get(`/api/documents/${docId}/docling-headings`, { timeout: 30_000 })
        const chapterHeadings = res.data?.data?.chapterHeadings
        const next = Array.isArray(chapterHeadings) ? chapterHeadings : []
        setTocChapters(next)
        setTocStudySections([])
        setTocItems(
          next.map((h: string) => ({
            heading: h,
            type: "chapter",
            confidence: 0.1,
            why: "Heuristic fallback (AI TOC unavailable).",
          })),
        )
      } catch {
        setTocChapters([])
        setTocStudySections([])
        setTocItems([])
      }
    }
  }, [tocForcedOnceForDocId])

  useEffect(() => {
    const next = includeStudySections ? [...tocChapters, ...tocStudySections] : [...tocChapters]
    setDoclingChapterHeadings(next)
  }, [includeStudySections, tocChapters, tocStudySections])

  const visibleTocItemsForBulk = useMemo(() => {
    const allowed = new Set<string>(doclingChapterHeadings.map((h) => String(h || "").trim()))
    return (Array.isArray(tocItems) ? tocItems : []).filter((it) => allowed.has(String(it?.heading || "").trim()))
  }, [doclingChapterHeadings, tocItems])

  const setBulkSelectAllChapters = useCallback(() => {
    const next: Record<string, boolean> = {}
    for (const it of visibleTocItemsForBulk) {
      // Select all visible items (chapters and study sections)
      next[it.heading] = true
    }
    setBulkSelected(next)
  }, [visibleTocItemsForBulk])

  const setBulkSelectAllVisible = useCallback(() => {
    const next: Record<string, boolean> = {}
    for (const it of visibleTocItemsForBulk) {
      next[it.heading] = true
    }
    setBulkSelected(next)
  }, [visibleTocItemsForBulk])

  const setBulkSelectNone = useCallback(() => {
    setBulkSelected({})
  }, [])

  const selectedHeadings = useMemo(() => {
    const keys = Object.keys(bulkSelected).filter((k) => bulkSelected[k])
    // Preserve the TOC order
    const order = new Map(visibleTocItemsForBulk.map((it, idx) => [it.heading, idx]))
    return keys.sort((a, b) => (order.get(a) ?? 999999) - (order.get(b) ?? 999999))
  }, [bulkSelected, visibleTocItemsForBulk])

  const refreshAllForDocument = useCallback(
    async (docId: string) => {
      await Promise.all([checkStudyMaterialsExist(docId), fetchFlashcardSets(docId), fetchDoclingHeadings(docId)])
      // Force refresh so the viewer refetches the JSON after deletes.
      setViewerKey((k) => k + 1)
    },
    [checkStudyMaterialsExist, fetchDoclingHeadings, fetchFlashcardSets],
  )

  const runBulk = useCallback(
    async ({ withFlashcards }: { withFlashcards: boolean }) => {
      if (!activeDocument) return
      if (!selectedHeadings.length) {
        alert("Select at least one chapter/section first.")
        return
      }

      const ok = confirm(
        withFlashcards
          ? `Build CRDs, flashcards, and synopses for ${selectedHeadings.length} selected item(s)?`
          : `Build CRDs for ${selectedHeadings.length} selected item(s)?`,
      )
      if (!ok) return

      setIsBulkRunning(true)
      setBulkStep(withFlashcards ? "crd_and_flashcards" : "crd_only")
      bulkAbortRef.current = false

      // Initialize statuses
      const init: Record<string, any> = {}
      for (const h of selectedHeadings) {
        init[h] = { status: "queued" }
      }
      setBulkStatusByHeading((prev) => ({ ...prev, ...init }))

      try {
        for (const heading of selectedHeadings) {
          if (bulkAbortRef.current) break

          setBulkStatusByHeading((prev) => ({
            ...prev,
            [heading]: { status: "building_crd" },
          }))

          try {
            const buildRes = await axios.post(
              `/api/documents/${activeDocument.id}/crd/build`,
              { heading, force: bulkForceRebuild },
              { timeout: 10 * 60 * 1000 },
            )

            const summary = buildRes.data?.data
            setBulkStatusByHeading((prev) => ({
              ...prev,
              [heading]: {
                status: withFlashcards ? "crd_done" : "done",
                counts: {
                  nodes: summary?.counts?.nodes,
                  edges: summary?.counts?.edges,
                },
                message: summary?.reused ? "CRD reused" : "CRD built",
              },
            }))

            if (!withFlashcards) continue

            if (bulkAbortRef.current) break

            setBulkStatusByHeading((prev) => ({
              ...prev,
              [heading]: {
                ...(prev[heading] || {}),
                status: "adding_flashcards",
              },
            }))

            const addRes = await axios.post(
              `/api/documents/${activeDocument.id}/crd/append-flashcards`,
              { heading },
              { timeout: 10 * 60 * 1000 },
            )
            const data = addRes.data?.data

            // Add synopsis (instant - no LLM call)
            if (bulkAbortRef.current) break

            setBulkStatusByHeading((prev) => ({
              ...prev,
              [heading]: {
                ...(prev[heading] || {}),
                status: "adding_synopsis",
                counts: {
                  ...(prev[heading]?.counts || {}),
                  added: data?.added,
                  total: data?.total,
                },
              },
            }))

            await axios.post(
              `/api/documents/${activeDocument.id}/crd/append-synopsis`,
              { heading },
              { timeout: 60 * 1000 }, // Should be fast - no LLM call
            )

            setBulkStatusByHeading((prev) => ({
              ...prev,
              [heading]: {
                status: "done",
                counts: {
                  ...(prev[heading]?.counts || {}),
                  added: data?.added,
                  total: data?.total,
                },
                message: `Added ${data?.added ?? 0} card(s) + synopsis`,
              },
            }))
          } catch (e: any) {
            const serverMessage = e?.response?.data?.message
            const serverError = e?.response?.data?.error
            setBulkStatusByHeading((prev) => ({
              ...prev,
              [heading]: {
                status: "failed",
                message: serverError || serverMessage || e?.message || "Failed",
              },
            }))
          }
        }
      } finally {
        setIsBulkRunning(false)
        setBulkStep("none")
        // Refresh counts/sets/materials
        if (activeDocument?.id) {
          await refreshAllForDocument(activeDocument.id)
        }

        // Generate completion summary
        setBulkStatusByHeading((prev) => {
          const entries = Object.entries(prev)
          const completed = entries.filter(([_, v]) => v.status === "done")
          const failed = entries.filter(([_, v]) => v.status === "failed")
          const aborted = bulkAbortRef.current

          // Show completion alert
          const summaryLines = [
            `✓ Completed: ${completed.length}`,
            `✗ Failed: ${failed.length}`,
            aborted ? "⚠ Aborted by user" : "",
          ].filter(Boolean)

          if (failed.length > 0) {
            summaryLines.push("", "Failed chapters:")
            failed.slice(0, 5).forEach(([h, v]) => {
              summaryLines.push(`  • ${h}: ${v.message || "Unknown error"}`)
            })
            if (failed.length > 5) {
              summaryLines.push(`  ... and ${failed.length - 5} more`)
            }
          }

          alert(`Bulk generation ${aborted ? "aborted" : "complete"}!\n\n${summaryLines.join("\n")}`)

          return prev
        })
      }
    },
    [activeDocument, bulkForceRebuild, refreshAllForDocument, selectedHeadings],
  )

  useEffect(() => {
    if (activeDocument?.id) {
      checkStudyMaterialsExist(activeDocument.id)
      fetchFlashcardSets(activeDocument.id)
      fetchDoclingHeadings(activeDocument.id)
      setShowStudyMaterials(false)
      setActiveFlashcardSet("all")
      setLastCrdSummary(null)
    } else {
      setHasStudyMaterials(false)
      setShowStudyMaterials(false)
      setFlashcardSets([])
      setActiveFlashcardSet("all")
      setDoclingChapterHeadings([])
      setTocChapters([])
      setTocStudySections([])
      setTocItems([])
      setTocForcedOnceForDocId(null)
      setCrdHeading("")
      setLastCrdSummary(null)
      setBulkSelected({})
      setBulkStatusByHeading({})
      setIsBulkRunning(false)
      setBulkStep("none")
      bulkAbortRef.current = false
    }
  }, [activeDocument?.id, checkStudyMaterialsExist, fetchFlashcardSets, fetchDoclingHeadings])

  useEffect(() => {
    // Keep CRD heading aligned with the active flashcard set when possible
    if (!activeDocument?.id) return
    if (!doclingChapterHeadings.length) return

    const preferred =
      activeFlashcardSet !== "all" && doclingChapterHeadings.includes(activeFlashcardSet)
        ? activeFlashcardSet
        : doclingChapterHeadings[0]

    setCrdHeading((prev) => prev || preferred)
  }, [activeDocument?.id, activeFlashcardSet, doclingChapterHeadings])

  const verifyStudyMaterialsSaved = useCallback(
    async (docId: string, { expectedFlashcards }: { expectedFlashcards?: number } = {}) => {
      try {
        const res = await axios.get(`/api/documents/${docId}/study-materials`, { timeout: 15_000 })
        const materials = res.data?.data
        const count = Array.isArray(materials?.flashcards) ? materials.flashcards.length : 0

        if (typeof expectedFlashcards === "number") {
          return count >= expectedFlashcards
        }

        return Boolean(materials)
      } catch {
        return false
      }
    },
    [],
  )

  const generateStudyMaterials = async () => {
    if (!activeDocument) return
    setIsGeneratingMaterials(true)
    try {
      const settings = {
        subject: studySubject,
        flashcardTypes: studyFlashcardTypes,
        cardsToGenerate: studyCardsToGenerate,
        notesDetail: studyNotesDetail,
        difficultyLevel: studyDifficultyLevel,
      }

      const url = hasStudyMaterials
        ? `/api/documents/${activeDocument.id}/regenerate-flashcards`
        : `/api/documents/${activeDocument.id}/generate-study-materials`

      // Generating 50-100 cards can take a while; give the request enough time
      // so the UI doesn't incorrectly report failure while the backend is still working.
      const response = await axios.post(url, settings, { timeout: 10 * 60 * 1000 })
      if (response.data?.success) {
        setHasStudyMaterials(true)
        setShowStudyMaterials(true)
        // Force refresh so the viewer fetches the updated file after regeneration.
        setViewerKey((k) => k + 1)
      }
    } catch (error: any) {
      // If the request errors (timeout / proxy disconnect), the backend may still have finished
      // and saved results. Verify before reporting failure.
      const expectedFlashcards = Number(studyCardsToGenerate) || undefined
      const didSave = await verifyStudyMaterialsSaved(activeDocument.id, { expectedFlashcards })

      if (didSave) {
        setHasStudyMaterials(true)
        setShowStudyMaterials(true)
        setViewerKey((k) => k + 1)
        alert("Flashcards were generated successfully (verified after a temporary connection error).")
        return
      }

      const serverMessage = error.response?.data?.message
      const serverError = error.response?.data?.error
      alert(`Failed to generate study materials: ${serverError || serverMessage || error.message}`)
    } finally {
      setIsGeneratingMaterials(false)
    }
  }

  const appendFlashcards = async () => {
    if (!activeDocument) return
    setIsGeneratingMaterials(true)
    try {
      const settings = {
        flashcardTypes: studyFlashcardTypes,
        cardsToGenerate: studyCardsToGenerate,
        difficultyLevel: studyDifficultyLevel,
        // Optional chapter/set scope
        ...(activeFlashcardSet !== "all" ? { reference: activeFlashcardSet } : {}),
      }

      const response = await axios.post(`/api/documents/${activeDocument.id}/append-flashcards`, settings, {
        timeout: 10 * 60 * 1000,
      })

      if (response.data?.success) {
        setHasStudyMaterials(true)
        setShowStudyMaterials(true)
        setViewerKey((k) => k + 1)
        fetchFlashcardSets(activeDocument.id)
      }
    } catch (error: any) {
      const expectedFlashcards = undefined
      const didSave = await verifyStudyMaterialsSaved(activeDocument.id, { expectedFlashcards })

      if (didSave) {
        setHasStudyMaterials(true)
        setShowStudyMaterials(true)
        setViewerKey((k) => k + 1)
        fetchFlashcardSets(activeDocument.id)
        alert("Flashcards were appended successfully (verified after a temporary connection error).")
        return
      }

      const serverMessage = error.response?.data?.message
      const serverError = error.response?.data?.error
      alert(`Failed to append flashcards: ${serverError || serverMessage || error.message}`)
    } finally {
      setIsGeneratingMaterials(false)
    }
  }

  const buildCrd = async () => {
    if (!activeDocument) return
    const heading = String(crdHeading || "").trim()
    if (!heading) {
      alert("Pick a chapter heading first.")
      return
    }

    setIsBuildingCrd(true)
    try {
      const res = await axios.post(
        `/api/documents/${activeDocument.id}/crd/build`,
        { heading },
        { timeout: 10 * 60 * 1000 },
      )
      const data = res.data?.data
      if (res.data?.success && data?.chapter?.id) {
        setLastCrdSummary(data)
        alert(
          `CRD built for "${heading}". Nodes: ${data?.counts?.nodes ?? 0}, edges: ${data?.counts?.edges ?? 0}, estimated min cards: ${data?.deckplan?.estimated_min_cards ?? "?"}`,
        )
      }
    } catch (error: any) {
      const serverMessage = error.response?.data?.message
      const serverError = error.response?.data?.error
      alert(`Failed to build CRD: ${serverError || serverMessage || error.message}`)
    } finally {
      setIsBuildingCrd(false)
    }
  }

  const appendFlashcardsFromCrd = async () => {
    if (!activeDocument) return
    const heading = String(crdHeading || "").trim()
    if (!heading) {
      alert("Pick a chapter heading first.")
      return
    }

    setIsAppendingCrdFlashcards(true)
    try {
      const res = await axios.post(
        `/api/documents/${activeDocument.id}/crd/append-flashcards`,
        { heading },
        { timeout: 10 * 60 * 1000 },
      )
      if (res.data?.success) {
        setHasStudyMaterials(true)
        setShowStudyMaterials(true)
        setViewerKey((k) => k + 1)
        fetchFlashcardSets(activeDocument.id)
        alert(`Added ${res.data?.data?.added ?? 0} CRD flashcards to "${heading}".`)
      }
    } catch (error: any) {
      const serverMessage = error.response?.data?.message
      const serverError = error.response?.data?.error
      alert(`Failed to append CRD flashcards: ${serverError || serverMessage || error.message}`)
    } finally {
      setIsAppendingCrdFlashcards(false)
    }
  }

  const deleteDocumentCascade = async () => {
    if (!activeDocument) return
    const title = activeDocument.metadata?.suggestedTitle || activeDocument.file_path || activeDocument.id

    const ok = confirm(
      `Delete document "${title}"?\n\nThis will also delete:\n- Uploaded/markdown files\n- Synopsis + flashcards\n- CRDs\n- LightRAG entry\n\nThis cannot be undone.`,
    )
    if (!ok) return

    try {
      await axios.delete(`/api/documents/${activeDocument.id}`, { timeout: 60_000 })
      alert("Document deleted.")
      setActiveDocument(null)
      setHasStudyMaterials(false)
      setShowStudyMaterials(false)
      setFlashcardSets([])
      setActiveFlashcardSet("all")
      setDoclingChapterHeadings([])
      setCrdHeading("")
      setLastCrdSummary(null)
      await fetchLibrary()
    } catch (error: any) {
      const serverMessage = error.response?.data?.message
      const serverError = error.response?.data?.error
      alert(`Failed to delete document: ${serverError || serverMessage || error.message}`)
    }
  }

  const deleteSynopsisOnly = async () => {
    if (!activeDocument) return
    const ok = confirm("Delete synopsis/notes only? (Flashcards will be kept.)")
    if (!ok) return

    try {
      await axios.delete(`/api/documents/${activeDocument.id}/synopsis`, { timeout: 60_000 })
      await refreshAllForDocument(activeDocument.id)
      alert("Synopsis deleted (reset).")
    } catch (error: any) {
      const serverMessage = error.response?.data?.message
      const serverError = error.response?.data?.error
      alert(`Failed to delete synopsis: ${serverError || serverMessage || error.message}`)
    }
  }

  const deleteFlashcardsOnly = async () => {
    if (!activeDocument) return

    const isScoped = activeFlashcardSet !== "all"
    const label = isScoped ? `the "${activeFlashcardSet}" set` : "ALL flashcards"
    const ok = confirm(`Delete ${label}?\n\nSynopsis/notes will be kept.`)
    if (!ok) return

    try {
      const url = isScoped
        ? `/api/documents/${activeDocument.id}/flashcards?reference=${encodeURIComponent(activeFlashcardSet)}`
        : `/api/documents/${activeDocument.id}/flashcards`

      await axios.delete(url, { timeout: 60_000 })
      await refreshAllForDocument(activeDocument.id)
      if (isScoped) {
        // If we just deleted the active set, bounce back to "all"
        setActiveFlashcardSet("all")
      }
      alert("Flashcards deleted.")
    } catch (error: any) {
      const serverMessage = error.response?.data?.message
      const serverError = error.response?.data?.error
      alert(`Failed to delete flashcards: ${serverError || serverMessage || error.message}`)
    }
  }

  const deleteAllStudyMaterials = async () => {
    if (!activeDocument) return
    const ok = confirm("Delete ALL study materials (synopsis + flashcards)?\n\nThe document itself will be kept.")
    if (!ok) return

    try {
      await axios.delete(`/api/documents/${activeDocument.id}/study-materials`, { timeout: 60_000 })
      await refreshAllForDocument(activeDocument.id)
      setShowStudyMaterials(false)
      alert("Study materials deleted.")
    } catch (error: any) {
      const serverMessage = error.response?.data?.message
      const serverError = error.response?.data?.error
      alert(`Failed to delete study materials: ${serverError || serverMessage || error.message}`)
    }
  }

  const deleteCrdForSelectedHeading = async () => {
    if (!activeDocument) return
    const heading = String(crdHeading || "").trim()
    if (!heading) {
      alert("Pick a chapter heading first.")
      return
    }

    const ok = confirm(`Delete CRD for "${heading}"?`)
    if (!ok) return

    try {
      await axios.delete(
        `/api/documents/${activeDocument.id}/crd?heading=${encodeURIComponent(heading)}`,
        { timeout: 60_000 },
      )
      setLastCrdSummary(null)
      alert("CRD deleted.")
    } catch (error: any) {
      const serverMessage = error.response?.data?.message
      const serverError = error.response?.data?.error
      alert(`Failed to delete CRD: ${serverError || serverMessage || error.message}`)
    }
  }

  const deleteAllCrdsForDocument = async () => {
    if (!activeDocument) return
    const ok = confirm("Delete ALL CRDs for this document?\n\nStudy materials will be kept.")
    if (!ok) return

    try {
      await axios.delete(`/api/documents/${activeDocument.id}/crd/all`, { timeout: 60_000 })
      setLastCrdSummary(null)
      alert("All CRDs deleted.")
    } catch (error: any) {
      const serverMessage = error.response?.data?.message
      const serverError = error.response?.data?.error
      alert(`Failed to delete CRDs: ${serverError || serverMessage || error.message}`)
    }
  }

  return (
    <div className="container max-w-screen-xl mx-auto py-8">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold">Study Materials</h1>
          <p className="text-muted-foreground">
            Pick any document from your library and view or generate study materials (synopsis + flashcards).
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchLibrary} disabled={isLoadingLibrary} title="Refresh library">
            <RefreshCcw className={isLoadingLibrary ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          </Button>
          <Button asChild variant="outline">
            <Link href="/upload">
              <ExternalLink className="h-4 w-4 mr-2" />
              Back to Documents
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        {/* Left: document picker */}
        <Card className="overflow-hidden">
          <div className="p-4 border-b">
            <div className="relative">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                className="pl-9"
                placeholder="Search by title or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
          <ScrollArea className="h-[700px]">
            {isLoadingLibrary && (
              <div className="p-4 space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            )}
            {libraryError && <div className="p-4 text-destructive">Error: {libraryError}</div>}
            {!isLoadingLibrary && !libraryError && (
              <div className="p-2">
                {filteredDocuments.length === 0 ? (
                  <div className="p-4 text-muted-foreground text-sm">No documents found.</div>
                ) : (
                  <div className="space-y-1">
                    {filteredDocuments.map((doc) => {
                      const title = doc.metadata?.suggestedTitle || doc.file_path
                      const isActive = activeDocument?.id === doc.id
                      const isReady = String(doc.status).toUpperCase() === "PROCESSED"
                      return (
                        <Button
                          key={doc.id}
                          variant={isActive ? "secondary" : "ghost"}
                          className={`w-full justify-start h-auto py-2 px-3 text-left ${!isReady ? "opacity-70" : ""}`}
                          onClick={() => setActiveDocument(doc)}
                        >
                          <div className="flex flex-col min-w-0">
                            <span className="font-medium text-sm truncate">{title}</span>
                            <span className="text-xs text-muted-foreground truncate">ID: {doc.id}</span>
                            <span className="text-xs text-muted-foreground">Status: {doc.status}</span>
                          </div>
                        </Button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </ScrollArea>
        </Card>

        {/* Right: settings + viewer */}
        <Card className="overflow-hidden">
          {!activeDocument ? (
            <div className="p-8 text-muted-foreground">
              Select a document from the left to view or generate study materials.
            </div>
          ) : (
            <div className="flex flex-col">
              <div className="p-4 border-b">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">
                      {activeDocument.metadata?.suggestedTitle || activeDocument.file_path}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">ID: {activeDocument.id}</div>
                  </div>

                  <div className="flex gap-2">
                    <Button variant="destructive" onClick={deleteDocumentCascade} title="Delete document (cascade)">
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete document
                    </Button>

                    {hasStudyMaterials && (
                      <Button variant="outline" onClick={() => setShowStudyMaterials((v) => !v)}>
                        <BookMarked className="h-4 w-4 mr-2" />
                        {showStudyMaterials ? "Hide" : "View"} Study Materials
                      </Button>
                    )}

                    {hasStudyMaterials && (
                      <Button variant="outline" onClick={appendFlashcards} disabled={isGeneratingMaterials}>
                        <Sparkles className="h-4 w-4 mr-2" />
                        {isGeneratingMaterials ? "Appending..." : "Generate more"}
                      </Button>
                    )}

                    <Button onClick={generateStudyMaterials} disabled={isGeneratingMaterials}>
                      <Sparkles className="h-4 w-4 mr-2" />
                      {hasStudyMaterials ? (isGeneratingMaterials ? "Regenerating..." : "Regenerate") : isGeneratingMaterials ? "Generating..." : "Generate"}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="p-4">
                {hasStudyMaterials && (
                  <div className="mb-4 flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="text-sm text-muted-foreground">Delete</div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Button variant="outline" onClick={deleteFlashcardsOnly} className="gap-2">
                        <Trash2 className="h-4 w-4" />
                        Delete flashcards {activeFlashcardSet !== "all" ? `(set: ${activeFlashcardSet})` : "(all)"}
                      </Button>
                      <Button variant="outline" onClick={deleteSynopsisOnly} className="gap-2">
                        <Trash2 className="h-4 w-4" />
                        Delete synopsis
                      </Button>
                      <Button variant="outline" onClick={deleteAllStudyMaterials} className="gap-2">
                        <Trash2 className="h-4 w-4" />
                        Delete all study materials
                      </Button>
                    </div>
                  </div>
                )}

                <Accordion type="single" collapsible defaultValue="study-settings">
                  <AccordionItem value="study-settings">
                    <AccordionTrigger>Study Material Settings</AccordionTrigger>
                    <AccordionContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Subject</Label>
                          <Select value={studySubject} onValueChange={setStudySubject}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a subject" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="General">General</SelectItem>
                              <SelectItem value="Mathematics">Mathematics</SelectItem>
                              <SelectItem value="Science">Science</SelectItem>
                              <SelectItem value="History">History</SelectItem>
                              <SelectItem value="Language">Language</SelectItem>
                              <SelectItem value="Computer Science">Computer Science</SelectItem>
                              <SelectItem value="Other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label>Difficulty Level</Label>
                          <Select
                            value={studyDifficultyLevel}
                            onValueChange={(v) =>
                              setStudyDifficultyLevel(v as "beginner" | "intermediate" | "advanced" | "mixed")
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Mixed" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="mixed">Mixed</SelectItem>
                              <SelectItem value="beginner">Beginner</SelectItem>
                              <SelectItem value="intermediate">Intermediate</SelectItem>
                              <SelectItem value="advanced">Advanced</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label>Notes Detail</Label>
                          <Select value={studyNotesDetail} onValueChange={(v) => setStudyNotesDetail(v as any)}>
                            <SelectTrigger>
                              <SelectValue placeholder="Standard" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="brief">Brief</SelectItem>
                              <SelectItem value="standard">Standard</SelectItem>
                              <SelectItem value="comprehensive">Comprehensive</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label>Cards to Generate</Label>
                          <Select
                            value={String(studyCardsToGenerate)}
                            onValueChange={(v) => {
                              const n = Number(v)
                              setStudyCardsToGenerate(Number.isFinite(n) && n > 0 ? n : 30)
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="30" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="10">10</SelectItem>
                              <SelectItem value="25">25</SelectItem>
                              <SelectItem value="30">30</SelectItem>
                              <SelectItem value="50">50</SelectItem>
                              <SelectItem value="100">100</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2 md:col-span-2">
                          <Label>Flashcard Types</Label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {[
                              { id: "question-answer", label: "Question & Answer" },
                              { id: "term-definition", label: "Term & Definition" },
                              { id: "concept-example", label: "Concept & Example" },
                              { id: "problem-solution", label: "Problem & Solution" },
                            ].map((t) => (
                              <div key={t.id} className="flex items-center gap-2">
                                <Checkbox
                                  id={`flashcardType-${t.id}`}
                                  checked={studyFlashcardTypes.includes(t.id)}
                                  onCheckedChange={() => toggleFlashcardType(t.id)}
                                />
                                <Label htmlFor={`flashcardType-${t.id}`}>{t.label}</Label>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </div>

              <Separator />

              <div className="p-4">
                {hasStudyMaterials && (
                  <div className="mb-4 flex flex-col gap-2">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="text-sm text-muted-foreground">Flashcard set</div>
                      <Select value={activeFlashcardSet} onValueChange={setActiveFlashcardSet}>
                        <SelectTrigger className="w-full sm:w-[520px]">
                          <SelectValue placeholder="All" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All flashcards</SelectItem>
                          {flashcardSets.map((s) => (
                            <SelectItem key={s.reference} value={s.reference}>
                              {s.reference} ({s.count})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Chapter coverage summary - shows all chapters with flashcard counts */}
                    {tocChapters.length > 0 && (
                      <details className="text-sm">
                        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                          Chapter coverage: {flashcardSets.length} / {tocChapters.length} chapters have flashcards
                          {tocChapters.length > flashcardSets.length && (
                            <span className="ml-2 text-amber-600">
                              ({tocChapters.length - flashcardSets.length} missing)
                            </span>
                          )}
                        </summary>
                        <div className="mt-2 max-h-[200px] overflow-y-auto border rounded p-2 space-y-1">
                          {tocChapters.map((ch) => {
                            const set = flashcardSets.find((s) => s.reference === ch)
                            const count = set?.count ?? 0
                            const isMissing = count === 0
                            return (
                              <div
                                key={ch}
                                className={`flex items-center justify-between py-0.5 px-1 rounded ${
                                  isMissing ? "bg-red-50 text-red-700" : ""
                                }`}
                              >
                                <span className="truncate flex-1">{ch}</span>
                                <span className={`ml-2 font-mono text-xs ${isMissing ? "text-red-600" : "text-green-600"}`}>
                                  {count} cards
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      </details>
                    )}
                  </div>
                )}

                {/* CRD builder (Docling-canonical) */}
                {activeDocument?.id && doclingChapterHeadings.length > 0 && (
                  <div className="mb-4 flex flex-col gap-2">
                    <div className="text-sm text-muted-foreground">CRD chapter heading</div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="includeStudySections"
                        checked={includeStudySections}
                        onCheckedChange={(v) => setIncludeStudySections(Boolean(v))}
                      />
                      <Label htmlFor="includeStudySections" className="text-sm">
                        Include study sections (e.g., letters / introductions)
                      </Label>
                    </div>

                    {/* Bulk selection */}
                    <Card className="p-3">
                      <div className="flex flex-col gap-2">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div className="text-sm font-medium">Bulk: build CRDs / add CRD flashcards</div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={setBulkSelectAllChapters}
                              disabled={isBulkRunning}
                            >
                              Select all chapters
                            </Button>
                            <Button variant="outline" size="sm" onClick={setBulkSelectNone} disabled={isBulkRunning}>
                              Select none
                            </Button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Checkbox
                            id="bulkForceRebuild"
                            checked={bulkForceRebuild}
                            onCheckedChange={(v) => setBulkForceRebuild(Boolean(v))}
                            disabled={isBulkRunning}
                          />
                          <Label htmlFor="bulkForceRebuild" className="text-sm">
                            Force rebuild CRDs (don’t reuse cache)
                          </Label>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <Button
                            variant="outline"
                            onClick={() => runBulk({ withFlashcards: false })}
                            disabled={isBulkRunning || selectedHeadings.length === 0}
                          >
                            {isBulkRunning && bulkStep === "crd_only" ? "Building..." : "Build CRDs"}
                          </Button>
                          <Button
                            variant="default"
                            onClick={() => runBulk({ withFlashcards: true })}
                            disabled={isBulkRunning || selectedHeadings.length === 0}
                          >
                            {isBulkRunning && bulkStep === "crd_and_flashcards" ? "Running..." : "Build All Study Materials"}
                          </Button>
                          {isBulkRunning && (
                            <Button
                              variant="destructive"
                              onClick={() => {
                                bulkAbortRef.current = true
                              }}
                            >
                              Stop
                            </Button>
                          )}
                          <div className="text-xs text-muted-foreground">
                            Selected: <strong>{selectedHeadings.length}</strong>
                          </div>
                        </div>

                        {/* Bulk progress/completion summary */}
                        {(() => {
                          const entries = Object.entries(bulkStatusByHeading)
                          if (entries.length === 0) return null
                          const done = entries.filter(([_, v]) => v.status === "done").length
                          const failed = entries.filter(([_, v]) => v.status === "failed").length
                          const inProgress = entries.filter(([_, v]) => 
                            ["queued", "building_crd", "crd_done", "adding_flashcards", "adding_synopsis"].includes(v.status)
                          ).length
                          const total = done + failed + inProgress

                          return (
                            <div className="flex items-center gap-4 p-2 rounded bg-muted text-sm">
                              <span>
                                Progress: <strong>{done + failed}</strong> / {total}
                              </span>
                              <span className="text-green-600">
                                ✓ Done: <strong>{done}</strong>
                              </span>
                              {failed > 0 && (
                                <span className="text-red-600">
                                  ✗ Failed: <strong>{failed}</strong>
                                </span>
                              )}
                              {inProgress > 0 && (
                                <span className="text-blue-600">
                                  ⏳ In progress: <strong>{inProgress}</strong>
                                </span>
                              )}
                              {!isBulkRunning && entries.length > 0 && (
                                <Button 
                                  variant="ghost" 
                                  size="sm" 
                                  onClick={() => setBulkStatusByHeading({})}
                                  className="ml-auto h-6 text-xs"
                                >
                                  Clear
                                </Button>
                              )}
                            </div>
                          )
                        })()}

                        <ScrollArea className="h-[240px] pr-2">
                          <div className="space-y-1">
                            {(() => {
                              // Pre-compute chapter numbers (only count "chapter" types)
                              let chapterCount = 0
                              const chapterNumbers = visibleTocItemsForBulk.map((it) => {
                                if (it.type === "chapter") {
                                  chapterCount++
                                  return chapterCount
                                }
                                return null // Not a chapter
                              })
                              
                              return visibleTocItemsForBulk.map((it, idx) => {
                                const checked = Boolean(bulkSelected[it.heading])
                                const row = bulkStatusByHeading[it.heading]
                                const status = row?.status || "idle"
                                const msg = row?.message
                                const chapterNum = chapterNumbers[idx]
                                const isChapter = it.type === "chapter"

                                return (
                                  <div key={it.heading} className="flex items-start gap-2 py-1">
                                    <Checkbox
                                      id={`bulk-${it.heading}`}
                                      checked={checked}
                                      disabled={isBulkRunning}
                                      onCheckedChange={(v) =>
                                        setBulkSelected((prev) => ({ ...prev, [it.heading]: Boolean(v) }))
                                      }
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="text-sm font-medium truncate">
                                          {isChapter ? (
                                            <span className="text-muted-foreground mr-1">Ch {chapterNum}:</span>
                                          ) : (
                                            <span className="text-amber-500/70 mr-1">[{it.type}]</span>
                                          )}
                                          {it.heading}
                                        </div>
                                        {!isChapter && (
                                          <div className="text-xs text-muted-foreground whitespace-nowrap">{it.type}</div>
                                        )}
                                      </div>
                                    <div className="text-xs text-muted-foreground">
                                      {status !== "idle" ? (
                                        <>
                                          <strong>{status}</strong>
                                          {msg ? ` — ${msg}` : ""}
                                        </>
                                      ) : (
                                        it.why
                                      )}
                                    </div>
                                  </div>
                                  </div>
                                )
                              })
                            })()}
                          </div>
                        </ScrollArea>
                      </div>
                    </Card>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <Select value={crdHeading} onValueChange={setCrdHeading}>
                        <SelectTrigger className="w-full sm:w-[520px]">
                          <SelectValue placeholder="Select a chapter..." />
                        </SelectTrigger>
                        <SelectContent>
                          {doclingChapterHeadings.map((h) => (
                            <SelectItem key={h} value={h}>
                              {h}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        variant="outline"
                        onClick={buildCrd}
                        disabled={isBuildingCrd}
                        className="gap-2"
                      >
                        <Sparkles className="h-4 w-4" />
                        {isBuildingCrd ? "Building CRD..." : "Build CRD"}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={deleteCrdForSelectedHeading}
                        disabled={!String(crdHeading || "").trim()}
                        className="gap-2"
                        title="Delete stored CRD for this chapter"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete CRD
                      </Button>
                      <Button
                        variant="outline"
                        onClick={deleteAllCrdsForDocument}
                        className="gap-2"
                        title="Delete all stored CRDs for this document"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete all CRDs
                      </Button>
                      <Button
                        variant="default"
                        onClick={appendFlashcardsFromCrd}
                        disabled={isAppendingCrdFlashcards}
                        className="gap-2"
                      >
                        <BookMarked className="h-4 w-4" />
                        {isAppendingCrdFlashcards ? "Adding..." : "Add CRD Flashcards"}
                      </Button>
                    </div>

                    {lastCrdSummary?.chapter?.id && (
                      <div className="text-xs text-muted-foreground">
                        Last CRD: <strong>{lastCrdSummary.chapter.title}</strong> —{" "}
                        {lastCrdSummary.counts.nodes} nodes / {lastCrdSummary.counts.edges} edges — est. min cards:{" "}
                        {lastCrdSummary.deckplan?.estimated_min_cards ?? "?"}
                      </div>
                    )}
                  </div>
                )}

                {!hasStudyMaterials && (
                  <div className="text-sm text-muted-foreground">
                    No study materials found for this document yet. Click <strong>Generate</strong> to create them.
                  </div>
                )}
                {hasStudyMaterials && !showStudyMaterials && (
                  <div className="text-sm text-muted-foreground">
                    Study materials exist. Click <strong>View Study Materials</strong> to open them here.
                  </div>
                )}
                {hasStudyMaterials && showStudyMaterials && (
                  <StudyMaterialsViewer
                    key={viewerKey}
                    documentId={activeDocument.id}
                    flashcardReferenceFilter={activeFlashcardSet === "all" ? "all" : activeFlashcardSet}
                    allChapters={tocChapters}
                    tocItems={tocItems}
                    onClose={() => setShowStudyMaterials(false)}
                  />
                )}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

