# Editor Review: Guided Math Separate Scratchpad

Date: 2026-06-28
Status: Accepted

## Findings

No blocking issues found.

## Review Notes

- `DrawingCanvas` gained a scoped `showAction` prop with a default of `true`, preserving existing callers.
- Guided Math Practice now uses a scratchpad canvas with `showAction={false}` and a separate final-answer canvas with Check enabled.
- Both canvases are cleared on workspace clear and exercise changes.
- Recognition and grading remain tied to the final-answer canvas only.

## Residual Risk

This gives students more working room, but it does not yet provide multi-line scratchpad recognition or step-level process diagnosis. That remains a later recognizer/grader feature.
