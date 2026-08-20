# Validator Ruling: Guided Math Broad Follow-Up Detection

## Decision

Accepted.

## Basis

- Builder stayed inside `frontend/components/calculator/math-ai-assistant.tsx`.
- Editor found no findings.
- Verification passed:
  - `npm run lint`
  - `npx tsc --noEmit --pretty false`
  - `/calculator/practice` returned `200`

## Required Corrections

None.

## Follow-Up

If natural-language exercise control grows more complex, route a separate
directive for a real intent parser.
