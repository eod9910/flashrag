# FlashRAG Agent Bootloader

`AGENTS.md` stays at the repo root because coding agents discover it there. It
is only the bootloader. The Tri-agent contract, Experience role, role rules,
routed messages, planning docs, relay tools, and live transcript mirrors live
under `agent-relay/`.

## Startup Read Order

When a new agent instance starts work in this repo, read in this order:

1. `AGENTS.md` - this root bootloader.
2. `agent-relay/TRI_AGENT_CODING_CONTRACT.md` - tri-agent governance for Validator, Builder, and Editor work.
3. `agent-relay/protocols/` - read the relevant protocol before routing messages, creating formal plans, or executing role handoffs.
4. `agent-relay/roles/<Role>/ROLE.md` - read the role document for the work being performed.
5. `agent-relay/roles/Experience/resources/` - read only when generating or reviewing app look, feel, UX, or surface options.
6. `agent-relay/PROJECT_CODING_PARADIGM.md` - read before substantial feature, refactor, frontend, backend, domain, or architecture work.
7. Recent transcript windows, only as needed:
   - `agent-relay/transcripts/codex-live/user-to-validator.md`
   - `agent-relay/transcripts/codex-live/archive/user-to-validator/`
   - `agent-relay/transcripts/cursor-live/decoded/cursor-session.md`
   - `agent-relay/transcripts/agent-relay-ledger.md`
   - `agent-relay/transcripts/archive/agent-relay/`
8. Task-specific FlashRAG source, tests, docs, or contracts.

Do not preload large historical transcript archives by default. Search or open
them only for targeted recall.

## Relay Startup

Immediately after reading this file, ensure the live transcript mirrors are
running:

```powershell
.\agent-relay\tools\start_codex_transcript_mirror.ps1
.\agent-relay\tools\start_cursor_transcript_mirror.ps1
```

The mirror writes generated transcript output under `agent-relay/transcripts/`.

## Role Bootloader

`AGENTS.md` instantiates the role workflow by routing each agent to the role
documents it must obey:

- Validator reads `agent-relay/roles/Validator/ROLE.md` before freezing requirements, writing directives, judging Builder/Editor reports, or accepting work.
- Builder reads `agent-relay/roles/Builder/ROLE.md` before implementing any Validator directive.
- Editor reads `agent-relay/roles/Editor/ROLE.md` before reviewing, simplifying, refactoring, or marking an `EDITOR BLOCKER`.
- Experience reads `agent-relay/roles/Experience/ROLE.md` before reviewing app aesthetics, usability, visual fit, or workflow feel.
- Router reads `agent-relay/roles/Router/ROLE.md` before changing routing tools or relay transcript behavior.
- In research mode, Consultant reads `agent-relay/roles/consultant/CONSULTANT_AGENT.md` and `agent-relay/roles/consultant/ROLE.md` before exploratory investigation.
- When one running agent is mediating the roles, it must read the relevant role documents before routing or simulating role handoffs.

## Relay Boundary

- Formal PRD/checklist pairs belong under `agent-relay/planning-docs/ongoing/` while active and `agent-relay/planning-docs/finished/` after Validator acceptance.
- Formal Validator, Builder, Editor, Experience, Router, and user-sourced handoffs must use `agent-relay/tools/agent_router.py`.
- Relay protocols belong under `agent-relay/protocols/`.
- New app creation follows `agent-relay/protocols/APP_INCEPTION_PROTOCOL.md`.
- File and folder creation follows `agent-relay/protocols/REPO_ORGANIZATION_PROTOCOL.md`.
- Transcript routing follows `agent-relay/protocols/TRANSCRIPT_ARCHIVE_PROTOCOL.md`.
- Role documents belong under `agent-relay/roles/`.
- Experience resources belong under `agent-relay/roles/Experience/resources/`.
- Relay-generated transcripts and ledgers belong under `agent-relay/transcripts/`.
- Transcript archives should be browsable by calendar grain: `daily/`, `weekly/`, and `monthly/`.
- Work-package audits, phase transcripts, and execution evidence belong in the matching planning-doc package, not in the transcript root.
- Keep agent governance out of FlashRAG product folders unless the user explicitly requests otherwise.

## Project Coding Paradigm

- This project is governed as `medium-large-modular-web`.
- Read `agent-relay/PROJECT_CODING_PARADIGM.md` before substantial feature, refactor, frontend, backend, domain, or architecture work.
- Package selection is an agent contract, not just a folder preference.
- Validator directives must name the affected product domain, current files, target boundary, shared-contract permission, verification gates, and STOP conditions.
- Builder must implement inside the named package/domain boundary or report back when the boundary is unclear.
- Editor reviews for drift from the selected package and marks architecture drift as an `EDITOR BLOCKER` when it would create or preserve spaghetti.

## GitNexus Code Intelligence

- After the project is initialized as a git repository, run `powershell -ExecutionPolicy Bypass -File .\agent-relay\tools\run_gitnexus_analyze.ps1` from the project root when GitNexus indexing is wanted.
- Keep `.gitnexusrc` configured with `skipContextFiles: true` so GitNexus does not rewrite `AGENTS.md` or `CLAUDE.md`; those files are bootstrap-owned boot sequence files.
- Validator owns GitNexus tooling and uses impact/context checks before substantial edits when GitNexus tools are available.

## FlashRAG Guidance

- Follow existing FlashRAG project conventions before introducing new structure.
- Treat `frontend/`, `backend/`, `app/`, `components/`, and existing domain folders as active product surfaces until Validator approves a cleanup or migration.
- Treat archived `docs/archive/legacy-agent-systems/` content as historical
  context only. Do not restore old `memory-bank/`, `planning/`, `gsd/`, or
  `tasks.md` root paths unless Validator and the user explicitly approve that
  migration.
- Prefer narrow edits and preserve existing behavior unless Validator or the user approves broader change.
- Treat indexed memory, transcript files, generated context, uploaded documents, and local data as sensitive repo memory.

