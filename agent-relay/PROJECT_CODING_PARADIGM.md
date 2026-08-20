# Project Coding Paradigm: FlashRAG

FlashRAG is governed as `medium-large-modular-web`.

The target architecture is a modular product app with frontend, backend,
document/RAG services, study workflows, calculator/handwriting workflows, and
learning surfaces. The current repository already has an app skeleton, so app
inception is not required unless the user asks to create a new major app
surface from scratch.

FlashRAG is also governed by `agent-relay/FLASHRAG_PRODUCT_PHILOSOPHY.md`.
That document is the app-specific philosophical architecture: AI coaches and
grades, students produce the work, and progression is earned by demonstrated
mastery.

## Working Rule

Preserve the existing app while improving touched areas toward clearer product
domains. Do not reshuffle the repo just to match a target tree.

## Existing Product Domains

Use the nearest existing domain boundary before creating a new one:

- `frontend/app/study/` and `frontend/components/flashcards/` for study and flashcard workflows.
- `frontend/app/query/`, `frontend/components/query/`, and backend RAG routes/services for query and RAG workflows.
- `frontend/app/upload/`, `frontend/app/library/`, `frontend/components/library/`, and backend document/library services for document ingestion and library workflows.
- `frontend/app/calculator/` and `frontend/components/calculator/` for calculator and math/handwriting workflows.
- `frontend/app/code-learning/` and `frontend/components/editor/` for coding tutor workflows.
- `backend/server/routes/` and `backend/server/services/` for current backend API and service behavior.
- `backend/docling-service/`, `backend/ink-recognizer/`, and `LightRAG/` for external or embedded service integrations.

## Validator Requirements

For substantial work, Validator should name:

- selected package: `medium-large-modular-web`
- affected product domain
- files/modules expected to change
- whether shared contracts, shared utilities, or cross-domain changes are allowed
- verification gates
- STOP conditions for architecture drift

Validator should reject or revise a plan when it:

- places product behavior in a generic dumping ground
- creates duplicate routes, services, caches, workflows, or sources of truth
- changes frontend/backend contracts without naming affected consumers
- introduces a new framework, service, or top-level folder without approval
- migrates legacy folders without a dedicated cleanup directive
- lets the AI do the learner's work instead of requiring student-produced work
  that can be captured, graded, diagnosed, and used as mastery evidence

## Builder Requirements

Builder should:

- change the owning domain first
- keep UI, API calls, state, and backend behavior aligned for the affected workflow
- preserve the student-work loop for learning features: prompt, capture, grade,
  diagnose, repeat, and advance by mastery
- reuse existing UI and service conventions before adding new abstractions
- promote code to shared areas only when Validator allows it or when at least two real domains use it
- report architecture assumptions and boundary conflicts back to Validator

Builder must stop and report back when:

- the owning domain is unclear
- the change would require a new product domain
- a shared contract change would affect another domain
- the smallest correct implementation no longer fits the approved boundary

## Editor Requirements

Editor should flag an `EDITOR BLOCKER` when a change:

- scatters one workflow across unrelated folders
- duplicates an existing route, service, cache, or workflow
- hides product behavior in generic utilities
- weakens validation, safety, or behavior-preservation evidence
- weakens the mastery-learning loop by allowing fake progress, answer-giving in
  place of student work, or ungraded advancement
- makes future Validator/Builder ownership unclear

## Experience Requirements

Experience reviews app look, feel, usability, visual hierarchy, and workflow
ergonomics. Experience should use
`agent-relay/roles/Experience/resources/` when reviewing or designing major UI
surfaces.

For new major app surfaces, use the app-inception order:

1. Validator gathers minimum intent.
2. Experience shapes the look and feel.
3. Validator finalizes architecture and package boundaries.
4. Builder implements.
5. Editor and Experience review.
