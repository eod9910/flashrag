# Checklist: Full Repo Forensic Review

## Work Package

- Slug: `full-repo-forensic-review`
- PRD: `agent-relay/planning-docs/finished/full-repo-forensic-review/full-repo-forensic-review.prd.md`
- Phase: `full-repo-forensic-review`
- Executor: `Editor`

## Preconditions

- [x] Required decisions are frozen.
- [x] Required PRD exists and matches this checklist slug.

## Tasks

- [x] Route Validator review directive to Editor.
- [x] Inventory root and top-level ownership.
- [x] Audit package manifests, startup scripts, verification commands, generated
  data, app surfaces, and relay layout.
- [x] Write formal Editor forensic report.
- [x] Route Editor report to Validator.
- [x] Store Editor report copy as planning evidence.

## Verification

- [x] `python agent-relay\tools\agent_router.py verify` passes.
- [x] Editor report exists under `agent-relay/roles/Editor/reports/`.
- [x] Evidence copy exists under this planning package.

## Builder Report Requirements

No Builder report is required for this review-only package. Follow-up repair
packages should create their own PRD/checklist pairs before Builder changes
product or governance files.
