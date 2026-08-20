/**
 * Practice problem generation for the guided math workspace.
 *
 * Kept out of the assistant component so the answer keys can be executed and
 * checked directly. A wrong key here is worse than a bad problem: it marks a
 * correct answer wrong, which is the exact failure the confirmation step exists
 * to prevent.
 */

export type ExerciseTopic =
  | "addition"
  | "subtraction"
  | "multiplication"
  | "division"
  | "order-of-operations"
  | "square-root"
  | "exponent"
  | "algebra"
  | "arithmetic"

/** Topics that must produce exactly one operation and never mix. */
export const SINGLE_OPERATION_TOPICS: ExerciseTopic[] = [
  "addition",
  "subtraction",
  "multiplication",
  "division"
]

/** The operator a single-operation topic is allowed to use. */
export const OPERATOR_FOR_TOPIC: Partial<Record<ExerciseTopic, string>> = {
  addition: "+",
  subtraction: "-",
  multiplication: "\u00d7",
  division: "\u00f7"
}

export type ExerciseDifficulty = "easy" | "medium" | "hard"

export interface MathExercise {
  problem: string
  difficulty: ExerciseDifficulty
  displayProblem?: string
  expectedAnswers?: string[]
  solution?: string
}

const randomInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1))

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

/** Whether a/b can be written out exactly, ie. the denominator is only 2s and 5s. */
const terminatesAsDecimal = (denominator: number): boolean => {
  let rest = denominator
  while (rest % 2 === 0) rest /= 2
  while (rest % 5 === 0) rest /= 5
  return rest === 1
}

/**
 * A decimal without the binary floating point debris. 3.75 + 2.4 is 6.15, but
 * evaluates to 6.149999999999999, and an answer key of that fails a student who
 * writes 6.15 - the silent kind of wrong verdict, with no misread to blame.
 */
const formatDecimal = (value: number): string => String(Number(value.toFixed(10)))

/**
 * Every form of a value a student might reasonably write, so whichever one they
 * choose is already in the key. Three halves is 3/2, 1 1/2 and 1.5, and all
 * three are the finished answer; leaving any of them out would lean on the
 * model to judge them equal, which is the least predictable step in the grader.
 *
 * A non-terminating value has no decimal form, and none is offered: 2.33 is not
 * seven thirds, and a key that accepted it would be teaching that it is.
 */
const answerForms = (numerator: number, denominator: number): string[] => {
  const negative = numerator < 0 !== denominator < 0
  const top = Math.abs(numerator)
  const bottom = Math.abs(denominator)
  const divisor = gcd(top, bottom) || 1
  const n = top / divisor
  const d = bottom / divisor
  const sign = negative ? "-" : ""

  if (d === 1) return [`${sign}${n}`]

  const forms = [`${sign}${n}/${d}`]
  if (n > d) forms.push(`${sign}${Math.floor(n / d)} ${n % d}/${d}`)
  if (terminatesAsDecimal(d)) forms.push(formatDecimal((negative ? -n : n) / d))
  return forms
}

/**
 * The topic a piece of text actually names, or null when it names none.
 *
 * Distinguished from detectTopic's "arithmetic" default because the two answer
 * different questions. Falling back to arithmetic is right when a problem must
 * be produced regardless; knowing that no topic was named is what tells us
 * whether the student asked to change subject at all.
 */
export const detectExplicitTopic = (text: string): ExerciseTopic | null => {
  const lower = text.toLowerCase()
  if (lower.includes("square root") || lower.includes("sqrt") || lower.includes("\u221a")) return "square-root"
  if (lower.includes("exponent") || lower.includes("power") || /[\u00b2\u00b3]/.test(lower)) return "exponent"
  if (lower.includes("algebra") || lower.includes("equation") || lower.includes("solve")) return "algebra"

  // Checked before the single operations, because asking for order of
  // operations practice usually means naming some of them in the same breath.
  if (
    lower.includes("order of operation") ||
    lower.includes("pemdas") ||
    lower.includes("bodmas") ||
    lower.includes("bidmas") ||
    lower.includes("precedence") ||
    lower.includes("mixed operation")
  ) {
    return "order-of-operations"
  }

  // A named single operation. Without these, "just addition" fell through to
  // "arithmetic", whose pool is order-of-operations practice, so a student
  // asking for addition was handed 3 + 8 x 9. Checked after the topics above so
  // "solve" and the root and power markers keep priority.
  if (/\b(add|adds|adding|addition|plus|sum|sums)\b/.test(lower)) return "addition"
  if (/\b(subtract|subtracts|subtracting|subtraction|minus|difference)\b/.test(lower)) return "subtraction"
  if (/\b(multiply|multiplies|multiplying|multiplication|times|product)\b/.test(lower)) return "multiplication"
  if (/\b(divide|divides|dividing|division|quotient)\b/.test(lower)) return "division"

  if (/\b(arithmetic)\b/.test(lower)) return "arithmetic"

  return null
}

