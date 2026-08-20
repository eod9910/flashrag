/**
 * Recognising column arithmetic from the shape of the strokes.
 *
 * Written vertically, 12 + 27 = 39 is three rows of digits with a rule drawn
 * across them. On paper that is addition; to a recogniser trained on inline
 * notation it is a stack of fraction bars, so the column reads back as 12/27/39
 * and evaluates to 0.0113... The student is then asked to vouch for a number
 * they never wrote.
 *
 * The geometry tells the two apart. A fraction has exactly one row above the bar
 * and one below it. Column arithmetic has at least two rows above - the operands
 * being combined - and the answer below. That count is the whole discriminator,
 * and it is why this works on the strokes rather than on the recognised text:
 * by the time it is text, the layout that distinguishes them is gone.
 */

export interface PointLike {
  x: number
  y: number
}

export interface StrokeLike {
  points: PointLike[]
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface ColumnArithmetic {
  /**
   * The row written below the rule, or null when the sum has not been finished.
   *
   * An unfinished column used to fall through to being read whole, which is how
   * 1½ over 1½ with a rule under it came back as one half divided by one half.
   */
  answerRegion: Rect | null
  /**
   * The operand rows above the rule, top to bottom, each spanning the full width
   * of the working.
   *
   * Full width on purpose: the operator is written out to the left of a row, so
   * a crop that reaches the left edge picks it up and the row reads as `+1½`
   * rather than `1½`. That is what lets the rows be joined back into an
   * expression without a separate classifier for the plus sign.
   */
  operandRegions: Rect[]
  /** Always at least two, or this is a fraction rather than a column. */
  rowsAbove: number
}

/** A rule is drawn far wider than it is tall. A digit never is. */
const MIN_RULE_ASPECT = 4

/** And it spans the column, unlike a minus sign or a decimal point. */
const MIN_RULE_WIDTH_SHARE = 0.45

/** Breathing room around the crop so glyph edges are not clipped. */
const ANSWER_PADDING = 12

/** The same for an operand row, kept smaller because rows sit close together. */
const ROW_PADDING = 8

const boundsOf = (points: PointLike[]): Rect | null => {
  if (points.length === 0) return null

  let left = points[0].x
  let right = points[0].x
  let top = points[0].y
  let bottom = points[0].y

  for (const point of points) {
    if (point.x < left) left = point.x
    if (point.x > right) right = point.x
    if (point.y < top) top = point.y
    if (point.y > bottom) bottom = point.y
  }

  return { x: left, y: top, width: right - left, height: bottom - top }
}

const merge = (first: Rect, second: Rect): Rect => {
  const left = Math.min(first.x, second.x)
  const top = Math.min(first.y, second.y)
  const right = Math.max(first.x + first.width, second.x + second.width)
  const bottom = Math.max(first.y + first.height, second.y + second.height)

  return { x: left, y: top, width: right - left, height: bottom - top }
}

const verticalOverlap = (first: Rect, second: Rect) =>
  Math.min(first.y + first.height, second.y + second.height) - Math.max(first.y, second.y)

/**
 * How much of a glyph must lie beside the open row to belong to it.
 *
 * Measured against the shorter of the two, so a small raised numerator is
 * judged on its own height rather than the tall digit it sits next to.
 */
const ROW_OVERLAP_SHARE = 0.4

/**
 * Groups glyphs into the rows they were written on, sweeping down the page.
 *
 * Both ways of getting this wrong have been seen on real handwriting, and they
 * pull in opposite directions. Sorting by centre height and comparing against
 * the row opened most recently split a single mixed number into three bands,
 * because `1½` is a full-height 1 with a numerator near the top and a
 * denominator near the bottom, and those interleave with the row below.
 * Merging on any overlap at all fused two rows into one, because the vertical
 * of a 4 hangs into the row beneath by a few pixels.
 *
 * Sorting by top edge fixes the interleaving; requiring a real share of overlap
 * rather than a single pixel keeps a descender from welding two rows together.
 * A numerator overlaps the digit beside it by most of its own height, while a
 * tail reaching into the next row overlaps by a sliver - so the two are far
 * apart, and the threshold between them is not delicate.
 */
const groupIntoRows = (glyphs: Rect[]): Rect[] => {
  const sorted = [...glyphs].sort((a, b) => a.y - b.y)
  const rows: Rect[] = []

  for (const glyph of sorted) {
    const open = rows[rows.length - 1]
    const shared = open ? verticalOverlap(open, glyph) : 0

    if (open && shared >= ROW_OVERLAP_SHARE * Math.min(open.height, glyph.height)) {
      rows[rows.length - 1] = merge(open, glyph)
    } else {
      rows.push({ ...glyph })
    }
  }

  return rows
}

/**
 * The region of the canvas holding the student's answer, if what they wrote is
 * column arithmetic rather than an inline expression. Null means read it whole.
 */
export const detectColumnArithmetic = (
  strokes: StrokeLike[],
  canvas: { width: number; height: number }
): ColumnArithmetic | null => {
  const bounds = strokes.map(stroke => boundsOf(stroke.points)).filter((box): box is Rect => box !== null)
  if (bounds.length < 3) return null

  const content = bounds.reduce(merge)
  if (content.width <= 0) return null

  const rules = bounds.filter(
    box =>
      box.width >= MIN_RULE_WIDTH_SHARE * content.width &&
      box.width >= MIN_RULE_ASPECT * Math.max(box.height, 1)
  )
  if (rules.length === 0) return null

  // Lowest rule first. A double underline drawn beneath the answer has nothing
  // below it and is skipped; the rule that separates working from answer wins.
  const candidates = [...rules].sort((a, b) => b.y - a.y)

  // One row above the rule is a fraction, and must be left alone.
  const analysed = candidates
    .map(rule => {
      const ruleTop = rule.y
      const glyphs = bounds.filter(box => box !== rule)

      return {
        ruleTop,
        ruleBottom: rule.y + rule.height,
        rowsAbove: groupIntoRows(glyphs.filter(box => box.y + box.height / 2 < ruleTop)),
        rowsBelow: groupIntoRows(glyphs.filter(box => box.y + box.height / 2 > rule.y + rule.height))
      }
    })
    .filter(entry => entry.rowsAbove.length >= 2)

  // A rule with an answer under it wins. Only when no rule has anything below
  // is the column taken as unfinished - otherwise an answer underlined twice
  // would select the underline, which has nothing beneath it, and the answer
  // would be read as part of the working.
  const chosen = analysed.find(entry => entry.rowsBelow.length > 0) || analysed[0]

  if (chosen) {
    const { ruleTop, ruleBottom, rowsAbove, rowsBelow } = chosen
    const answer = rowsBelow.length > 0 ? rowsBelow.reduce(merge) : null
    let answerRegion: Rect | null = null

    if (answer) {
      const x = Math.max(0, answer.x - ANSWER_PADDING)

      // The padding must not reach back over the rule. A student writing their
      // answer close under the line put the rule inside the crop, and a line
      // drawn across the top of two digits is an overline: 73 came back as
      // \bar{73}, which reads as the word "bar" followed by the number. Clamped
      // to the underside of the rule, and never below the digits themselves.
      const y = Math.max(0, Math.min(answer.y, Math.max(answer.y - ANSWER_PADDING, ruleBottom + 1)))

      answerRegion = {
        x,
        y,
        width: Math.min(canvas.width - x, answer.x + answer.width + ANSWER_PADDING - x),
        // Measured from the glyphs rather than from the crop's top edge, so
        // clamping the top above does not eat into the room below the digits.
        height: Math.min(canvas.height - y, answer.y + answer.height + ANSWER_PADDING - y)
      }
    }

    // Rows are divided at the midpoint of the gap between them, so two crops
    // that both pad towards each other cannot end up sharing a band - a digit
    // appearing in two rows at once would be read, and counted, twice. The last
    // row stops at the rule: a stray horizontal line in the picture is a bar.
    const boundaries = rowsAbove.map((row, index) =>
      index === 0 ? 0 : (rowsAbove[index - 1].y + rowsAbove[index - 1].height + row.y) / 2
    )
    boundaries.push(ruleTop)

    const left = Math.max(0, content.x - ROW_PADDING)
    const operandRegions = rowsAbove.map((row, index) => {
      // The row always fits inside its own crop; the boundary only limits how
      // far the padding may reach. Rows can genuinely overlap - the tail of a 4
      // hangs beside the raised numerator of the row below - and then no cut
      // separates them cleanly. Letting a sliver of the neighbour show is the
      // cheaper mistake: the model ignores a fragment at the edge, but a digit
      // with its tail sliced off is a different digit.
      const top = Math.min(row.y, Math.max(boundaries[index], row.y - ROW_PADDING, 0))
      const bottom = Math.max(
        row.y + row.height,
        Math.min(boundaries[index + 1], row.y + row.height + ROW_PADDING, canvas.height)
      )

      return {
        x: left,
        y: top,
        width: Math.min(canvas.width - left, content.x + content.width + ROW_PADDING - left),
        height: Math.max(0, bottom - top)
      }
    })

    return { rowsAbove: rowsAbove.length, answerRegion, operandRegions }
  }

  return null
}
