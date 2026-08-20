# Validator Directive: Plain Arithmetic Before Structure Learning

Date: 2026-06-28
Role: Builder
Status: Approved corrective implementation

## Symptom

The calculator misread simple decimal arithmetic such as `2.4 × 2` as a learned structure/exponent-style expression and displayed a `Structure Learning 95%` badge.

## Root Cause

Structure learning was allowed to override ordinary horizontal numeric arithmetic. A plain expression containing decimals/operators should be recognized as a whole before learned structural parsing is applied.

## Requirements

- Try whole-expression Windows Ink recognition first for plain arithmetic candidates.
- Prefer whole recognition when it evaluates successfully as non-symbolic arithmetic.
- Do not report structure learning as used when whole arithmetic recognition wins.
- Preserve structural parsing for roots, fractions, and true exponent structures.

## Verification Gates

- `node --check backend/server/routes/mathRecognition.js`
- `node --check backend/server/services/mathEvaluatorService.js`
- `npm run lint`
- Restart backend and confirm calculator route returns HTTP 200.
