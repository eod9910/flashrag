# FlashRAG Architecture

## Pattern: Layered Monolith + Microservice Integration

- **Frontend:** Next.js 15 (React 18, TypeScript) on port 3000
- **Backend:** Express.js (Node.js) on port 3001
- **External:** LightRAG (Python FastAPI) on port 8000, Docling (Python)

## Layers

### 1. Presentation (Frontend)
`frontend/` - React components, Zustand stores, API calls, Next.js App Router

### 2. API Gateway (Next.js API Routes)
`frontend/app/api/` - Proxy requests to backend during development

### 3. Routes (Backend)
`backend/server/routes/` - HTTP endpoints (documents, rag, chat, socratic, library, math, handwriting, crd, toc, settings)

### 4. Controllers (Backend)
`backend/server/controllers/` - Request processing, service coordination

### 5. Services (Backend)
`backend/server/services/` - Business logic, external service integration, data processing

### 6. Data Access
`backend/server/database/` - Adapter pattern (MongoDB, Vector DB)
`backend/data/` - File system storage (JSON files)

### 7. External Services
- LightRAG: `LightRAG/lightrag/api/lightrag_server.py`
- Docling: Document preprocessing

## Data Flow: Document Upload
1. Frontend (`DocumentUploadWithStatus.tsx`) → POST FormData
2. Next.js proxy rewrites to `localhost:3001`
3. Backend route (`routes/documents.js`) → Multer handles file
4. Controller (`documentController.js`) → validates, delegates
5. Service (`documentServiceNew.js`) → saves to `data/documents/uploads/`
6. External: Docling preprocesses → LightRAG ingests
7. Response flows back

## Data Flow: RAG Query
1. Frontend (`discussion-ai-assistant.tsx`) → POST messages
2. Next.js API route → proxy to backend
3. Backend route (`routes/services.js`)
4. Service (`LightRAGService.js`) → HTTP to LightRAG at port 8000
5. LightRAG processes query against knowledge graph + LLM
6. Response flows back

## Key Abstractions
- **Service Provider Pattern:** `services/settings.js` - configurable AI providers
- **Adapter Pattern:** `database/adapter.py` - unified DB interface
- **Queue Pattern:** `services/documentQueue.js` - async document processing (Bull+Redis)
- **Context Pattern:** `lib/library-context.tsx` - React shared state
- **Store Pattern:** `lib/ai-tutor-store.ts` - Zustand feature stores

## Entry Points
- Frontend: `npm run dev` → Next.js on port 3000
- Backend: `node backend/server/server.js` → Express on port 3001/3002
- LightRAG: Python FastAPI on port 8000
- Docling: Python service
- Scripts: `scripts/start-dev.ps1`, `scripts/start.ps1`
