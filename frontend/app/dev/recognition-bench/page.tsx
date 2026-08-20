"use client";

/**
 * Recognition benchmark capture tool.
 *
 * Walks through a fixed prompt set and stores what you actually wrote alongside
 * what you were asked to write. The result is a replayable, labelled test set:
 * the only way to tell whether a change to the recognizer is an improvement or
 * just a different set of mistakes.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import WritingCanvas, { WritingCanvasHandle } from "@/components/handwriting/WritingCanvas";
import { Button } from "@/components/ui/button";
import { apiUrl } from "@/lib/api-config";

const TARGET_PER_PROMPT = 3;

interface Prompt {
  id: string;
  category: string;
  write: string;
  expected: string;
}

interface PromptSet {
  categories: Record<string, string>;
  prompts: Prompt[];
}

interface Stroke {
  points: { x: number; y: number; pressure?: number }[];
  color: string;
  size: number;
}

export default function RecognitionBenchPage() {
  const [promptSet, setPromptSet] = useState<PromptSet | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(0);
  const [category, setCategory] = useState<string>("all");
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<WritingCanvasHandle>(null);

  const loadCounts = useCallback(async () => {
    try {
      const res = await fetch(apiUrl("/api/recognition-benchmark/samples"));
      const data = await res.json();
      setCounts(data.byPrompt || {});
    } catch {
      // Counts are a convenience; capture still works without them.
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(apiUrl("/api/recognition-benchmark/prompts"));
        setPromptSet(await res.json());
      } catch (err) {
        setStatus(
          `Could not load prompts - is the backend running? ${
            err instanceof Error ? err.message : ""
          }`
        );
      }
    })();
    loadCounts();
  }, [loadCounts]);

  const visiblePrompts = useMemo(() => {
    if (!promptSet) return [];
    if (category === "all") return promptSet.prompts;
    return promptSet.prompts.filter((p) => p.category === category);
  }, [promptSet, category]);

  const current = visiblePrompts[index] ?? null;
  const totalCaptured = useMemo(
    () => Object.values(counts).reduce((a, b) => a + b, 0),
    [counts]
  );
  const remainingToTarget = useMemo(
    () =>
      visiblePrompts.reduce(
        (sum, p) => sum + Math.max(0, TARGET_PER_PROMPT - (counts[p.id] || 0)),
        0
      ),
    [visiblePrompts, counts]
  );

  const advance = useCallback(() => {
    setIndex((i) => (visiblePrompts.length ? (i + 1) % visiblePrompts.length : 0));
    canvasRef.current?.clear();
  }, [visiblePrompts.length]);

  const handleCapture = useCallback(
    async (imageDataUrl: string, strokes?: Stroke[]) => {
      if (!current || !strokes || strokes.length === 0) return;

      // Clear and move to the next prompt straight away. The strokes are
      // already in hand, so there is nothing to wait for - and clearing after
      // the network round trip would wipe whatever was written in the meantime.
      const prompt = current;
      advance();

      setSaving(true);
      setStatus(null);

      try {
        const res = await fetch(apiUrl("/api/recognition-benchmark/samples"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            promptId: prompt.id,
            category: prompt.category,
            expected: prompt.expected,
            strokes,
            imageDataUrl,
          }),
        });

        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Save failed");

        setCounts((prev) => ({ ...prev, [prompt.id]: (prev[prompt.id] || 0) + 1 }));
        setStatus(`Saved "${prompt.expected}"`);
      } catch (err) {
        setStatus(
          `Save failed for "${prompt.expected}": ${
            err instanceof Error ? err.message : "unknown error"
          }`
        );
      } finally {
        setSaving(false);
      }
    },
    [current, advance]
  );

  if (!promptSet) {
    return (
      <div className="p-8 max-w-3xl mx-auto">
        <h1 className="text-2xl font-semibold mb-2">Recognition benchmark</h1>
        <p className="text-sm text-gray-600">{status || "Loading prompts..."}</p>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Recognition benchmark</h1>
        <p className="text-sm text-gray-600">
          Write each prompt exactly as you normally would. Do not write neatly for the
          benchmark - the point is to measure the recognizer against your real hand.
        </p>
        <p className="text-sm text-gray-500">
          {totalCaptured} samples captured · {remainingToTarget} left to reach{" "}
          {TARGET_PER_PROMPT} per prompt in this set
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        <Button
          variant={category === "all" ? "default" : "outline"}
          size="sm"
          onClick={() => {
            setCategory("all");
            setIndex(0);
          }}
        >
          All
        </Button>
        {Object.keys(promptSet.categories).map((name) => (
          <Button
            key={name}
            variant={category === name ? "default" : "outline"}
            size="sm"
            onClick={() => {
              setCategory(name);
              setIndex(0);
            }}
          >
            {name}
          </Button>
        ))}
      </div>

      {category !== "all" && (
        <p className="text-sm text-gray-600 italic">{promptSet.categories[category]}</p>
      )}

      {current && (
        <div className="rounded-lg border p-4 space-y-3">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-500">
                {current.category} · {index + 1} of {visiblePrompts.length}
              </p>
              <p className="text-xl font-medium">Write: {current.write}</p>
              <p className="text-sm text-gray-500 font-mono">
                recorded as: {current.expected}
              </p>
            </div>
            <p className="text-sm text-gray-500 whitespace-nowrap">
              {counts[current.id] || 0} / {TARGET_PER_PROMPT} captured
            </p>
          </div>

          <WritingCanvas
            ref={canvasRef}
            width={800}
            height={280}
            onCapture={handleCapture}
            showSizeControls
          />

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={advance}>
              Skip
            </Button>
            {saving && <span className="text-sm text-gray-500">Saving...</span>}
            {status && !saving && <span className="text-sm text-gray-600">{status}</span>}
          </div>
        </div>
      )}

      <section className="text-sm text-gray-600 space-y-2">
        <p className="font-medium text-gray-800">Once you have samples</p>
        <pre className="bg-gray-50 border rounded p-3 overflow-x-auto text-xs">
node scripts/benchmark/run-recognition-benchmark.js
        </pre>
        <p>
          That replays every saved sample through the recognizer and reports accuracy
          per category, so you can see exactly where it breaks down.
        </p>
      </section>
    </div>
  );
}
