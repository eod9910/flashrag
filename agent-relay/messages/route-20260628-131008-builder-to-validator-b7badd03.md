# Builder Report: Guided Math Attempt Lifecycle

## Directive Followed

Validator directive: `Guided Math Attempt Lifecycle`

Phase: `guided-math-attempt-lifecycle`

## Work Completed

- Added a drawing canvas ref and clear call when the active exercise changes.
- Added attempt/check invalidation so stale async AI grading responses cannot
  update feedback after the exercise changes.
- Added `hasChecked` state so correct answers are hidden until Check is pressed
  for the current exercise.
- Preserved existing local grade, answer extraction, and AI grading packet
  behavior.

## Files Changed

- `frontend/components/calculator/math-workspace.tsx`

## Organization Decisions

No files or folders were created, moved, or removed.

## Verification Evidence

Commands run successfully:

- `npm run lint` from `frontend/`
- `npx tsc --noEmit --pretty false` from `frontend/`
- `Invoke-WebRequest -UseBasicParsing http://localhost:3000/calculator/practice`
  returned status `200`

## Scope Boundaries

Builder did not change exercise generation, backend chat, LightRAG, or
recognition logic.

## Risks Or Follow-Ups

The automatic next-exercise transition is still immediate after a correct local
grade. If the desired UX is to wait for an explicit "Next" action, that should
be a separate Validator decision.
