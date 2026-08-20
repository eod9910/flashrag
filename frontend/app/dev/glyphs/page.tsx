"use client";

/**
 * Glyph capture tool.
 *
 * Collects single handwritten symbols so expressions can be composed from them
 * later. This exists because the mixed numbers the recognizer gets wrong are
 * absent from every public handwriting corpus - they are school notation, and
 * the corpora are built from academic and exam mathematics. Writing out
 * thousands of whole expressions by hand is not realistic; writing each symbol
 * a dozen times is an afternoon, and the composer turns that into as many
 * labelled expressions as are needed.
 *
 * The loop is deliberately tight: one symbol on screen, write it, and it saves
 * and moves on by itself. Anything that asks for a second click per sample
 * would make the volume unreachable.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import WritingCanvas, { WritingCanvasHandle } from "@/components/handwriting/WritingCanvas";
import { Button } from "@/components/ui/button";
import { apiUrl } from "@/lib/api-config";

interface Glyph {
  id: string;
  symbol: string;
  target: number;
  hint: string;
  captured: number;
}

interface Stroke {
  points: { x: number; y: number; pressure?: number }[];
  color: string;
  size: number;
}

export default function GlyphCapturePage() {
  const [alphabet, setAlphabet] = useState<Glyph[]>([]);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const [onlyUnfinished, setOnlyUnfinished] = useState(true);
  const canvasRef = useRef<WritingCanvasHandle>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(apiUrl("/api/glyphs/alphabet"));
        const data = await res.json();
        setAlphabet(data.alphabet || []);
      } catch (err) {
        setStatus(
          `Could not load the glyph list - is the backend running? ${
            err instanceof Error ? err.message : ""
          }`
        );
      }
    })();
  }, []);

  // Filtering to what is still short keeps the queue from parading finished
  // symbols past you once most of the set is done.
  const queue = useMemo(
    () => (onlyUnfinished ? alphabet.filter((g) => g.captured < g.target) : alphabet),
    [alphabet, onlyUnfinished]
  );

  const current = queue[index % Math.max(queue.length, 1)] ?? null;
  const captured = useMemo(() => alphabet.reduce((sum, g) => sum + g.captured, 0), [alphabet]);
  const wanted = useMemo(() => alphabet.reduce((sum, g) => sum + g.target, 0), [alphabet]);

  const advance = useCallback(() => {
    setIndex((i) => i + 1);
    canvasRef.current?.clear();
  }, []);

  const handleCapture = useCallback(
    async (_imageDataUrl: string, strokes?: Stroke[]) => {
      if (!current || !strokes || strokes.length === 0) return;

      // Move on before the request settles: the strokes are already in hand,
      // and clearing after the round trip would wipe the next symbol.
      const glyph = current;
      advance();

      try {
        const res = await fetch(apiUrl("/api/glyphs"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ glyphId: glyph.id, strokes }),
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Save failed");

        setAlphabet((prev) =>
          prev.map((g) => (g.id === glyph.id ? { ...g, captured: g.captured + 1 } : g))
        );
        setStatus(`Saved ${glyph.symbol}`);
      } catch (err) {
        setStatus(
          `Save failed for ${glyph.symbol}: ${err instanceof Error ? err.message : "unknown error"}`
        );
      }
    },
    [current, advance]
  );

  if (alphabet.length === 0) {
    return (
      <div className="p-8 max-w-3xl mx-auto">
        <h1 className="text-2xl font-semibold mb-2">Glyph capture</h1>
        <p className="text-sm text-gray-600">{status || "Loading..."}</p>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Glyph capture</h1>
        <p className="text-sm text-gray-600">
          Write the symbol shown, once, roughly centred. Write it the way you actually
          write it - the point is to build a corpus in your hand, so tidying up here
          would train the model on someone you are not.
        </p>
        <p className="text-sm text-gray-500">
          {captured} of {wanted} captured
          {queue.length > 0 && ` · ${queue.length} symbols still short`}
        </p>
      </header>

      {queue.length === 0 ? (
        <div className="rounded-lg border p-6 space-y-3">
          <p className="font-medium">Every symbol has reached its target.</p>
          <Button variant="outline" size="sm" onClick={() => setOnlyUnfinished(false)}>
            Keep capturing anyway
          </Button>
        </div>
      ) : (
        current && (
          <div className="rounded-lg border p-4 space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-500">{current.hint}</p>
                <p className="text-6xl font-serif leading-tight">{current.symbol}</p>
              </div>
              <p className="text-sm text-gray-500 whitespace-nowrap">
                {current.captured} / {current.target}
              </p>
            </div>

            <WritingCanvas
              ref={canvasRef}
              width={480}
              height={240}
              onCapture={handleCapture}
              showSizeControls
            />

            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={advance}>
                Skip
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setOnlyUnfinished((v) => !v)}
              >
                {onlyUnfinished ? "Show all symbols" : "Only show unfinished"}
              </Button>
              {status && <span className="text-sm text-gray-600">{status}</span>}
            </div>
          </div>
        )
      )}

      <section className="space-y-2">
        <p className="text-sm font-medium text-gray-800">Progress</p>
        <div className="flex flex-wrap gap-2">
          {alphabet.map((glyph) => (
            <span
              key={glyph.id}
              className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-sm ${
                glyph.captured >= glyph.target
                  ? "border-green-200 bg-green-50 text-green-800"
                  : "border-gray-200 text-gray-600"
              }`}
              title={glyph.hint}
            >
              <span className="font-serif text-base">{glyph.symbol}</span>
              <span className="text-xs tabular-nums">
                {glyph.captured}/{glyph.target}
              </span>
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
