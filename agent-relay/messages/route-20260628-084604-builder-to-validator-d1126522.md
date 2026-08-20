# Builder Report: Root Directory Cleanup

## Directive Followed

Followed `Validator Directive: Root Directory Cleanup` for phase
`root-directory-cleanup`.

## Work Completed

- Created archive folders under `docs/archive/` with README ownership and
  lifecycle notes.
- Moved root legacy agent-system content into
  `docs/archive/legacy-agent-systems/`.
- Moved loose root Markdown implementation docs into
  `docs/archive/root-docs/`.
- Moved `code-companion.zip` into `docs/archive/artifacts/`.
- Removed explicitly approved ignored generated/local state from root.
- Replaced stale Cursor startup rules that pointed at root `memory-bank/` and
  `gsd/` with current `AGENTS.md` and `agent-relay/` guidance.
- Updated root `README.md` to describe the current directory shape.
- Updated `AGENTS.md` legacy-context guidance to point at the archive.
- Completed the paired checklist.

## Files Changed

- `README.md`
- `AGENTS.md`
- `.cursor/rules/autoload-project-planner-and-memory-bank.mdc`
- `.cursor/rules/conversation-continuity.mdc`
- `docs/archive/README.md`
- `docs/archive/legacy-agent-systems/`
- `docs/archive/root-docs/`
- `docs/archive/artifacts/`
- `agent-relay/planning-docs/ongoing/root-directory-cleanup/`
- `agent-relay/roles/Validator/directives/2026-06-28-root-directory-cleanup.md`
- `agent-relay/roles/Builder/reports/2026-06-28-root-directory-cleanup.md`
- Removed from root: `.next/`, `logs/`, `.flashrag-jobs`,
  `.flashrag-pids.json`

## Organization Decisions

Archived legacy agent-system content under `docs/archive/legacy-agent-systems/`
because it is historical documentation and memory, not active startup context.
The owner is project documentation, lifecycle is archived historical reference,
and consumer is humans or agents doing targeted recall.

Archived loose root Markdown docs under `docs/archive/root-docs/` because they
are historical implementation/status docs and reports. This removes root clutter
without deleting potentially useful project history.

Archived `code-companion.zip` under `docs/archive/artifacts/` because it is a
non-source artifact, not a package input at the root.

Removed `.next/`, `logs/`, `.flashrag-jobs`, and `.flashrag-pids.json` because
they are generated/local state already covered by `.gitignore`.

Left active product folders, root package files, `scripts/`, root shortcut
scripts, `.cursor/`, `.vscode/`, and `agent-relay/` in place because moving them
would require a separate package/script or product-domain migration directive.

## Planning Docs Followed

- Slug: `root-directory-cleanup`
- PRD: `agent-relay/planning-docs/ongoing/root-directory-cleanup/root-directory-cleanup.prd.md`
- Checklist: `agent-relay/planning-docs/ongoing/root-directory-cleanup/root-directory-cleanup.checklist.md`

## Verification Evidence

- Root cleanup check reported `False` for `gsd`, `memory-bank`, `planning`,
  `tasks.md`, `code-companion.zip`, `.next`, `logs`, `.flashrag-jobs`, and
  `.flashrag-pids.json`.
- Archive check reported `True` for moved legacy folders/files and
  `code-companion.zip`.
- Targeted stale-reference search reviewed; remaining matches are archive
  pointers or planning/directive records documenting the move.
- `python agent-relay\tools\agent_router.py verify` passed with
  `{ "ok": true, "checked": 1 }`.
- `git status --short` reviewed; moved tracked files appear as deletes plus new
  archive paths because the archive tree is currently untracked in this worktree.

## Scope Boundaries

Did not move active product folders (`frontend/`, `backend/`, `app/`,
`components/`, `LightRAG/`, `code-companion/`), root package files, root
shortcut scripts, `.cursor/`, `.vscode/`, or `scripts/`.

Did not change product source behavior or package scripts.

## Risks Or Follow-Ups

- A later package/script cleanup can decide whether root PowerShell shortcuts
  should stay or be replaced by `scripts/`-only commands.
- A later product-domain cleanup can decide whether root `app/` and
  `components/` should merge into `frontend/`.
- Git may report moves as delete/add until the archive files are tracked.
