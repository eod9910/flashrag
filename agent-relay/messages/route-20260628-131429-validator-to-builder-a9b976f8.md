# Validator Directive: Guided Math Next Offer

## Scope

Phase: `guided-math-next-offer`.

Builder is authorized to repair the guided math follow-up behavior so a correct
check offers the next exercise in chat without automatically replacing the
workspace's checked problem.

## Affected Files Or Areas

- `frontend/components/calculator/math-ai-assistant.tsx`

## Organization Boundary

No new files, folders, root files, or top-level folders are approved.

## Builder Instructions

1. Preserve the assistant's acknowledgement after a correct local grade.
2. Offer a next related exercise in the chat panel.
3. Do not call `onExerciseSelect` automatically from the correct-answer effect.
4. Let the student explicitly choose the next exercise from the chat card.

## Out Of Scope

- Changing recognition, grading, or exercise generation.
- Adding a new Next button.
- Backend or LightRAG changes.

## Verification Gate

Builder must run:

- `npm run lint` from `frontend/`
- `npx tsc --noEmit --pretty false` from `frontend/`
- A smoke check that `http://localhost:3000/calculator/practice` returns `200`

## Stop Conditions

Stop if preserving the checked problem requires a new state-management
architecture.
