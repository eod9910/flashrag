# Validator Directive: Review Guided Math Next Offer

## Review Scope

Phase: `guided-math-next-offer`.

Editor must review the follow-up behavior repair.

## Editor Checks

- Confirm correct checks no longer automatically replace the workspace problem.
- Confirm the assistant still offers a next exercise.
- Confirm verification evidence passed.
- Confirm scope stayed inside `math-ai-assistant.tsx`.

## Blockers

Mark `EDITOR BLOCKER` if the workspace still changes exercises automatically
after Check or if the next exercise is no longer offered.

## Required Output

Return an Editor review using `agent-relay/protocols/EDITOR_REVIEW_PROTOCOL.md`.
