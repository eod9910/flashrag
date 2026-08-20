# Validator Directive: Review Guided Math Delayed Advance

## Review Scope

Phase: `guided-math-delayed-advance`.

Editor must review the delayed auto-advance repair.

## Editor Checks

- Confirm the assistant still offers a next exercise after correct work.
- Confirm next exercise selection is delayed, not immediate.
- Confirm manual Start cancels pending auto-selection.
- Confirm verification passed and scope stayed inside
  `frontend/components/calculator/math-ai-assistant.tsx`.

## Blockers

Mark `EDITOR BLOCKER` if the workspace advances immediately before the checked
result can be seen, or if it no longer advances at all after a correct answer.

## Required Output

Return an Editor review using `agent-relay/protocols/EDITOR_REVIEW_PROTOCOL.md`.
