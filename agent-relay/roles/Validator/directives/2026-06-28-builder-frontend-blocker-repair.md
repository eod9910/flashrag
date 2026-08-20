# Validator Directive: Frontend Blocker Repair

## Scope

Builder is authorized to repair the frontend blockers identified by the Editor
review in phase `frontend-code-forensic-review`.

Selected package: `medium-large-modular-web`.

Affected product domains: frontend settings, frontend API proxy/client access,
query rendering, calculator/handwriting UI, flashcard UI, and frontend
verification configuration.

## Affected Files Or Areas

Builder may change files under `frontend/` only, plus Builder report files under
`agent-relay/roles/Builder/reports/` and planning evidence under the
`frontend-blocker-repair` package.

Expected frontend areas include:

- `frontend/next.config.mjs`
- `frontend/package.json`
- frontend lint/config files under `frontend/`
- `frontend/lib/`
- `frontend/lib/hooks/`
- `frontend/app/api/`
- `frontend/app/settings/page.tsx`
- affected frontend app pages/components surfaced by TypeScript, lint, or the
  Editor report

## Organization Boundary

No root files or top-level folders are approved. New source helpers, if needed,
belong under `frontend/lib/` and are owned by the frontend package. Standard
frontend tool configuration files may be added under `frontend/` because they
are consumed by frontend package tooling. Planning evidence belongs under
`agent-relay/planning-docs/ongoing/frontend-blocker-repair/`.

## Planning Docs

Slug: `frontend-blocker-repair`

PRD: `agent-relay/planning-docs/ongoing/frontend-blocker-repair/frontend-blocker-repair.prd.md`

Checklist: `agent-relay/planning-docs/ongoing/frontend-blocker-repair/frontend-blocker-repair.checklist.md`

## Builder Instructions

1. Use the Editor report as the defect list.
2. Repair TypeScript failures before removing the Next build bypasses.
3. Configure lint so `npm run lint` can run non-interactively.
4. Consolidate backend URL handling enough that active frontend source no
   longer hardcodes `http://localhost:3001`.
5. Keep frontend-to-backend behavior compatible with the current backend
   endpoints; do not change backend implementation in this package.
6. Validate API-key proxy bodies at the frontend API boundary and stop writing
   raw API keys to localStorage in frontend settings.
7. Replace unsafe raw HTML injection with escaped/safe rendering.
8. Remove unused temp frontend source only after import search confirms it is
   unused.
9. Run required verification and report exact results.

## Out Of Scope

- Backend implementation changes.
- New services, frameworks, or top-level folders.
- Product redesign or broad UI refactor.
- Data/index migration.
- Cleanup outside `frontend/` except the required report/evidence files.

## Verification Gate

Run from `frontend/`:

- `npx tsc --noEmit --pretty false`
- `npm run lint`
- `npm run build`

Also run a targeted source scan for active hardcoded backend localhost URLs.

## Stop Conditions

Builder must stop and report back if:

- Repairs require backend behavior changes.
- A new dependency is needed.
- Removing raw API key localStorage persistence would require a backend secret
  storage design decision beyond frontend scope.
- TypeScript/lint failures reveal unrelated large rewrites outside this package.
