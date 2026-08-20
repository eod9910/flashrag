# Frontend library checks

Executable checks for `frontend/lib` logic whose correctness is not obvious from
reading it, and where being wrong is expensive rather than merely untidy.

- **Owner:** whoever owns the `frontend/lib` module under check.
- **Lifecycle:** committed source. Lives and dies with the module it checks.
- **Consumer:** developers and agents, via `npm run check:math` from `frontend/`.
- **Why not an existing folder:** the frontend has no test runner configured.
  These are plain scripts compiled with the project's own TypeScript, so they sit
  beside the code they check instead of in a suite that does not exist yet. If a
  test runner is ever added, they should move into it.

Build output goes to `frontend/.checks-build/`, which is git-ignored and
regenerated on every run.

## Checks

| Script | Command | Covers |
| --- | --- | --- |
| `posed-problem-check.ts` | `npm run check:math` | Answer keys for the single-operation exercise topics in `math-exercises.ts`, and problem adoption in `posed-problem.ts`. |
| `column-layout-check.ts` | `npm run check:layout` | Telling column arithmetic from a fraction in `column-layout.ts`. Needs no backend. |
| `answer-equivalence-check.ts` | `npm run check:answers` | Reading a written answer as a number in `answer-equivalence.ts`, including mixed numbers and the improper fractions they must not be confused with. Needs no backend. |

`posed-problem-check.ts` needs the backend running on port 3001. It derives
answer keys through the real `/api/math/evaluate` rather than a stub, because
what is worth checking is whether a derived key can be trusted, not whether a
stub was called. It defaults to `http://localhost:3001` and honours
`NEXT_PUBLIC_API_URL` if set.
