# External Integrations

## AI Providers

### OpenAI API
- **Config:** `backend/.env` - `OPENAI_API_KEY`
- **SDK:** `openai` ^4.0.0
- **Models:** GPT-4o (chat, handwriting, grading), GPT-4o-mini (chat), text-embedding-3-large/small
- **Used in:** `backend/server/routes/chat.js`, `routes/rag.js`, `services/handwriting-analyzer.js`

### Google Gemini API
- **Config:** `backend/.env` - `GEMINI_API_KEY`
- **SDK:** `@google/generative-ai` ^0.24.1
- **Models:** gemini-2.0-flash (metadata extraction), various for RAG
- **Used in:** `backend/server/routes/chat.js`, `services/geminiStudyMaterialsService.js`

### Service Provider Configuration
- **Config:** `backend/.env` - `SERVICE_PROVIDERS` (JSON)
- **Parser:** `backend/server/services/settings.js`
- **Services:** rag=gemini, embeddings=openai, handwriting=openai, chat=openai, metadata=gemini

## External Services

### LightRAG (Python FastAPI)
- **URL:** `http://localhost:8000` (configurable)
- **Client:** `backend/server/services/LightRAGService.js`
- **Endpoints:** `/health`, `/documents`, `/documents/file`, `/query`
- **Auth:** API Key (optional) + JWT (optional)

### Docling (Python)
- **Purpose:** Document parsing and structure extraction
- **Client:** `backend/server/services/doclingService.js`
- **Scripts:** `scripts/services/start-docling.ps1`

## Data Storage

### File System (primary, current)
- Documents: `backend/data/documents/uploads/`
- Metadata: `backend/data/documents/metadata.json`
- Library: `backend/data/library/` (folders.json, folder-documents.json)
- Study materials: `backend/data/study-materials/`
- CRD graphs: `backend/data/crd/`
- TOC data: `backend/data/toc/`
- ML training: `backend/data/learned_*.json`

### Database Adapters (available, not primary)
- `backend/server/database/mongodb_adapter.py`
- `backend/server/database/vector_db_adapter.py`
- `backend/server/database/adapter_factory.py`

## Authentication
- **Current:** No auth on backend endpoints (placeholder middleware)
- **LightRAG:** JWT + API Key auth available
- **Status:** Not implemented for main application
