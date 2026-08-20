# Checklist: Root Directory Cleanup

## Work Package

- Slug: `root-directory-cleanup`
- PRD: `agent-relay/planning-docs/ongoing/root-directory-cleanup/root-directory-cleanup.prd.md`
- Phase: `root-directory-cleanup`
- Executor: `Builder`

## Preconditions

- [x] Required decisions are frozen.
- [x] Required PRD exists and matches this checklist slug.

## Tasks

- [x] Create archive folders under `docs/archive/` with README files.
- [x] Move `gsd/`, `memory-bank/`, `planning/`, and `tasks.md` to
  `docs/archive/legacy-agent-systems/`.
- [x] Move loose root Markdown docs other than `README.md`, `AGENTS.md`, and
  `PROJECT_CODING_PARADIGM.md` to `docs/archive/root-docs/`.
- [x] Move `code-companion.zip` to `docs/archive/artifacts/`.
- [x] Remove ignored generated/local state: `.next/`, `logs/`,
  `.flashrag-jobs`, and `.flashrag-pids.json`.
- [x] Update `AGENTS.md` legacy-context guidance to point to archived legacy
  context.
- [x] Update obvious documentation references affected by the move.

## Verification

- [x] Root cleanup check confirms target legacy/generated items are absent from
  root.
- [x] Archive check confirms moved folders/files exist in `docs/archive/`.
- [x] Targeted stale-reference search reviewed.
- [x] `python agent-relay\tools\agent_router.py verify` passes.
- [x] `git status --short` reviewed.

## Builder Report Requirements

Builder must report the planning-doc slug, moved/removed folders, root files
left intentionally in place, verification output, and any follow-up cleanup
that should be handled in a separate work package.
