# Editor Review: Frontend Code Forensic Review

## Directive Reviewed

Validator Directive: `Frontend Code Forensic Review`

Phase: `frontend-code-forensic-review`

## Result

`EDITOR BLOCKER` found.

## Findings

### EDITOR BLOCKER: Build Acceptance Is Masking Type And Lint Failures

Problem: `frontend/next.config.mjs:9-14` sets `eslint.ignoreDuringBuilds: true` and `typescript.ignoreBuildErrors: true`. `npm run build` passes while printing `Skipping validation of types` and `Skipping linting`. Separate `npx tsc --noEmit --pretty false` fails with real source errors, including `frontend/app/settings/page.tsx:32`, `frontend/components/calculator/math-ai-assistant.tsx:336`, `frontend/components/flashcards/AdaptiveCard.tsx:2`, and `frontend/lib/calculator-api.ts:171`.

Why it matters: Validator cannot accept frontend health from the build output because broken components, missing imports, and wrong return types are currently allowed through production bundling.

Correction: Repair TypeScript errors, configure a non-interactive lint gate, and remove the build bypasses only after the codebase can pass both gates.

### EDITOR BLOCKER: Frontend Backend Contract Is Split Across Hardcoded URLs And Duplicate Clients

Problem: Backend access is scattered across `frontend/next.config.mjs:33`, `frontend/lib/api.ts:6`, `frontend/lib/document-service.ts:6`, `frontend/lib/calculator-api.ts:62`, `frontend/lib/hooks/useUserSettings.ts:95`, `frontend/components/DocumentUploadWithStatus.tsx:124`, `frontend/components/BackendConnectionTest.tsx:35`, and `frontend/app/api/code-learning/chat/route.ts:143`. Several files use `NEXT_PUBLIC_API_URL`, several use `BACKEND_URL`, and at least one route ignores configuration completely with `const backendUrl = 'http://localhost:3001'`.

Why it matters: Environment configuration is ineffective. The app will work only in the developer's localhost shape, and API proxy behavior can differ between pages, client hooks, and Next API routes.

Correction: Create one frontend-owned API base helper or route-proxy policy, move direct client calls to relative `/api/...` or one configured base, and remove active duplicate clients that encode competing backend paths.

### EDITOR BLOCKER: Settings Page And Hook Are Internally Inconsistent

Problem: `frontend/app/settings/page.tsx:12` imports `ApiKeyEntry` and then re-declares it at `frontend/app/settings/page.tsx:18`. The page destructures `setServiceProvider` at `frontend/app/settings/page.tsx:32`, but `frontend/lib/hooks/useUserSettings.ts:252-259` does not return that function. TypeScript also reports partial `serviceProviders` objects being passed where a full service map is required.

Why it matters: Settings is the surface that handles API providers and key configuration. It has hidden compile failures and a runtime path that calls an undefined function.

Correction: Make `useUserSettings` the single type/source of truth, expose or remove `setServiceProvider`, and normalize partial provider updates before saving.

### EDITOR BLOCKER: API Key Handling Needs A Safer Frontend Boundary

Problem: `frontend/app/settings/page.tsx:57`, `frontend/app/settings/page.tsx:121-124`, and `frontend/lib/hooks/useUserSettings.ts:223-249` keep API keys in React state and `localStorage`. `frontend/app/api/settings/savekeys/route.ts:9-18` forwards arbitrary request JSON to `/api/settings/apikeys` without schema validation or field redaction at the frontend boundary.

Why it matters: API keys are sensitive repo/app memory. LocalStorage persistence exposes them to any browser script context, and unvalidated proxying makes it easy to send or log unintended fields.

Correction: Move secrets to backend-owned storage/session flow, validate allowed fields in the Next route, never persist raw provider keys in localStorage, and redact key values from errors/logs/UI state where possible.

### EDITOR BLOCKER: Active Components Contain Direct Broken References

Problem: `frontend/components/calculator/math-ai-assistant.tsx:336` calls `tryExercise(message.exercisePrompt)`, but no `tryExercise` symbol exists in the file. `frontend/components/flashcards/AdaptiveCard.tsx:2-3` imports modules from `../lib/...`, which resolves under `frontend/components/lib/...` and does not exist.

