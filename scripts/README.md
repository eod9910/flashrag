# FlashRAG Scripts

All project scripts are organized here. Use the shortcut scripts in the project root for convenience.

## Quick Commands (from project root)

| Command | Description |
|---------|-------------|
| `.\start` | Start all services (background, logs to files) |
| `.\start-ui` | Start Frontend + Backend only (visible terminals) |
| `.\start-dev` | Start all services (visible terminals) |
| `.\stop` | Stop all services |
| `.\status` | Check what's running |

## Folder Structure

```
scripts/
├── start.ps1           # Full system (background)
├── start-ui.ps1        # UI dev mode (2 terminals)
├── start-dev.ps1       # Full dev mode (4 terminals)
├── stop.ps1            # Stop everything
├── status.ps1          # Check status
├── logs.ps1            # View logs
├── services/           # Individual service scripts
│   ├── start-backend.js
│   ├── start-lightrag.ps1
│   ├── start-docling.ps1
│   ├── start-docling-simple.ps1
│   ├── start-flashrag.ps1
│   ├── stop-lightrag.ps1
│   └── stop-flashrag.ps1
└── setup/              # Setup/configuration scripts
    ├── setup-api-keys.js
    └── setup-gemini-25.js
```

## Services

| Service | Port | Purpose |
|---------|------|---------|
| Frontend | 3000 | Next.js app |
| Backend | 3001 | Node.js/Express API |
| LightRAG | 8000 | Python - RAG/knowledge graph |
| Docling | 8001 | Python - document processing |

## Development Modes

### UI Dev (`.\start-ui`)
- Use when working on: handwriting, Monaco, flashcards, UI components
- Skips LightRAG and Docling (faster startup)
- Opens 2 visible terminal windows

### Full Dev (`.\start-dev`)
- Use when working on: document upload, Socratic dialogue, RAG features
- All 4 services with visible output
- Opens 4 visible terminal windows

### Production (`.\start`)
- All services run in background
- Logs written to `logs/` folder
- Use `.\status` to check health
