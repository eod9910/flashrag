# Validator Directive: Review Guided Math Attempt Lifecycle

## Review Scope

Phase: `guided-math-attempt-lifecycle`.

Editor must review the guided math attempt lifecycle repair.

## Editor Checks

- Confirm canvas clearing happens when exercise changes.
- Confirm stale async feedback is invalidated.
- Confirm correct answer is not shown before the current exercise has been
  checked.
- Confirm no unapproved architecture, backend, or recognition changes were made.

## Blockers

Mark `EDITOR BLOCKER` if the change still reveals the next correct answer before
Check, leaves stale previous feedback visible under a new exercise, or broadens
scope beyond `math-workspace.tsx`.

## Required Output

Return an Editor review using `agent-relay/protocols/EDITOR_REVIEW_PROTOCOL.md`.
