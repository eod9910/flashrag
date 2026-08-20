/**
 * Adoption of problems the tutor sets for itself.
 *
 * The tutor is free to set its own problems rather than drawing from the
 * generator, but a problem that exists only as prose in the chat is worse than
 * no problem at all: the student answers the question they were asked while the
 * workspace goes on grading whatever it was showing before, so a correct answer
 * is marked wrong against a question nobody asked.
 *
 * Kept out of the assistant component, like the generator in math-exercises, so
 * the parsing and the derived answer keys can be executed and checked directly.
 */

import { apiUrl } from "./api-config"
import { formatNumberForDisplay } from "./math-display-format"
import type { ExerciseDifficulty, MathExercise } from "./math-exercises"

/** How the tutor is required to declare a problem it has set. */
const POSED_PROBLEM_PATTERN = /^[ \t>*_]*PROBLEM:[ \t]*(.+?)[ \t]*$/im

export interface PosedProblem {
  problem: string
  /** The reply with the declaration removed, which is all the student needs to read. */
  narration: string
}

export const extractPosedProblem = (content: string): PosedProblem | null => {
  const match = content.match(POSED_PROBLEM_PATTERN)
  if (!match) return null

  const problem = match[1].replace(/[*_`]/g, "").trim()
  if (!problem) return null

  return {
    problem,
    narration: content.replace(match[0], "").replace(/\n{3,}/g, "\n\n").trim()
  }
}

/**
 * Pulls the calculation out of a problem stated in prose, so its answer key can
 * be computed rather than taken on the tutor's word.
 *
 * Returns null when the problem is not a plain calculation. An equation to solve
 * is the common case: the evaluator hands those back unevaluated, and a key
 * derived from that would mark every correct answer wrong.
 */
export const extractEvaluableExpression = (problem: string): string | null => {
  const normalized = problem
    .replace(/[\u00d7\u2715\u2716]/g, "*")
    .replace(/\u00f7/g, "/")
    .replace(/[\u2212\u2013\u2014]/g, "-")

  if (normalized.includes("=")) return null

  // A candidate may open on a bracket: "(3 + 9) x 4" begins the calculation one
  // character before its first digit, and starting at the digit would hand the
  // evaluator a stray closing bracket.
  const candidates = normalized.match(/[(\d][\d\s+\-*/^().]*/g) || []

  return (
    candidates
      .map(candidate => balanceParentheses(candidate.trim().replace(/[\s.]+$/, "")))
      .filter(candidate => /\d/.test(candidate) && /[+\-*/^]/.test(candidate))
      .sort((first, second) => second.length - first.length)[0] || null
  )
}

/**
 * Drops brackets with no partner. Prose reliably supplies them - "(round to the
 * nearest 10)" leaves one behind - and one unpartnered bracket is the
 * difference between a problem the evaluator can key and one it rejects.
 */
const balanceParentheses = (expression: string): string => {
  const characters = [...expression]
  const openings: number[] = []
  const orphans = new Set<number>()

  characters.forEach((character, index) => {
    if (character === "(") openings.push(index)
    else if (character === ")") {
      if (openings.length > 0) openings.pop()
      else orphans.add(index)
    }
  })

  for (const index of openings) orphans.add(index)
  if (orphans.size === 0) return expression

  return characters
    .filter((_, index) => !orphans.has(index))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Whether a posed problem works an operation the student did not ask for.
 *
 * Asked for addition, the tutor will happily set 5 + 2 x 6, which is a
 * precedence exercise wearing an addition sign. A request for one operation is
 * a request for that operation only.
 *
 * Judged only on operators actually visible in the problem. A problem written
 * out in words offers nothing to check, and blocking it on that basis would
 * throw away a perfectly good question.
 */
export const usesDisallowedOperation = (problem: string, allowedOperator: string): boolean => {
  const expression = extractEvaluableExpression(problem)
  if (!expression) return false

  const allowed = allowedOperator === "\u00d7" ? "*" : allowedOperator === "\u00f7" ? "/" : allowedOperator
  const used = new Set(expression.match(/[+\-*/^]/g) || [])
  used.delete(allowed)

  return used.size > 0
}

/**
 * Whether a declared problem is just the problem already on screen.
 *
 * The tutor restates the current problem constantly - it does it when merely
 * asked to explain something - and adopting a restatement is not harmless:
 * loading an exercise resets the workspace, so it would clear the canvas out
 * from under a student who only asked a question. Restatements are therefore
 * ignored rather than adopted.
 */
export const describesSameProblem = (posed: string, current: string | undefined): boolean => {
  if (!current) return false

  const collapse = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim()
  if (collapse(posed) === collapse(current)) return true

  // "3 + 8 x 9" and "Simplify 3 + 8 x 9. Write the final answer." are the same
  // question wearing different words.
  const posedExpression = extractEvaluableExpression(posed)
  const currentExpression = extractEvaluableExpression(current)

  return Boolean(posedExpression && currentExpression && posedExpression === currentExpression)
}

/**
 * Binary floating point turns 77.4 into 77.39999999999999, which would key an
 * answer to a number no student could write by hand.
 */
export const formatDerivedAnswer = (value: number): string => formatNumberForDisplay(value)

const deriveAnswerKey = async (expression: string): Promise<string | null> => {
  try {
    const response = await fetch(apiUrl("/api/math/evaluate"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expression })
    })
    const data = await response.json()
    if (!data?.success) return null

    const value = typeof data.result === "number" ? data.result : Number(data.result)
    if (!Number.isFinite(value)) return null

    return formatDerivedAnswer(value)
  } catch (error) {
    console.error("Could not derive an answer key for the posed problem:", error)
    return null
  }
}

/**
 * Turns a posed problem into a live exercise. A problem whose answer cannot be
 * computed is still adopted, just without a key: the workspace grades keyless
 * problems through the tutor, which is far better than keying them on a guess.
 */
export const adoptPosedProblem = async (
  problem: string,
  difficulty: ExerciseDifficulty
): Promise<MathExercise> => {
  const expression = extractEvaluableExpression(problem)
  const answer = expression ? await deriveAnswerKey(expression) : null

  if (!answer) return { problem, displayProblem: problem, difficulty }

  return {
    problem,
    displayProblem: problem,
    difficulty,
    expectedAnswers: [answer],
    solution: `${expression} = ${answer}.`
  }
}
