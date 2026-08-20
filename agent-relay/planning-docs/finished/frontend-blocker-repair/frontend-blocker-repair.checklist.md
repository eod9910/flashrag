# Checklist: Frontend Blocker Repair

## Work Package

- Slug: `frontend-blocker-repair`
- PRD: `agent-relay/planning-docs/ongoing/frontend-blocker-repair/frontend-blocker-repair.prd.md`
- Phase: `frontend-blocker-repair`
- Executor: `Builder`

## Preconditions

- [x] Required decisions are frozen.
- [x] Required PRD exists and matches this checklist slug.
- [x] Validator execution directive is routed to Builder.

## Tasks

- [x] Inspect current frontend TypeScript failures.
- [x] Add or repair non-interactive frontend lint configuration.
- [x] Repair TypeScript errors in settings, calculator assistant, flashcards, query, adaptive recall, calculator API, and related files.
- [x] Consolidate frontend API base URL helpers and remove active hardcoded localhost backend calls.
- [x] Repair settings/API key handling according to the PRD.
- [x] Replace unsafe `dangerouslySetInnerHTML` use with escaped/safe rendering.
- [x] Remove unused temp frontend source only after confirming no imports.
- [x] Remove Next build bypasses once verification passes.
- [x] Write and route Builder report.

## Verification

- [x] `npx tsc --noEmit --pretty false` passes from `frontend/`.
- [x] `npm run lint` passes or any remaining lint limitation is documented.
- [x] `npm run build` passes without skipping type validation or linting.
- [x] Targeted hardcoded URL scan is reviewed.
- [x] Router verification passes.

## Builder Report Requirements

Builder must report files changed, verification command results, any remaining
risks, and any intentionally deferred backend/security follow-up.
