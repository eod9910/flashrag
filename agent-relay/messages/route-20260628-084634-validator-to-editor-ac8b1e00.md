# Validator Directive: Review Root Directory Cleanup

## Review Scope

Review Builder output for phase `root-directory-cleanup` against:

- PRD: `agent-relay/planning-docs/ongoing/root-directory-cleanup/root-directory-cleanup.prd.md`
- Checklist: `agent-relay/planning-docs/ongoing/root-directory-cleanup/root-directory-cleanup.checklist.md`
- Builder report: `agent-relay/roles/Builder/reports/2026-06-28-root-directory-cleanup.md`
- Current repository root and `docs/archive/` layout

## Editor Checks

- Confirm root no longer contains the approved legacy/generated clutter.
- Confirm legacy agent-system content was archived, not deleted.
- Confirm active product folders and package/script boundaries were not moved.
- Confirm new archive folders have clear ownership/lifecycle notes.
- Confirm `AGENTS.md` and `.cursor/rules/` no longer instruct agents to load
  root `memory-bank/`, `planning/`, or `gsd/`.
- Confirm router verification passes.
- Check for any unapproved new root clutter or unclear ownership.

## Blockers

Mark `EDITOR BLOCKER` for:

- Lost legacy memory/planning content.
- Active product folder migration outside the directive.
- Startup rules that still require removed root legacy paths.
- Generated/local state still hanging in root when named for removal.
- Archive placement that creates a duplicate active source of truth.

## Required Output

Return an Editor review using `agent-relay/protocols/EDITOR_REVIEW_PROTOCOL.md`
and recommend whether Validator should accept the cleanup or send it back.
