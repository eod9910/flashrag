# Validator Directive: Review Exercise Request Plurals

## Review Scope

Phase: `guided-math-exercise-request-plurals`.

Editor must review the small guided-math request detector repair.

## Editor Checks

- Confirm plural exercise requests now route to structured exercises.
- Confirm the change does not broaden backend chat, LightRAG, or recognition
  behavior.
- Confirm verification evidence is sufficient for this narrow change.

## Blockers

Mark `EDITOR BLOCKER` if the change bypasses structured exercises, breaks
ordinary chat, or adds unapproved architecture.

## Required Output

Return an Editor review using `agent-relay/protocols/EDITOR_REVIEW_PROTOCOL.md`.
