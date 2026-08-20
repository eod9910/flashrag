# Editor Review: Full Repo Forensic Review

## Directive Reviewed

Reviewed `Validator Directive: Full Repo Forensic Review` for phase
`full-repo-forensic-review`.

## Result

`EDITOR BLOCKER` found.

## Findings

### EDITOR BLOCKER: `LightRAG` is a broken submodule/gitlink contract

Problem: The parent repo records `LightRAG` as a gitlink (`160000` entry), but
there is no `.gitmodules` mapping. `git submodule status` fails with
`fatal: no submodule mapping found in .gitmodules for path 'LightRAG'`. The
nested `LightRAG` repo also has many modified and untracked files.

Why it matters: A clean clone or handoff cannot reliably initialize the
LightRAG dependency, and the parent repo cannot clearly tell whether `LightRAG/`
is vendored source, an external submodule, or a local patched fork.

Correction: Validator must choose one model: restore a correct `.gitmodules`
entry and commit the intended submodule revision, or convert `LightRAG/` into a
normal tracked/vendor folder with an explicit ownership policy. Then separately
review the nested uncommitted LightRAG changes.

### EDITOR BLOCKER: Root `package.json` scripts are internally broken

Problem: `package.json` defines duplicate `dev` and `start` keys. JSON parsing
keeps the later `dev: "next dev --port 3000"` and `start: "next start"`, which
silently discards the earlier full-stack `concurrently` scripts. The retained
`dev:backend` and `start:backend` still call missing root files
`start-backend.js`, and `setup:keys` calls missing root `setup-api-keys.js`.

Why it matters: The main package manifest lies about how to start the app.
Developers running root npm scripts will get the wrong app surface or missing
file failures.

Correction: Replace the root scripts with one canonical contract, likely
delegating to `scripts/services/start-backend.js`,
`scripts/setup/setup-api-keys.js`, and `frontend/` scripts. Remove duplicate
JSON keys.

### EDITOR BLOCKER: Backend test gate is broken by route/test filename

Problem: `backend/server/package.json` runs `jest`, but Jest discovers
`backend/server/routes/test.js` as a test file. Running `npm run test -- --runInBand`
fails with `Your test suite must contain at least one test`.

Why it matters: The backend has a test command, but it cannot pass even before
product logic is tested. This blocks safe repair work and CI adoption.

Correction: Configure Jest test discovery to only match real test locations or
rename the route file away from Jest's default test pattern. Add at least one
real smoke test for `/api/test` or server startup.

### EDITOR BLOCKER: Active app/source boundaries are ambiguous

Problem: There are at least three active-looking app/source surfaces:
`frontend/` builds successfully and appears to be the main app; root `app/` and
`components/` contain a code-learning slice; `code-companion/` is another full
Next app with its own package manifest and different React major versions.

Why it matters: Builder has no safe way to know which `app/`, `components/`, or
code-learning implementation owns future changes. This is exactly the kind of
duplicate source of truth the project paradigm says Editor should block.

Correction: Validator must create a dedicated product-surface consolidation
work package naming the canonical frontend. Likely outcomes: keep `frontend/`
as canonical, archive or migrate root `app/`/`components/`, and decide whether
`code-companion/` is an external reference, archived app, or active package.

### EDITOR BLOCKER: Verification gates are intentionally weakened or interactive

Problem: `frontend/next.config.mjs` disables lint and type validation during
build (`ignoreDuringBuilds: true`, `ignoreBuildErrors: true`). `npm run lint`
prompts interactively because ESLint is not configured. Backend Jest fails as
noted above.

Why it matters: `npm run build` succeeds while skipping the two checks most
likely to catch TypeScript and lint regressions. The repo has no reliable
non-interactive verification baseline.

Correction: Add a non-interactive frontend lint/typecheck contract, stop
ignoring build errors once the codebase is clean enough, and repair backend Jest
discovery.

### EDITOR BLOCKER: Generated/local data boundaries are still unclear

Problem: `backend/data/` is ignored and contains many uploaded/processed user
documents, but root `data/` remains in the repo tree and is not ignored by the
root `.gitignore`. There is also a nested generated-looking
`backend/server/backend/data/` path.

