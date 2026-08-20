Implemented first Math Recognition Training V2 slice.

Changes:
- Correction records now store schemaVersion 2.0, rawRecognized, interpretedExpression, metadata/source/trainingVersion, and compact strokeAnalysis.
- /api/math/corrections records stroke boxes and detected spatial patterns before learning services run.
- CalculatorSurface and calculator training practice now post richer correction context.
- CorrectionsManager displays v2/source/interpreted correction context for audit.

Verification:
- node --check backend/server/routes/mathRecognition.js
- node --check backend/server/services/correctionStorageService.js
- npm run lint
- npx tsc --noEmit --pretty false
- /calculator and /calculator/practice returned 200
- agent_router.py verify returned ok
