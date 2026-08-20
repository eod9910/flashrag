# Coding Conventions

## Code Style
- **Indentation:** 2 spaces (both backend and frontend)
- **Quotes:** Single quotes (backend JS), double quotes (frontend TS)
- **Semicolons:** Yes, consistently
- **Backend:** CommonJS (`require`/`module.exports`)
- **Frontend:** ES Modules (`import`/`export`), path alias `@/` for root

## Error Handling
- **Backend:** try-catch with `logger.error()` + JSON error responses
- **Frontend:** try-catch with `useState` error state + `instanceof Error` checks
- **Graceful degradation:** Backend uses `logger.warn()` and continues on non-critical failures

## Async Patterns
- **Backend:** `async/await` throughout, `.then().catch()` for fire-and-forget
- **Frontend:** `async/await` wrapped in `useCallback`, loading states via `useState`

## Comments
- **JSDoc** for file headers and function descriptions
- **Inline `//`** for explanations and section grouping
- **Backend routes:** section comments for route grouping

## TypeScript (Frontend)
- **Strict mode** enabled
- **Interfaces** for API types and props
- **Path aliases:** `@/*` maps to `./*`
- **JSX:** Preserve mode
