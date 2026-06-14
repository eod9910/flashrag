# Concerns & Technical Debt

## CRITICAL

### 1. API Keys Exposed in Git
- **File:** `backend/.env` - OpenAI and Gemini keys committed
- **File:** `.gitignore` has `!backend/.env` exception forcing tracking
- **Fix:** Revoke keys, remove from git history, fix .gitignore

### 2. No Authentication on Backend
- **File:** `backend/server/routes/settings.js` - `checkAuth` is a no-op
- Anyone can modify API keys via `POST /api/settings/apikeys`
- **Fix:** Implement proper auth middleware

### 3. API Keys Writable via Unauthenticated Endpoint
- **File:** `backend/server/routes/settings.js` - Writes directly to .env
- No validation, no atomic writes, no backup
- **Fix:** Auth + atomic file operations

## HIGH

### 4. 100+ console.log Statements
- Throughout frontend and backend production code
- Performance overhead, information leakage
- **Fix:** Replace with proper logging library

### 5. Hardcoded localhost URLs
- `http://localhost:3001` scattered across 10+ frontend files
- Won't work in production
- **Fix:** Use `process.env.NEXT_PUBLIC_API_URL` consistently

### 6. No Tests
- No test framework, no test files, no coverage
- **Fix:** Add Jest/Vitest, start with critical paths

### 7. Incomplete Features (TODOs)
- `ResultDisplay.tsx`: "TODO: Implement save functionality"
- `routes/chat.js`: "Anthropic chat processing not fully implemented"
- **Fix:** Complete or remove from UI

## MEDIUM

### 8. No Caching Strategy
- Repeated API calls to LightRAG, no result caching
- **Fix:** Redis or in-memory caching with TTLs

### 9. Missing Input Validation
- Request bodies not validated before processing
- **Fix:** express-validator or zod middleware

### 10. Inconsistent Error Handling
- Mix of console.error, logger.error, throw, silent continue
- **Fix:** Standardize patterns

### 11. No Rate Limiting
- API endpoints unprotected from abuse
- **Fix:** express-rate-limit

### 12. No Health Check Endpoint
- **Fix:** Add `/health` with dependency checks

## LOW

### 13. Mixed Logging (console vs logger)
### 14. Inconsistent File Naming (camelCase vs kebab-case)
### 15. Commented-Out Code (dead code in routes)
### 16. No API Versioning

## Fragile Areas
1. **LightRAG integration** - No circuit breaker, hardcoded timeouts
2. **Document processing pipeline** - Multiple external deps, no rollback
3. **Settings file writing** - Direct .env mutation, not atomic

## Priority Actions
1. **NOW:** Revoke exposed API keys, fix .gitignore
2. **This week:** Add auth, remove console.logs, fix hardcoded URLs
3. **This month:** Add tests, input validation, caching
4. **Later:** Standardize patterns, add monitoring, CI/CD
