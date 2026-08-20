# Checklist: Frontend Code Forensic Review

## Work Package

- Slug: `frontend-code-forensic-review`
- PRD: `agent-relay/planning-docs/ongoing/frontend-code-forensic-review/frontend-code-forensic-review.prd.md`
- Phase: `frontend-code-forensic-review`
- Executor: `Editor`

## Preconditions

- [x] Required decisions are frozen.
- [x] Required PRD exists and matches this checklist slug.

## Tasks

- [x] Route Validator review directive to Editor.
- [x] Enumerate all frontend files excluding generated/vendor folders.
- [x] Run frontend verification commands.
- [x] Inspect app routes and API route handlers.
- [x] Inspect shared components by domain.
- [x] Inspect lib, hooks, store, and config files.
- [x] Search for hardcoded URLs, duplicate clients, disabled validation, temp
  files, unsafe secret handling, and React/TypeScript risks.
- [x] Write and route Editor report.
- [x] Store evidence in this package.

## Verification

- [x] Frontend file inventory captured.
- [x] Verification command results captured.
- [x] Targeted scan results reviewed.
- [x] Router verification passes.

## Builder Report Requirements

No Builder report is required for this review-only package. Follow-up repairs
must use separate Validator-approved PRD/checklist packages.
