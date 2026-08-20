# Editor Review: Frontend Blocker Repair

## Directive Reviewed

Validator Directive: `Frontend Blocker Repair Review`

Phase: `frontend-blocker-repair`

## Result

Findings, no blocker.

## Findings

### Finding: Lint Is A Baseline Gate, Not A Full Strictness Gate

Problem: Builder added `frontend/.eslintrc.json` and `npm run lint` now passes,
but the config disables legacy-backlog rules such as `no-explicit-any`,
unused-vars, unescaped entities, hook dependency checks, no-img-element, and
prefer-const.

Correction: Validator may accept this as a practical repair because the previous
state had no non-interactive lint gate at all. A later cleanup package should
tighten lint rules domain by domain.

## Verification Reviewed

- `npx tsc --noEmit --pretty false`: passed during Builder and Editor review.
- `npm run lint`: passed during Builder and Editor review.
- `npm run build`: passed during Builder and Editor review and now runs
  `Linting and checking validity of types ...`.
- Targeted scan found no `ignoreDuringBuilds`, `ignoreBuildErrors`,
  `dangerouslySetInnerHTML`, `http://localhost:3001`, `127.0.0.1`, or
  `192.168.1.236` in the reviewed active frontend paths.
- Full active frontend hardcoded backend URL scan found no matches outside
  excluded generated/vendor/lockfile paths.
- `frontend/lib/hooks/useUserSettings.ts` has one `localStorage.setItem` call,
  and it writes `sanitizeSettingsForStorage(settings)`.
- Router verification passed with `checked: 11`.

## Planning Docs Reviewed

Slug: `frontend-blocker-repair`

PRD: `agent-relay/planning-docs/ongoing/frontend-blocker-repair/frontend-blocker-repair.prd.md`

Checklist: `agent-relay/planning-docs/ongoing/frontend-blocker-repair/frontend-blocker-repair.checklist.md`

Builder followed the PRD/checklist for the frontend repair scope.

## Organization Review

New frontend helper and lint config are placed under `frontend/`, which matches
the approved frontend package boundary. Planning evidence is under the
`frontend-blocker-repair` planning package. Builder removed unused temp source
from `frontend/components/calculator/`. No root clutter or new top-level folder
was introduced by the repair.

## Residual Risk

- Full API-key security still depends on backend secret storage behavior, which
  remains for backend review.
- `getBackendUrl()` and `next.config.mjs` still provide a local-development
  backend fallback using `BACKEND_HOST`/`BACKEND_PORT` defaults. Production
  should set `BACKEND_URL`.
- Npm reported 11 dependency vulnerabilities after installing ESLint tooling;
  Builder correctly avoided `npm audit fix` because that is broader dependency
  work.

## Recommendation

Validator can accept the frontend blocker repair and open the backend forensic
review/repair pass next.
