"use client";

/**
 * Composes captured glyphs into labelled expressions and previews them.
 *
 * Preview before export is the whole reason this is a page rather than a
 * script. A layout mistake in generated data is invisible in the numbers and
 * obvious to the eye - a numerator sitting too far from its bar, or a mixed
 * number spaced so widely it reads as two terms, would be taught to the model
 * as the truth. Looking at a page of samples takes a minute and is the only
 * check that catches it.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { apiUrl } from "@/lib/api-config";
import { strokesToPngDataUrl, type Stroke } from "@/lib/stroke-render";

interface Composed {
  id: string;
  form: string;
  latex: string;
  plain: string;
  strokes: Stroke[];
  width: number;
  height: number;
}

interface Rendered extends Composed {
  imageDataUrl: string;
}

const FORMS = [
  "all",
  "mixed-stacked",
  "mixed-slash",
  "mixed-sum-inline",
  "mixed-column",
  "fraction",
  "power",
  "whole-arithmetic",
];

export default function GeneratePage() {
  const [samples, setSamples] = useState<Rendered[]>([]);
  const [form, setForm] = useState("all");
  const [seed, setSeed] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stored, setStored] = useState<{ total: number; byForm: Record<string, number> } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadStored = useCallback(async () => {
    try {
      const res = await fetch(apiUrl("/api/glyphs/dataset"));
      const data = await res.json();
      if (data.success) setStored({ total: data.total, byForm: data.byForm || {} });
    } catch {
      // The counter is informational; generating works without it.
    }
  }, []);

  useEffect(() => {
    loadStored();
  }, [loadStored]);

  const build = useCallback(
    async (count: number, withSeed: number): Promise<Rendered[]> => {
      const query = new URLSearchParams({ count: String(count), seed: String(withSeed) });
      if (form !== "all") query.set("only", form);

      const res = await fetch(apiUrl(`/api/glyphs/compose?${query}`));
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      const canvas = canvasRef.current;
      if (!canvas) throw new Error("No canvas to draw on");

      const rendered: Rendered[] = [];
      for (const sample of data.samples as Composed[]) {
        const imageDataUrl = await strokesToPngDataUrl(sample.strokes, canvas, {
          width: sample.width,
          height: sample.height,
        });
        if (imageDataUrl) rendered.push({ ...sample, imageDataUrl });
      }
      return rendered;
    },
    [form]
  );

  const preview = useCallback(async () => {
    setBusy(true);
    setStatus(null);
    try {
      setSamples(await build(12, seed));
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not generate");
    } finally {
      setBusy(false);
    }
  }, [build, seed]);

  const exportBatch = useCallback(
    async (count: number) => {
      setBusy(true);
      setStatus(`Generating ${count} samples...`);
      try {
        // A fresh seed per batch, so exporting twice adds new samples rather
        // than the same ones over again.
        const batchSeed = Date.now() % 100000;
        const rendered = await build(count, batchSeed);

        const res = await fetch(apiUrl("/api/glyphs/dataset"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            samples: rendered.map(({ id, form: sampleForm, latex, plain, imageDataUrl }) => ({
              id,
              form: sampleForm,
              latex,
              plain,
              imageDataUrl,
            })),
          }),
        });

        const data = await res.json();
        if (!data.success) throw new Error(data.error);

        setSamples(rendered.slice(0, 12));
        setStatus(`Wrote ${data.written} samples · ${data.total} in the set`);
        loadStored();
      } catch (err) {
        setStatus(err instanceof Error ? err.message : "Export failed");
      } finally {
        setBusy(false);
      }
    },
    [build, loadStored]
  );

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <canvas ref={canvasRef} className="hidden" />

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Generate training samples</h1>
        <p className="text-sm text-gray-600">
          Expressions built from your captured glyphs. The label is exact because the
          expression was chosen before it was drawn, so nothing here needs transcribing.
        </p>
        {stored && (
          <p className="text-sm text-gray-500">
            {stored.total} samples in the set
            {Object.keys(stored.byForm).length > 0 &&
              ` · ${Object.entries(stored.byForm)
                .map(([name, n]) => `${name} ${n}`)
                .join(", ")}`}
          </p>
        )}
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {FORMS.map((name) => (
          <Button
            key={name}
            variant={form === name ? "default" : "outline"}
            size="sm"
            onClick={() => setForm(name)}
          >
            {name}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={preview} disabled={busy}>
          Preview 12
        </Button>
        <Button variant="outline" onClick={() => setSeed((s) => s + 1)} disabled={busy}>
          Different seed ({seed})
        </Button>
        <span className="mx-2 h-6 w-px bg-gray-200" />
        <Button variant="outline" onClick={() => exportBatch(100)} disabled={busy}>
          Export 100
        </Button>
        <Button variant="outline" onClick={() => exportBatch(500)} disabled={busy}>
          Export 500
        </Button>
        {status && <span className="text-sm text-gray-600">{status}</span>}
      </div>

      {samples.length === 0 ? (
        <p className="text-sm text-gray-500">
          Nothing generated yet. Capture glyphs at{" "}
          <a className="underline" href="/dev/glyphs">
            /dev/glyphs
          </a>{" "}
          first, then preview.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {samples.map((sample) => (
            <figure key={sample.id} className="rounded-lg border overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sample.imageDataUrl}
                alt={sample.plain}
                className="w-full bg-white object-contain"
              />
              <figcaption className="border-t px-3 py-2 space-y-0.5">
                <p className="text-xs uppercase tracking-wide text-gray-500">{sample.form}</p>
                <p className="text-sm font-mono">{sample.latex}</p>
                <p className="text-xs font-mono text-gray-500">{sample.plain}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