Why it matters: Local user data and generated RAG outputs are sensitive repo
memory. An unignored root `data/` can be accidentally committed, and nested
`backend/server/backend/data/` suggests a path bug or duplicated runtime output
location.

Correction: Decide canonical runtime data paths. Ignore or remove root
`data/`, investigate why `backend/server/backend/data/` exists, and ensure all
generated document/RAG outputs are ignored or explicitly fixture-scoped.

### Finding: Backend startup scripts contradict each other

Problem: `scripts/services/start-backend.js` kills the process on port `3001`
before starting. `backend/server/server.js` explicitly says not to kill port
processes and instead uses an `EADDRINUSE` fallback flow.

Correction: Pick one startup behavior. For local dev, prefer a single
non-hanging, non-destructive startup path and update root/script docs to match.

### Finding: Frontend backend URL handling is scattered

Problem: Many frontend files hardcode `http://localhost:3001`; some use
`NEXT_PUBLIC_API_URL`, some use `BACKEND_URL`, and
`frontend/app/api/code-learning/chat/route.ts` hardcodes the backend URL
directly.

Correction: Create one frontend API client/config module and route all backend
calls through it, with server-route and client-component variants as needed.

### Finding: Relay finished planning docs contain stale `ongoing/` references

Problem: After accepting `root-directory-cleanup`, the work-package folder was
moved to `agent-relay/planning-docs/finished/`, but its checklist and several
role reports still point at `agent-relay/planning-docs/ongoing/root-directory-cleanup/...`.

Correction: Add a protocol rule or helper command for closing a planning
package that updates mutable package-local references while leaving routed
historical messages unchanged.

### Finding: `agent-relay/transcripts/cursor-live/` is less organized than Codex live

Problem: Codex live now groups runtime/state/raw folders, but Cursor live still
keeps `mirror.pid`, logs, and `mirror-metadata.json` at the root of
`cursor-live/`.

Correction: Apply the same `runtime/`, `state/`, and `raw/` grouping convention
to Cursor live if root cleanliness remains a goal.

## Verification Reviewed

- Full root inventory and grouped file counts with vendor/build exclusions.
- `git status --short`.
- `git ls-files --stage LightRAG` and `git submodule status`.
- Root, frontend, backend, and backend/server package manifests.
- Root and frontend Next configs.
- Root and scripts PowerShell entrypoints.
- Backend `.env` and `backend/server/.env` presence checked with values
  redacted; both are ignored and not tracked.
- Generated data locations checked with `git check-ignore`.
- `npm run lint` in `frontend/` prompts interactively.
- `npm run build` in `frontend/` succeeds but skips lint and type validation.
- `npm run test -- --runInBand` in `backend/server/` fails because
  `routes/test.js` is discovered as an empty test suite.
- `python agent-relay\tools\agent_router.py verify` passed with
  `{ "ok": true, "checked": 5 }`.

## Planning Docs Reviewed

No paired PRD/checklist was used for this forensic review. The review was
authorized by:

- `agent-relay/roles/Validator/directives/2026-06-28-full-repo-forensic-review.md`

## Organization Review

The recent root cleanup improved the top-level tree substantially, but the repo
still has unclear ownership at the active product boundary level. The biggest
remaining organization risks are `LightRAG` submodule ambiguity, duplicate app
surfaces, scattered runtime data paths, and broken root package scripts.

The current `agent-relay/` layout is mostly coherent, but finished planning-doc
references and Cursor transcript grouping need follow-up cleanup.

## Residual Risk

This was a forensic review, not a repair pass. No product source was changed.
Generated/vendor folders were inventoried but not line-reviewed. Archived
historical material under `docs/archive/` was treated as historical context, not
active source.

## Recommendation

Repair in this order:

1. Fix the `LightRAG` gitlink/submodule contract.
2. Fix root `package.json` scripts and backend startup contract.
3. Fix backend Jest discovery and establish real smoke tests.
4. Establish non-interactive frontend lint/typecheck verification.
5. Freeze canonical app/source boundaries for `frontend/`, root `app/` and
   `components/`, and `code-companion/`.
6. Clean generated data paths and ignore rules.
7. Normalize frontend backend URL configuration.
8. Clean relay follow-ups: finished planning-doc references and Cursor live
   folder grouping.
