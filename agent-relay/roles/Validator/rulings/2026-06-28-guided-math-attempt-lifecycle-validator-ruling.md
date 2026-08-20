# Validator Ruling: Guided Math Attempt Lifecycle

## Decision

Accepted.

## Basis

- Builder stayed within `frontend/components/calculator/math-workspace.tsx`.
- Editor found no findings.
- Verification passed:
  - `npm run lint`
  - `npx tsc --noEmit --pretty false`
  - `/calculator/practice` returned `200`

## Required Corrections

None.

## Follow-Up

If automatic next-problem transition still feels too abrupt, route a separate UX
decision for explicit next-step controls.
