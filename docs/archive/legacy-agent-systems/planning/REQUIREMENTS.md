# Requirements: FlashRAG

**Defined:** 2026-02-08
**Core Value:** A unified learning platform where any document becomes an interactive, AI-powered study experience

## v1 Requirements

Requirements for initial release (rebuild). Each maps to roadmap phases.

### Infrastructure

- [ ] **INFRA-01**: Application runs via Docker Compose on B-Link mini PC
- [ ] **INFRA-02**: All services start with a single `docker compose up` command
- [ ] **INFRA-03**: Environment configuration via `.env` file (no hardcoded URLs)
- [ ] **INFRA-04**: Health check endpoints for all services (`/health`)
- [ ] **INFRA-05**: Structured logging (no console.log in production code)
- [ ] **INFRA-06**: PostgreSQL database with migration system
- [ ] **INFRA-07**: Redis for job queues and response caching

### Authentication

- [ ] **AUTH-01**: User can log in with username and password
- [ ] **AUTH-02**: User session persists across browser refresh
- [ ] **AUTH-03**: Admin can create/manage user accounts
- [ ] **AUTH-04**: API endpoints require authentication (except health checks)
- [ ] **AUTH-05**: API keys stored securely (not in git, encrypted at rest)

### Document Management

- [ ] **DOC-01**: User can upload documents (PDF, DOCX, TXT, EPUB)
- [ ] **DOC-02**: Documents are preprocessed via Docling (structure extraction)
- [ ] **DOC-03**: User can view document processing status (queued, processing, complete, error)
- [ ] **DOC-04**: User can cancel in-progress document processing
- [ ] **DOC-05**: User can delete documents (cascades to study materials, CRD, etc.)
- [ ] **DOC-06**: User can view document content after processing
- [ ] **DOC-07**: Processed documents are indexed in LightRAG for RAG queries
- [ ] **DOC-08**: Document metadata stored in PostgreSQL (not JSON files)

### Library / Virtual File System

- [ ] **LIB-01**: User can create subjects (folders) with name, icon, and color
- [ ] **LIB-02**: User can organize documents into subjects
- [ ] **LIB-03**: User can search across subjects and documents
- [ ] **LIB-04**: User can view document count and study materials count per subject
- [ ] **LIB-05**: User can nest subjects (sub-folders)
- [ ] **LIB-06**: Library data stored in PostgreSQL (not JSON files)

### Study Materials

- [ ] **STUDY-01**: User can generate flashcards from a document (AI-powered)
- [ ] **STUDY-02**: User can generate synopsis from a document (AI-powered)
- [ ] **STUDY-03**: User can study flashcards with flip-to-reveal interaction
- [ ] **STUDY-04**: User can regenerate or append flashcards for a document
- [ ] **STUDY-05**: User can delete study materials (flashcards, synopsis) independently
- [ ] **STUDY-06**: Spaced repetition scheduling for flashcard review
- [ ] **STUDY-07**: Study materials stored in PostgreSQL (not JSON files)

### CRD (Concept-Relationship-Detail) Graphs

- [ ] **CRD-01**: User can build CRD graph for a document chapter/section
- [ ] **CRD-02**: CRD extracts concepts, relationships, and details from text
- [ ] **CRD-03**: User can generate flashcards from CRD graph
- [ ] **CRD-04**: User can generate synopsis from CRD graph
- [ ] **CRD-05**: User can view and delete CRD data per document

### RAG & Chat

- [ ] **RAG-01**: User can ask questions about uploaded documents
- [ ] **RAG-02**: Responses include source attribution (which document, which section)
- [ ] **RAG-03**: User can have multi-turn conversations with document context
- [ ] **RAG-04**: LightRAG handles retrieval with knowledge graph augmentation
- [ ] **RAG-05**: Responses are cached to reduce redundant API calls
- [ ] **RAG-06**: User can select AI provider (Gemini or OpenAI) for chat

### Socratic Tutoring

