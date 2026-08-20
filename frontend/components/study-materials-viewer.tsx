"use client"

import { useState, useEffect, useMemo } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { BookOpen, Brain, Quote, Link as LinkIcon, ChevronLeft, ChevronRight, RotateCw, Pencil, Trash2 } from "lucide-react"
import axios from 'axios'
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
import { FlashcardEditDialog } from "@/components/flashcard-edit-dialog"

interface TocItem {
  heading: string
  type: "chapter" | "study_section" | "reference_section" | "front_matter" | "junk"
}

interface StudyMaterialsViewerProps {
  documentId: string
  flashcardReferenceFilter?: string
  allChapters?: string[]  // All chapter headings from TOC for coverage display
  tocItems?: TocItem[]    // Full TOC items with type info for proper numbering
  defaultTab?: "synopsis" | "flashcards"
  /** Omitted when the viewer is the page rather than a panel inside one. */
  onClose?: () => void
}

interface Synopsis {
  mainThemes: Array<{
    title: string
    description: string
    significance: string
  }>
  keyConcepts: Array<{
    term: string
    definition: string
    explanation: string
    examples: string[]
  }>
  importantQuotes: Array<{
    quote: string
    context: string
    analysis: string
  }>
  chapterSummaries: Array<{
    chapter: string
    summary: string
  }>
  connections: Array<{
    concept1: string
    concept2: string
    relationship: string
  }>
}

interface Flashcard {
  type: string
  front: string
  back: string
  difficulty: string
  tags: string[]
  reference: string
}

interface ChapterSynopsis {
  reference: string
  chapterTitle: string
  generatedAt: string
  overview: string
  keyConcepts: Array<{
    label: string
    statement: string
    whyCritical: string
    quote: string
  }>
  coreRules: Array<{
    label: string
    statement: string
    whyCritical: string
    quote: string
  }>
  claims: Array<{
    label: string
    statement: string
    whyCritical: string
    quote: string
  }>
  distinctions: Array<{
    label: string
    statement: string
    whyCritical: string
    quote: string
  }>
  examples: Array<{
    label: string
    statement: string
    whyCritical: string
    quote: string
  }>
  connections: Array<{
    description: string
    why: string
    type: string
  }>
  keyQuotes: Array<{
    quote: string
    context: string
  }>
  stats: {
    totalNodes: number
    totalEdges: number
    conceptCount: number
    ruleCount: number
    claimCount: number
    distinctionCount: number
    exampleCount: number
  }
}

interface StudyMaterials {
  synopsis: Synopsis
  flashcards: Flashcard[]
  chapterSynopses?: ChapterSynopsis[]
  metadata: {
    subject: string
    documentTitle: string
    generatedAt: string
  }
}

