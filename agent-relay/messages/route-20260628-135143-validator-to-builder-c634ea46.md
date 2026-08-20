# Validator Directive: Guided Math Broad Follow-Up Detection

## Scope

Phase: `guided-math-broad-followup-detection`.

Builder is authorized to repair guided math follow-up detection so abbreviated
or imperfect requests such as "give me different on" still create and load a
structured follow-up exercise when an active exercise exists.

## Affected Files Or Areas

- `frontend/components/calculator/math-ai-assistant.tsx`

## Organization Boundary

No new files, folders, root files, or top-level folders are approved.

## Builder Instructions

1. Broaden follow-up detection from exact phrases to keywords such as
   `different`, `another`, `next`, and `new`.
2. Only treat those broad keywords as follow-up exercise requests when a current
   exercise exists.
3. Preserve the structured follow-up path that calls `createFollowUpExercise`
   and `startExercise`.

## Out Of Scope

- Backend chat changes.
- Recognition or grading changes.
- New natural-language parser architecture.

## Verification Gate

Builder must run:

- `npm run lint` from `frontend/`
- `npx tsc --noEmit --pretty false` from `frontend/`
- A smoke check that `http://localhost:3000/calculator/practice` returns `200`

## Stop Conditions

Stop if the repair requires broad intent classification beyond the assistant
component.
