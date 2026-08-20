# Validator Directive: Editor Review Guided Math Separate Scratchpad

Date: 2026-06-28
Role: Editor
Status: Review requested

## Scope

Review the corrective implementation that separates rough math work from final-answer checking in Guided Math Practice.

## Review Targets

- `frontend/components/calculator/DrawingCanvas.tsx`
- `frontend/components/calculator/math-workspace.tsx`

## Acceptance Criteria

- Scratchpad does not submit to recognition.
- Final-answer canvas remains the only Check surface.
- Existing grading and exercise state contracts remain intact.
- Verification gates are sufficient.
