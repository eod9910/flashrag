# Validator Ruling: Guided Math Practice Loop

## Decision

Accepted as a bounded guided-practice UI and grading-loop repair.

## Basis

- Builder followed the approved frontend calculator boundary.
- Editor found no blocker.
- Verification passed:
  - `npm run lint` from `frontend/`
  - `npx tsc --noEmit --pretty false` from `frontend/`
  - `/calculator/practice` smoke check returned `200`
  - `agent_router.py verify` returned `ok: true`
- The repair preserves the FlashRAG philosophy at this stage: the student writes
  the answer, the app captures and grades, and the AI coaches and assigns
  continued practice.

## Required Corrections

None for this bounded repair.

## Follow-Up

Open a separate Validator directive before implementing full process-level math
recognition. That follow-up should cover line segmentation, expression
recognition per line, step validation, final-answer extraction, misconception
diagnosis, and mastery evidence.
