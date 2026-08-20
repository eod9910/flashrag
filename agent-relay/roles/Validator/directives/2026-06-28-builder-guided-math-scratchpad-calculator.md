# Validator Directive: Guided Math Scratchpad Calculator

Date: 2026-06-28
Role: Builder
Status: Approved corrective implementation

## Correction

The Scratchpad tab must be a calculator surface for rough work, not only a blank drawing surface. It must remain separate from final-answer grading.

## Requirements

- Add calculation behavior to the Scratchpad drawing canvas.
- Show scratchpad parsed expression and scratchpad result separately from final-answer fields.
- Do not set grading status from scratchpad calculations.
- Preserve `Drawing Answer` as the only handwritten Check/grading surface.

## Verification Gates

- `npm run lint`
- `npx tsc --noEmit --pretty false`
- Guided Math Practice route returns HTTP 200.
