# Validator Directive: Guided Math Attempt Lifecycle

## Scope

Phase: `guided-math-attempt-lifecycle`.

Builder is authorized to repair the guided math practice attempt lifecycle so a
new exercise does not display the previous attempt's handwriting, stale feedback,
or correct answer before the student presses Check.

## Affected Files Or Areas

- `frontend/components/calculator/math-workspace.tsx`

## Organization Boundary

No new files, folders, root files, or top-level folders are approved.

## Builder Instructions

1. Clear the drawing canvas when a new exercise is selected.
2. Invalidate stale asynchronous AI grading responses when the active exercise
   changes or a newer check starts.
3. Reveal the correct answer only after the student has pressed Check for the
   current exercise.
4. Preserve the existing local grading and AI grading packet behavior.

## Out Of Scope

- Changing exercise generation.
- Changing recognition logic.
- Changing backend chat or LightRAG behavior.

## Verification Gate

Builder must run:

- `npm run lint` from `frontend/`
- `npx tsc --noEmit --pretty false` from `frontend/`
- A smoke check that `http://localhost:3000/calculator/practice` returns `200`

## Stop Conditions

Stop if the repair requires persistence changes, new architecture, or a new
exercise state-management library.
