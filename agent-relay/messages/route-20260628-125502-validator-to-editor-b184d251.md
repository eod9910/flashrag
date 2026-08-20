# Validator Directive: Review Guided Math Practice Loop

## Review Scope

Phase: `guided-math-practice-loop`.

Editor must review the Builder changes for the guided math practice workflow,
especially the student-work loop, local grading, AI grading packet, automatic
follow-up behavior, and school-notation display.

## Editor Checks

- Confirm the workflow preserves FlashRAG philosophy: student produces work,
  app captures/grades, AI coaches and progresses.
- Check that local grade is the source of truth sent to the AI.
- Check that likely recognizer artifacts are not framed as student mistakes.
- Check that automatic follow-up does not repeatedly fire for the same correct
  answer.
- Check that non-perfect-square problems remain within answer-level grading and
  do not falsely imply full step diagnosis.
- Check that the added formatter belongs in `frontend/lib/` and does not create
  duplicate source of truth.
- Review verification evidence from Builder.

## Blockers

Mark `EDITOR BLOCKER` if the changes:

- make the AI solve instead of grade,
- hide grading or recognition failure from the student,
- repeatedly advance without new student work,
- add unapproved architecture or persistence changes,
- or leave lint/typecheck/smoke verification failing.

## Required Output

Return an Editor review using `agent-relay/protocols/EDITOR_REVIEW_PROTOCOL.md`
with findings, residual risk, and recommendation to Validator.