- [ ] **SOCR-01**: User can start a Socratic learning session on a topic/document
- [ ] **SOCR-02**: AI asks probing questions (doesn't just give answers)
- [ ] **SOCR-03**: AI evaluates student answers for understanding
- [ ] **SOCR-04**: AI adapts difficulty based on mastery level
- [ ] **SOCR-05**: Session state tracks mastery with forgetting curves
- [ ] **SOCR-06**: User can end session and see summary of progress

### Code Learning

- [ ] **CODE-01**: User can write code in Monaco editor with syntax highlighting
- [ ] **CODE-02**: AI tutor provides real-time hints based on code state
- [ ] **CODE-03**: User can execute code and see output
- [ ] **CODE-04**: AI can grade code with structured feedback (line-level)
- [ ] **CODE-05**: User can browse and attempt coding exercises
- [ ] **CODE-06**: Progress tracking (streaks, time, language breakdown)
- [ ] **CODE-07**: AI can explain test failures

### Math & Handwriting

- [ ] **MATH-01**: User can draw math expressions via Windows Ink
- [ ] **MATH-02**: System recognizes handwritten math (spatial analysis: fractions, sqrt, exponents)
- [ ] **MATH-03**: System evaluates recognized expressions and shows results
- [ ] **MATH-04**: User can correct recognition errors (feeds learning system)
- [ ] **MATH-05**: Learning system improves recognition from corrections
- [ ] **MATH-06**: Guided math practice mode with AI assistance
- [ ] **MATH-07**: Training data can be exported/imported

### Knowledge Graph

- [ ] **KG-01**: User can visualize the knowledge graph for their documents
- [ ] **KG-02**: Graph shows real data from LightRAG (not sample data)
- [ ] **KG-03**: User can search and filter nodes in the graph
- [ ] **KG-04**: User can zoom and pan the graph

### Dashboard

- [ ] **DASH-01**: Dashboard shows real user progress (not sample data)
- [ ] **DASH-02**: Dashboard shows learning streaks
- [ ] **DASH-03**: Dashboard shows knowledge base statistics
- [ ] **DASH-04**: Dashboard shows recent activity and quick actions

### Settings

- [ ] **SET-01**: User can configure AI provider API keys
- [ ] **SET-02**: User can select which AI provider to use per service
- [ ] **SET-03**: User can configure appearance (theme)
- [ ] **SET-04**: User can configure study preferences
- [ ] **SET-05**: Settings stored per-user in database (not .env file)

### Input Validation & Error Handling

- [ ] **QUAL-01**: All API endpoints validate request body/params (Zod schemas)
- [ ] **QUAL-02**: Consistent error response format across all endpoints
- [ ] **QUAL-03**: Rate limiting on API endpoints
- [ ] **QUAL-04**: Circuit breaker for LightRAG/external service calls

### Testing

- [ ] **TEST-01**: Backend unit tests for critical services (>60% coverage)
- [ ] **TEST-02**: Backend integration tests for API routes
- [ ] **TEST-03**: Frontend component tests for key interactions
- [ ] **TEST-04**: E2E test for document upload → study materials → flashcard workflow

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Collaboration

- **COLLAB-01**: Users can share study materials with each other
- **COLLAB-02**: Users can share subjects/folders
- **COLLAB-03**: Shared progress tracking (study group leaderboard)

### Advanced AI

- **AI-01**: Local LLM support (when B-Link has enough resources)
- **AI-02**: Custom fine-tuned models for specific subjects
- **AI-03**: Anthropic Claude integration

### Content

- **CONT-01**: Import from external sources (YouTube transcripts, web pages)
- **CONT-02**: Markdown/rich text document creation (not just upload)
- **CONT-03**: Audio/video content support

### Mobile

- **MOB-01**: Progressive Web App (PWA) for mobile access
- **MOB-02**: Offline flashcard study mode

## Out of Scope

| Feature | Reason |
|---------|--------|
| OAuth/social login | Small group, not needed — username/password sufficient |
| Public registration | Invite-only, admin creates accounts |
| Real-time collaboration | Complexity too high for small group benefit |
| Payment/subscription | Private tool, no monetization |
| Kubernetes/cloud deploy | Single server, Docker Compose is sufficient |
| Native mobile app | Web-first, PWA deferred to v2 |
| Video/audio processing | Text documents are core, media is v2+ |
| Multi-language UI | English only for v1 |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| INFRA-01 | Phase 1 | Pending |
| INFRA-02 | Phase 1 | Pending |
| INFRA-03 | Phase 1 | Pending |
| INFRA-04 | Phase 1 | Pending |
| INFRA-05 | Phase 1 | Pending |
| INFRA-06 | Phase 2 | Pending |
| INFRA-07 | Phase 2 | Pending |
| AUTH-01 | Phase 2 | Pending |
| AUTH-02 | Phase 2 | Pending |
| AUTH-03 | Phase 2 | Pending |
| AUTH-04 | Phase 2 | Pending |
| AUTH-05 | Phase 2 | Pending |
| DOC-01 | Phase 3 | Pending |
| DOC-02 | Phase 3 | Pending |
| DOC-03 | Phase 3 | Pending |
| DOC-04 | Phase 3 | Pending |
| DOC-05 | Phase 3 | Pending |
| DOC-06 | Phase 3 | Pending |
| DOC-07 | Phase 3 | Pending |
| DOC-08 | Phase 3 | Pending |
| LIB-01 | Phase 3 | Pending |
| LIB-02 | Phase 3 | Pending |
| LIB-03 | Phase 3 | Pending |
| LIB-04 | Phase 3 | Pending |
| LIB-05 | Phase 3 | Pending |
| LIB-06 | Phase 3 | Pending |
| STUDY-01 | Phase 4 | Pending |
| STUDY-02 | Phase 4 | Pending |
| STUDY-03 | Phase 4 | Pending |
| STUDY-04 | Phase 4 | Pending |
| STUDY-05 | Phase 4 | Pending |
| STUDY-06 | Phase 4 | Pending |
| STUDY-07 | Phase 4 | Pending |
| CRD-01 | Phase 4 | Pending |
| CRD-02 | Phase 4 | Pending |
| CRD-03 | Phase 4 | Pending |
| CRD-04 | Phase 4 | Pending |
| CRD-05 | Phase 4 | Pending |
| RAG-01 | Phase 4 | Pending |
| RAG-02 | Phase 4 | Pending |
| RAG-03 | Phase 4 | Pending |
| RAG-04 | Phase 4 | Pending |
| RAG-05 | Phase 4 | Pending |
| RAG-06 | Phase 4 | Pending |
| SOCR-01 | Phase 5 | Pending |
| SOCR-02 | Phase 5 | Pending |
| SOCR-03 | Phase 5 | Pending |
| SOCR-04 | Phase 5 | Pending |
| SOCR-05 | Phase 5 | Pending |
| SOCR-06 | Phase 5 | Pending |
| CODE-01 | Phase 5 | Pending |
| CODE-02 | Phase 5 | Pending |
| CODE-03 | Phase 5 | Pending |
| CODE-04 | Phase 5 | Pending |
| CODE-05 | Phase 5 | Pending |
| CODE-06 | Phase 5 | Pending |
| CODE-07 | Phase 5 | Pending |
| MATH-01 | Phase 5 | Pending |
| MATH-02 | Phase 5 | Pending |
| MATH-03 | Phase 5 | Pending |
| MATH-04 | Phase 5 | Pending |
| MATH-05 | Phase 5 | Pending |
| MATH-06 | Phase 5 | Pending |
| MATH-07 | Phase 5 | Pending |
| KG-01 | Phase 6 | Pending |
| KG-02 | Phase 6 | Pending |
| KG-03 | Phase 6 | Pending |
| KG-04 | Phase 6 | Pending |
| DASH-01 | Phase 6 | Pending |
| DASH-02 | Phase 6 | Pending |
| DASH-03 | Phase 6 | Pending |
| DASH-04 | Phase 6 | Pending |
| SET-01 | Phase 6 | Pending |
| SET-02 | Phase 6 | Pending |
| SET-03 | Phase 6 | Pending |
| SET-04 | Phase 6 | Pending |
| SET-05 | Phase 6 | Pending |
| QUAL-01 | Phase 6 | Pending |
| QUAL-02 | Phase 6 | Pending |
| QUAL-03 | Phase 6 | Pending |
| QUAL-04 | Phase 6 | Pending |
| TEST-01 | Phase 6 | Pending |
| TEST-02 | Phase 6 | Pending |
| TEST-03 | Phase 6 | Pending |
| TEST-04 | Phase 6 | Pending |

**Coverage:**
- v1 requirements: 76 total
- Mapped to phases: 76
- Unmapped: 0 ✓

---
*Requirements defined: 2026-02-08*
*Last updated: 2026-02-08 after discovery phase*
