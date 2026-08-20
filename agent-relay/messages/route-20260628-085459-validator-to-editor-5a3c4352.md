# Validator Directive: Full Repo Forensic Review

## Review Scope

Perform a forensic review of the FlashRAG repository after root cleanup.

Review the full repo tree for misplaced files, stale generated state, broken
startup or package contracts, duplicate app surfaces, unsafe config, stale
agent-governance references, missing verification, and anything that should be
repaired before substantive product work continues.

Generated/vendor folders such as `node_modules/`, `.git/`, virtual
environments, build outputs, and archived historical memory should be inventoried
for placement and ignore hygiene, but not line-reviewed as source.

## Editor Checks

- Root directory shape and top-level ownership.
- `agent-relay/` governance, protocol, planning, routing, transcript, and mirror
  layout.
- Active product surfaces: `frontend/`, `backend/`, `app/`, `components/`,
  `LightRAG/`, `code-companion/`, `scripts/`, package files, and root shortcuts.
- Generated/local folders and `.gitignore` coverage.
- Package scripts, duplicated scripts, missing entrypoints, and broken paths.
- Security-sensitive files, local data, environment files, and accidental
  tracked/generated artifacts.
- Stale references to removed root folders such as `.cursor/`, `memory-bank/`,
  `planning/`, `gsd/`, and `tasks.md`.
- Test/lint/build verification availability.

## Blockers

Mark `EDITOR BLOCKER` for:

- Broken startup/package scripts that prevent basic development workflows.
- Sensitive data or generated local data that appears trackable or misplaced.
- Active duplicate sources of truth where future Builder work would likely edit
  the wrong app surface.
- Agent-governance or transcript placement that contradicts current protocols.
- Missing or nonfunctional verification gates that prevent safe repair work.

## Required Output

Write a forensic Editor report using
`agent-relay/protocols/EDITOR_REVIEW_PROTOCOL.md`. Findings must be ordered by
severity, include concrete file/folder references, and end with a recommended
repair order.
