# FlashRAG

FlashRAG is a modular educational RAG app with frontend study workflows,
backend document/query services, calculator and handwriting integrations, and
embedded LightRAG service work.

## Main Folders

- `frontend/` - current Next.js frontend app surface.
- `backend/` - current API, document, Docling, and ink-recognition services.
- `LightRAG/` - embedded or external LightRAG service integration.
- `app/` and `components/` - legacy or active product surfaces preserved until
  Validator approves a product-domain migration.
- `scripts/` - developer startup, status, and service helper scripts.
- `docs/` - current docs plus archived historical project material.
- `agent-relay/` - agent governance, planning docs, routed messages, and live
  transcript tooling.

## Current Agent Workflow

Start with `AGENTS.md`. Formal PRD/checklist planning lives in
`agent-relay/planning-docs/`, and formal role handoffs are routed through
`agent-relay/tools/agent_router.py`. Product-domain rules live in
`agent-relay/PROJECT_CODING_PARADIGM.md`.

Historical root memory/planning systems were archived under
`docs/archive/legacy-agent-systems/` and should be searched only when targeted
recall is needed.
