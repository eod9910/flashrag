/**
 * Executable checks for problem adoption and the single-operation topics.
 *
 * A wrong answer key marks a correct answer wrong, which is the worst failure
 * this workspace has, so the generated keys are verified by recomputing them
 * here rather than by reading the generator.
 *
 * Needs the backend running: the adoption checks derive their answer keys from
 * the real /api/math/evaluate rather than a stub, because the thing worth
 * checking is whether a key can be trusted, not whether a stub was called.
 *
 *   cd frontend && npm run check:math
 */

// api-config reads this when it loads, so it is set before the dynamic imports
// below rather than at the top of the import list.
process.env.NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"

let failures = 0

const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (!ok) failures += 1
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`)
  if (!ok) console.log(`        expected ${JSON.stringify(expected)}\n        actual   ${JSON.stringify(actual)}`)
}

const checkTrue = (label: string, actual: boolean) => check(label, actual, true)

const run = async () => {
  const {
    buildExercise,
    buildFollowUpExercise,
    detectTopic,
    inferDifficulty,
    requestedTopicSwitch,
    OPERATOR_FOR_TOPIC,
    SINGLE_OPERATION_TOPICS
  } = await import("../math-exercises")
  const {
    adoptPosedProblem,
    describesSameProblem,
    extractEvaluableExpression,
    extractPosedProblem,
    usesDisallowedOperation
  } = await import("../posed-problem")
  const { parseAnswerNumber } = await import("../answer-equivalence")
  type Topic = ReturnType<typeof detectTopic>

  console.log("\n--- topic detection: the request that started this ---")
  check('detectTopic("no just add addition")', detectTopic("no just add addition"), "addition")
  check('detectTopic("just subtraction please")', detectTopic("just subtraction please"), "subtraction")
  check('detectTopic("can we do multiplication")', detectTopic("can we do multiplication"), "multiplication")
  check('detectTopic("division problems")', detectTopic("division problems"), "division")
  check('detectTopic("give me a problem")', detectTopic("give me a problem"), "arithmetic")

  console.log("\n--- the topics above must not steal the existing ones ---")
  check('"square root of 49" stays square-root', detectTopic("square root of 49"), "square-root")
  check('"solve for x" stays algebra', detectTopic("solve for x"), "algebra")
  check('"exponents" stays exponent', detectTopic("exponents"), "exponent")
  check('"solve x plus 4" prefers algebra', detectTopic("solve x plus 4"), "algebra")

  console.log("\n--- generated problems: keys recomputed, and topic survives a round trip ---")
  const singleOps: Topic[] = ["addition", "subtraction", "multiplication", "division"]
  const difficulties = ["easy", "medium", "hard"] as const

  for (const topic of singleOps) {
    for (const difficulty of difficulties) {
      let firstExample = ""
      let broke = false

      for (let sample = 0; sample < 40 && !broke; sample += 1) {
        const exercise = buildExercise(topic, difficulty)
        const text = exercise.displayProblem || exercise.problem
        if (!firstExample) firstExample = `"${text}" -> ${exercise.expectedAnswers?.[0]}`

        // buildFollowUpExercise re-derives the topic from the problem's own
        // wording, so a problem that does not name its operation would drift
        // into the mixed arithmetic pool on the very next question.
        const roundTripped = detectTopic(text)
        if (roundTripped !== topic) {
          failures += 1
          console.log(`FAIL  ${topic}/${difficulty} re-detects as ${roundTripped}: "${text}"`)
          broke = true
          break
        }

        // This used to insist on a positive whole number, which was the
        // recognizer-dodging restriction in the generator written down as a
        // rule. Measurement says that restriction was unfounded, so what
        // matters now is only that the grader can read the key back: a negative,
        // a decimal and a fraction are all fine, a key it parses as nothing is
        // not, because the student would be marked against no value at all.
        const key = exercise.expectedAnswers?.[0]
        const keyed = key ? parseAnswerNumber(key) : null
        if (keyed === null) {
          failures += 1
          console.log(`FAIL  ${topic}/${difficulty} key is unreadable to the grader (${key}): "${text}"`)
          broke = true
          break
        }

        const numbers = (text.match(/\d+(?:\.\d+)?/g) || []).map(Number)
        let recomputed: number | null = null
        if (topic === "addition") recomputed = numbers.reduce((sum, n) => sum + n, 0)
        // "Subtract 4 from 55" and "Subtract 146 and then 62 from 477" both name
        // the number being subtracted from last.
        if (topic === "subtraction") {
          const minuend = numbers[numbers.length - 1]
          recomputed = numbers.slice(0, -1).reduce((total, n) => total - n, minuend)
        }
        if (topic === "multiplication") recomputed = numbers.reduce((product, n) => product * n, 1)
        if (topic === "division") recomputed = numbers[0] / numbers[1]

        // Compared with a tolerance now that keys can be fractions and decimals:
        // 47/6 read back as a number will not land on the exact same double as
        // 47 divided by 6.
        if (recomputed === null || Math.abs(recomputed - keyed) > 1e-9) {
          failures += 1
          console.log(`FAIL  ${topic}/${difficulty} key ${keyed} != recomputed ${recomputed}: "${text}"`)
          broke = true
          break
        }
      }

      if (!broke) console.log(`PASS  ${topic}/${difficulty} over 40 samples, e.g. ${firstExample}`)
    }
  }

  console.log("\n--- follow-ups stay on topic and differ from the problem just answered ---")
  for (const topic of singleOps) {
    const first = buildExercise(topic, "easy")
    const firstText = first.displayProblem || first.problem
    const next = buildFollowUpExercise(firstText, "easy")
    const nextText = next.displayProblem || next.problem
    check(`${topic} follow-up stays on topic`, detectTopic(nextText), topic)
    checkTrue(`${topic} follow-up differs`, nextText !== firstText)
  }

  console.log("\n--- a named operation must never be mixed with another ---")
  for (const topic of SINGLE_OPERATION_TOPICS) {
    const operator = OPERATOR_FOR_TOPIC[topic]
    let mixed = ""

    for (const difficulty of difficulties) {
      for (let sample = 0; sample < 40 && !mixed; sample += 1) {
        const exercise = buildExercise(topic, difficulty)
        const text = exercise.displayProblem || exercise.problem
        if (operator && usesDisallowedOperation(text, operator)) mixed = `${difficulty}: "${text}"`
      }
    }

    if (mixed) {
      failures += 1
      console.log(`FAIL  ${topic} mixed in another operation - ${mixed}`)
    } else {
      console.log(`PASS  ${topic} uses only ${operator} across 120 samples`)
    }
  }

  console.log("\n--- arithmetic means one operation, not precedence practice ---")
  check('detectTopic("give me an arithmetic question")', detectTopic("give me an arithmetic question"), "arithmetic")
  check('"arithmetic problem" switches topic', requestedTopicSwitch("arithmetic problem please"), "arithmetic")

  const arithmeticOperators = new Set<string>()
  let arithmeticMixed = ""
  for (const difficulty of difficulties) {
    for (let sample = 0; sample < 60; sample += 1) {
      const text = buildExercise("arithmetic", difficulty).problem
      const expression = extractEvaluableExpression(text) || ""
      const used = expression.match(/[+\-*/^]/g) || []
      for (const operator of used) arithmeticOperators.add(operator)
      if (used.length > 1 && !arithmeticMixed) arithmeticMixed = text
    }
  }
  check("no arithmetic problem mixes operations", arithmeticMixed, "")
  // Multiplication and division are arithmetic, but asking for arithmetic and
  // getting long division reads as the request being ignored. They are reached
  // by name instead.
  check("arithmetic adds and subtracts, nothing else", [...arithmeticOperators].sort(), ["+", "-"])
  check("an arithmetic problem stays arithmetic", detectTopic(buildExercise("arithmetic", "easy").problem), "arithmetic")
  check('but "multiplication" still reaches it', detectTopic("give me a multiplication question"), "multiplication")
  check('and "division" still reaches it', detectTopic("give me a division question"), "division")

  console.log("\n--- order of operations is now its own topic, asked for by name ---")
  check('"order of operations"', detectTopic("give me an order of operations problem"), "order-of-operations")
  check('"PEMDAS"', detectTopic("some PEMDAS practice"), "order-of-operations")
  check('"mixed operations"', detectTopic("mixed operations please"), "order-of-operations")
  const precedence = buildExercise("order-of-operations", "easy")
  check("it stays on topic for the follow-up", detectTopic(precedence.problem), "order-of-operations")
  check(
    "and it really does mix",
    (extractEvaluableExpression(precedence.problem)?.match(/[+\-*/^]/g) || []).length > 1,
    true
  )

  console.log("\n--- catching a tutor that answers 'addition' with 5 + 2 x 6 ---")
  check("a mixture is refused", usesDisallowedOperation("What is 5 + 2 \u00d7 6?", "+"), true)
  check("plain addition is allowed", usesDisallowedOperation("What is 27 + 15?", "+"), false)
  check("subtraction inside an addition request is refused", usesDisallowedOperation("What is 9 + 4 - 2?", "+"), true)
  check("plain multiplication is allowed", usesDisallowedOperation("What is 6 \u00d7 7?", "\u00d7"), false)
  check("plain division is allowed", usesDisallowedOperation("What is 42 \u00f7 6?", "\u00f7"), false)
  check("a problem written in words is not blocked", usesDisallowedOperation("What is 27 plus 15?", "+"), false)

  console.log("\n--- asking to switch topic vs asking about a topic ---")
  check('"no just add addition" switches', requestedTopicSwitch("no just add addition"), "addition")
  check('"can we do subtraction instead" switches', requestedTopicSwitch("can we do subtraction instead"), "subtraction")
  check('"let\'s practise division" switches', requestedTopicSwitch("let's practise division"), "division")
  check('"why do we multiply before adding?" does not', requestedTopicSwitch("why do we multiply before adding?"), null)
  check('"how do I divide fractions" does not', requestedTopicSwitch("how do I divide fractions"), null)
  check('"what is multiplication" does not', requestedTopicSwitch("what is multiplication"), null)
  check('"I don\'t understand division" does not', requestedTopicSwitch("I don't understand division"), null)
  check('"explain addition to me" does not', requestedTopicSwitch("explain addition to me"), null)
  check('"is addition commutative?" does not', requestedTopicSwitch("is addition commutative?"), null)
  check('"give me a problem" names no topic', requestedTopicSwitch("give me a problem"), null)

  console.log("\n--- stepping up the difficulty ---")
  check('"give me a harder one" is hard', inferDifficulty("give me a harder one"), "hard")
  check('"something tougher" is hard', inferDifficulty("something tougher"), "hard")
  check('"a medium one" is medium', inferDifficulty("a medium one"), "medium")
  check('plain request stays easy', inferDifficulty("give me a problem"), "easy")

  console.log("\n--- a restated problem must not be adopted, it would clear the canvas ---")
  const open = "Simplify 3 + 8 \u00d7 9. Write the final answer."
  checkTrue("bare restatement recognised", describesSameProblem("3 + 8 \u00d7 9", open))
  checkTrue("verbatim restatement recognised", describesSameProblem(open, open))
  checkTrue("reworded restatement recognised", describesSameProblem("Simplify 3 + 8 \u00d7 9", open))
  check("a genuinely new problem is not a restatement", describesSameProblem("4 + 3 \u00d7 (6 - 2) - 5.", open), false)
  check("nothing open means nothing to restate", describesSameProblem("3 + 8 \u00d7 9", undefined), false)

  console.log("\n--- declaring a posed problem ---")
  check(
    "plain declaration",
    extractPosedProblem("Sure, let's practise.\nPROBLEM: What is 27 + 15?")?.problem,
    "What is 27 + 15?"
  )
  check(
    "bold markdown around the marker",
    extractPosedProblem("Here you go.\n**PROBLEM: What is 27 + 15?**")?.problem,
    "What is 27 + 15?"
  )
  check(
    "narration drops the declaration",
    extractPosedProblem("Take your time.\n\nPROBLEM: What is 27 + 15?")?.narration,
    "Take your time."
  )
  check("no declaration means no adoption", extractPosedProblem("Multiplication is repeated addition."), null)
  check("an empty declaration is ignored", extractPosedProblem("PROBLEM:   "), null)

  console.log("\n--- finding the calculation inside prose ---")
  check('"What is 27 + 15?"', extractEvaluableExpression("What is 27 + 15?"), "27 + 15")
  check(
    '"Add 27 + 15. Write the final answer."',
    extractEvaluableExpression("Add 27 + 15. Write the final answer."),
    "27 + 15"
  )
  check('"Simplify 3 + 8 x 9."', extractEvaluableExpression("Simplify 3 + 8 \u00d7 9."), "3 + 8 * 9")
  check('"Divide 42 by 6." has no operator to find', extractEvaluableExpression("Divide 42 by 6."), null)
  check("an equation is refused", extractEvaluableExpression("Solve 3x + 7 = 22."), null)
  check("a decimal survives", extractEvaluableExpression("What is 2.4 + 75?"), "2.4 + 75")
  check("brackets are kept whole", extractEvaluableExpression("Simplify (3 + 9) \u00d7 4 - 11."), "(3 + 9) * 4 - 11")
  check("a bracket left by prose is dropped", extractEvaluableExpression("What is 8 \u00d7 7? (no calculator)"), "8 * 7")
  check("nested brackets survive", extractEvaluableExpression("Simplify 2 \u00d7 (3 + (4 - 1))."), "2 * (3 + (4 - 1))")

  console.log("\n--- generator keys, recomputed by the backend evaluator ---")
  // adoptPosedProblem derives a key by evaluating the problem text server-side,
  // which reaches the same answer by an entirely different route than the
  // generator did. Agreement is worth more than either on its own.
  for (const topic of ["arithmetic", "order-of-operations"] as const) {
    let disagreement = ""

    for (const difficulty of difficulties) {
      for (let sample = 0; sample < 5 && !disagreement; sample += 1) {
        const exercise = buildExercise(topic, difficulty)
        const text = exercise.displayProblem || exercise.problem
        const recomputed = await adoptPosedProblem(text, difficulty)
        const generated = exercise.expectedAnswers?.[0]
        const evaluated = recomputed.expectedAnswers?.[0]

        if (!evaluated) disagreement = `evaluator found no answer in "${text}"`
        else if (evaluated !== generated) disagreement = `"${text}" keyed ${generated}, evaluator says ${evaluated}`
      }
    }

    if (disagreement) {
      failures += 1
      console.log(`FAIL  ${topic} - ${disagreement}`)
    } else {
      console.log(`PASS  ${topic} keys agree with the evaluator across 15 samples`)
    }
  }

  console.log("\n--- adoption against the live evaluator ---")
  const arithmetic = await adoptPosedProblem("What is 27 + 15?", "easy")
  check("arithmetic problem gets a key", arithmetic.expectedAnswers, ["42"])
  check("arithmetic problem gets a solution", arithmetic.solution, "27 + 15 = 42.")

  const floating = await adoptPosedProblem("What is 2.4 + 75?", "easy")
  check("no floating point noise in the key", floating.expectedAnswers, ["77.4"])

  const algebra = await adoptPosedProblem("Solve 3x + 7 = 22.", "medium")
  check("an equation is adopted without a key", algebra.expectedAnswers, undefined)
  check("an equation is still the live problem", algebra.problem, "Solve 3x + 7 = 22.")
  check("difficulty is carried through", algebra.difficulty, "medium")

  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}\n`)
  process.exit(failures === 0 ? 0 : 1)
}

void run()
