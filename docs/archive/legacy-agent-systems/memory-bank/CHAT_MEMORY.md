# Chat Memory (Key Decisions & Context)

> Keep this small. Goals, decisions, preferences, open threads only.
> Use transcripts/ for full detail. Use Grep to search them.

## Active Project: FlashRAG - Educational Platform

### What It Does
- Educational platform with RAG (Retrieval Augmented Generation)
- Document upload, processing, and study material generation
- CRD (Concept-Relationship-Detail) graph extraction
- Socratic dialogue / AI tutoring
- LightRAG integration for knowledge graph
- Math handwriting recognition (Windows Ink)

### Tech Stack
- Frontend: Next.js, React, TypeScript, Tailwind CSS
- Backend: Node.js/Express
- AI: Google Generative AI, OpenAI
- Document Processing: Docling
- Knowledge Graph: LightRAG
- Math: Custom spatial analysis + Windows Ink

### Key Decisions
- Build everything free/open-source, own all code
- No external API dependencies for core features
- Self-hosted server planned (B-Link mini PC)
- Navigation-first memory (don't load everything into context)
- Vibe code → Extract spec → Rebuild clean methodology

### Sub-Projects (moved to own folders)
- Pattern Detector / Trading Co-Pilot (separate project now)
- Calculator (separate project now)

### Open Threads
- Virtual File System implementation planned
- Database migration (JSON → PostgreSQL) planned
- Memory bank navigation system just implemented
