# Validator Directive: Math Calculator Times Normalization

Date: 2026-06-28
Role: Builder
Status: Approved corrective implementation

## Symptom

The math calculator did not calculate handwritten `4.5 x 4.5` / `4.5 × 4.5`.

## Root Cause

The evaluator treated `x`/`X` as algebraic variables even when the recognizer used them as multiplication between numeric operands. Real Unicode math symbols also needed normalization.

## Requirements

- Treat `x` or `X` between numeric operands as multiplication.
- Preserve algebraic `x` in expressions like `2x + 3`.
- Normalize real `×`, `÷`, and bare `√36` forms.

## Verification Gates

- Direct evaluator tests for `4.5*4.5`, `4.5 x 4.5`, `4.5 X 4.5`, `4.5 × 4.5`, `√36`, and `2x + 3`.
- `node --check backend/server/services/mathEvaluatorService.js`
- Calculator route returns HTTP 200.
