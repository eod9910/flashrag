# Technology Stack

## Languages and Runtimes
- **Node.js** >=16.0.0 (backend)
- **TypeScript** ^5 (frontend)
- **JavaScript** ES6+ (backend - CommonJS)
- **Python** (LightRAG, Docling, calculator service)

## Frontend Framework
- **Next.js** 15.2.4 (App Router)
- **React** ^18.0.0
- **Tailwind CSS** ^3.4.17
- **Monaco Editor** ^0.52.2 (code editing)
- **Radix UI** (component library - accordion, dialog, dropdown, select, tabs, toast, etc.)
- **Zustand** ^5.0.4 (state management)
- **React Hook Form** ^7.54.1 + **Zod** ^3.24.1 (form validation)
- **Recharts** 2.15.0 (data visualization)
- **KaTeX** ^0.16.22 (math rendering)
- **Perfect Freehand** ^1.2.2 (handwriting)

## Backend Framework
- **Express.js** ^4.18.3
- **CORS** ^2.8.5
- **Morgan** ^1.10.0 (logging)
- **Multer** ^1.4.5-lts.2 (file uploads)
- **Axios** (HTTP client)
- **dotenv** ^16.4.5

## AI/ML Libraries
- **OpenAI SDK** ^4.0.0 - Chat, embeddings, vision (GPT-4o, text-embedding-3-large)
- **Google Generative AI** ^0.24.1 - RAG queries, metadata (gemini-2.0-flash)
- **LangChain** ^0.0.75 - RAG orchestration
- **Natural** ^6.5.0 + **node-nlp** ^4.27.0 - NLP utilities

## Python ML (LightRAG)
- **PyTorch** >=2.1.0
- **Transformers** >=4.35.0
- **sentence-transformers** >=2.2.2
- **faiss-cpu** >=1.7.4
- **tiktoken** >=0.5.1

## Databases
- **Pinecone** ^1.1.0 (vector DB)
- **ChromaDB** ^1.5.0 (vector DB)
- **FAISS** (local vector search via LightRAG)
- **Neo4j** (knowledge graph via LightRAG)
- **PostgreSQL** with AGE (graph DB via LightRAG)
- **MongoDB** (document storage via LightRAG)
- **Redis** ^5.8.3 (caching, queues)
- **Bull** ^4.16.5 (job queue on Redis)

## Build & Dev Tools
- **Next.js build system** + Webpack
- **Vite** (LightRAG web UI)
- **Nodemon** ^3.1.0
- **Concurrently** ^8.2.2
- **ESLint** (via Next.js)
- No test framework configured
