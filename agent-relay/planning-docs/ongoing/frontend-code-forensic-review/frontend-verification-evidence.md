# Frontend Verification Evidence

## Commands

Working directory: `frontend/`

### `npm run build`

Result: passed.

Important output:

```text
Compiled successfully
Skipping validation of types
Skipping linting
Generating static pages (49/49)
```

Interpretation: production bundling succeeds, but build acceptance is not reliable because `next.config.mjs` disables both TypeScript and ESLint validation.

### `npm run lint`

Result: failed/blocked.

Important output:

```text
> next lint
? How would you like to configure ESLint?
  Strict (recommended)
  Base
  Cancel
```

Interpretation: lint is not configured for non-interactive CI or agent verification.

### `npx tsc --noEmit --pretty false`

Result: failed.

Representative errors:

```text
app/settings/page.tsx(12,40): error TS2440: Import declaration conflicts with local declaration of 'ApiKeyEntry'.
app/settings/page.tsx(32,80): error TS2339: Property 'setServiceProvider' does not exist on type ...
components/calculator/math-ai-assistant.tsx(336,42): error TS2304: Cannot find name 'tryExercise'.
components/flashcards/AdaptiveCard.tsx(2,35): error TS2307: Cannot find module '../lib/hooks/useAdaptiveRecall'...
lib/calculator-api.ts(171,5): error TS2739: Type 'ProcessApiResponse' is missing properties from type 'CalculationResult'.
```

Interpretation: frontend has real TypeScript defects hidden by `typescript.ignoreBuildErrors`.
