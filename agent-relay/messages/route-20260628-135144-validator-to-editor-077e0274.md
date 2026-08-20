# Validator Directive: Review Guided Math Broad Follow-Up Detection

## Review Scope

Phase: `guided-math-broad-followup-detection`.

Editor must review the broad follow-up detector repair.

## Editor Checks

- Confirm broad keywords route through structured follow-up only when a current
  exercise exists.
- Confirm ordinary exercise requests still work.
- Confirm no backend, recognition, or grading scope was changed.
- Confirm verification evidence passed.

## Blockers

Mark `EDITOR BLOCKER` if broad keyword detection hijacks all chat regardless of
exercise state or fails to call the structured follow-up path.

## Required Output

Return an Editor review using `agent-relay/protocols/EDITOR_REVIEW_PROTOCOL.md`.
