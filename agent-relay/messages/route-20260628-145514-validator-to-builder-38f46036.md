# Validator Directive: Guided Math Expandable Scratchpad

Date: 2026-06-28
Role: Builder
Status: Approved for implementation

## Product Domain

Guided Math Practice frontend workspace.

## Current Files

- `frontend/components/calculator/math-workspace.tsx`
- `frontend/components/calculator/DrawingCanvas.tsx`

## Target Boundary

Add a larger math working area for problems that require multi-step written work. Keep the existing final-answer grading flow intact: the student writes, presses Check, the recognizer reads the canvas, and the AI receives the grading packet.

## Requirements

- Add a visible scratchpad affordance in the drawing workspace.
- Allow the student to expand and compact the drawing canvas without changing recognition behavior.
- Keep drawing mode as the default Guided Math Practice mode.
- Preserve current grading, answer extraction, and exercise state behavior.
- Do not introduce a new solver or multi-line recognition architecture in this pass.

## Verification Gates

- `npm run lint`
- `npx tsc --noEmit --pretty false`
- Guided Math Practice route returns HTTP 200 locally.

## STOP Conditions

- Stop if the change requires backend recognition model changes.
- Stop if exercise progression or answer grading must be redesigned to support the UI change.
