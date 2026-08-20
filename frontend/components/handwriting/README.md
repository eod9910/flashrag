# Handwriting Capture for FlashRAG

Handwriting is the proof channel: it is how the app knows the learner physically
performed the work rather than recognizing an answer they were shown. See
`agent-relay/FLASHRAG_PRODUCT_PHILOSOPHY.md`.

## How recognition actually works

The primary pipeline is **stroke-based, not image-based**. Pen input is captured
as stroke coordinate data and sent to a Windows Ink recognizer running on the
backend. No image is sent, and no vision model is involved on this path.

```
pen input
  -> stroke points captured in the browser
  -> POST stroke JSON to the backend
  -> InkRecognizer.exe (Windows Ink)
  -> recognized text / math expression
  -> grading
```

## Components in this directory

### `WritingCanvas.tsx`

The main capture surface. Uses `perfect-freehand` to render strokes as SVG and
retains the underlying point data, which is what callers submit for recognition.
It can also export a PNG through a hidden canvas, but the stroke path is the one
used for grading.

### `PerfectFreehandCanvas.tsx`

A capture variant that produces PNG output only. Use it for surfaces that just
need an image of the work, not recognition.

Math practice uses a separate canvas, `components/calculator/DrawingCanvas.tsx`,
which feeds the math recognition route rather than the plain text one.

## Wiring

**Hook:** `frontend/lib/hooks/useWindowsInkRecognition.ts` posts stroke data to
the backend and returns recognition state and results.

**Backend routes:** `backend/server/routes/handwriting.js` exposes
`POST /api/handwriting/recognize` and `POST /api/handwriting/grade`.
Math strokes go to `POST /api/math/recognize` in
`backend/server/routes/mathRecognition.js`, which adds expression evaluation and
the correction/learning layers.

**Recognizer:** `backend/server/services/inkRecognitionService.js` spawns
`backend/ink-recognizer/bin/.../InkRecognizer.exe`, a C# bridge to the Windows
Ink recognition API.

## Requirements

- **Windows.** The recognizer is a compiled Windows binary. On other platforms
  the ink routes return a "recognizer not found" error and the stroke pipeline
  is unavailable.
- The `InkRecognizer.exe` binary must be built. No OpenAI key is needed for this
  path.

## Where it is used

- `frontend/app/study/writing-mode/page.tsx` — write flashcard answers by hand,
  graded through `/api/handwriting/grade`.
- `frontend/app/calculator/practice/page.tsx` — guided math practice; the most
  complete produce-work-then-grade loop in the app.
- `frontend/app/calculator/page.tsx` — the math calculator surface.

## Legacy vision path

`backend/server/services/handwriting-analyzer.js` performs OpenAI Vision
recognition on a PNG, exposed at `POST /api/services/handwriting/analyze`. It
predates the stroke pipeline and is **not** the primary path, though some
settings copy still describes it. Do not build new work on it without deciding
deliberately that an image model is the right tool.

Note that a vision model may be the correct choice for work whose meaning is
spatial rather than textual — sentence diagrams being the obvious case, since a
text recognizer would flatten the layout that carries the meaning.

## Known gaps

- Recognition is Windows-only, which constrains where the app can run.
- `frontend/app/study/[id]/page.tsx` has a canvas whose check is a stub.
- Recognition results are not yet persisted as mastery evidence or as recognizer
  training data beyond the math corrections in `backend/data/corrections.json`.
