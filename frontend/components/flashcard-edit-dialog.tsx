"use client"

import { useEffect, useState } from "react"
import axios from "axios"
import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export interface EditableFlashcard {
  front: string
  back: string
  type?: string
  difficulty?: string
  reference?: string
  tags?: string[]
}

interface FlashcardEditDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  documentId: string
  /** Position in the full deck, which is how the server addresses a card. */
  index: number
  card: EditableFlashcard
  onSaved: () => void
}

const DIFFICULTIES = ["easy", "medium", "hard"]

export function FlashcardEditDialog({
  open,
  onOpenChange,
  documentId,
  index,
  card,
  onSaved,
}: FlashcardEditDialogProps) {
  const [front, setFront] = useState(card.front)
  const [back, setBack] = useState(card.back)
  const [type, setType] = useState(card.type || "")
  const [difficulty, setDifficulty] = useState(card.difficulty || "medium")
  const [reference, setReference] = useState(card.reference || "")
  const [tags, setTags] = useState((card.tags || []).join(", "))
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Reload the form whenever a different card is opened.
  useEffect(() => {
    if (!open) return
    setFront(card.front)
    setBack(card.back)
    setType(card.type || "")
    setDifficulty(card.difficulty || "medium")
    setReference(card.reference || "")
    setTags((card.tags || []).join(", "))
    setError(null)
  }, [open, card])

  const save = async () => {
    setIsSaving(true)
    setError(null)
    try {
      await axios.put(`/api/documents/${documentId}/flashcards/${index}`, {
        front,
        back,
        type,
        difficulty,
        reference,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        // Lets the server refuse the edit if this is no longer the card here.
        expectedFront: card.front,
      })
      onSaved()
      onOpenChange(false)
    } catch (err: any) {
      setError(err.response?.data?.message || "That flashcard could not be saved.")
    } finally {
      setIsSaving(false)
    }
  }

  const canSave = front.trim().length > 0 && back.trim().length > 0 && !isSaving

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit flashcard</DialogTitle>
          <DialogDescription>
            Card {index + 1} of this document&apos;s deck.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="flashcard-front">Question / front</Label>
            <Textarea
              id="flashcard-front"
              value={front}
              onChange={(e) => setFront(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="flashcard-back">Answer / back</Label>
            <Textarea
              id="flashcard-back"
              value={back}
              onChange={(e) => setBack(e.target.value)}
              rows={4}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="flashcard-type">Type</Label>
              <Input
                id="flashcard-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
                placeholder="question-answer"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="flashcard-difficulty">Difficulty</Label>
              <select
                id="flashcard-difficulty"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="flashcard-reference">Chapter / set</Label>
              <Input
                id="flashcard-reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="flashcard-tags">Tags</Label>
            <Input
              id="flashcard-tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Comma separated"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!canSave}>
            {isSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