Why it matters: These are direct app-surface defects hidden by skipped type checking. The affected routes can render or interact incorrectly despite a green build.

Correction: Wire the math assistant button to the existing `onExerciseSelect` prop or remove it, and fix `AdaptiveCard` imports to the real `@/lib/...` modules or remove the stale component.

### EDITOR BLOCKER: Unsafe HTML Rendering Paths Lack Sanitization

Problem: `frontend/components/query/discussion-workspace.tsx:566-575` renders fetched `documentContent` via `dangerouslySetInnerHTML` after regex replacements. `frontend/components/calculator/ResultDisplay.tsx:294-296` renders step text through `dangerouslySetInnerHTML` after LaTeX substitution. No sanitizer was found in these paths.

Why it matters: Document content and generated math steps can contain user-controlled or backend-controlled text. Regex markdown conversion does not make HTML safe.

Correction: Render markdown/LaTeX through a sanitizer-backed renderer or escape all non-renderer output before injecting HTML.

### Finding: Settings API Fallback Logic Masks Backend Failure

Problem: `frontend/app/api/settings/route.ts:16-31` returns a fallback `Response` inside `.catch`, but the following `if (response instanceof Response)` branch treats both backend and fallback responses the same. If the fallback response is not `ok`, it throws; otherwise it returns success with empty provider mappings.

Correction: Return explicit fallback data from the catch path, include a degraded/status flag, and let the UI distinguish unavailable backend from valid empty settings.

### Finding: Temporary And Duplicate Calculator Code Remains In Active Source

Problem: `frontend/components/calculator/math-workspace-temp.tsx` is not imported anywhere and duplicates the real `math-workspace.tsx` shape. `frontend/components/calculator/CalculatorApi.ts` exports a separate calculator client while active app code imports `frontend/lib/calculator-api.ts`.

Correction: Archive/remove the temp component and consolidate the calculator API surface before repairing calculator behavior.

## Verification Reviewed

- `agent-relay/planning-docs/ongoing/frontend-code-forensic-review/frontend-file-inventory.txt`
- `agent-relay/planning-docs/ongoing/frontend-code-forensic-review/frontend-verification-evidence.md`
- `agent-relay/planning-docs/ongoing/frontend-code-forensic-review/frontend-scan-evidence.md`
- `npm run build` in `frontend/`: passed, but skipped lint and type validation.
- `npm run lint` in `frontend/`: blocked by interactive ESLint setup prompt.
- `npx tsc --noEmit --pretty false` in `frontend/`: failed with TypeScript errors.
- Targeted `rg` scans for hardcoded URLs, duplicate API clients, API route handlers, secret handling, temp files, and unsafe HTML rendering.

## Planning Docs Reviewed

Slug: `frontend-code-forensic-review`

PRD: `agent-relay/planning-docs/ongoing/frontend-code-forensic-review/frontend-code-forensic-review.prd.md`

Checklist: `agent-relay/planning-docs/ongoing/frontend-code-forensic-review/frontend-code-forensic-review.checklist.md`

Editor followed the review-only package. No Builder implementation was expected for this package.

## Organization Review

This review created planning evidence under the approved work-package folder and one Editor report under `agent-relay/roles/Editor/reports/`. No product files were moved or modified. No root clutter, unclear new source ownership, misplaced generated output, or duplicate planning/transcript source of truth was introduced by this review.

## Residual Risk

This pass focused on `frontend/` only. Backend contract correctness, backend endpoint availability, and database/file side effects remain for the follow-up backend review. The frontend inventory was complete outside generated/vendor folders, but deep manual review prioritized files with runtime, API, config, and security impact.

## Recommendation

Validator should open one or more repair packages before backend review:

1. Restore frontend verification gates and fix the TypeScript/lint failures.
2. Consolidate frontend API base URL/proxy policy and remove hardcoded backend URLs.
3. Repair settings/API key handling with backend-owned secret storage.
4. Sanitize unsafe HTML rendering paths.
5. Remove or archive temp/dead frontend source after confirming no intended owner.
