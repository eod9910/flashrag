# Builder Report: Guided Math Next Offer

## Directive Followed

Validator directive: `Guided Math Next Offer`

Phase: `guided-math-next-offer`

## Work Completed

- Removed the automatic `onExerciseSelect(nextExercise)` call from the
  correct-answer follow-up effect.
- Kept the next exercise card in the chat panel so the student can explicitly
  choose it.
- Updated the assistant message to say, "When you're ready, try this next one."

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

Builder did not change recognition, local grading, backend chat, LightRAG, or
exercise generation.

## Risks Or Follow-Ups

The student must now click the next exercise card to continue. If a more obvious
button is desired, route a separate UX directive.
