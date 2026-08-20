# Validator Directive: Frontend Blocker Repair Review

## Review Scope

Editor must review Builder output for phase `frontend-blocker-repair`.

Review the frontend repair against:

- `agent-relay/roles/Editor/reports/2026-06-28-frontend-code-forensic-review.md`
- `agent-relay/roles/Builder/reports/2026-06-28-frontend-blocker-repair-builder-report.md`
- `agent-relay/planning-docs/ongoing/frontend-blocker-repair/`

## Editor Checks

- Verify the original frontend blockers were repaired or explicitly reduced to
  documented residual risk.
- Verify `next.config.mjs` no longer skips lint/type checks.
- Verify TypeScript, lint, build, and hardcoded URL evidence is credible.
- Check that new files are placed within the approved frontend or planning
  boundaries.
- Check that API key handling no longer persists raw keys to localStorage in
  frontend settings code.
- Check that unsafe `dangerouslySetInnerHTML` paths from the Editor report were
  removed or made safe.

## Blockers

Mark `EDITOR BLOCKER` for:

- Any failed required verification gate.
- Remaining active hardcoded backend localhost URLs.
- Reintroduced skipped type/lint build gates.
- Raw API-key localStorage persistence in the repaired settings flow.
- Unsafe HTML injection in the repaired paths.
- Scope drift outside `frontend/`, planning docs, or role report/directive files.

## Required Output

Write an Editor review using `agent-relay/protocols/EDITOR_REVIEW_PROTOCOL.md`
and route it to Validator.
