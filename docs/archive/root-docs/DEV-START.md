# Starting FlashRAG Development Servers

## Quick Start (Recommended)

Press `Ctrl+Shift+B` to start Frontend + Backend in Cursor's integrated terminal.

## Manual Start via Command Palette

1. Press `Ctrl+Shift+P`
2. Type `Tasks: Run Task`
3. Select one of:
   - **Start All Dev Servers** — Frontend (3000) + Backend (3001)
   - **Start Full Stack** — All services including LightRAG & Docling
   - Individual services (Frontend, Backend, LightRAG, Docling)

## URLs

| Service   | URL                        |
|-----------|----------------------------|
| Frontend  | http://localhost:3000      |
| Backend   | http://localhost:3001      |
| LightRAG  | http://localhost:8000/docs |
| Docling   | http://localhost:8001      |

## Stopping Servers

Click the trash icon on each terminal tab, or press `Ctrl+C` in each terminal.

## Alternative: External Terminals

If you prefer separate windows (old behavior):
```powershell
.\start-dev.ps1
```
