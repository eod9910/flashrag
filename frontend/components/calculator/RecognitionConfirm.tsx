"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Check, PenLine, RotateCcw } from "lucide-react"
import { toSchoolMath } from "@/lib/math-display-format"

interface RecognitionConfirmProps {
  /** What the recognizer believes the student wrote. */
  read: string
  /**
   * What that reading was worked out to be, when it differs from the reading
   * itself. Shown so a student can see why an answer they know is right is
   * about to be marked wrong.
   */
  interpretedAs?: string
  /** Other readings the recognizer ranked lower, best first. */
  alternatives?: string[]
  /** True while a confirmed or corrected answer is being graded. */
  isBusy?: boolean
  onConfirm: () => void
  onCorrect: (correctedText: string) => void
  onRedraw: () => void
}

/** More than this and the student is scanning a list rather than recognising their own answer. */
const MAX_ALTERNATIVES = 4

/**
 * Asks the student to vouch for the recognizer's reading before it is marked wrong.
 *
 * Handwritten maths recognition is nowhere near accurate enough to be the final
 * word on a grade - the best published systems sit near 80% exact match on whole
 * expressions, and ours is well under that. So the recognizer's job here is to
 * propose, not to decide.
 *
 * This only stands between the student and an *incorrect* verdict. A misreading
 * that produces the wrong answer is the one that does damage, and it is also the
 * case where the student is best placed to notice, because they are being told
 * they got something wrong that they may well have got right. A misreading that
 * happens to land on the expected answer needs no gate: it is rare, and it costs
 * the student nothing.
 *
 * The expected answer must not be on screen while this is open, or confirming
 * becomes a guess at what the marker wants rather than a report of what was
 * written.
 */
export function RecognitionConfirm({
  read,
  interpretedAs,
  alternatives,
  isBusy = false,
  onConfirm,
  onCorrect,
  onRedraw
}: RecognitionConfirmProps) {
  const [typedCorrection, setTypedCorrection] = useState("")

  const displayedRead = toSchoolMath(read) || "(nothing readable)"
  const displayedInterpretation = interpretedAs ? toSchoolMath(interpretedAs) : ""
  const showInterpretation = Boolean(displayedInterpretation) && displayedInterpretation !== displayedRead

  // The recognizer repeats itself often enough that unfiltered alternatives can
  // offer the student the same answer twice.
  const offeredAlternatives = Array.from(new Set((alternatives || []).map(toSchoolMath)))
    .filter(candidate => candidate && candidate !== displayedRead)
    .slice(0, MAX_ALTERNATIVES)

  const submitTypedCorrection = () => {
    const corrected = typedCorrection.trim()
    if (!corrected || isBusy) return
    onCorrect(corrected)
    setTypedCorrection("")
  }

  return (
    <div className="rounded-md border border-amber-500/40 bg-amber-50 p-3 dark:bg-amber-950/40">
      <div className="text-sm font-semibold text-amber-900 dark:text-amber-200">
        Before we mark this, is this what you wrote?
      </div>

      <div className="mt-2 rounded-md border bg-background px-3 py-2 font-mono text-lg">
        {displayedRead}
      </div>

      {showInterpretation && (
        <div className="mt-2 text-xs text-amber-900/80 dark:text-amber-200/80">
          We worked that out as <span className="font-mono">{displayedInterpretation}</span>.
        </div>
      )}

      {/* Stacked rather than side by side: this lives in a narrow margin beside
          the page, where a row of buttons wraps into an unreadable jumble. */}
      <div className="mt-3 flex flex-col gap-2">
        <Button size="sm" className="justify-start" onClick={onConfirm} disabled={isBusy}>
          <Check className="mr-1 h-4 w-4" />
          Yes, that is what I wrote
        </Button>
        <Button size="sm" variant="ghost" className="justify-start" onClick={onRedraw} disabled={isBusy}>
          <RotateCcw className="mr-1 h-4 w-4" />
          Let me write it again
        </Button>
      </div>

      {offeredAlternatives.length > 0 && (
        <div className="mt-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-900/70 dark:text-amber-200/70">
            No, I wrote
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {offeredAlternatives.map(candidate => (
              <Button
                key={candidate}
                size="sm"
                variant="outline"
                className="font-mono"
                onClick={() => onCorrect(candidate)}
                disabled={isBusy}
              >
                {candidate}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-amber-900/70 dark:text-amber-200/70">
          Or type what you wrote
        </div>
        <div className="mt-2 flex flex-col gap-2">
          <Input
            value={typedCorrection}
            onChange={event => setTypedCorrection(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter") {
                event.preventDefault()
                submitTypedCorrection()
              }
            }}
            placeholder="e.g. 3x + 7 = 22"
            className="font-mono"
            disabled={isBusy}
          />
          <Button
            size="sm"
            variant="secondary"
            className="justify-start"
            onClick={submitTypedCorrection}
            disabled={isBusy || !typedCorrection.trim()}
          >
            <PenLine className="mr-1 h-4 w-4" />
            Use this
          </Button>
        </div>
      </div>

      <div className="mt-3 text-xs text-amber-900/80 dark:text-amber-200/80">
        Telling us what you actually wrote also teaches the app to read your
        handwriting better next time.
      </div>
    </div>
  )
}
