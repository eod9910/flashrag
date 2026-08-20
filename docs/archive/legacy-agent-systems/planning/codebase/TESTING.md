# Testing

## Current Status: NO TESTS EXIST

- No test framework configured
- No test files in project source
- No test scripts in any package.json
- No coverage tools configured

## Linting
- **Frontend:** Next.js ESLint (disabled during builds via `next.config.mjs`)
- **Backend:** No linting configured

## When Tests Are Added

### Recommended Frameworks
- **Backend:** Jest or Vitest
- **Frontend:** Vitest + React Testing Library
- **E2E:** Playwright

### Priority Areas
1. `backend/server/services/documentServiceNew.js` - Document processing
2. `backend/server/services/LightRAGService.js` - RAG integration
3. `backend/server/controllers/documentController.js` - Request handling
4. `frontend/lib/library-api.ts` - API client
5. `frontend/lib/hooks/` - Custom hooks
