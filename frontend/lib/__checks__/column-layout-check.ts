/**
 * Executable checks for column-arithmetic detection.
 *
 * The stakes are asymmetric. Missing a column means the student is asked to
 * vouch for a decimal they never wrote, which is bad. Mistaking a fraction for
 * a column means grading 3/4 as 4, which is worse - so the fraction cases here
 * matter more than the column ones.
 *
 *   cd frontend && npm run check:layout
 */

import { detectColumnArithmetic, type Rect, type StrokeLike } from "../column-layout"

let failures = 0

const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (!ok) failures += 1
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`)
  if (!ok) console.log(`        expected ${JSON.stringify(expected)}\n        actual   ${JSON.stringify(actual)}`)
}

const CANVAS = { width: 800, height: 300 }

/** A digit: a small closed shape, taller than it is wide. */
const glyph = (x: number, y: number, width = 20, height = 40): StrokeLike => ({
  points: [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height }
  ]
})

/** A rule: one flat stroke drawn across the column. */
const rule = (x: number, y: number, width: number): StrokeLike => ({
  points: [
    { x, y },
    { x: x + width, y }
  ]
})

const row = (y: number, digits = 2) =>
  Array.from({ length: digits }, (_, index) => glyph(40 + index * 25, y))

const contains = (outer: Rect, inner: Rect) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height

const boundsOf = (strokes: StrokeLike[]): Rect => {
  const xs = strokes.flatMap(s => s.points.map(p => p.x))
  const ys = strokes.flatMap(s => s.points.map(p => p.y))
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

console.log("\n--- the case from the bug report: 12 over 27, rule, 39 ---")
const answerRow = row(135)
const column = [...row(20), ...row(70), rule(35, 120, 75), ...answerRow]
const detected = detectColumnArithmetic(column, CANVAS)

check("detected as column arithmetic", detected !== null, true)
check("two operand rows above the rule", detected?.rowsAbove, 2)
check("the answer row is inside the crop", detected?.answerRegion ? contains(detected.answerRegion, boundsOf(answerRow)) : false, true)
check(
  "the crop starts below the rule",
  detected?.answerRegion ? detected.answerRegion.y > 120 : false,
  true
)
check(
  "the crop excludes the operand rows",
  detected?.answerRegion ? detected.answerRegion.y > 70 + 40 : false,
  true
)

console.log("\n--- the rule stays out of the crop, however close the answer is ---")
// Written tight under the line, as 49 + 24 was. The crop's padding used to
// reach back over the rule, and a line across the top of two digits is an
// overline: the answer came back as \bar{73}, read aloud as "bar 73".
const RULE_Y = 120
const RULE_THICKNESS = 4
const tightRule: StrokeLike = {
  points: [
    { x: 35, y: RULE_Y },
    { x: 110, y: RULE_Y },
    { x: 110, y: RULE_Y + RULE_THICKNESS },
    { x: 35, y: RULE_Y + RULE_THICKNESS }
  ]
}
const tightAnswer = row(126)
const tight = [...row(20), ...row(70), tightRule, ...tightAnswer]
const tightResult = detectColumnArithmetic(tight, CANVAS)

check("still detected as a column", tightResult !== null, true)
check(
  "the crop starts below the rule",
  tightResult?.answerRegion ? tightResult.answerRegion.y > RULE_Y + RULE_THICKNESS : false,
  true
)
check(
  "the answer row is still whole inside the crop",
  tightResult?.answerRegion ? contains(tightResult.answerRegion, boundsOf(tightAnswer)) : false,
  true
)

console.log("\n--- a fraction must be left alone: one row above, one below ---")
const fraction = [...row(20), rule(35, 70, 75), ...row(85)]
check("a simple fraction is not a column", detectColumnArithmetic(fraction, CANVAS), null)

const singleDigitFraction = [glyph(40, 20), rule(35, 70, 30), glyph(40, 85)]
check("3 over 4 is not a column", detectColumnArithmetic(singleDigitFraction, CANVAS), null)

console.log("\n--- other things that are not columns ---")
check("an inline expression with no rule", detectColumnArithmetic(row(20, 4), CANVAS), null)

// A minus sign is flat and wide, but it does not span the writing.
const withMinus = [glyph(40, 20), glyph(65, 20), rule(95, 40, 15), glyph(120, 20), glyph(145, 20)]
check("a minus sign is not a rule", detectColumnArithmetic(withMinus, CANVAS), null)

check("too little on the canvas to tell", detectColumnArithmetic([glyph(40, 20)], CANVAS), null)
check("nothing at all", detectColumnArithmetic([], CANVAS), null)

console.log("\n--- an answer underlined twice still finds the right rule ---")
const underlined = [...row(20), ...row(70), rule(35, 120, 75), ...row(135), rule(35, 190, 75)]
const underlinedResult = detectColumnArithmetic(underlined, CANVAS)
check("still detected", underlinedResult !== null, true)
check("the working rule was chosen, not the underline", underlinedResult?.rowsAbove, 2)
check(
  "the crop is the answer row, not empty space below the underline",
  underlinedResult?.answerRegion ? underlinedResult.answerRegion.y < 190 : false,
  true
)

console.log("\n--- three addends still works ---")
const threeAddends = [...row(10), ...row(55), ...row(100), rule(35, 145, 75), ...row(160)]
check("three rows above the rule", detectColumnArithmetic(threeAddends, CANVAS)?.rowsAbove, 3)

console.log("\n--- the crop stays on the canvas ---")
const nearEdge = [...row(20), ...row(70), rule(35, 120, 75), ...row(255)]
const edgeResult = detectColumnArithmetic(nearEdge, CANVAS)
check("crop does not run past the bottom", edgeResult?.answerRegion ? edgeResult.answerRegion.y + edgeResult.answerRegion.height <= CANVAS.height : false, true)

const atOrigin = [glyph(0, 0), glyph(25, 0), glyph(0, 45), glyph(25, 45), rule(0, 95, 60), glyph(0, 110)]
const originResult = detectColumnArithmetic(atOrigin, CANVAS)
check("crop does not run past the left or top edge", originResult?.answerRegion ? originResult.answerRegion.x >= 0 && originResult.answerRegion.y >= 0 : false, true)

console.log("\n--- a column with no answer yet is still a column ---")
// 1½ over 1½ with a rule under it and nothing below. Read whole this is a stack
// of rows with a bar through it, so it came back as one half divided by one
// half and evaluated to 1. The rows have to be read separately instead.
const unfinished = [...row(20), ...row(70), rule(35, 120, 75)]
const unfinishedResult = detectColumnArithmetic(unfinished, CANVAS)

check("detected even with nothing below the rule", unfinishedResult !== null, true)
check("no answer region, because no answer was written", unfinishedResult?.answerRegion, null)
check("one crop per operand row", unfinishedResult?.operandRegions.length, 2)
check(
  "each operand row is whole inside its own crop",
  unfinishedResult
    ? contains(unfinishedResult.operandRegions[0], boundsOf(row(20))) &&
      contains(unfinishedResult.operandRegions[1], boundsOf(row(70)))
    : false,
  true
)
check(
  "no operand crop reaches the rule",
  unfinishedResult
    ? unfinishedResult.operandRegions.every(region => region.y + region.height <= 120)
    : false,
  true
)
check(
  "operand crops do not overlap each other",
  unfinishedResult
    ? unfinishedResult.operandRegions[0].y + unfinishedResult.operandRegions[0].height <=
      unfinishedResult.operandRegions[1].y
    : false,
  true
)

console.log("\n--- and the operator to the left of a row is inside that row's crop ---")
// The operator is never classified here. It is written out to the left of a
// row, so a crop that spans the working picks it up and the row reads back as
// "+25", which is what lets the rows be joined without guessing the operation.
const plus = glyph(10, 70, 18, 18)
const withOperator = [...row(20), plus, ...row(70), rule(35, 120, 75)]
const operatorResult = detectColumnArithmetic(withOperator, CANVAS)
check(
  "the plus sign falls inside the second row's crop",
  operatorResult ? contains(operatorResult.operandRegions[1], boundsOf([plus])) : false,
  true
)

console.log("\n--- a mixed number is one row, not three ---")
// 1½ + 1½ as actually written: a full-height 1, a numerator raised towards the
// top, a slash, a denominator dropped towards the bottom. Grouping by pairwise
// overlap against the row opened most recently split each written row apart,
// because sorting by centre height interleaves the parts of one row with the
// next. Two rows came back as three, the crops cut through the digits, and the
// sum was answered 1.5.
const mixedRow = (top: number): StrokeLike[] => [
  glyph(60, top, 12, 46),          // the whole number, full height
  glyph(85, top - 2, 14, 20),      // numerator, raised
  glyph(100, top + 4, 10, 40),     // the slash
  glyph(112, top + 26, 14, 22)     // denominator, dropped
]
const mixedPlus = glyph(20, 96, 20, 20)
const mixedColumn = [...mixedRow(20), mixedPlus, ...mixedRow(90), rule(50, 150, 90)]
const mixedResult = detectColumnArithmetic(mixedColumn, CANVAS)

check("detected as a column", mixedResult !== null, true)
check("two written rows, not three", mixedResult?.rowsAbove, 2)
check("one crop per written row", mixedResult?.operandRegions.length, 2)
check(
  "the whole of the first mixed number is in the first crop",
  mixedResult ? contains(mixedResult.operandRegions[0], boundsOf(mixedRow(20))) : false,
  true
)
check(
  "the whole of the second is in the second, operator included",
  mixedResult
    ? contains(mixedResult.operandRegions[1], boundsOf([...mixedRow(90), mixedPlus]))
    : false,
  true
)
check(
  "and no crop cuts through a row",
  mixedResult
    ? mixedResult.operandRegions.every(
        region =>
          !contains(region, boundsOf(mixedRow(20))) ||
          !contains(region, boundsOf(mixedRow(90)))
      )
    : false,
  true
)

console.log("\n--- a descender reaching into the next row does not fuse them ---")
// Measured off a real capture of 3¾ + 1¼. The vertical of the 4 in the top row
// hangs to y=108; the raised 1 of the bottom row starts at y=102. Six pixels of
// overlap, and a rule that merged on any overlap at all fused the two rows into
// one - which is a fraction, not a column, so the whole thing was read as
// 3^(3/4) over 1^(1/4) and answered 2.279.
const REAL = { width: 660, height: 253 }
const box = (x: number, y: number, right: number, bottom: number): StrokeLike => ({
  points: [
    { x, y },
    { x: right, y },
    { x: right, y: bottom },
    { x, y: bottom }
  ]
})

const topRow = [box(116, 28, 151, 78), box(176, 28, 204, 55), box(204, 30, 236, 90), box(231, 35, 266, 108)]
const bottomRow = [box(171, 102, 191, 135), box(124, 108, 131, 170), box(176, 112, 206, 170), box(211, 120, 261, 170), box(84, 145, 106, 165)]
const realColumn = [...topRow, ...bottomRow, box(83, 185, 309, 192)]
const realResult = detectColumnArithmetic(realColumn, REAL)

check("3¾ + 1¼ is detected as a column", realResult !== null, true)
check("two rows, not one", realResult?.rowsAbove, 2)
check("two crops", realResult?.operandRegions.length, 2)
check(
  "the top row is whole in the first crop",
  realResult ? contains(realResult.operandRegions[0], boundsOf(topRow)) : false,
  true
)
check(
  "the bottom row and its plus sign are whole in the second",
  realResult ? contains(realResult.operandRegions[1], boundsOf(bottomRow)) : false,
  true
)

console.log("\n--- a fraction with nothing below is still not a column ---")
check("one row and a bar is not a column", detectColumnArithmetic([...row(20), rule(35, 70, 75)], CANVAS), null)

console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}\n`)
process.exit(failures === 0 ? 0 : 1)