export function StudyMaterialsViewer({ documentId, flashcardReferenceFilter: initialFilter, allChapters = [], tocItems = [], defaultTab = "synopsis", onClose }: StudyMaterialsViewerProps) {
  const [materials, setMaterials] = useState<StudyMaterials | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [currentCardIndex, setCurrentCardIndex] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const [flashcardReferenceFilter, setFlashcardReferenceFilter] = useState<string>(initialFilter || "all")
  const [synopsisChapterFilter, setSynopsisChapterFilter] = useState<string>("all")
  const [isEditingCard, setIsEditingCard] = useState(false)
  const [cardActionError, setCardActionError] = useState<string | null>(null)

  // Build a map of heading -> {type, chapterNum} for proper numbering
  const tocInfoMap = useMemo(() => {
    const map = new Map<string, { type: string; chapterNum: number | null }>()
    let chapterCount = 0
    for (const item of tocItems) {
      const isChapter = item.type === "chapter"
      if (isChapter) chapterCount++
      map.set(item.heading, {
        type: item.type,
        chapterNum: isChapter ? chapterCount : null,
      })
    }
    return map
  }, [tocItems])

  useEffect(() => {
    fetchStudyMaterials()
  }, [documentId])

  useEffect(() => {
    // If parent changes the initial filter (e.g., user selected a different chapter set),
    // reflect it here.
    if (initialFilter) setFlashcardReferenceFilter(initialFilter)
  }, [initialFilter])

  useEffect(() => {
    // Reset navigation state when filters/materials change
    setCurrentCardIndex(0)
    setShowAnswer(false)
  }, [documentId, flashcardReferenceFilter])

  const fetchStudyMaterials = async () => {
    setIsLoading(true)
    setError(null)
    try {
      const response = await axios.get(`/api/documents/${documentId}/study-materials`)
      setMaterials(response.data.data)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load study materials')
    } finally {
      setIsLoading(false)
    }
  }

  const nextCard = () => {
    if (materials && currentCardIndex < materials.flashcards.length - 1) {
      setCurrentCardIndex(currentCardIndex + 1)
      setShowAnswer(false)
    }
  }

  const prevCard = () => {
    if (currentCardIndex > 0) {
      setCurrentCardIndex(currentCardIndex - 1)
      setShowAnswer(false)
    }
  }

  const flipCard = () => {
    setShowAnswer(!showAnswer)
  }

  const deleteCard = async (deckIndex: number, expectedFront: string) => {
    setCardActionError(null)
    try {
      await axios.delete(
        `/api/documents/${documentId}/flashcards/${deckIndex}`,
        { params: { expectedFront } },
      )
      // Deleting shifts everything after this card down, so step back if the
      // deck now ends before where we were standing.
      setCurrentCardIndex((i) => Math.max(0, i - 1))
      setShowAnswer(false)
      await fetchStudyMaterials()
    } catch (err: any) {
      setCardActionError(err.response?.data?.message || "That flashcard could not be deleted.")
    }
  }

  if (isLoading) {
    return (
      <Card className="p-6">
        <p className="text-center text-muted-foreground">Loading study materials...</p>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className="p-6">
        <p className="text-center text-destructive">{error}</p>
        {onClose && (
          <div className="flex justify-center mt-4">
            <Button onClick={onClose}>Close</Button>
          </div>
        )}
      </Card>
    )
  }

  if (!materials) {
    return null
  }

  const allFlashcards = Array.isArray(materials.flashcards) ? materials.flashcards : []
  const references = Array.from(
    new Set(allFlashcards.map((c) => String(c?.reference || "").trim()).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b))

  const visibleFlashcards =
    flashcardReferenceFilter === "all"
      ? allFlashcards
      : allFlashcards.filter((c) => String(c?.reference || "").trim() === flashcardReferenceFilter)

  const currentCard = visibleFlashcards[currentCardIndex]
  // The server addresses cards by position in the whole deck, but the view may
  // be filtered to one chapter.
  const currentCardDeckIndex = currentCard ? allFlashcards.indexOf(currentCard) : -1

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">{materials.metadata.documentTitle}</h2>
        {onClose && (
          <Button variant="outline" onClick={onClose}>Close Study Materials</Button>
        )}
      </div>

      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="synopsis">
            <BookOpen className="h-4 w-4 mr-2" />
            Synopsis & Notes
          </TabsTrigger>
          <TabsTrigger value="flashcards">
            <Brain className="h-4 w-4 mr-2" />
            Flashcards ({visibleFlashcards.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="synopsis" className="space-y-6">
          {/* Chapter Synopsis Selector */}
          {materials.chapterSynopses && materials.chapterSynopses.length > 0 ? (
            <>
              <div className="flex items-center gap-3 mb-4">
                <span className="text-sm text-muted-foreground">Chapter:</span>
                <select
                  className="border rounded px-2 py-1 text-sm bg-background flex-1 max-w-md"
                  value={synopsisChapterFilter}
                  onChange={(e) => setSynopsisChapterFilter(e.target.value)}
                >
                  <option value="all">All Chapters ({materials.chapterSynopses.length} synopses)</option>
                  {materials.chapterSynopses.map((cs) => {
                    const info = tocInfoMap.get(cs.reference)
                    const isChapter = info?.type === "chapter"
                    const chapterNum = info?.chapterNum
                    return (
                      <option key={cs.reference} value={cs.reference}>
                        {isChapter && chapterNum ? `Ch ${chapterNum}: ` : `[${info?.type || "other"}] `}
                        {cs.chapterTitle}
                      </option>
                    )
                  })}
                </select>
              </div>

              <ScrollArea className="h-[600px] pr-4">
                {/* Render filtered chapter synopses */}
                {materials.chapterSynopses
                  .filter((cs) => synopsisChapterFilter === "all" || cs.reference === synopsisChapterFilter)
                  .map((cs, csIdx) => (
                    <div key={cs.reference} className="mb-8">
                      <h3 className="text-xl font-bold mb-4 border-b pb-2">{cs.chapterTitle}</h3>
                      
                      {/* Overview */}
                      <p className="text-sm text-muted-foreground mb-6">{cs.overview}</p>

                      {/* Key Concepts */}
                      {cs.keyConcepts && cs.keyConcepts.length > 0 && (
                        <div className="space-y-3 mb-6">
                          <h4 className="text-lg font-semibold flex items-center gap-2">
                            <Brain className="h-4 w-4" />
                            Key Concepts
                          </h4>
                          {cs.keyConcepts.map((c, i) => (
                            <Card key={i} className="p-3">
                              <h5 className="font-medium text-primary">{c.label}</h5>
                              <p className="text-sm mt-1">{c.statement}</p>
                              {c.whyCritical && (
                                <p className="text-xs text-muted-foreground mt-1 italic">
                                  Why it matters: {c.whyCritical}
                                </p>
                              )}
                              {c.quote && (
                                <p className="text-xs mt-2 border-l-2 border-primary/50 pl-2 italic">
                                  "{c.quote}"
                                </p>
                              )}
                            </Card>
                          ))}
                        </div>
                      )}

                      {/* Core Rules */}
                      {cs.coreRules && cs.coreRules.length > 0 && (
                        <div className="space-y-3 mb-6">
                          <h4 className="text-lg font-semibold">Core Rules</h4>
                          {cs.coreRules.map((r, i) => (
                            <Card key={i} className="p-3 border-l-4 border-amber-500">
                              <h5 className="font-medium">{r.label}</h5>
                              <p className="text-sm mt-1">{r.statement}</p>
                              {r.whyCritical && (
                                <p className="text-xs text-muted-foreground mt-1 italic">
                                  Why it matters: {r.whyCritical}
                                </p>
                              )}
                              {r.quote && (
                                <p className="text-xs mt-2 border-l-2 border-amber-500/50 pl-2 italic">
                                  "{r.quote}"
                                </p>
                              )}
                            </Card>
                          ))}
                        </div>
                      )}

                      {/* Important Claims */}
                      {cs.claims && cs.claims.length > 0 && (
                        <div className="space-y-3 mb-6">
                          <h4 className="text-lg font-semibold">Important Claims</h4>
                          {cs.claims.map((cl, i) => (
                            <Card key={i} className="p-3">
                              <h5 className="font-medium text-blue-400">{cl.label}</h5>
                              <p className="text-sm mt-1">{cl.statement}</p>
                              {cl.whyCritical && (
                                <p className="text-xs text-muted-foreground mt-1 italic">
                                  Why it matters: {cl.whyCritical}
                                </p>
                              )}
                              {cl.quote && (
                                <p className="text-xs mt-2 border-l-2 border-blue-500/50 pl-2 italic">
                                  "{cl.quote}"
                                </p>
                              )}
                            </Card>
                          ))}
                        </div>
                      )}

                      {/* Key Distinctions */}
                      {cs.distinctions && cs.distinctions.length > 0 && (
                        <div className="space-y-3 mb-6">
                          <h4 className="text-lg font-semibold">Key Distinctions</h4>
                          {cs.distinctions.map((d, i) => (
                            <Card key={i} className="p-3 border-l-4 border-purple-500">
                              <h5 className="font-medium">{d.label}</h5>
                              <p className="text-sm mt-1">{d.statement}</p>
                              {d.whyCritical && (
                                <p className="text-xs text-muted-foreground mt-1 italic">
                                  Why it matters: {d.whyCritical}
                                </p>
                              )}
                              {d.quote && (
                                <p className="text-xs mt-2 border-l-2 border-purple-500/50 pl-2 italic">
                                  "{d.quote}"
                                </p>
                              )}
                            </Card>
                          ))}
                        </div>
                      )}

                      {/* Examples */}
                      {cs.examples && cs.examples.length > 0 && (
                        <div className="space-y-3 mb-6">
                          <h4 className="text-lg font-semibold">Illustrative Examples</h4>
                          {cs.examples.map((ex, i) => (
                            <Card key={i} className="p-3 bg-muted/30">
                              <h5 className="font-medium text-green-400">{ex.label}</h5>
                              <p className="text-sm mt-1">{ex.statement}</p>
                              {ex.whyCritical && (
                                <p className="text-xs text-muted-foreground mt-1 italic">
                                  What it illustrates: {ex.whyCritical}
                                </p>
                              )}
                              {ex.quote && (
                                <p className="text-xs mt-2 border-l-2 border-green-500/50 pl-2 italic">
                                  "{ex.quote}"
                                </p>
                              )}
                            </Card>
                          ))}
                        </div>
                      )}

                      {/* Connections */}
                      {cs.connections && cs.connections.length > 0 && (
                        <div className="space-y-3 mb-6">
                          <h4 className="text-lg font-semibold flex items-center gap-2">
                            <LinkIcon className="h-4 w-4" />
                            How Concepts Connect
                          </h4>
                          <div className="space-y-2">
                            {cs.connections.map((conn, i) => (
                              <div key={i} className="text-sm pl-4 border-l-2 border-muted">
                                <p>{conn.description}</p>
                                {conn.why && (
                                  <p className="text-xs text-muted-foreground italic mt-1">
                                    {conn.why}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Key Quotes */}
                      {cs.keyQuotes && cs.keyQuotes.length > 0 && (
                        <div className="space-y-3 mb-6">
                          <h4 className="text-lg font-semibold flex items-center gap-2">
                            <Quote className="h-4 w-4" />
                            Key Quotes
                          </h4>
                          {cs.keyQuotes.map((q, i) => (
                            <Card key={i} className="p-3 border-l-4 border-primary">
                              <p className="italic">"{q.quote}"</p>
                              <p className="text-xs text-muted-foreground mt-1">— {q.context}</p>
                            </Card>
                          ))}
                        </div>
                      )}

                      {/* Stats */}
                      {cs.stats && (
                        <div className="flex flex-wrap gap-2 mt-4 text-xs">
                          <Badge variant="outline">{cs.stats.conceptCount} concepts</Badge>
                          <Badge variant="outline">{cs.stats.ruleCount} rules</Badge>
                          <Badge variant="outline">{cs.stats.claimCount} claims</Badge>
                          <Badge variant="outline">{cs.stats.distinctionCount} distinctions</Badge>
                          <Badge variant="outline">{cs.stats.exampleCount} examples</Badge>
                        </div>
                      )}

                      {synopsisChapterFilter === "all" && <Separator className="my-8" />}
                    </div>
                  ))}
              </ScrollArea>
            </>
          ) : (
            /* Fallback to old synopsis format if no chapter synopses */
            <ScrollArea className="h-[600px] pr-4">
              <div className="text-center text-muted-foreground py-8">
                <p>No chapter synopses generated yet.</p>
                <p className="text-sm mt-2">Use the Document Module to generate study materials for each chapter.</p>
              </div>
              
              {/* Still show old synopsis if it exists */}
              {materials.synopsis.mainThemes && materials.synopsis.mainThemes.length > 0 && (
                <>
                  <Separator className="my-6" />
                  <div className="space-y-4">
                    <h3 className="text-xl font-semibold flex items-center gap-2">
                      <Brain className="h-5 w-5" />
                      Main Themes (Legacy)
                    </h3>
                    {materials.synopsis.mainThemes?.map((theme, idx) => (
                      <Card key={idx} className="p-4">
                        <h4 className="font-semibold text-lg mb-2">{theme.title}</h4>
                        <p className="text-sm text-muted-foreground mb-2">{theme.description}</p>
                        <p className="text-sm"><strong>Significance:</strong> {theme.significance}</p>
                      </Card>
                    ))}
                  </div>
                </>
              )}
            </ScrollArea>
          )}
        </TabsContent>

        <TabsContent value="flashcards" className="space-y-4">
          <div className="flex flex-col items-center space-y-4">
            {/* Chapter dropdown with counts - shows ALL chapters including those with 0 cards */}
            {(allChapters.length > 0 || references.length > 0) && (
              <div className="w-full max-w-2xl flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-muted-foreground">Chapter/Set</span>
                  <select
                    className="border rounded px-2 py-1 text-sm bg-background flex-1 max-w-md"
                    value={flashcardReferenceFilter}
                    onChange={(e) => {
                      setFlashcardReferenceFilter(e.target.value)
                      setCurrentCardIndex(0)
                      setShowAnswer(false)
                    }}
                  >
                    <option value="all">All ({materials?.flashcards?.length || 0} cards)</option>
                    {/* Use allChapters if available (includes 0-card chapters), fallback to references */}
                    {(allChapters.length > 0 ? allChapters : references).map((ch) => {
                      const count = materials?.flashcards?.filter(f => f.reference === ch).length || 0
                      const isMissing = count === 0
                      const info = tocInfoMap.get(ch)
                      const isChapter = info?.type === "chapter"
                      const chapterNum = info?.chapterNum
                      return (
                        <option 
                          key={ch} 
                          value={ch}
                          style={{ color: isMissing ? '#ef4444' : undefined }}
                        >
                          {isChapter && chapterNum ? `Ch ${chapterNum}: ` : `[${info?.type || "other"}] `}
                          {ch} ({count} cards){isMissing ? ' ⚠️' : ''}
                        </option>
                      )
                    })}
                  </select>
                </div>
                
                {/* Summary line */}
                {allChapters.length > 0 && materials?.flashcards && (
                  <div className="text-xs text-muted-foreground">
                    {(() => {
                      const chaptersWithCards = allChapters.filter(ch => 
                        materials.flashcards.some(f => f.reference === ch)
                      ).length
                      const missing = allChapters.length - chaptersWithCards
                      return (
                        <>
                          Coverage: {chaptersWithCards} / {allChapters.length} chapters
                          {missing > 0 && <span className="ml-1 text-amber-500">({missing} need flashcards)</span>}
                        </>
                      )
                    })()}
                  </div>
                )}
              </div>
            )}

            {/* Detailed chapter coverage (expandable) */}
            {allChapters.length > 0 && materials?.flashcards && (
              <details className="w-full max-w-2xl text-sm">
                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                  View detailed chapter breakdown
                </summary>
                <div className="mt-2 max-h-[200px] overflow-y-auto border rounded p-2 space-y-1 bg-muted/30">
                  {allChapters.map((ch) => {
                    const count = materials.flashcards.filter(f => f.reference === ch).length
                    const isMissing = count === 0
                    const info = tocInfoMap.get(ch)
                    const isChapter = info?.type === "chapter"
                    const chapterNum = info?.chapterNum
                    return (
                      <div
                        key={ch}
                        className={`flex items-center justify-between py-0.5 px-1 rounded text-xs ${
                          isMissing ? "bg-red-500/10 text-red-400" : ""
                        }`}
                      >
                        <span className="truncate flex-1">
                          <span className="font-medium mr-1">
                            {isChapter && chapterNum ? `Ch ${chapterNum}:` : `[${info?.type || "other"}]`}
                          </span>
                          {ch}
                        </span>
                        <span className={`ml-2 font-mono whitespace-nowrap ${isMissing ? "text-red-400" : "text-green-400"}`}>
                          {count} cards {isMissing ? "⚠️" : "✓"}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </details>
            )}

            {visibleFlashcards.length === 0 ? (
              <Card className="p-6 w-full max-w-2xl">
                <p className="text-center text-muted-foreground">No flashcards in this set yet.</p>
              </Card>
            ) : (
              <>
                {/* Flashcard */}
                <Card
                  className="w-full max-w-2xl h-80 flex items-center justify-center p-8 cursor-pointer hover:shadow-lg transition-shadow"
                  onClick={flipCard}
                >
                  <div className="text-center space-y-4">
                    {!showAnswer ? (
                      <>
                        <Badge variant="outline" className="mb-4">
                          {currentCard.type}
                        </Badge>
                        <p className="text-xl font-medium">{currentCard.front}</p>
                        <p className="text-sm text-muted-foreground mt-4">Click to reveal answer</p>
                      </>
                    ) : (
                      <>
                        <Badge variant="outline" className="mb-4">
                          {currentCard.type}
                        </Badge>
                        <p className="text-lg text-muted-foreground mb-4">{currentCard.front}</p>
                        <Separator className="my-4" />
                        <p className="text-xl font-medium">{currentCard.back}</p>
                        {currentCard.reference && (
                          <p className="text-xs text-muted-foreground mt-4">
                            Reference: {currentCard.reference}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </Card>

                {/* Card Info */}
                <div className="flex gap-2">
                  <Badge
                    variant={
                      currentCard.difficulty === "easy"
                        ? "default"
                        : currentCard.difficulty === "medium"
                          ? "secondary"
                          : "destructive"
                    }
                  >
                    {currentCard.difficulty}
                  </Badge>
                  {currentCard.tags?.map((tag, idx) => (
                    <Badge key={idx} variant="outline">
                      {tag}
                    </Badge>
                  ))}
                </div>

                {/* Navigation */}
                <div className="flex items-center gap-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={prevCard}
                    disabled={currentCardIndex === 0}
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Previous
                  </Button>

                  <span className="text-sm text-muted-foreground">
                    {currentCardIndex + 1} / {visibleFlashcards.length}
                  </span>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={nextCard}
                    disabled={currentCardIndex === visibleFlashcards.length - 1}
                  >
                    Next
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={flipCard}>
                    <RotateCw className="h-4 w-4 mr-2" />
                    Flip Card
                  </Button>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditingCard(true)}
                    disabled={currentCardDeckIndex < 0}
                  >
                    <Pencil className="h-4 w-4 mr-2" />
                    Edit
                  </Button>

                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        disabled={currentCardDeckIndex < 0}
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete this flashcard?</AlertDialogTitle>
                        <AlertDialogDescription>
                          &ldquo;{currentCard.front}&rdquo; will be removed from this deck.
                          This cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => void deleteCard(currentCardDeckIndex, currentCard.front)}
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>

                {cardActionError && (
                  <p className="text-sm text-destructive">{cardActionError}</p>
                )}

                {currentCardDeckIndex >= 0 && (
                  <FlashcardEditDialog
                    open={isEditingCard}
                    onOpenChange={setIsEditingCard}
                    documentId={documentId}
                    index={currentCardDeckIndex}
                    card={currentCard}
                    onSaved={() => {
                      setShowAnswer(false)
                      void fetchStudyMaterials()
                    }}
                  />
                )}
              </>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

