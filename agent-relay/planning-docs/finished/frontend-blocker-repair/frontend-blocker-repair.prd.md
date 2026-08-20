# PRD: Frontend Blocker Repair

## Work Package

- Slug: `frontend-blocker-repair`
- Phase: `frontend-blocker-repair`
- Owner: `Validator`

## Problem

The frontend forensic review found acceptance blockers in verification gates,
backend URL configuration, settings/API key handling, active broken references,
unsafe HTML rendering, and duplicate/temp frontend source.

## Goals

- Make frontend TypeScript verification pass.
- Make frontend lint verification non-interactive.
- Stop production build from hiding TypeScript and lint failures.
- Consolidate frontend backend URL handling enough to remove hardcoded
  localhost calls from active frontend code.
- Repair settings page/hook inconsistencies.
- Add a safer frontend boundary for API key proxying and avoid persisting raw
  API keys in localStorage.
- Remove or neutralize active broken references and temp source.
- Replace unsafe raw HTML injection paths with escaped/sanitized rendering.

## Non-Goals

- Do not redesign the frontend UI.
- Do not change backend endpoint behavior or storage implementation.
- Do not migrate app domains or create new top-level folders.
- Do not repair backend tests or backend services in this package.
- Do not perform a broad dependency upgrade.

## Affected Areas

- `frontend/next.config.mjs`
- `frontend/package.json`
- frontend lint/config files under `frontend/`
- `frontend/lib/`
- `frontend/lib/hooks/`
- `frontend/app/api/`
- `frontend/app/settings/page.tsx`
- affected frontend app pages/components with TypeScript failures
- calculator, flashcard, query, document upload, and backend connection frontend surfaces

## Requirements

- Builder must preserve existing frontend routes and app structure.
- Builder may add frontend-local helper/config files inside `frontend/lib/` or
  standard frontend tool config files under `frontend/`.
- Builder must not add root files or top-level folders.
- Builder must validate API-key proxy request bodies and avoid writing raw API
  keys to localStorage in frontend settings code.
- Builder must remove or neutralize unused temp frontend source only when import
  search confirms it is unused.
- Builder must report any remaining TypeScript/lint/build failures with exact
  evidence.

## Risks

- API URL consolidation can break local dev if frontend/server-side URL rules
  are mixed incorrectly.
- API key handling cannot be fully secure until backend ownership is reviewed,
  but frontend should stop adding unnecessary exposure.
- Enabling type/lint gates may reveal additional existing issues beyond the
  Editor examples.

## Verification

- `npx tsc --noEmit --pretty false` from `frontend/`.
- `npm run lint` from `frontend/`.
- `npm run build` from `frontend/`.
- Targeted search shows no active hardcoded `http://localhost:3001` references
  in frontend source outside comments/docs/lockfiles unless Builder documents a
  justified exception.
- Router verification passes after Builder report routing.
