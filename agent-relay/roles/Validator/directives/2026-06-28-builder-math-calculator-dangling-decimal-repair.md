# Validator Directive: Math Calculator Dangling Decimal Repair

Date: 2026-06-28
Role: Builder
Status: Approved corrective implementation

## Symptom

Windows Ink recognized a handwritten decimal expression as `4.+4.5`, dropping the `5` after the first decimal. The evaluator accepted the partial expression and returned `8.5`.

## Requirements

- Repair safe repeated dangling decimal patterns such as `4.+4.5` to `4.5+4.5`.
- Repair multiplication form `4.*4.5` to `4.5*4.5`.
- Fail unsafe dangling decimals instead of returning partial wrong answers.
- Restart backend after change.

## Verification Gates

- Direct evaluator tests for `4.+4.5`, `4.*4.5`, and unsafe `4.+3.2`.
- `node --check backend/server/services/mathEvaluatorService.js`
- Live `3001` backend API and `3000` frontend proxy return corrected results.
