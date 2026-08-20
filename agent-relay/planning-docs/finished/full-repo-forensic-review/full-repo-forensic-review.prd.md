# PRD: Full Repo Forensic Review

## Work Package

- Slug: `full-repo-forensic-review`
- Phase: `full-repo-forensic-review`
- Owner: `Validator`

## Problem

After root cleanup, the repository needed a full forensic review to identify
remaining structural, verification, startup, data, app-boundary, and
agent-governance problems before more product repair work continues.

## Goals

- Audit the full repository tree for actionable repair work.
- Identify blockers before Builder starts broad cleanup.
- Preserve the formal Editor report inside the planning-doc package.
- Produce a recommended repair order for follow-up work packages.

## Non-Goals

- Do not repair product code in this package.
- Do not move or delete source folders during the audit.
- Do not line-review generated/vendor folders such as `node_modules/`, `.git/`,
  virtual environments, or build output.

## Affected Areas

- Repository root and top-level ownership.
- `agent-relay/` governance, routing, planning, and transcript layout.
- `frontend/`, `backend/`, `app/`, `components/`, `LightRAG/`,
  `code-companion/`, `scripts/`, and package manifests.
- Generated/local data and ignore boundaries.
- Verification commands and startup scripts.

## Requirements

- Route a Validator review directive to Editor.
- Editor must report findings ordered by severity.
- Editor must mark blockers where repair work cannot safely continue without a
  dedicated follow-up package.
- Store the final Editor report as work-package evidence.
- Verify router integrity after routing.

## Risks

- The audit may identify broad architecture issues that require multiple repair
  packages.
- Some generated/local data may be sensitive and should be described by path and
  category rather than quoted.

## Verification

- `python agent-relay\tools\agent_router.py verify`
- Confirm the Editor report exists under `agent-relay/roles/Editor/reports/`.
- Confirm a package evidence copy exists in this folder.
