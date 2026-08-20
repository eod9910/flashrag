# Validator Directive: Guided Math Practice Loop

## Scope

Phase: `guided-math-practice-loop`.

Builder is authorized to repair the Guided Math Practice workflow so the
student writes an answer, the app locally grades it, the AI receives the grade
context, and correct work advances to a next appropriate exercise without
turning the AI into the worker.

## Affected Files Or Areas

- `frontend/app/calculator/practice/page.tsx`
- `frontend/components/calculator/math-workspace.tsx`
- `frontend/components/calculator/math-ai-assistant.tsx`
- `frontend/components/calculator/DrawingCanvas.tsx`
- `frontend/components/calculator/ResultDisplay.tsx`
- `frontend/app/calculator/training/practice/page.tsx`
- `frontend/app/calculator/page.tsx`
- `frontend/lib/math-display-format.ts`

## Organization Boundary

No new root files or top-level folders are approved.

The only approved new source file is `frontend/lib/math-display-format.ts`,
owned by the frontend calculator display layer, consumed by calculator practice
and result surfaces, and intended as durable source code for converting internal
parser notation to student-facing school notation.

## Builder Instructions

1. Keep the learning loop aligned with FlashRAG philosophy: the student writes
   the work; the app captures and grades it; the AI coaches and assigns the next
   task.
2. Make visible math use school notation where student-facing, while preserving
   parser/evaluator notation behind the scenes.
3. In guided drawing practice, show parsed expression, student answer, correct
   answer, and a clear local `Correct` / `Incorrect` / retry state.
4. Send the AI a structured grading packet containing parsed expression,
   student answer, correct answer, local grade, and recognizer-artifact signals.
5. Prevent the AI from blaming the student for likely recognizer artifacts such
   as answer concatenation (`√36` plus final answer `5` becoming `√365`).
6. When the local grade is correct, let the assistant acknowledge success and
   continue the practice sequence with a next related exercise.
7. Include non-perfect-square approximation problems in square-root progression,
   while staying inside answer-level grading until multi-step recognition is
   explicitly designed.
8. Keep changes narrow; do not introduce a new recognizer, solver service,
   persistence model, or dependency.

## Out Of Scope

- Full multi-line math-work recognition.
- New handwriting model architecture.
- Persistent mastery storage or training-data schema changes.
- LightRAG/document-query behavior.
- New services, frameworks, or background processes.

## Verification Gate

Builder must run:

- `npm run lint` from `frontend/`
- `npx tsc --noEmit --pretty false` from `frontend/`
- A smoke check that `http://localhost:3000/calculator/practice` returns `200`

## Stop Conditions

Stop and return to Validator if the requested behavior requires:

- a new recognition/solver architecture,
- a persisted data migration,
- a new dependency,
- or a broader mastery-tracking design beyond the guided practice UI loop.
