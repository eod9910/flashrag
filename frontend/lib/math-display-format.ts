const superscripts: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
}

const mojibakePairs: Array<[RegExp, string]> = [
  [/âˆš/g, "√"],
  [/Ã—/g, "×"],
  [/Ã·/g, "÷"],
  [/Â²/g, "²"],
  [/Â³/g, "³"],
  [/â´/g, "⁴"],
  [/Â±/g, "±"],
  [/â‚/g, "₁"],
  [/â‚‚/g, "₂"],
]

const toSuperscript = (digits: string) =>
  digits
    .split("")
    .map((digit) => superscripts[digit] || digit)
    .join("")

/**
 * A number as a student would write it.
 *
 * Binary floating point renders 77.4 as 77.39999999999999 and 0.1 + 0.2 as
 * 0.30000000000000004. Shown back to a student as "this is what you wrote",
 * that is not a wrong answer so much as an unreadable one.
 */
export function formatNumberForDisplay(value: number): string {
  if (!Number.isFinite(value)) return String(value)

  return Number.parseFloat(value.toFixed(10)).toString()
}

export function toSchoolMath(value: unknown): string {
  let text = String(value ?? "")

  for (const [pattern, replacement] of mojibakePairs) {
    text = text.replace(pattern, replacement)
  }

  return text
    .replace(/\\\((.*?)\\\)/g, "$1")
    .replace(/\\\[(.*?)\\\]/g, "$1")
    .replace(/\\sqrt\{([^{}]+)\}/g, "√$1")
    .replace(/sqrt\(([^)]+)\)/gi, "√$1")
    .replace(/\\times/g, "×")
    .replace(/\\cdot/g, "·")
    .replace(/\\pm/g, "±")
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "$1/$2")
    // A bracketed exponent is raised only when it is plain digits. It used to be
    // matched by the same loose pattern as a bare one, which swallowed the
    // opening bracket and orphaned the closing one, so 1^(1/2) displayed as
    // 1¹/2) - a mangled mixed number rather than one to the power of a half.
    // This text is what the student is shown and asked to confirm, so a reading
    // that is wrong has to at least be legible as the thing it actually says.
    .replace(/\^\(([^()]*)\)/g, (match, inner: string) =>
      /^[0-9]+$/.test(inner) ? toSuperscript(inner) : match
    )
    // A raised digit straight before a division is how a mixed number is
    // written: 1¹/2 is one and a half to anyone reading it. So a digit base
    // keeps its caret there, and 1^1/2 stays 1^1/2 rather than disguising
    // itself as the very thing it was misread from. Letters are unaffected -
    // x²/3 has no mixed-number reading to be confused with.
    .replace(/\^([0-9]+)/g, (match, digits: string, offset: number, whole: string) => {
      const base = whole[offset - 1] || ""
      const following = whole[offset + match.length] || ""
      if (/[0-9]/.test(base) && following === "/") return match
      return toSuperscript(digits)
    })
    .replace(/([0-9a-zA-Z)\]])\s*\*\s*([0-9a-zA-Z(])/g, "$1 × $2")
    .replace(/([0-9a-zA-Z)\]])\s*\/\s*([0-9a-zA-Z(])/g, "$1 ÷ $2")
    .replace(/\s+/g, " ")
    .trim()
}
