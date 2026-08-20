import { buildExercise, SINGLE_OPERATION_TOPICS } from "../math-exercises"
import type { ExerciseDifficulty, ExerciseTopic } from "../math-exercises"
import { parseAnswerNumber } from "../answer-equivalence"

/**
 * Checks that every problem the generator can produce ships with a key that is
 * both correct and readable by the grader.
 *
 * This matters more than it looks. A misread announces itself - the student is
 * shown what was read and can say no. A wrong answer key does not: it marks a
 * correct answer wrong with no signal at all, and at the volume this app is
 * built for it would teach the mistake hundreds of times before anyone noticed.
 *
 * So the key is recomputed here from the problem's own wording, independently of
 * the code that produced it, rather than trusting the generator to agree with
 * itself.
 */

let failures = 0

const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = Object.is(actual, expected)
  if (!ok) failures += 1
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${ok ? "" : `  expected ${expected}, got ${actual}`}`)
}

/** Evaluates the arithmetic in a problem, refusing anything that is not arithmetic. */
const evaluateArithmetic = (text: string): number | null => {
  const sums = text.replace(/\u00d7/g, "*").replace(/\u00f7/g, "/")
  if (!/^[\d\s+\-*/().]+$/.test(sums)) return null
  try {
    const value = Function(`"use strict"; return (${sums})`)() as number
    return Number.isFinite(value) ? value : null
  } catch {
    return null
  }
}

/**
 * What the problem is worth, worked out from its text alone. The wordings that
 * put the operation into words rather than symbols are read directly; the rest
 * carry their expression in the sentence.
 */
const valueOfProblem = (problem: string): number | null => {
  const twoStep = problem.match(/Subtract (\d+) and then (\d+) from (\d+)/)
  if (twoStep) return Number(twoStep[3]) - Number(twoStep[1]) - Number(twoStep[2])

  const subtract = problem.match(/Subtract ([\d.]+) from ([\d.]+)/)
  if (subtract) return Number(subtract[2]) - Number(subtract[1])

  const divide = problem.match(/Divide ([\d.]+) by ([\d.]+)/)
  if (divide) return Number(divide[1]) / Number(divide[2])

  const head = problem.split(/\.\s+Write/)[0]
  const expression = head.replace(
    /^(?:Using the order of operations,\s*simplify|Add|Multiply|Simplify)\s+/i,
    ""
  )
  return evaluateArithmetic(expression)
}

/** A key a student could actually finish writing: no floating point debris. */
const CLEAN_KEY = /^-?(?:\d+(?:\.\d{1,6})?|\d+\/\d+|\d+ \d+\/\d+)$/

const TOPICS: ExerciseTopic[] = [
  ...SINGLE_OPERATION_TOPICS,
  "order-of-operations",
  "arithmetic",
  "square-root",
  "exponent",
  "algebra"
]
const DIFFICULTIES: ExerciseDifficulty[] = ["easy", "medium", "hard"]

console.log("--- every generated key is clean, parseable and self-consistent ---")

const seen: Record<string, { negative: number; decimal: number; fraction: number; verified: number }> = {}

for (const topic of TOPICS) {
  for (const difficulty of DIFFICULTIES) {
    const tally = { negative: 0, decimal: 0, fraction: 0, verified: 0 }
    let bad = 0

    for (let attempt = 0; attempt < 300; attempt += 1) {
      const exercise = buildExercise(topic, difficulty)
      const keys = exercise.expectedAnswers || []

      if (keys.length === 0) {
        bad += 1
        continue
      }

      const values = keys.map(parseAnswerNumber)

      // Every written form of the key has to denote one value, or the student
      // is marked against whichever form the comparison happens to reach first.
      if (values.some(value => value === null)) bad += 1
      else if (values.some(value => Math.abs((value as number) - (values[0] as number)) > 1e-9)) bad += 1

      // Algebra keys are "x=4" as well as "4", which is deliberate.
      if (keys.some(key => !CLEAN_KEY.test(key.replace(/^x=/, "")))) bad += 1

      const truth = valueOfProblem(exercise.problem)
      if (truth !== null && values[0] !== null) {
        if (Math.abs(truth - values[0]) > 1e-9) bad += 1
        else tally.verified += 1
      }

      if ((values[0] as number) < 0) tally.negative += 1
      if (keys[0].includes(".")) tally.decimal += 1
      if (keys[0].includes("/")) tally.fraction += 1
    }

    check(`${topic}/${difficulty} produces 300 sound keys`, bad, 0)
    seen[`${topic}/${difficulty}`] = tally
  }
}

console.log("\n--- and the recomputation above actually ran, rather than skipping ---")
// Without this, a wording the recomputation could not parse would report null,
// the comparison would be skipped, and the topic would pass having verified
// nothing. Only the pure-arithmetic topics can be rechecked this way; roots,
// powers and equations carry notation the plain evaluator refuses on purpose.
for (const topic of ["addition", "subtraction", "multiplication", "division", "order-of-operations", "arithmetic"]) {
  for (const difficulty of DIFFICULTIES) {
    check(`${topic}/${difficulty} recomputed all 300`, seen[`${topic}/${difficulty}`].verified, 300)
  }
}

console.log("\n--- the forms the generator used to refuse now actually appear ---")
check("subtraction/medium reaches below zero", seen["subtraction/medium"].negative > 0, true)
check("subtraction/hard reaches below zero", seen["subtraction/hard"].negative > 0, true)
check("arithmetic/hard reaches below zero", seen["arithmetic/hard"].negative > 0, true)
check("addition/medium produces decimals", seen["addition/medium"].decimal > 0, true)
check("division/medium produces fractions", seen["division/medium"].fraction > 0, true)
check("division/hard produces fractions", seen["division/hard"].fraction > 0, true)
check("division/easy still divides evenly", seen["division/easy"].fraction, 0)
check("subtraction/easy stays above zero", seen["subtraction/easy"].negative, 0)

console.log("\n--- a division that leaves a remainder says which form it wants ---")
// Told only to "write the final answer", 3 r 1 is a reasonable thing to put,
// and the grader reads it as nothing at all.
let mismatched = 0
for (let attempt = 0; attempt < 400; attempt += 1) {
  const exercise = buildExercise("division", attempt % 2 ? "medium" : "hard")
  const exact = !(exercise.expectedAnswers || [])[0].includes("/")
  const asksForForm = /Write the answer as a/.test(exercise.problem)
  if (exact === asksForForm) mismatched += 1
}
check("wording matches the answer form every time", mismatched, 0)

console.log("\n--- a decimal is only offered when it terminates ---")
let roundedAway = 0
for (let attempt = 0; attempt < 400; attempt += 1) {
  const exercise = buildExercise("division", "hard")
  const keys = exercise.expectedAnswers || []
  const decimal = keys.find(key => key.includes("."))
  if (decimal && !CLEAN_KEY.test(decimal)) roundedAway += 1
}
check("no key is a truncated repeating decimal", roundedAway, 0)

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
