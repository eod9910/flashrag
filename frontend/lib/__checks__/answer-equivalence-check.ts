/**
 * Executable checks for reading a written answer as a number.
 *
 * The failure this guards against is not a refusal but a confident wrong value.
 * `1 1/2` used to lose its gap during normalizing, arrive as `11/2` and read as
 * 5.5, so a student who wrote one and a half was marked against five and a half
 * with nothing anywhere reporting a problem. A form this layer cannot read is
 * safe, because the answer falls through to a slower check; a form it misreads
 * is not.
 *
 * Needs no backend. Every case here is settled before any network call: two
 * answers that both parse as numbers are compared numerically and returned.
 *
 *   cd frontend && npm run check:answers
 */

import { checkAnswerEquivalence, normalizeAnswerText, parseAnswerNumber } from "../answer-equivalence"

let failures = 0

const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (!ok) failures += 1
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`)
  if (!ok) {
    console.log(`        expected ${JSON.stringify(expected)}\n        actual   ${JSON.stringify(actual)}`)
  }
}

const run = async () => {
  const reads = (written: string, expected: number | null) =>
    check(`${JSON.stringify(written)} reads as ${expected}`, parseAnswerNumber(written), expected)

  console.log("--- the forms elementary arithmetic produces ---")
  reads("7", 7)
  reads("-7", -7)
  reads("\u22127", -7)
  reads("3.5", 3.5)
  reads("1/2", 0.5)
  reads("12/4", 3)
  reads("50%", 0.5)
  reads("1,234", 1234)

  console.log("\n--- mixed numbers, where the gap carries the meaning ---")
  reads("1 1/2", 1.5)
  reads("2 3/4", 2.75)
  reads("10 2/5", 10.4)
  reads("1 1 / 2", 1.5)
  // The sign belongs to the whole quantity, so this is -(1 + 1/2). Reading it
  // as -1 + 1/2 would give -0.5 and mark a correct answer wrong.
  reads("-1 1/2", -1.5)
  reads("x = 1 1/2", 1.5)

  console.log("\n--- and the improper fraction it must not be confused with ---")
  reads("11/2", 5.5)
  reads("23/4", 5.75)

  console.log("\n--- forms this layer must refuse rather than guess at ---")
  // Returning null is the safe outcome: the answer goes on to be evaluated
  // server-side or compared another way. A number here would be a wrong number.
  reads("3 r 2", null)
  reads("3 remainder 2", null)
  reads("1/0", null)
  reads("", null)
  reads("about seven", null)

  console.log("\n--- normalizing ---")
  check("a leading label is dropped", normalizeAnswerText("x = 5"), "5")
  check("thousands separators are dropped", normalizeAnswerText("1,234"), "1234")
  check("a trailing full stop is dropped", normalizeAnswerText("42."), "42")

  console.log("\n--- the whole decision, for answers that need no round trip ---")
  check("one and a half against 1.5", await checkAnswerEquivalence("1 1/2", ["1.5"]), {
    equivalent: true,
    basis: "numeric",
    matched: "1.5"
  })
  check("minus one and a half against -1.5", await checkAnswerEquivalence("-1 1/2", ["-1.5"]), {
    equivalent: true,
    basis: "numeric",
    matched: "-1.5"
  })
  check("eleven halves is not one and a half", await checkAnswerEquivalence("11/2", ["1.5"]), {
    equivalent: false,
    basis: "none"
  })
  check("three quarters against 0.75", await checkAnswerEquivalence("3/4", ["0.75"]), {
    equivalent: true,
    basis: "numeric",
    matched: "0.75"
  })
  check("a wrong answer is still wrong", await checkAnswerEquivalence("2 1/2", ["1.5"]), {
    equivalent: false,
    basis: "none"
  })

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`)
  process.exit(failures === 0 ? 0 : 1)
}

run().catch(error => {
  console.error(error)
  process.exit(1)
})
