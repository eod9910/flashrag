# Validator Directive: Guided Math Separate Scratchpad

Date: 2026-06-28
Role: Builder
Status: Approved corrective implementation

## Product Domain

Guided Math Practice frontend workspace.

## Correction

The previous expandable canvas did not match the intended workflow. Guided Math needs two separate writing surfaces:

- A larger math scratchpad for rough work.
- The existing final-answer drawing canvas for recognition and Check.

## Requirements

- Keep the regular final-answer drawing canvas.
- Add a separate scratchpad canvas for written math work.
- The scratchpad must not submit to handwriting recognition or grading.
- Clear workspace should clear both drawing surfaces.
- Exercise changes should clear both drawing surfaces.
- Preserve current answer extraction and grading behavior.

## Verification Gates

- `npm run lint`
- `npx tsc --noEmit --pretty false`
- Guided Math Practice route returns HTTP 200 locally.
