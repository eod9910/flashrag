# Validator Directive: Practice Scratchpad Calculator Template

Date: 2026-06-28
Role: Builder
Status: Approved implementation

## Request

Use `/calculator` as the template for the Guided Math Practice Scratchpad and include the regular calculator behavior inside `/calculator/practice`.

## Requirements

- Extract the reusable calculator surface from `/calculator`.
- Use the same drawing calculator and result panel inside Practice Scratchpad.
- Keep `Drawing Answer` separate as the grading/check surface.
- Preserve correction saving from the calculator result panel.
- Clear/reset the embedded scratchpad calculator when the workspace is cleared or the exercise changes.

## Verification Gates

- `npm run lint`
- `npx tsc --noEmit --pretty false`
- `/calculator` returns HTTP 200.
- `/calculator/practice` returns HTTP 200.
