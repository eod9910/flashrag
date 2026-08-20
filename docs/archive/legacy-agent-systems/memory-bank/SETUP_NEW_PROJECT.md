# Setup GSD + Memory System for a New Project

When the user says "set up GSD for this project" or "set up memory bank", follow these steps.

## 1. Create Folder Structure

Create these folders in the new project root:

```
.cursor/rules/
memory-bank/transcripts/
gsd/
```

## 2. Copy These Files (from source project)

Source: `c:\Users\eod99\OneDrive\Documents\Coding\FlashRAG-Project\`

### Cursor Rules (copy as-is, they're generic)
- `.cursor/rules/autoload-project-planner-and-memory-bank.mdc`
- `.cursor/rules/conversation-continuity.mdc`

### GSD Reference Library (copy entire folder as-is)
- `gsd/` (all subfolders: `workflows/`, `templates/`, `references/`)

## 3. Create These Files Fresh (do NOT copy — write new for each project)

### `memory-bank/PHASE.md`
```
EXPLORE
```
(Start every new project in EXPLORE phase)

### `memory-bank/LATEST.md`
```
# Latest Session - [TODAY'S DATE]

## Status: New project, EXPLORE phase

## What Was Done Last
- Project initialized with GSD + memory system

## Transcripts Available
- (none yet)

## Key Files
- (discover during first session)

## Next Up
- Explore the codebase / start building
```

### `memory-bank/CHAT_MEMORY.md`
```
# Chat Memory (Key Decisions & Context)

> Keep this small. Goals, decisions, preferences, open threads only.
> Use transcripts/ for full detail. Use Grep to search them.

## Active Project: [PROJECT NAME]

### What It Does
- [fill in during first session]

### Tech Stack
- [fill in during first session]

### Key Decisions
- Model-first thinking: constraints before patterns
- Vibe code prototype first, then GSD rebuild with proper spec
- Navigation-based memory (don't load everything into context)

### Open Threads
- [fill in as work progresses]
```

## 4. Copy Relevant Transcripts (optional)

Only copy transcripts from `memory-bank/transcripts/` that are relevant to the new project. If it's a brand new project with no history, skip this step.

## 5. Update User's Global Cursor Rule

The user's global Cursor settings rule (Settings > Rules) should say:

```
Read ONLY memory-bank/LATEST.md, memory-bank/CHAT_MEMORY.md, and memory-bank/PHASE.md on startup.
Navigate long-term memory (transcripts/, gsd/) ON DEMAND using Grep, Read, LS.
Never preload transcripts or GSD docs.
```

This only needs to be set once — it applies to all projects.

## Done

Open the project in Cursor. Start a conversation. The agent will read the 3 small files and be ready to go.
