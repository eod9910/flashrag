# Validator Ruling: Exercise Request Plurals

## Decision

Accepted.

## Basis

- Builder kept the change inside `frontend/components/calculator/math-ai-assistant.tsx`.
- Editor found no findings.
- Verification passed:
  - `npm run lint`
  - `npx tsc --noEmit --pretty false`
  - `/calculator/practice` returned `200`

## Required Corrections

None.

## Follow-Up

Ask for a new square-root problem after this fix so the exercise is created by
the structured path and includes expected answers.
