# Validator Directive: Frontend Code Forensic Review

## Review Scope

Editor must review the code under `frontend/` file by file, excluding generated
or vendor folders such as `frontend/node_modules/` and `frontend/.next/`.

Start with frontend only. Backend review is out of scope for this package.

## Editor Checks

- App routes and API route handlers for broken backend contracts, hardcoded
  URLs, unsafe secret handling, missing validation, and duplicated behavior.
- Components for client/server boundary issues, direct backend calls,
  duplicated API code, temporary files, state bugs, and runtime error risks.
- `lib/`, `hooks/`, and `store/` for duplicated clients, non-reactive config,
  unhandled async errors, and type holes.
- Frontend config for disabled validation, missing lint/type gates, and
  misleading scripts.
- Public/static files for obvious placeholder or dead assets that affect app
  behavior.

## Blockers

Mark `EDITOR BLOCKER` for:

- Defects that can break production build/runtime despite build success.
- Verification gates that prevent reliable frontend acceptance.
- Hardcoded backend contracts that make environment configuration ineffective.
- Duplicate active sources of truth for API access or app behavior.
- Any code path that exposes or mishandles secrets.

## Required Output

Write an Editor review using `agent-relay/protocols/EDITOR_REVIEW_PROTOCOL.md`.
Include concrete file paths and line references where possible. Store evidence
under the `frontend-code-forensic-review` planning package and route the final
report to Validator.
