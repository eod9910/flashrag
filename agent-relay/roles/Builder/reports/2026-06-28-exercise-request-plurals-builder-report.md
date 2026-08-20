# Builder Report: Exercise Request Plurals

## Directive Followed

Validator directive: `Exercise Request Plurals`

Phase: `guided-math-exercise-request-plurals`

## Work Completed

- Updated `isExerciseRequest` to match plural forms including `problems`,
  `questions`, `exercises`, `tests`, `quizzes`, and `practices`.
- Added support for "give me a", "give me one", and "give me some" request
  phrasing.
- Preserved the existing structured exercise path so matched requests create an
  exercise with expected answers and call `onExerciseSelect`.

## Files Changed

- `frontend/components/calculator/math-ai-assistant.tsx`

## Organization Decisions

No files or folders were created, moved, or removed.

## Verification Evidence

Commands run successfully:

- `npm run lint` from `frontend/`
- `npx tsc --noEmit --pretty false` from `frontend/`
- `Invoke-WebRequest -UseBasicParsing http://localhost:3000/calculator/practice`
  returned status `200`

## Scope Boundaries

Builder did not change backend chat, LightRAG, handwriting recognition, or
exercise persistence.

## Risks Or Follow-Ups

Existing unstructured problems already displayed before this fix still have no
attached expected answer. A new request should create a structured exercise.
