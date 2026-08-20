# Validator Directive: Exercise Request Plurals

## Scope

Phase: `guided-math-exercise-request-plurals`.

Builder is authorized to repair Guided Math Practice request detection so plural
exercise requests such as "problems", "questions", and "exercises" create a
structured exercise with expected answers instead of falling through to ordinary
AI chat.

## Affected Files Or Areas

- `frontend/components/calculator/math-ai-assistant.tsx`

## Organization Boundary

No new files, folders, root files, or top-level folders are approved.

## Builder Instructions

1. Update the local exercise-request detector to catch common plural forms.
2. Preserve the existing structured exercise path that calls `onExerciseSelect`.
3. Do not change the backend chat route, LightRAG behavior, or math recognition.

## Out Of Scope

- Full natural-language exercise extraction from arbitrary AI responses.
- New exercise-generation architecture.
- Multi-line math recognition.

## Verification Gate

Builder must run:

- `npm run lint` from `frontend/`
- `npx tsc --noEmit --pretty false` from `frontend/`
- A smoke check that `http://localhost:3000/calculator/practice` returns `200`

## Stop Conditions

Stop if the repair requires parsing arbitrary backend AI-generated problems or
changing persistence, routing, or recognition architecture.
