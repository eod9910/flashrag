# Validator Directive: Guided Math Answer Tabs And Scratchpad

Date: 2026-06-28
Role: Builder
Status: Approved corrective implementation

## Correction

The separate scratchpad must not obscure or replace the answer checking surface. Guided Math needs explicit modes:

- Text Answer
- Drawing Answer
- Scratchpad

## Requirements

- Default to Drawing Answer.
- Keep Check visible in Drawing Answer.
- Keep Scratchpad as a separate non-submitting work area.
- Preserve existing grading and recognition behavior.

## Verification Gates

- `npm run lint`
- `npx tsc --noEmit --pretty false`
- Guided Math Practice route returns HTTP 200.
