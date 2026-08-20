# PRD: Frontend Code Forensic Review

## Work Package

- Slug: `frontend-code-forensic-review`
- Phase: `frontend-code-forensic-review`
- Owner: `Validator`

## Problem

The frontend needs a file-level forensic review before repair work begins. The
repo has a large Next.js app under `frontend/`, scattered API configuration,
and weakened verification gates, so Editor must identify concrete code defects
and repair priorities.

## Goals

- Review every file under `frontend/` except generated/vendor output.
- Identify code defects, broken contracts, duplicate sources of truth, unsafe
  patterns, and verification gaps.
- Produce an Editor report with findings ordered by severity.
- Store review evidence in this planning package.

## Non-Goals

- Do not repair frontend code during this review.
- Do not review backend implementation in this package.
- Do not line-review `frontend/node_modules/` or `frontend/.next/`.
- Do not redesign UX or visual polish unless it reveals code-level defects.

## Affected Areas

- `frontend/app/`
- `frontend/components/`
- `frontend/lib/`
- `frontend/hooks/`
- `frontend/store/`
- `frontend/public/`
- `frontend/styles/`
- `frontend/package.json`
- `frontend/tsconfig.json`
- `frontend/next.config.mjs`
- frontend config files

## Requirements

- Enumerate all non-generated frontend files.
- Run available frontend verification commands or document why they cannot be
  used.
- Inspect code by domain: app routes/API routes, shared components, lib/hooks,
  store, config.
- Search for hardcoded backend URLs, duplicated API clients, skipped validation,
  unsafe secret handling, dead/temp files, and TypeScript/React risks.
- Store evidence and final Editor report in this planning package.

## Risks

- Frontend build currently skips lint and type validation, so successful build
  is not sufficient proof of correctness.
- Some defects may depend on backend behavior and should be handed to a later
  cross-stack package.

## Verification

- `npm run build` in `frontend/`
- `npm run lint` in `frontend/` or documented failure mode
- `npx tsc --noEmit` in `frontend/` when possible
- targeted `rg` scans over `frontend/`
- `python agent-relay\tools\agent_router.py verify`
