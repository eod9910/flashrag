# Directory Structure

## Root
```
FlashRAG-Project/
├── .cursor/rules/          # Cursor IDE rules (2 files)
├── memory-bank/            # Project memory (LATEST.md, CHAT_MEMORY.md, transcripts/)
├── gsd/                    # GSD reference docs (workflows, templates, references)
├── planning/               # Project planning output (this folder)
├── backend/                # Node.js backend + Python services
├── frontend/               # Next.js frontend
├── LightRAG/               # Python RAG library (external)
├── scripts/                # Dev/deployment scripts
└── docs/                   # Documentation
```

## Frontend (`frontend/`)
```
frontend/
├── app/                    # Next.js App Router
│   ├── layout.tsx          # Root layout
│   ├── dashboard/          # Dashboard
│   ├── study/              # Flashcard learning (writing-mode, flashcards, library)
│   ├── query/              # RAG query interface (chat, library, study-materials)
│   ├── calculator/         # Math calculator (library, practice, training)
│   ├── code-learning/      # Code tutoring (editor, ai-tutor, exercises)
│   ├── upload/             # Document upload (new, library, study-materials)
│   ├── library/            # Shared virtual file system
│   ├── knowledge-graph/    # Knowledge graph visualization
│   ├── settings/           # Global settings
│   └── api/                # Next.js API routes (proxy to backend)
├── components/             # React components
│   ├── ui/                 # shadcn/Radix UI components
│   ├── library/            # Library components
│   ├── query/              # Query components
│   ├── calculator/         # Calculator components
│   ├── editor/             # Code editor components
│   └── handwriting/        # Handwriting components
└── lib/                    # Utilities, API clients, stores, hooks
    └── hooks/              # Custom React hooks
```

## Backend (`backend/server/`)
```
backend/server/
├── app.js                  # Express app entry
├── server.js               # Server startup
├── routes/                 # 15+ route modules
├── controllers/            # 7 controllers
├── services/               # 20+ services
│   └── python/             # Python service wrappers
├── middleware/              # Express middleware
├── database/               # DB adapters (Python)
├── config/                 # Config + logger
├── socratic/               # Socratic learning system
│   ├── orchestrator/       # Main orchestrator
│   └── agents/             # AI agents (Tutor, Responder, Evaluator)
└── reference/typescript/   # TypeScript reference types
```

## Data Storage (`backend/data/`)
```
data/
├── documents/uploads/      # Uploaded files
├── documents/metadata.json # Document metadata
├── library/                # Virtual file system (JSON)
├── study-materials/        # Study materials (JSON)
├── crd/                    # CRD graphs per document/chapter
├── toc/                    # Table of contents
├── corrections.json        # Math recognition corrections
└── learned_*.json          # ML training data
```

## Naming Conventions
- **Backend JS:** camelCase files, CommonJS (`require`/`module.exports`)
- **Frontend TS:** kebab-case files, ES Modules (`import`/`export`)
- **Python:** snake_case
- **Variables/functions:** camelCase
- **Classes/components:** PascalCase
- **Constants:** UPPER_SNAKE_CASE
