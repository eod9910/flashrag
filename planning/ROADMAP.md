# Roadmap: FlashRAG

## Overview

FlashRAG is being rebuilt from scratch using the existing prototype as a living spec. The approach is deploy-first: get a clean, containerized skeleton running on the B-Link mini PC in Phase 1, then build features incrementally — each phase deployable and testable on real infrastructure. Six phases take us from empty repo to full-featured self-hosted learning platform.

## Phases

- [ ] **Phase 1: Scaffold & Deploy** - Clean project, Docker Compose, running on B-Link
- [ ] **Phase 2: Auth & Database** - PostgreSQL, user auth, API foundation
- [ ] **Phase 3: Document Pipeline** - Upload, Docling processing, library/VFS
- [ ] **Phase 4: RAG & Study Engine** - LightRAG, study materials, flashcards, CRD
- [ ] **Phase 5: AI Learning Modes** - Socratic tutoring, code learning, math recognition
- [ ] **Phase 6: Dashboard, Polish & Quality** - Knowledge graph, dashboard, settings, testing

## Phase Details

### Phase 1: Scaffold & Deploy
**Goal**: A clean, empty application skeleton that builds, deploys to B-Link via Docker Compose, and serves a "hello world" page with health checks.
**Depends on**: Nothing (first phase)
**Requirements**: INFRA-01, INFRA-02, INFRA-03, INFRA-04, INFRA-05
**Success Criteria** (what must be TRUE):
  1. `docker compose up` starts all containers on B-Link (frontend, backend, postgres, redis, lightrag)
  2. Frontend serves a page at `http://<blink-ip>:3000`
  3. Backend responds to `GET /health` with service status
  4. All configuration comes from `.env` file (zero hardcoded URLs)
  5. Structured logging works (Winston/Pino, not console.log)
**Plans**: 3 plans

Plans:
- [ ] 01-01: Project scaffold — monorepo structure, Next.js frontend, Express backend, TypeScript config, ESLint, Prettier, `.env.example`
- [ ] 01-02: Docker Compose — Dockerfiles for frontend/backend, compose file with postgres/redis/lightrag, networking, volumes, health checks
- [ ] 01-03: B-Link deployment — deploy to B-Link, verify all services start, document access URLs, set up basic deploy script

### Phase 2: Auth & Database
**Goal**: Users can log in, sessions persist, all data goes to PostgreSQL, API endpoints are authenticated.
**Depends on**: Phase 1
**Requirements**: INFRA-06, INFRA-07, AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05
**Success Criteria** (what must be TRUE):
  1. User can log in with username/password and see a protected page
  2. Refreshing the page does not log the user out
  3. Admin can create new user accounts
  4. Unauthenticated API requests return 401
  5. PostgreSQL stores user data, sessions, and API keys
  6. Database migrations run automatically on startup
**Plans**: 3 plans

Plans:
- [ ] 02-01: PostgreSQL schema & migrations — database schema design, migration system (Prisma or Knex), seed script for admin user
- [ ] 02-02: Authentication — login/logout endpoints, password hashing (bcrypt), JWT or session tokens, auth middleware, protected routes
- [ ] 02-03: Admin & API key management — admin user creation endpoint, API key storage (encrypted), settings table, Redis connection for sessions/cache

### Phase 3: Document Pipeline
**Goal**: Users can upload documents, see them processed, organize them in a library, and browse document content.
**Depends on**: Phase 2
**Requirements**: DOC-01 through DOC-08, LIB-01 through LIB-06
**Success Criteria** (what must be TRUE):
  1. User can upload a PDF and see it progress through processing stages
  2. User can cancel an in-progress upload
  3. Processed document content is viewable in the UI
  4. User can create subjects, assign documents to subjects, and browse the library
  5. Deleting a document cascades to all related data
  6. All document and library data is in PostgreSQL
  7. Docling preprocesses documents (structure extraction)
  8. Processed documents are indexed in LightRAG
**Plans**: 3 plans

Plans:
- [ ] 03-01: Document upload & processing — upload endpoint with Multer, processing queue (Bull/Redis), Docling integration, status tracking, PostgreSQL storage
- [ ] 03-02: Library/VFS — folder CRUD, document-folder associations, folder tree, search, icons/colors, PostgreSQL storage
- [ ] 03-03: Document UI — upload page with drag-drop and progress, document library list, document viewer, subject management, delete with cascade

