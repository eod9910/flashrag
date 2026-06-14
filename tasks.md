# Tasks for FlashRAG Project

## Core Functionality

*   [x] **Initial Setup:** Project structure, basic Next.js frontend, Node.js backend.
*   [x] **Settings UI:** Implement UI for saving API keys and service provider configurations.
*   [x] **Backend Config:** Read API keys/models from `.env` based on UI settings.

## Document Upload & Processing

*   [x] **Plan Mode:** Define requirements for document upload (Gemini metadata, LightRAG ingestion).
*   [x] **Creative Mode:** Decide on handling large documents for metadata extraction.
*   [x] **Build - Phase 1 (Backend & Gemini):** Implement backend route, service, controller for upload, call Gemini for metadata.
*   [x] **Build - Phase 2 (LightRAG Integration):** Call LightRAG service from backend to ingest document and metadata. Debug LightRAG startup & processing (env config, embedding dimensions).
*   [x] **Centralized LightRAG Config:** Modify LightRAG server and startup script to read embedding/LLM config from `backend/.env`.

## Document Library & Query

*   [x] **Backend Library Route:** Add backend endpoint (`GET /api/documents/library`) to fetch document statuses from LightRAG.
*   [x] **Frontend Library View:** Create `DocumentLibraryList` component and pages (`/upload/library`, `/query/library`) to display document statuses.
*   [x] **Backend Query Route:** Modify `/api/chat` to route `document_query` requests to LightRAG.
*   [x] **Frontend Query Integration:** Update query chat component (`DiscussionAIAssistant`) to send `document_query` flag correctly.
*   [x] **Implement Document Deletion:** Add functionality to delete documents from the library UI and LightRAG.

## Code Companion

*   [x] **Basic Chat:** Connect editor assistant UI to backend chat API.
*   [x] **Contextual Chat:** Send code context from editor to AI.
*   [x] **"Check My Work" Feature:** Implement specific prompt/logic for error checking, including line prefixing.
*   [x] **AI Error Highlighting:** Use Monaco decorations to highlight errors identified by AI.
*   [ ] **Auto-Sync Debounce:** Fine-tune or verify debounce mechanism.

## Handwriting Calculator

*   [x] **Backend Route/Controller:** Create endpoint to receive image data.
*   [x] **OpenAI Vision Integration:** Call Vision API to interpret handwriting.
*   [x] **JSON Mode:** Ensure Vision API returns structured JSON.

## Future Enhancements (from `memory_bank/document_module_enhancement_plan.md`)

*   [ ] **Phase 1:** Basic Category & Summary Storage.
*   [ ] **Phase 2:** Document Content Viewer & Basic Contextual Chat.
*   [ ] **Phase 3:** Flashcard Generation & Storage.
*   [ ] **Phase 4:** Hierarchical Categories & UI Overhaul.

## Known Issues / Bugs

*   [ ] Investigate `Cannot find module '../utils/logger'` error source (ensure all paths are `../config/logger`). *Fixed, but note if reappears.* 
*   [ ] PowerShell `&&` issues when running combined Git commands. 