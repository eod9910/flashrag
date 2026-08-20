# Validator Directive: Guided Math Delayed Advance

## Scope

Phase: `guided-math-delayed-advance`.

Builder is authorized to repair the guided math follow-up behavior so a correct
answer remains visible briefly, then the workspace advances to the next offered
exercise automatically.

## Affected Files Or Areas

- `frontend/components/calculator/math-ai-assistant.tsx`

## Organization Boundary

No new files, folders, root files, or top-level folders are approved.

## Builder Instructions

1. After a correct local grade, append the next exercise message.
2. Delay selecting that next exercise long enough for the student to see the
   checked result.
3. Automatically select the next exercise after the delay.
4. If the student manually starts the next exercise first, cancel the pending
   delayed transition.
5. Preserve local grading, recognition, and exercise generation behavior.

## Out Of Scope

- New UX components outside the assistant card.
- Backend, LightRAG, or recognition changes.
- New state-management architecture.

## Verification Gate

Builder must run:

- `npm run lint` from `frontend/`
- `npx tsc --noEmit --pretty false` from `frontend/`
- A smoke check that `http://localhost:3000/calculator/practice` returns `200`

## Stop Conditions

Stop if the fix requires broader app-level workflow state or persistent progress
tracking.
