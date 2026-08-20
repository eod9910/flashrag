import { toSchoolMath, formatNumberForDisplay } from "../math-display-format"

/**
 * Executable checks for the text a student is shown and asked to confirm.
 *
 * The confirmation gate is the only defence against a misread, and it works by
 * showing the reading back. A reading that renders illegibly defeats it: asked
 * whether "1¹/2)" is what they wrote, nobody can answer, so a wrong reading gets
 * waved through and marked.
 */

let failures = 0

const check = (input: string, expected: string) => {
  const actual = toSchoolMath(input)
  const ok = actual === expected
  if (!ok) failures += 1
  console.log(`${ok ? "ok  " : "FAIL"} ${JSON.stringify(input)} -> ${JSON.stringify(actual)}${ok ? "" : ` (expected ${JSON.stringify(expected)})`}`)
}

console.log("--- a bracketed exponent keeps its brackets unless it is plain digits ---")
// 1 to the power of a half is how the recognizer read a handwritten 1 1/2.
// Rendered as 1¹/2) it looked like a corrupted mixed number, which hid what the
// model had actually done: it read a square root, and 1 + 1 really is 2.
check("1^(1/2)+1^(1/2)", "1^(1 ÷ 2)+1^(1 ÷ 2)")
check("x^(n-1)", "x^(n-1)")
check("x^(2)", "x²")
check("2^(10)", "2¹⁰")

console.log("\n--- a raised digit before a division must not pose as a mixed number ---")
// 1^1/2 is a half. Raised to 1¹/2 it is indistinguishable from one and a half,
// which is what the student actually wrote - so the misreading displayed as a
// correct reading, and the confirmation gate had nothing to catch.
check("1^1/2+1^1/2", "1^1 ÷ 2+1^1 ÷ 2")
check("2^1/2", "2^1 ÷ 2")
// A letter base has no mixed-number reading to be mistaken for, so it still rises.
check("x^2/3", "x²/3")

console.log("\n--- a bare exponent still rises ---")
check("x^2", "x²")
check("x^23", "x²³")
check("3x^2-2x+1", "3x²-2x+1")
check("2^10", "2¹⁰")

console.log("\n--- and nothing else moved ---")
check("\\frac{1}{2}", "1 ÷ 2")
check("\\sqrt{16}", "√16")
check("sqrt(16)", "√16")
check("2\\times3", "2×3")

console.log("\n--- numbers a student could actually write down ---")
const checkNumber = (value: number, expected: string) => {
  const actual = formatNumberForDisplay(value)
  const ok = actual === expected
  if (!ok) failures += 1
  console.log(`${ok ? "ok  " : "FAIL"} ${value} -> ${JSON.stringify(actual)}${ok ? "" : ` (expected ${JSON.stringify(expected)})`}`)
}
checkNumber(0.1 + 0.2, "0.3")
checkNumber(77.39999999999999, "77.4")
checkNumber(2, "2")
checkNumber(-1.5, "-1.5")

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
