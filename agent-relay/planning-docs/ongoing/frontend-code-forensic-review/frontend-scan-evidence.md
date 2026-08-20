# Frontend Scan Evidence

## Inventory

Command:

```powershell
rg --files frontend -g '!frontend/node_modules/**' -g '!frontend/.next/**'
```

Result: 198 frontend files outside generated/vendor folders.

Extension counts:

```text
144 .tsx
 37 .ts
  4 .json
  2 .jpg
  2 .svg
  2 .png
  2 .mjs
  2 .css
  1 .md
  1 .gitignore
  1 .yaml
  1 .tsbuildinfo
  1 .jsx
  1 .js
```

## API Routes

Files reviewed:

```text
frontend/app/api/settings/route.ts
frontend/app/api/settings/service-providers/route.ts
frontend/app/api/chat/route.ts
frontend/app/api/settings/savekeys/route.ts
frontend/app/api/lightrag/query/route.js
frontend/app/api/code-learning/chat/route.ts
```

Findings:

- `frontend/app/api/code-learning/chat/route.ts:143` hardcodes `http://localhost:3001` and ignores environment configuration.
- `frontend/app/api/settings/savekeys/route.ts:9-18` forwards request JSON containing API keys to the backend without schema validation or redaction at the frontend boundary.
- `frontend/app/api/settings/route.ts:16-31` creates a fallback `Response` but then treats all `Response` objects as backend responses, so the fallback branch is dead and the catch block masks backend outages as success.

## Hardcoded Backend URLs

Representative direct backend calls:

```text
frontend/next.config.mjs:33
frontend/lib/api.ts:6
frontend/lib/document-service.ts:6
frontend/lib/calculator-api.ts:62
frontend/lib/calculator-api.ts:82
frontend/lib/ai-tutor-store.ts:202
frontend/lib/ai-tutor-store.ts:271
frontend/lib/hooks/useUserSettings.ts:95
frontend/lib/hooks/useUserSettings.ts:146
frontend/lib/hooks/useWindowsInkRecognition.ts:37
frontend/components/BackendConnectionTest.tsx:35
frontend/components/BackendConnectionTest.tsx:58
frontend/components/DocumentUploadWithStatus.tsx:124
frontend/components/document-library-list.tsx:217
frontend/components/calculator/math-ai-assistant.tsx:135
frontend/components/calculator/math-ai-assistant.tsx:209
frontend/components/calculator/CorrectionsManager.tsx:35
frontend/components/calculator/PatternVisualizer.tsx:41
frontend/components/calculator/TrainingStats.tsx:60
frontend/app/api/code-learning/chat/route.ts:143
frontend/app/calculator/training/practice/page.tsx:77
frontend/app/calculator/page.tsx:33
```

## Duplicate API Clients

Active API/client surfaces found:

```text
frontend/lib/api.ts
frontend/lib/document-service.ts
frontend/lib/calculator-api.ts
frontend/components/calculator/CalculatorApi.ts
frontend/app/api/* route proxy handlers
direct fetch/axios calls in components and pages
```

Import evidence:

```text
frontend/app/upload/page.tsx:13 imports frontend/lib/document-service.ts
frontend/components/calculator/DrawingCanvas.tsx:8 imports frontend/lib/calculator-api.ts
frontend/components/calculator/CalculatorApi.ts exports another calculator API class
```

## Unsafe HTML Rendering

Evidence:

```text
frontend/components/query/discussion-workspace.tsx:566-575 renders fetched documentContent through dangerouslySetInnerHTML after regex replacements.
frontend/components/calculator/ResultDisplay.tsx:294-296 renders step text through dangerouslySetInnerHTML after LaTeX replacement.
```

No DOM sanitizer was found in these paths.

## Temporary Or Unused Code

Evidence:

```text
frontend/components/calculator/math-workspace-temp.tsx
```

No imports of `math-workspace-temp` were found. It duplicates the real `math-workspace.tsx` shape and should not remain active source unless it has an explicit owner.
