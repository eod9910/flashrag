# Validator Ruling: Guided Math Delayed Advance

## Decision

Accepted.

## Basis

- Builder implemented delayed auto-advance inside the approved assistant file.
- Editor found no findings.
- Verification passed:
  - `npm run lint`
  - `npx tsc --noEmit --pretty false`
  - `/calculator/practice` returned `200`

## Required Corrections

None.

## Follow-Up

Tune the delay duration in a separate UX pass if the transition still feels too
fast or too slow.
