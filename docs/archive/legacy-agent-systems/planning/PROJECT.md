# FlashRAG

## What This Is

FlashRAG is a self-hosted educational platform that turns uploaded documents into interactive learning experiences. Users upload textbooks, papers, or notes, and the system extracts structure (CRD graphs, TOCs), generates study materials (flashcards, synopses), and enables multiple learning modes: Socratic AI tutoring, code learning with a Monaco editor, math handwriting recognition, and RAG-powered Q&A. Built for a small group (family/study group), deployed on a personal B-Link mini PC.

## Core Value

**A unified learning platform where any document becomes an interactive, AI-powered study experience — combining RAG retrieval, Socratic dialogue, code tutoring, and handwriting recognition in one self-hosted tool.**

If tradeoffs arise: breadth of learning modes matters more than depth in any single one. The value is the integration — one place for all learning, not five separate tools.

## Requirements

### Validated

<!-- Inferred from existing codebase — these features work in the prototype. -->

- ✓ Document upload with Docling preprocessing — prototype
- ✓ Study materials generation (flashcards + synopsis) via Gemini — prototype
- ✓ CRD graph extraction per document/chapter — prototype
- ✓ Socratic AI tutoring with agent-based orchestrator — prototype
- ✓ Code learning with Monaco editor + AI tutor — prototype
- ✓ Math handwriting recognition via Windows Ink — prototype
- ✓ RAG queries via LightRAG integration — prototype
- ✓ Library/VFS for organizing documents into subjects — prototype
- ✓ Multi-provider AI (Gemini, OpenAI) with configurable settings — prototype
- ✓ Chat system with document context — prototype
- ✓ Code grading with structured feedback — prototype
- ✓ Math correction learning system with training data export — prototype

### Active

<!-- Building toward these in the rebuild. -->

- [ ] Self-hosted deployment on B-Link mini PC (Docker)
- [ ] User authentication (small group, not public)
- [ ] PostgreSQL database (replace JSON file storage)
- [ ] Clean, maintainable codebase with tests
- [ ] Proper logging (replace 100+ console.logs)
- [ ] Environment-based configuration (no hardcoded URLs)
- [ ] Input validation on all API endpoints
- [ ] Knowledge graph visualization connected to real data
- [ ] Dashboard with real user progress data
- [ ] Health check endpoints for all services
- [ ] Caching strategy for LightRAG responses

### Out of Scope

- OAuth/social login — email/password sufficient for small group
- Mobile app — web-first, responsive design covers mobile
- Real-time collaboration — not needed for small group
- Payment/subscription — private tool, no monetization
- Public registration — invite-only or pre-configured users
- Anthropic integration — two providers (Gemini + OpenAI) is enough for now
- Kubernetes/cloud deployment — single server, Docker Compose

## Context

**Current state:** A working prototype built via "vibe coding" — all major features exist but the codebase has critical security issues (API keys in git, no auth), no tests, 100+ console.logs, hardcoded URLs, and JSON file storage. The rebuild extracts the spec from this prototype and builds clean.

**Tech decisions from prototype worth keeping:**
- Next.js + React + TypeScript frontend (works well)
- Express.js backend (simple, sufficient for scale)
- LightRAG for RAG (good knowledge graph integration)
- Docling for document preprocessing (handles complex formats)
- Monaco Editor for code learning (excellent DX)
- Windows Ink for handwriting (native, works great)
- Zustand for state management (simple, performant)
- Radix UI / shadcn components (solid component library)

**Tech decisions to change:**
- JSON files → PostgreSQL for all persistent data
- No auth → proper authentication middleware
- console.log → structured logging (Winston or Pino)
- Hardcoded URLs → environment configuration
- No tests → Vitest (frontend) + Jest (backend) from day one

**Target deployment:** B-Link mini PC, self-hosted, Docker Compose with:
- Next.js frontend container
- Express.js backend container
- PostgreSQL container
- Redis container (queues + caching)
- LightRAG container (Python FastAPI)

## Constraints

- **Hosting**: Single B-Link mini PC — must be resource-efficient, no GPU for LLM inference (use API providers)
- **Users**: Small group (2-5 people) — auth needed but not enterprise-grade
- **Budget**: Free/open-source stack only, minimize API costs (Gemini free tier preferred)
- **AI providers**: Google Gemini (primary, free tier) + OpenAI (secondary) — no local LLM hosting
- **Dependencies**: Must remain self-hostable — no vendor lock-in to cloud services
- **Platform**: Windows host (B-Link), Docker for services
- **Privacy**: Documents stay local — never sent to third parties except for AI processing

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Full rebuild over patching | Prototype has structural issues (no auth, JSON storage, hardcoded URLs) that are cheaper to rebuild than fix | — Pending |
| Deploy-first approach | Get infrastructure on B-Link early so features can be tested in production as they're built | — Pending |
| PostgreSQL over MongoDB | Structured data (users, documents, flashcards), relational queries (library → documents → materials), JSON column for flexible data | — Pending |
| Docker Compose over bare metal | Reproducible, isolates services, easy to update, works on Windows via Docker Desktop | — Pending |
| Keep LightRAG | Working RAG with knowledge graph — no reason to switch | ✓ Good |
| Keep Docling | Handles complex document formats well | ✓ Good |
| Vitest over Jest for frontend | Faster, native ESM, better Next.js integration | — Pending |

---
*Last updated: 2026-02-08 after discovery phase*
