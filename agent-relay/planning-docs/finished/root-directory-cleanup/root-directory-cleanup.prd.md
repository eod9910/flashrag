# PRD: Root Directory Cleanup

## Work Package

- Slug: `root-directory-cleanup`
- Phase: `root-directory-cleanup`
- Owner: `Validator`

## Problem

The repository root contains legacy planning systems, legacy memory folders,
generated/local state, one-off reports, and product entrypoints mixed together.
This makes the active FlashRAG product structure harder to scan and increases
the chance that future agents preload stale context.

## Goals

- Make the repo root easier to understand at a glance.
- Remove legacy agent-system folders from the root without deleting historical
  project memory.
- Move loose root documentation into `docs/` so root contains only discoverable
  boot/tooling files, active product folders, package files, and approved
  shortcut scripts.
- Remove ignored generated/local runtime folders and files that can be
  regenerated.
- Preserve current product behavior and active package/domain boundaries.

## Non-Goals

- Do not migrate or merge active app folders such as `app/`, `components/`,
  `frontend/`, `backend/`, `LightRAG/`, or `code-companion/`.
- Do not redesign package scripts, frontend/backend architecture, or service
  boundaries.
- Do not delete legacy planning or memory content outright.
- Do not move root shortcut PowerShell scripts in this pass.
- Do not edit product source files except for documentation references if
  needed.

## Affected Areas

- Root legacy folders: `gsd/`, `memory-bank/`, `planning/`.
- Root legacy task file: `tasks.md`.
- Root loose Markdown docs other than `README.md`, `AGENTS.md`, and
  `PROJECT_CODING_PARADIGM.md`.
- Root archived binary artifact: `code-companion.zip`.
- Ignored generated/local state: `.next/`, `logs/`, `.flashrag-jobs`,
  `.flashrag-pids.json`.
- `docs/` archive and guide folders.
- `agent-relay/planning-docs/ongoing/root-directory-cleanup/`.

## Requirements

- Create `docs/archive/legacy-agent-systems/` and move `gsd/`,
  `memory-bank/`, `planning/`, and `tasks.md` there.
- Create `docs/archive/root-docs/` and move loose root Markdown docs there,
  excluding root boot/tooling docs that must remain discoverable:
  `README.md`, `AGENTS.md`, and `PROJECT_CODING_PARADIGM.md`.
- Move `code-companion.zip` to `docs/archive/artifacts/`.
- Delete only ignored generated/local state that is safe to regenerate:
  `.next/`, `logs/`, `.flashrag-jobs`, and `.flashrag-pids.json`.
- Leave root package files, app/source folders, `scripts/`, root shortcut
  scripts, `.cursor/`, `.vscode/`, `.gitignore`, `.gitnexusrc`, and
  `agent-relay/` in place.
- Add short README files in new archive folders so ownership and lifecycle are
  clear.
- Update root `AGENTS.md` legacy-context guidance so future agents look in the
  archive path instead of root legacy folders.
- Update docs references only where needed to avoid obvious broken links caused
  by the move.

## Risks

- Legacy memory and planning files may still contain useful historical context;
  moving instead of deleting reduces data-loss risk.
- Some old documents may contain root-relative references that become stale
  after being archived.
- `.cursor/` may still refer to the old legacy folders; this pass does not
  rewrite Cursor rules unless a direct stale reference is found during
  verification.
- Generated folders may be recreated by local tooling after cleanup.

## Verification

- Verify root no longer contains `gsd/`, `memory-bank/`, `planning/`,
  `tasks.md`, loose legacy Markdown docs, `code-companion.zip`, `.next/`,
  `logs/`, `.flashrag-jobs`, or `.flashrag-pids.json`.
- Verify archived legacy folders/files exist under `docs/archive/`.
- Run targeted search for stale root legacy references in startup/protocol docs.
- Run `python agent-relay\tools\agent_router.py verify`.
- Run `git status --short` and report relevant changed/untracked paths.