### Phase 4: RAG & Study Engine
**Goal**: Users can ask questions about their documents, generate flashcards and synopses, build CRD graphs, and study with spaced repetition.
**Depends on**: Phase 3
**Requirements**: STUDY-01 through STUDY-07, CRD-01 through CRD-05, RAG-01 through RAG-06
**Success Criteria** (what must be TRUE):
  1. User can ask a question and get an answer sourced from their uploaded documents
  2. User can generate flashcards from a document and study them (flip interaction)
  3. User can generate a synopsis from a document
  4. User can build a CRD graph for a document chapter
  5. Flashcards from CRD graphs work correctly
  6. Spaced repetition schedules flashcard reviews
  7. Chat supports multi-turn conversations with document context
  8. User can select AI provider for chat (Gemini or OpenAI)
  9. RAG responses are cached in Redis
**Plans**: 4 plans

Plans:
- [ ] 04-01: LightRAG integration — query endpoint, document indexing, health check, response caching (Redis), provider selection
- [ ] 04-02: Chat system — multi-turn chat with document context, Gemini + OpenAI support, streaming responses, conversation history in PostgreSQL
- [ ] 04-03: Study materials — flashcard generation (Gemini), synopsis generation, regenerate/append, spaced repetition scheduling, PostgreSQL storage
- [ ] 04-04: CRD system — CRD graph extraction per chapter, flashcards from CRD, synopsis from CRD, TOC parsing, PostgreSQL storage

### Phase 5: AI Learning Modes
**Goal**: All three specialized learning modes work — Socratic tutoring, code learning with Monaco editor, and math handwriting recognition.
**Depends on**: Phase 4
**Requirements**: SOCR-01 through SOCR-06, CODE-01 through CODE-07, MATH-01 through MATH-07
**Success Criteria** (what must be TRUE):
  1. User can start a Socratic session and the AI teaches by asking questions (not giving answers)
  2. Socratic AI adapts difficulty based on student performance
  3. User can write code in Monaco editor and get real-time AI hints
  4. User can execute code and see output
  5. AI can grade code with line-level structured feedback
  6. User can draw math expressions and see correct recognition + evaluation
  7. User can correct recognition errors and the system learns
  8. Math training data can be exported/imported
**Plans**: 3 plans

Plans:
- [ ] 05-01: Socratic tutoring — orchestrator state machine, tutor/evaluator/responder agents, mastery tracking, forgetting curves, session management in PostgreSQL
- [ ] 05-02: Code learning — Monaco editor integration, AI tutor with real-time hints, code execution, code grading, exercise browser, progress tracking
- [ ] 05-03: Math & handwriting — Windows Ink integration, spatial analysis (fractions, sqrt, exponents), expression evaluation, correction learning system, training data export/import

### Phase 6: Dashboard, Polish & Quality
**Goal**: Dashboard shows real data, knowledge graph visualizes real graphs, settings are per-user, input validation on all endpoints, and tests cover critical paths.
**Depends on**: Phase 5
**Requirements**: KG-01 through KG-04, DASH-01 through DASH-04, SET-01 through SET-05, QUAL-01 through QUAL-04, TEST-01 through TEST-04
**Success Criteria** (what must be TRUE):
  1. Dashboard shows real user progress, streaks, and statistics
  2. Knowledge graph visualizes actual LightRAG data (not sample data)
  3. Settings are stored per-user in database
  4. All API endpoints validate input (Zod schemas)
  5. Consistent error response format across all endpoints
  6. Rate limiting active on API endpoints
  7. Circuit breaker protects against LightRAG downtime
  8. Backend test coverage >60% on critical services
  9. E2E test covers document upload → study materials → flashcard workflow
**Plans**: 4 plans

Plans:
- [ ] 06-01: Dashboard & knowledge graph — real progress data, learning streaks, knowledge base stats, LightRAG knowledge graph visualization, canvas rendering
- [ ] 06-02: Settings & configuration — per-user settings in PostgreSQL, API key management UI, provider selection, theme/appearance, study preferences
- [ ] 06-03: Input validation & error handling — Zod schemas for all endpoints, consistent error format, rate limiting (express-rate-limit), circuit breaker for LightRAG
- [ ] 06-04: Testing — Vitest setup for frontend, Jest setup for backend, unit tests for critical services, integration tests for API routes, E2E test for core workflow

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Scaffold & Deploy | 0/3 | Not started | - |
| 2. Auth & Database | 0/3 | Not started | - |
| 3. Document Pipeline | 0/3 | Not started | - |
| 4. RAG & Study Engine | 0/4 | Not started | - |
| 5. AI Learning Modes | 0/3 | Not started | - |
| 6. Dashboard, Polish & Quality | 0/4 | Not started | - |
