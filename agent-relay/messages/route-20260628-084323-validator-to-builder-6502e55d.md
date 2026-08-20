# Validator Directive: Root Directory Cleanup

## Scope

Builder is authorized to clean and reorganize the repository root according to
the paired `root-directory-cleanup` PRD/checklist.

## Affected Files Or Areas

- `docs/archive/legacy-agent-systems/`
- `docs/archive/root-docs/`
- `docs/archive/artifacts/`
- Root legacy folders: `gsd/`, `memory-bank/`, `planning/`
- Root legacy file: `tasks.md`
- Loose root Markdown docs excluding `README.md`, `AGENTS.md`, and
  `PROJECT_CODING_PARADIGM.md`
- Root artifact: `code-companion.zip`
- Ignored generated/local state: `.next/`, `logs/`, `.flashrag-jobs`,
  `.flashrag-pids.json`
- `AGENTS.md`

## Organization Boundary

Approved location: `docs/archive/` for legacy documents, memory, planning
outputs, and historical artifacts.

Owner: project documentation and repo organization.

Lifecycle: archived historical reference, navigated on demand only.

Consumer: humans and future agents doing targeted historical recall.

Root-file/top-level-folder permission: Builder may remove the named legacy and
generated items from root by moving them into `docs/archive/` or deleting only
the explicitly named ignored generated/local state. Builder must not move active
product folders, package files, `.cursor/`, `.vscode/`, `scripts/`,
`agent-relay/`, root shortcut scripts, or root boot files outside this scope.

## Planning Docs

- Slug: `root-directory-cleanup`
- PRD: `agent-relay/planning-docs/ongoing/root-directory-cleanup/root-directory-cleanup.prd.md`
- Checklist: `agent-relay/planning-docs/ongoing/root-directory-cleanup/root-directory-cleanup.checklist.md`

## Builder Instructions

1. Execute the checklist step by step.
2. Preserve historical legacy content by moving it into `docs/archive/`, not by
   deleting it.
3. Delete only the explicitly named ignored generated/local state.
4. Keep active FlashRAG product surfaces in place.
5. Add short README files for archive folders that would otherwise be unclear.
6. Update startup guidance in `AGENTS.md` and obvious stale references created
   by the move.

## Out Of Scope

- Active app/package consolidation.
- Backend/frontend architecture changes.
- Root shortcut script relocation.
- Cursor rule rewrites unless required to remove direct stale legacy-path
  startup guidance.
- Git commits.

## Verification Gate

- Root cleanup check.
- Archive existence check.
- Targeted stale-reference search.
- `python agent-relay\tools\agent_router.py verify`.
- `git status --short`.

## Stop Conditions

Stop and report to Validator if a planned move would touch active product
source, require package/script changes, require deleting historical memory
content, or reveal that `.cursor/` startup rules still require the root legacy
folders.
