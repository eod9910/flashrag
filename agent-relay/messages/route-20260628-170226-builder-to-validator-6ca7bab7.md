# Builder Report: Calculator Display Interpreted Expression

Date: 2026-06-28
Status: Complete

## Implementation

- Added optional `recognized` field to `CalculationResult`.
- Changed stroke calculation result mapping to use `data.expression || data.recognized`.
- Added a diagnostic `Recognizer read` note in `ResultDisplay` when raw recognition differs from the interpreted expression.

## Files Changed

- `frontend/lib/calculator-api.ts`
- `frontend/components/calculator/ResultDisplay.tsx`

## Verification

- `npm run lint` passed.
- `npx tsc --noEmit --pretty false` passed.
- Calculator route returned HTTP 200.