export const detectTopic = (text: string): ExerciseTopic => detectExplicitTopic(text) || "arithmetic"

/** Openings that ask about a topic rather than asking to work on one. */
const EXPLANATION_OPENER =
  /^\s*\W*(why|how|what'?s?|when|where|which|who|is|are|does|explain|tell me|describe|define)\b/i

const SEEKING_EXPLANATION = /\b(why|how come|don'?t understand|do not understand|confused|stuck|explain)\b/i

/**
 * The topic a student is asking to move on to, or null if they are not asking.
 *
 * The tutor will not change topic on request. Asked for addition while an
 * order-of-operations problem is open, it keeps steering back to that problem,
 * so the switch is made here instead of hoping the model complies.
 *
 * Naming a topic is not by itself a request to switch: "why do we multiply
 * before adding?" names two. Loading an exercise resets the workspace, so
 * mistaking a question for a request would clear the student's canvas while they
 * were still working on it.
 */
export const requestedTopicSwitch = (text: string): ExerciseTopic | null => {
  if (EXPLANATION_OPENER.test(text)) return null
  if (SEEKING_EXPLANATION.test(text)) return null

  return detectExplicitTopic(text)
}

export const inferDifficulty = (text: string): ExerciseDifficulty => {
  // "harder" and "tougher" are how a student actually asks to step up, and
  // neither matches a \bhard\b word boundary.
  if (/\b(hard|harder|hardest|tough|tougher|advanced|challenge|challenging)\b/i.test(text)) return "hard"
  if (/\b(medium|intermediate|moderate)\b/i.test(text)) return "medium"
  return "easy"
}

const makeExercise = (
  problem: string,
  difficulty: ExerciseDifficulty,
  expectedAnswers: string[],
  solution: string
): MathExercise => ({ problem, displayProblem: problem, difficulty, expectedAnswers, solution })

/**
 * Builds a fresh problem for a topic, with the answer computed rather than
 * stored, so an exercise can never ship without a usable answer key.
 *
 * The numbers are randomized on purpose. This used to be a lookup table keyed on
 * the words in the student's request, which made it a pure function of its input:
 * asking twice gave the same problem twice, and the follow-up after a correct
 * answer, being derived from the current problem's own text, was a fixed point
 * that returned that same problem forever.
 *
 * Answers were held to positive whole numbers on the belief that the recognizer
 * lost minus signs and decimal points. Measured against the sample set it does
 * not: -5 came back right 5 times out of 5, 1/2 4 out of 4, 3.14 4 out of 5 and
 * that miss dropped a digit rather than the point. The restriction was costing
 * most of elementary arithmetic to avoid a weakness that is not there, so
 * negatives, decimals and fraction answers are all generated now.
 *
 * What is still avoided is a value with no exact written form, because there is
 * no answer a student can finish writing. Division that does not come out
 * evenly therefore asks for a fraction or a decimal in the problem text: told
 * only to "write the final answer", a student may reasonably put 3 r 1, which
 * is correct and which the grader reads as nothing at all.
 */
export const buildExercise = (topic: ExerciseTopic, difficulty: ExerciseDifficulty): MathExercise => {
  switch (topic) {
    // The single-operation problems name their operation in words ("Add", not
    // "Simplify"), because buildFollowUpExercise re-derives the topic from the
    // problem text. A wording that did not name the operation would drift into
    // the mixed arithmetic pool on the very next question.
    case "addition": {
      if (difficulty === "easy") {
        const a = randomInt(10, 49)
        const b = randomInt(10, 49)
        return makeExercise(
          `Add ${a} + ${b}. Write the final answer.`,
          difficulty,
          [String(a + b)],
          `${a} + ${b} = ${a + b}.`
        )
      }

      if (difficulty === "medium") {
        // Decimals turn up here about half the time. They are built out of whole
        // numbers of hundredths, the way money is, so the sum always terminates.
        if (randomInt(0, 1) === 0) {
          const a = randomInt(105, 4999)
          const b = randomInt(105, 4999)
          return makeExercise(
            `Add ${formatDecimal(a / 100)} + ${formatDecimal(b / 100)}. Write the final answer.`,
            difficulty,
            [formatDecimal((a + b) / 100)],
            `Line the decimal points up: ${formatDecimal(a / 100)} + ${formatDecimal(b / 100)} = ${formatDecimal((a + b) / 100)}.`
          )
        }

        const a = randomInt(20, 99)
        const b = randomInt(20, 99)
        const c = randomInt(10, 60)
        return makeExercise(
          `Add ${a} + ${b} + ${c}. Write the final answer.`,
          difficulty,
          [String(a + b + c)],
          `${a} + ${b} = ${a + b}, then ${a + b} + ${c} = ${a + b + c}.`
        )
      }

      const a = randomInt(150, 899)
      const b = randomInt(150, 899)
      const c = randomInt(100, 599)
      return makeExercise(
        `Add ${a} + ${b} + ${c}. Write the final answer.`,
        difficulty,
        [String(a + b + c)],
        `${a} + ${b} = ${a + b}, then ${a + b} + ${c} = ${a + b + c}.`
      )
    }

    case "subtraction": {
      // Easy keeps both feet above zero. Crossing it is a separate idea and does
      // not belong in the first problems a student sees. From medium on the
      // numbers fall where they fall, so answers go negative.
      if (difficulty === "easy") {
        const b = randomInt(2, 19)
        const a = b + randomInt(5, 60)
        return makeExercise(
          `Subtract ${b} from ${a}. Write the final answer.`,
          difficulty,
          [String(a - b)],
          `${a} - ${b} = ${a - b}.`
        )
      }

      if (difficulty === "medium") {
        const a = randomInt(20, 320)
        const b = randomInt(20, 320)
        return makeExercise(
          `Subtract ${b} from ${a}. Write the final answer.`,
          difficulty,
          [String(a - b)],
          a >= b
            ? `${a} - ${b} = ${a - b}.`
            : `${b} is bigger than ${a}, so the answer drops below zero: ${a} - ${b} = ${a - b}.`
        )
      }

      const c = randomInt(20, 99)
      const b = randomInt(50, 199)
      const a = randomInt(20, 500)
      return makeExercise(
        `Subtract ${b} and then ${c} from ${a}. Write the final answer.`,
        difficulty,
        [String(a - b - c)],
        `${a} - ${b} = ${a - b}, then ${a - b} - ${c} = ${a - b - c}.`
      )
    }

    case "multiplication": {
      if (difficulty === "easy") {
        const a = randomInt(3, 9)
        const b = randomInt(3, 9)
        return makeExercise(
          `Multiply ${a} \u00d7 ${b}. Write the final answer.`,
          difficulty,
          [String(a * b)],
          `${a} \u00d7 ${b} = ${a * b}.`
        )
      }

      if (difficulty === "medium") {
        const a = randomInt(11, 29)
        const b = randomInt(3, 9)
        return makeExercise(
          `Multiply ${a} \u00d7 ${b}. Write the final answer.`,
          difficulty,
          [String(a * b)],
          `${a} \u00d7 ${b} = ${a * b}.`
        )
      }

      const a = randomInt(12, 39)
      const b = randomInt(11, 29)
      return makeExercise(
        `Multiply ${a} \u00d7 ${b}. Write the final answer.`,
        difficulty,
        [String(a * b)],
        `${a} \u00d7 ${b} = ${a * b}.`
      )
    }

    case "division": {
      /**
       * The wording follows the answer rather than the other way round. Asked to
       * "write the final answer" to 7 divided by 2, a student may put 3 r 1,
       * which is correct and which the grader reads as nothing, so a division
       * that does not come out evenly has to say what form it wants. Rounding is
       * never asked for either: the decimal is only offered when it terminates,
       * because 2.33 is not seven thirds.
       */
      const divisionExercise = (dividend: number, divisor: number): MathExercise => {
        const forms = answerForms(dividend, divisor)
        const whole = Math.floor(dividend / divisor)
        const remainder = dividend % divisor

        if (remainder === 0) {
          return makeExercise(
            `Divide ${dividend} by ${divisor}. Write the final answer.`,
            difficulty,
            forms,
            `${divisor} \u00d7 ${whole} = ${dividend}, so ${dividend} \u00f7 ${divisor} = ${whole}.`
          )
        }

        const hasDecimal = forms.some(form => form.includes("."))
        return makeExercise(
          `Divide ${dividend} by ${divisor}. Write the answer as a ${hasDecimal ? "fraction or a decimal" : "fraction"}.`,
          difficulty,
          forms,
          `${divisor} goes into ${dividend} ${whole} times with ${remainder} left over, ` +
            `and that remainder over the divisor is the fraction: ${dividend} \u00f7 ${divisor} = ${forms.join(" = ")}.`
        )
      }

      // Easy still divides exactly. The point at that stage is the division
      // facts, and a leftover is a different lesson.
      if (difficulty === "easy") {
        const divisor = randomInt(2, 9)
        return divisionExercise(divisor * randomInt(2, 9), divisor)
      }

      if (difficulty === "medium") {
        const divisor = randomInt(3, 12)
        return divisionExercise(divisor * randomInt(4, 15) + randomInt(0, divisor - 1), divisor)
      }

      const divisor = randomInt(6, 16)
      return divisionExercise(divisor * randomInt(11, 29) + randomInt(0, divisor - 1), divisor)
    }

    case "square-root": {
      if (difficulty === "easy") {
        const root = randomInt(2, 12)
        return makeExercise(
          `Find \u221a${root * root}.`,
          difficulty,
          [String(root)],
          `\u221a${root * root} = ${root} because ${root} \u00d7 ${root} = ${root * root}.`
        )
      }

      if (difficulty === "medium") {
        const a = randomInt(4, 12)
        const b = randomInt(2, 9)
        return makeExercise(
          `Simplify \u221a${a * a} + \u221a${b * b}. Write the final answer.`,
          difficulty,
          [String(a + b)],
          `\u221a${a * a} = ${a} and \u221a${b * b} = ${b}, so ${a} + ${b} = ${a + b}.`
        )
      }

      const a = randomInt(9, 14)
      const b = randomInt(2, 6)
      const c = randomInt(2, 8)
      return makeExercise(
        `Simplify \u221a${a * a} - \u221a${b * b} + \u221a${c * c}. Write the final answer.`,
        difficulty,
        [String(a - b + c)],
        `\u221a${a * a} = ${a}, \u221a${b * b} = ${b} and \u221a${c * c} = ${c}, so ${a} - ${b} + ${c} = ${a - b + c}.`
      )
    }

    case "exponent": {
      if (difficulty === "easy") {
        const base = randomInt(2, 9)
        return makeExercise(
          `Simplify ${base}\u00b2. Write the final answer.`,
          difficulty,
          [String(base * base)],
          `${base}\u00b2 = ${base} \u00d7 ${base} = ${base * base}.`
        )
      }

      if (difficulty === "medium") {
        const a = randomInt(2, 9)
        const b = randomInt(2, 9)
        return makeExercise(
          `Simplify ${a}\u00b2 + ${b}\u00b2. Write the final answer.`,
          difficulty,
          [String(a * a + b * b)],
          `${a}\u00b2 = ${a * a} and ${b}\u00b2 = ${b * b}, so ${a * a} + ${b * b} = ${a * a + b * b}.`
        )
      }

      const a = randomInt(2, 5)
      const b = randomInt(2, 6)
      const c = randomInt(2, 5)
      const cube = a * a * a
      return makeExercise(
        `Simplify ${a}\u00b3 + ${b}\u00b2 \u00d7 ${c}. Write the final answer.`,
        difficulty,
        [String(cube + b * b * c)],
        `${a}\u00b3 = ${cube} and ${b}\u00b2 \u00d7 ${c} = ${b * b} \u00d7 ${c} = ${b * b * c}, so ${cube} + ${b * b * c} = ${cube + b * b * c}.`
      )
    }

    case "algebra": {
      if (difficulty === "easy") {
        const answer = randomInt(2, 15)
        const addend = randomInt(2, 9)
        return makeExercise(
          `Solve x + ${addend} = ${answer + addend}. Write the final answer.`,
          difficulty,
          [`x=${answer}`, String(answer)],
          `Subtract ${addend} from both sides: x = ${answer + addend} - ${addend} = ${answer}.`
        )
      }

      if (difficulty === "medium") {
        const answer = randomInt(2, 12)
        const factor = randomInt(2, 6)
        const addend = randomInt(2, 9)
        return makeExercise(
          `Solve ${factor}x + ${addend} = ${factor * answer + addend}. Write the final answer.`,
          difficulty,
          [`x=${answer}`, String(answer)],
          `Subtract ${addend}: ${factor}x = ${factor * answer}. Divide by ${factor}: x = ${answer}.`
        )
      }

      const answer = randomInt(2, 12)
      const leftFactor = randomInt(3, 7)
      const rightFactor = randomInt(1, leftFactor - 1)
      // Both constants stay positive so the equation reads naturally.
      const rightConstant = randomInt(1, Math.min(9, (leftFactor - rightFactor) * answer - 1))
      const leftConstant = (leftFactor - rightFactor) * answer - rightConstant
      return makeExercise(
        `Solve ${leftFactor}x - ${leftConstant} = ${rightFactor}x + ${rightConstant}. Write the final answer.`,
        difficulty,
        [`x=${answer}`, String(answer)],
        `Collect terms: ${leftFactor - rightFactor}x = ${leftConstant} + ${rightConstant} = ${leftConstant + rightConstant}, so x = ${answer}.`
      )
    }

    // Precedence practice, which is what "arithmetic" used to mean here. Asking
    // for arithmetic and being handed 5 + 2 x 6 is not what the word means to a
    // student, so it now has to be asked for by name.
    //
    // Deliberately free of roots and powers, and it says what it is: the topic
    // is re-detected from the problem text to build the next one, so a stray
    // root would turn every following question into a square-root one, and
    // wording without the name would drift into plain arithmetic.
    case "order-of-operations": {
      if (difficulty === "easy") {
        const a = randomInt(2, 12)
        const b = randomInt(2, 9)
        const c = randomInt(2, 9)
        return makeExercise(
          `Using the order of operations, simplify ${a} + ${b} \u00d7 ${c}. Write the final answer.`,
          difficulty,
          [String(a + b * c)],
          `Multiply first: ${b} \u00d7 ${c} = ${b * c}, then ${a} + ${b * c} = ${a + b * c}.`
        )
      }

      if (difficulty === "medium") {
        const a = randomInt(3, 12)
        const b = randomInt(2, 9)
        const c = randomInt(2, Math.min(20, a * b - 1))
        return makeExercise(
          `Using the order of operations, simplify ${a} \u00d7 ${b} - ${c}. Write the final answer.`,
          difficulty,
          [String(a * b - c)],
          `${a} \u00d7 ${b} = ${a * b}, then ${a * b} - ${c} = ${a * b - c}.`
        )
      }

      const a = randomInt(2, 9)
      const b = randomInt(2, 9)
      const c = randomInt(2, 6)
      // Free to overshoot the product, so the answer can land below zero.
      const d = randomInt(2, 60)
      return makeExercise(
        `Using the order of operations, simplify (${a} + ${b}) \u00d7 ${c} - ${d}. Write the final answer.`,
        difficulty,
        [String((a + b) * c - d)],
        `${a} + ${b} = ${a + b}, then ${a + b} \u00d7 ${c} = ${(a + b) * c}, then ${(a + b) * c} - ${d} = ${(a + b) * c - d}.`
      )
    }

    // Plain arithmetic: adding or subtracting, one operation per problem.
    //
    // Multiplication and division are arithmetic too, but they are reached by
    // name rather than turning up here. Asking for arithmetic and being handed
    // a division is being answered with something narrower than the question,
    // and it reads as though the request was ignored.
    //
    // This is also where an unrecognised request lands, which is the second
    // reason to keep it to the two operations nobody is surprised by.
    //
    // Worded without naming the operation, unlike the single-operation topics.
    // The follow-up problem re-derives its topic from this text, and "Add ..."
    // would narrow every question after this one to addition.
    default: {
      const spread = difficulty === "easy" ? 0 : difficulty === "medium" ? 1 : 2

      if (randomInt(0, 1) === 0) {
        const a = randomInt([2, 20, 100][spread], [20, 99, 599][spread])
        const b = randomInt([2, 20, 100][spread], [20, 99, 599][spread])
        return makeExercise(
          `Simplify ${a} + ${b}. Write the final answer.`,
          difficulty,
          [String(a + b)],
          `${a} + ${b} = ${a + b}.`
        )
      }

      // Easy keeps the larger number in front. Above that the subtraction is
      // free to cross zero, which is most of what makes it worth practising.
      const subtrahend = randomInt([2, 10, 50][spread], [18, 60, 300][spread])
      const total =
        spread === 0
          ? subtrahend + randomInt(2, 20)
          : randomInt([2, 10, 50][spread], [20, 99, 400][spread])
      return makeExercise(
        `Simplify ${total} - ${subtrahend}. Write the final answer.`,
        difficulty,
        [String(total - subtrahend)],
        `${total} - ${subtrahend} = ${total - subtrahend}.`
      )
    }
  }
}

/**
 * A different problem on the same topic. Random numbers can repeat, and handing
 * back the question just answered looks exactly like the bug this replaced, so
 * an identical problem is re-rolled.
 */
export const buildFollowUpExercise = (previousProblem: string, difficulty: ExerciseDifficulty): MathExercise => {
  const topic = detectTopic(previousProblem)

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const next = buildExercise(topic, difficulty)
    if ((next.displayProblem || next.problem) !== previousProblem) return next
  }

  return buildExercise(topic, difficulty)
}
