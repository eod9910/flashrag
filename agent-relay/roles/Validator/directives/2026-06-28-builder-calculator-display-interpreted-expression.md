# Validator Directive: Calculator Display Interpreted Expression

Date: 2026-06-28
Role: Builder
Status: Approved corrective implementation

## Symptom

The calculator repaired `4.+4.5` to `4.5+4.5` for evaluation, but the UI still displayed the raw recognizer text `4.+4.5`.

## Requirements

- Prefer evaluator `expression` over raw `recognized` text for the main displayed expression.
- Preserve raw recognizer text for diagnostics.
- Show raw recognizer text only when it differs from the interpreted expression.

## Verification Gates

- `npm run lint`
- `npx tsc --noEmit --pretty false`
- Calculator route returns HTTP 200.
