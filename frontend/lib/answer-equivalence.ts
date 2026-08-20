import { apiUrl } from "./api-config"

/**
 * Decides whether a student's answer means the same thing as the answer key.
 *
 * The old comparison was a normalized string match, which fails a student for
 * writing 5/2 when the key says 2.5. That is the same harm as a misread - a
 * right answer marked wrong - and the confirmation step cannot catch it, because
 * the recognizer read the student perfectly well.
 *
 * Deliberately layered cheapest-first, with the language model consulted last
 * and only when everything deterministic has failed. A model is the least
 * predictable judge available, so it gets the smallest possible say.
 */

export type EquivalenceBasis = "exact" | "numeric" | "evaluated" | "model" | "none"

export interface EquivalenceVerdict {
  equivalent: boolean
  basis: EquivalenceBasis
  /** The answer key entry that matched, when one did. */
  matched?: string
}

/** How long to wait on the model before falling back to the confirmation step. */
const MODEL_TIMEOUT_MS = 8000

/** Tight on purpose: 4.5 must not be accepted for 4.472. */
const NUMERIC_TOLERANCE = 1e-9

export const normalizeAnswerText = (value: string) =>
  String(value || "")
    .toLowerCase()
    .replace(/\u2212/g, "-")
    .replace(/[\s,]/g, "")
    .replace(/^[a-z]=/, "")
    .replace(/\.$/, "")

/**
 * A whole number written beside a fraction is a mixed number: `1 1/2` is one and
 * a half. The gap is the only thing telling it apart from `11/2`, eleven halves,
 * which is why this has to be read before normalizing closes the gap up.
 *
 * The sign covers the whole quantity. `-1 1/2` is -1.5, not -1 + 0.5.
 */
const MIXED_NUMBER = /^([+-]?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/

/**
 * Reads an answer as a number when it plainly is one. Handles the forms students
 * actually write: a bare number, a fraction, a mixed number, a percentage, or
 * any of those with a leading `x =`.
 */
export const parseAnswerNumber = (value: string): number | null => {
  const mixed = String(value || "")
    .replace(/\u2212/g, "-")
    .trim()
    .replace(/^[a-zA-Z]\s*=\s*/, "")
    .match(MIXED_NUMBER)

  if (mixed) {
    const denominator = Number(mixed[4])
    if (denominator === 0) return null

    const magnitude = Number(mixed[2]) + Number(mixed[3]) / denominator
    return mixed[1] === "-" ? -magnitude : magnitude
  }

  const cleaned = normalizeAnswerText(value)

  if (/^-?\d+(?:\.\d+)?$/.test(cleaned)) return Number(cleaned)

  const fraction = cleaned.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/)
  if (fraction) {
    const denominator = Number(fraction[2])
    return denominator === 0 ? null : Number(fraction[1]) / denominator
  }

  const percentage = cleaned.match(/^(-?\d+(?:\.\d+)?)%$/)
  if (percentage) return Number(percentage[1]) / 100

  return null
}

const numbersMatch = (a: number, b: number) => Math.abs(a - b) < NUMERIC_TOLERANCE

/** Evaluates an answer server-side, so `\u221a25` or `3+2` can be compared as values. */
const evaluateToNumber = async (value: string): Promise<number | null> => {
  try {
    const response = await fetch(apiUrl("/api/math/evaluate"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expression: value.replace(/^\s*[a-z]\s*=\s*/i, "") })
    })
    const data = await response.json()
    if (!data?.success) return null
    return typeof data.result === "number" && Number.isFinite(data.result) ? data.result : null
  } catch {
    return null
  }
}

/**
 * Last resort, and upgrade-only: this is asked whether two answers mean the same
 * thing, never whether the student is right. An unclear or failed reply leaves
 * the original verdict standing, which sends the attempt to the confirmation
 * step where the student still gets a say.
 */
const modelSaysEquivalent = async (
  studentAnswer: string,
  expectedAnswer: string,
  problem?: string
): Promise<boolean> => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS)

  try {
    const response = await fetch(apiUrl("/api/chat"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        queryType: "standard_chat",
        messages: [
          {
            role: "system",
            content:
              "You compare two mathematical answers and report whether they denote the same value or the same solution set. " +
              "Reply with exactly one word: EQUIVALENT or DIFFERENT. No explanation. " +
              "Equivalent examples: 5/2 and 2.5; x=5 and 5; 1/3 and 0.3333...; 2(x+1) and 2x+2; 0.5 and 50%. " +
              "Different examples: 4.5 and 4.472; 12 and 21; x=3 and x=-3. " +
              "Do not solve the problem yourself and do not judge whether the student is correct. Compare only the two answers given."
          },
          {
            role: "user",
            content: [
              problem ? `Problem (context only): ${problem}` : null,
              `Answer A: ${studentAnswer}`,
              `Answer B: ${expectedAnswer}`
            ]
              .filter(Boolean)
              .join("\n")
          }
        ]
      })
    })

    const data = await response.json()
    const verdict = String(data?.message?.content || "").toUpperCase()

    // Checked in this order so "NOT EQUIVALENT" cannot read as agreement.
    if (verdict.includes("DIFFERENT") || verdict.includes("NOT EQUIVALENT")) return false
    return verdict.includes("EQUIVALENT")
  } catch {
    return false
  } finally {
    clearTimeout(timeout)
  }
}

export const checkAnswerEquivalence = async (
  studentAnswer: string,
  expectedAnswers: string[],
  problem?: string
): Promise<EquivalenceVerdict> => {
  const candidates = (expectedAnswers || []).filter(Boolean)
  if (!studentAnswer || candidates.length === 0) return { equivalent: false, basis: "none" }

  const normalizedStudent = normalizeAnswerText(studentAnswer)

  for (const expected of candidates) {
    if (normalizedStudent && normalizedStudent === normalizeAnswerText(expected)) {
      return { equivalent: true, basis: "exact", matched: expected }
    }
  }

  const studentNumber = parseAnswerNumber(studentAnswer)
  const expectedNumbers = candidates.map(parseAnswerNumber)

  if (studentNumber !== null) {
    for (let index = 0; index < candidates.length; index += 1) {
      const expectedNumber = expectedNumbers[index]
      if (expectedNumber !== null && numbersMatch(studentNumber, expectedNumber)) {
        return { equivalent: true, basis: "numeric", matched: candidates[index] }
      }
    }

    // When both sides are plainly numbers, arithmetic has already settled it.
    // Asking a model here could only add latency and the chance of it waving
    // through an answer that is simply wrong.
    if (expectedNumbers.every(value => value !== null)) {
      return { equivalent: false, basis: "none" }
    }
  }

  // Only worth a round trip when the answer is not already a plain number.
  if (studentNumber === null) {
    const evaluatedStudent = await evaluateToNumber(studentAnswer)
    if (evaluatedStudent !== null) {
      for (const expected of candidates) {
        const expectedNumber = parseAnswerNumber(expected) ?? (await evaluateToNumber(expected))
        if (expectedNumber !== null && numbersMatch(evaluatedStudent, expectedNumber)) {
          return { equivalent: true, basis: "evaluated", matched: expected }
        }
      }
    }
  }

  for (const expected of candidates) {
    if (await modelSaysEquivalent(studentAnswer, expected, problem)) {
      return { equivalent: true, basis: "model", matched: expected }
    }
  }

  return { equivalent: false, basis: "none" }
}
