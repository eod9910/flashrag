"use client"

import { useState, useEffect, useRef, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Trash, Check, HelpCircle } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"
import { DrawingCanvas, type DrawingCanvasHandle, type Stroke } from "@/components/calculator/DrawingCanvas"
import CalculatorSurface from "@/components/calculator/CalculatorSurface"
import { RecognitionConfirm } from "@/components/calculator/RecognitionConfirm"
import { checkAnswerEquivalence, type EquivalenceVerdict } from "@/lib/answer-equivalence"
import type { CalculationResult } from "@/lib/calculator-api"
import { apiUrl } from "@/lib/api-config"
import { formatNumberForDisplay, toSchoolMath } from "@/lib/math-display-format"

interface Exercise {
  problem: string
  difficulty: "easy" | "medium" | "hard"
  displayProblem?: string
  expectedAnswers?: string[]
  solution?: string
}

/**
 * A reading that would grade as incorrect, held back until the student says
 * whether it is really what they wrote. Grading is suspended while one of these
 * exists, so a misread never becomes a wrong answer on its own.
 */
interface PendingRead {
  expressionText: string
  answerText: string
  calculation: CalculationResult
  strokes?: Stroke[]
  checkId: number
}

type WorkspaceMode = "write" | "type" | "scratch"

const MODES: { id: WorkspaceMode; label: string }[] = [
  { id: "write", label: "Write" },
  { id: "type", label: "Type" },
  { id: "scratch", label: "Scratch" },
]

interface MathWorkspaceProps {
  exercise?: Exercise
  /**
   * Rendered in the left margin beneath the problem. The tutor belongs beside
   * the page rather than above it, so opening it never costs the page height.
   * Receives the Write/Type/Scratch switch to mount in its own title bar.
   */
  tutorPanel?: (modeSwitch: ReactNode) => ReactNode
  onWorkspaceChange?: (context: {
    currentExercise?: Exercise
    workings: string
    result: string
    feedback: string | null
    gradingStatus: "correct" | "incorrect" | null
    calculationStatus: string | null
  }) => void
}

export function MathWorkspace({ exercise, tutorPanel, onWorkspaceChange }: MathWorkspaceProps) {
  const drawingCanvasRef = useRef<DrawingCanvasHandle>(null)
  const activeCheckIdRef = useRef(0)
  const [currentExercise, setCurrentExercise] = useState<Exercise | undefined>(exercise)
  const [workings, setWorkings] = useState("")
  const [result, setResult] = useState("")
  const [scratchpadResetKey, setScratchpadResetKey] = useState(0)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [gradingStatus, setGradingStatus] = useState<"correct" | "incorrect" | null>(null)
  const [hasChecked, setHasChecked] = useState(false)
  const [showingSolution, setShowingSolution] = useState(false)
  const [calculationStatus, setCalculationStatus] = useState<string | null>(null)
  const [isGrading, setIsGrading] = useState(false)
  const [pendingRead, setPendingRead] = useState<PendingRead | null>(null)
  const [mode, setMode] = useState<WorkspaceMode>("write")
  const [showReadDetails, setShowReadDetails] = useState(false)
  
  // Update exercise when prop changes
  useEffect(() => {
    activeCheckIdRef.current += 1
    setScratchpadResetKey(value => value + 1)
    drawingCanvasRef.current?.clear()
    setCurrentExercise(exercise)
    setWorkings("")
    setResult("")
    setFeedback(null)
    setGradingStatus(null)
    setHasChecked(false)
    setShowingSolution(false)
    setCalculationStatus(null)
    setPendingRead(null)
  }, [exercise])
  
  // Notify parent of workspace changes
  useEffect(() => {
    if (onWorkspaceChange) {
      onWorkspaceChange({
        currentExercise,
        workings,
        result,
        feedback,
        gradingStatus,
        calculationStatus
      })
    }
  }, [currentExercise, workings, result, feedback, gradingStatus, calculationStatus, onWorkspaceChange])
  
  const handleChangeWorkings = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setWorkings(e.target.value)
  }
  
  const clearWorkspace = () => {
    setScratchpadResetKey(value => value + 1)
    drawingCanvasRef.current?.clear()
    setWorkings("")
    setResult("")
    setFeedback(null)
    setGradingStatus(null)
    setHasChecked(false)
    setShowingSolution(false)
    setCalculationStatus(null)
    setPendingRead(null)
  }

  const normalizeAnswer = (value: string) => value.toLowerCase().replace(/\s+/g, "")
  const numericAnswerPattern = /-?\d+(?:\.\d+)?/

  /** Whether there is anything to mark the student's answer against. */
  const hasAnswerKey = Boolean(currentExercise?.expectedAnswers?.length)

  /**
   * The single place an answer is judged, so the confirmation gate, the grader
   * and the typed-answer tab can never disagree about whether it was right.
   */
  const judgeAnswer = (answerText: string) =>
    checkAnswerEquivalence(
      answerText,
      currentExercise?.expectedAnswers || [],
      currentExercise?.displayProblem || currentExercise?.problem
    )

  const stripKnownProblemExpression = (expressionText: string) => {
    const problemExpression = getActiveProblemExpression()
    if (!problemExpression) return expressionText

    return expressionText
      .replace(new RegExp(problemExpression.raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "")
      .replace(new RegExp(problemExpression.display.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "")
  }

  const getActiveProblemExpression = () => {
    const problemText = toSchoolMath(currentExercise?.displayProblem || currentExercise?.problem || "")
    const sqrtMatch = problemText.match(/\u221a\s*(\d+)/) || problemText.match(/sqrt\((\d+)\)/i)

    if (sqrtMatch) {
      return {
        display: `\u221a${sqrtMatch[1]}`,
        raw: `sqrt(${sqrtMatch[1]})`
      }
    }

    return null
  }

  const extractWrittenAnswer = (expressionText: string) => {
    const schoolExpression = toSchoolMath(expressionText)
    const problemExpression = getActiveProblemExpression()

    const equalsAnswers = Array.from(schoolExpression.matchAll(/=+\s*(-?\d+(?:\.\d+)?)/g))
    const lastEqualsAnswer = equalsAnswers.at(-1)
    if (lastEqualsAnswer) return lastEqualsAnswer[1]

    if (problemExpression) {
      const remainder = stripKnownProblemExpression(schoolExpression)
        .replace(/^[=\-+\u2212\u2013\u2014]+\s*/, "")
        .trim()
      const remainderAnswer = remainder.match(numericAnswerPattern)
      if (remainderAnswer) return remainderAnswer[0]
    }

    const wholeExpression = schoolExpression.match(new RegExp(`^\\s*(${numericAnswerPattern.source})\\s*$`))
    return wholeExpression?.[1] || null
  }

  const likelyAnswerConcatenation = (expressionText: string, answerText: string) => {
    const problemExpression = getActiveProblemExpression()
    if (!problemExpression || !answerText) return false

    const rawSchoolExpression = toSchoolMath(expressionText).replace(/\s+/g, "")
    const combinedDisplay = `${problemExpression.display}${answerText}`.replace(/\s+/g, "")
    const combinedRaw = `${problemExpression.raw}${answerText}`.replace(/\s+/g, "")

    return rawSchoolExpression === combinedDisplay || normalizeAnswer(expressionText) === normalizeAnswer(combinedRaw)
  }

  const expectedAnswerWasWritten = (expressionText: string) => {
    if (!currentExercise?.expectedAnswers?.length) return false
    const writtenAnswer = extractWrittenAnswer(expressionText)
    if (writtenAnswer) {
      return currentExercise.expectedAnswers.some(answer => normalizeAnswer(writtenAnswer) === normalizeAnswer(answer))
    }
    const normalizedExpression = normalizeAnswer(stripKnownProblemExpression(toSchoolMath(expressionText)))
    return currentExercise.expectedAnswers.some(answer =>
      normalizedExpression === normalizeAnswer(answer) ||
      normalizedExpression.includes(`=${normalizeAnswer(answer)}`) ||
      normalizedExpression.includes(`-${normalizeAnswer(answer)}`)
    )
  }

  const interpretGuidedResult = (expressionText: string, resultText: string) => {
    const standardExpression = toSchoolMath(expressionText)
    const expectedAnswer = currentExercise?.expectedAnswers?.[0]
    const problemExpression = getActiveProblemExpression()
    const writtenAnswer = extractWrittenAnswer(expressionText)

    if (writtenAnswer) {
      return {
        displayExpression: problemExpression ? `${problemExpression.display} = ${writtenAnswer}` : writtenAnswer,
        displayResult: writtenAnswer
      }
    }

    if (!expectedAnswer) {
      return {
        displayExpression: standardExpression,
        displayResult: toSchoolMath(resultText)
      }
    }

    if (problemExpression && expectedAnswerWasWritten(expressionText)) {
      return {
        displayExpression: `${problemExpression.display} = ${expectedAnswer}`,
        displayResult: expectedAnswer
      }
    }

    return {
      displayExpression: standardExpression,
      displayResult: toSchoolMath(resultText)
    }
  }

  const gradeWithAI = async (
    expressionText: string,
    resultText: string,
    calculation: CalculationResult,
    checkId: number,
    verdict: EquivalenceVerdict
  ) => {
    if (!currentExercise?.expectedAnswers?.length) {
      // Nothing to mark against, so say so in the student's terms. The previous
      // wording asked them to "add an answer target", which is an instruction
      // to whoever authors exercises, not to the person holding the pen.
      // The canvas is deliberately left alone here: nothing was graded, so the
      // attempt is not finished and wiping their work would lose it.
      setFeedback(
        `No problem is loaded, so there is nothing to mark this against. I read your answer as ${
          toSchoolMath(resultText) || "(nothing readable)"
        }. Ask for a practice problem and I can check it.`
      )
      return
    }

    // An answer we never managed to read is not a wrong answer. When the
    // recognizer returns something the evaluator cannot parse the interpreted
    // answer comes back empty, and grading that against the key marks the
    // student wrong for the tool's failure. A read like "5 2" for a written 52
    // ended up here: the digits were right, the gap made it unevaluable, and
    // the student was told they were incorrect.
    if (!toSchoolMath(resultText).trim()) {
      setGradingStatus(null)
      setFeedback(
        `I could not read a clear answer from that, so I have not marked it. What I saw was "${
          toSchoolMath(expressionText) || "(nothing readable)"
        }". Try writing the final answer on its own, a little larger, and press Check again.`
      )
      return
    }

    // Decided once, upstream, so the narration cannot disagree with the verdict.
    const resultMatchesExpected = verdict.equivalent
    const expectedAnswerAppearsInRecognizedWork = expectedAnswerWasWritten(expressionText)
    const expectedAnswer = currentExercise.expectedAnswers[0]
    const localGrade = resultMatchesExpected ? "correct" : "incorrect"
    const recognitionLikelyCombinedAnswerWithProblem = likelyAnswerConcatenation(expressionText, resultText)

    setIsGrading(true)
    setGradingStatus(localGrade)
    setFeedback(
      resultMatchesExpected
        ? verdict.basis === "exact"
          ? "Correct. Your interpreted answer matches the expected answer."
          : `Correct. ${toSchoolMath(resultText)} is an equivalent form of ${toSchoolMath(verdict.matched || expectedAnswer)}.`
        : `Not quite. Your interpreted answer is ${toSchoolMath(resultText)}, but the expected answer is ${toSchoolMath(expectedAnswer)}.`
    )

    const gradingPacket = {
      problem: currentExercise.displayProblem || currentExercise.problem,
      parsedExpression: recognitionLikelyCombinedAnswerWithProblem
        ? `${getActiveProblemExpression()?.display || toSchoolMath(expressionText)} = ${toSchoolMath(resultText)}`
        : toSchoolMath(expressionText),
      rawRecognizerExpression: expressionText,
      studentAnswer: resultText,
      correctAnswer: expectedAnswer,
      acceptedCorrectAnswers: currentExercise.expectedAnswers,
      expectedAnswer,
      localGrade,
      localJudgment: localGrade === "correct" ? "Correct" : "Incorrect",
      calculatedResult: resultText,
      resultMatchesExpected,
      answerAcceptedAs: verdict.basis,
      answerWrittenInEquivalentForm: resultMatchesExpected && verdict.basis !== "exact",
      expectedAnswerAppearsInRecognizedWork,
      recognitionLikelyCombinedAnswerWithProblem,
      likelyRecognitionOrNotationIssue: recognitionLikelyCombinedAnswerWithProblem || (!resultMatchesExpected && expectedAnswerAppearsInRecognizedWork),
      symbolicMessage: calculation.message,
      missingVariables: calculation.missingVariables,
      studentAction: "pressed Check after writing on the canvas"
    }

    try {
      const response = await fetch(apiUrl("/api/chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          queryType: "standard_chat",
          messages: [
            {
              role: "system",
              content:
                "You are the FlashRAG math grader. The student has already written work on the canvas and pressed Check. The grading packet includes parsedExpression, studentAnswer, correctAnswer, and localGrade. Treat localGrade as the source of truth. If answerWrittenInEquivalentForm is true, the student wrote the right value in a different but valid form, so credit it without quibbling about the notation. Use parsedExpression to understand the student's written process, but do not blame the student for rawRecognizerExpression artifacts. If recognitionLikelyCombinedAnswerWithProblem is true, the recognizer probably glued the final answer onto the problem; do not call that a student process mistake. If localGrade is correct, say Correct in one short sentence. If localGrade is incorrect, say Incorrect and briefly explain the specific difference between the student answer and correct answer. If likelyRecognitionOrNotationIssue is true, mention that the recognizer may have misread the notation only if it helps. Do not solve a new problem."
            },
            {
              role: "user",
              content: `Grade this handwritten math attempt:\n${JSON.stringify(gradingPacket, null, 2)}`
            }
          ]
        })
      })

      const data = await response.json()

      if (!data.success || !data.message?.content) {
        throw new Error(data.error || "AI grading failed")
      }

      if (activeCheckIdRef.current === checkId) {
        setFeedback(data.message.content)
      }
    } catch (error) {
      console.error("AI grading failed:", error)

      if (activeCheckIdRef.current !== checkId) return

      if (resultMatchesExpected) {
        setFeedback("Correct. Your written work gives the expected answer.")
      } else if (expectedAnswerWasWritten(expressionText)) {
        setFeedback(
          `The expected answer appears in your work, but the recognizer evaluated it as ${resultText}. This is likely a recognition or notation issue. If you meant equals, rewrite the equals sign more clearly or write just ${currentExercise.expectedAnswers[0]}.`
        )
      } else {
        setFeedback("Not quite. The recognized work does not match the expected answer yet.")
      }
    } finally {
      setIsGrading(false)
      // A graded attempt is finished, so the next one starts on a clean page.
      // Left alone, the previous working stayed on the canvas while the verdict
      // panel pushed it below the fold, so the student came back to the top row
      // of an old answer and no obvious way to tell it apart from a new one.
      // What was written and what was expected both remain in the panel above.
      drawingCanvasRef.current?.clear()
    }
  }
  
  const checkAnswer = async () => {
    if (!workings || !result) {
      setFeedback("Please show your work and provide an answer.")
      return
    }

    if (currentExercise?.expectedAnswers?.length) {
      // Same judge as the drawing tab, so the two tabs cannot mark the same
      // answer differently.
      setIsGrading(true)
      const verdict = await judgeAnswer(result)
      setIsGrading(false)

      if (verdict.equivalent) {
        setFeedback(
          verdict.basis === "exact"
            ? "Correct. Your final answer matches the target answer."
            : `Correct. ${toSchoolMath(result)} is an equivalent form of ${toSchoolMath(verdict.matched || currentExercise.expectedAnswers[0])}.`
        )
        setGradingStatus("correct")
      } else {
        setFeedback("Not quite. Check your steps and try again before looking at the solution.")
        setGradingStatus("incorrect")
      }
      return
    }
    
    if (currentExercise?.problem.includes("3x + 7 = 22")) {
      // For the first sample exercise
      if (result.includes("5") || result.includes("x = 5")) {
        setFeedback("Correct! x = 5 is the right answer. Good job showing your steps.")
      } else {
        setFeedback("That's not quite right. Remember to isolate x by subtracting 7 from both sides, then dividing by 3.")
      }
    } else if (currentExercise?.problem.includes("2x² - 5x - 3 = 0")) {
      // For the second sample exercise
      if (result.includes("3") && result.includes("-0.5") || result.includes("x = 3") && result.includes("x = -0.5")) {
        setFeedback("Correct! x = 3 and x = -0.5 are the solutions. Well done!")
      } else {
        setFeedback("That's not quite right. Try using the quadratic formula: x = (-b ± √(b² - 4ac))/2a")
      }
    } else {
      // Generic feedback
      setFeedback("Thanks for submitting your solution. This problem does not have a stored answer yet.")
    }
  }

  const handleCalculationResult = async (calculation: CalculationResult | null, strokes?: Stroke[]) => {
    const checkId = activeCheckIdRef.current + 1
    activeCheckIdRef.current = checkId
    setHasChecked(true)
    setPendingRead(null)

    if (!calculation) {
      setWorkings("")
      setResult("")
      setGradingStatus(null)
      setFeedback("I could not read that yet. Try writing the final answer a little larger and press Check again.")
      setCalculationStatus("Unable to interpret handwriting.")
      return
    }

    const rawExpressionText = calculation.expression || ""
    const rawResultText =
      typeof calculation.result === "number"
        ? formatNumberForDisplay(calculation.result)
        : calculation.resultLatex || String(calculation.result ?? "")
    const { displayExpression, displayResult } = interpretGuidedResult(rawExpressionText, rawResultText)

    setWorkings(displayExpression)
    setResult(displayResult)
    setShowingSolution(false)

    const recognizerRead = toSchoolMath(rawExpressionText) || "(unknown)"

    if (!currentExercise?.expectedAnswers?.length) {
      setCalculationStatus(`Recognizer read: ${recognizerRead}.`)
      void gradeWithAI(rawExpressionText, displayResult, calculation, checkId, { equivalent: false, basis: "none" })
      return
    }

    // Exhaust every way the answer might be right before troubling the student.
    setIsGrading(true)
    const verdict = await judgeAnswer(displayResult)
    if (activeCheckIdRef.current !== checkId) return

    // A reading that is about to be marked wrong has to be vouched for first.
    // Recognition is not accurate enough to fail a student unaided, and this is
    // exactly the case where a misread costs them something. A reading that
    // matches the expected answer goes straight through: the student has no
    // reason to dispute it, and a misread that lands on the right answer anyway
    // is both rare and harmless.
    if (!verdict.equivalent) {
      setIsGrading(false)
      setGradingStatus(null)
      setFeedback(null)
      setCalculationStatus(
        `Recognizer read: ${recognizerRead}. Waiting for the student to confirm this reading before grading.`
      )
      setPendingRead({
        expressionText: rawExpressionText,
        answerText: displayResult,
        calculation,
        strokes,
        checkId
      })
      return
    }

    setCalculationStatus(
      `Recognizer read: ${recognizerRead}. Interpreted answer: ${toSchoolMath(displayResult) || "(no result)"}.`
    )
    // Nobody is asked to confirm a reading that matches the answer key, but the
    // key vouching for it is evidence in its own right, and this is the path a
    // student on form takes every time. Left unsaved, the recognizer would only
    // ever be trained on the handwriting it already struggles with.
    //
    // The label is the interpreted expression, not the recognizer's raw output.
    // Repair sits between the two: a raw read of "S2" becomes 52, evaluates to
    // the expected answer and is marked correct. Only the repaired form was
    // vouched for by the key, and labelling those strokes "S2" would teach the
    // recognizer the very misread the repair layer exists to undo.
    void saveRecognitionSample(
      { expressionText: rawExpressionText, calculation, strokes },
      rawExpressionText || calculation.recognized || "",
      "agreed-with-key",
      calculation.result
    )
    void gradeWithAI(rawExpressionText, displayResult, calculation, checkId, verdict)
  }

  const evaluateExpressionText = async (expressionText: string) => {
    try {
      const response = await fetch(apiUrl("/api/math/evaluate"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expression: expressionText })
      })
      const data = await response.json()
      return data?.success ? data : null
    } catch (error) {
      console.error("Failed to evaluate corrected expression:", error)
      return null
    }
  }

  /**
   * Feeds a verified reading back as training data. The endpoint derives symbol,
   * structure and segmentation lessons from the stroke data, so every sample
   * makes the recognizer slightly better at this handwriting.
   *
   * Every reading a human has vouched for belongs here, not just the rejected
   * ones. A confirmed reading is a stroke sequence with a label known to be
   * right, which is what a recognizer is trained on; only saving corrections
   * threw away every sample the recognizer handled correctly, and handwriting
   * cannot be recovered after the canvas is cleared. `labelSource` records how
   * far each label can be trusted so a training run can weight them.
   */
  const saveRecognitionSample = async (
    read: Pick<PendingRead, "expressionText" | "calculation" | "strokes">,
    label: string,
    labelSource: "student-corrected" | "student-confirmed" | "agreed-with-key",
    evaluatedResult: unknown
  ) => {
    const original = read.calculation.recognized || read.expressionText
    if (!original || !label.trim() || !read.strokes?.length) return

    // A student who retypes the reading unchanged has confirmed it, whatever
    // button they pressed to get here.
    const unchanged = normalizeAnswer(original) === normalizeAnswer(label)
    const source = labelSource === "student-corrected" && unchanged ? "student-confirmed" : labelSource

    try {
      await fetch(apiUrl("/api/math/corrections"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          original,
          corrected: label,
          labelSource: source,
          strokes: read.strokes,
          result: evaluatedResult,
          rawRecognized: read.calculation.recognized,
          interpretedExpression: read.expressionText,
          metadata: {
            source: "guided-math-confirmation",
            problem: currentExercise?.displayProblem || currentExercise?.problem
          }
        })
      })
    } catch (error) {
      console.error("Failed to save recognition sample:", error)
    }
  }

  /**
   * The student stands by the reading. It already failed every equivalence check
   * on the way to the gate, so it is graded as incorrect without re-asking.
   */
  const confirmPendingRead = () => {
    if (!pendingRead) return
    const confirmed = pendingRead
    setPendingRead(null)
    void saveRecognitionSample(
      confirmed,
      confirmed.calculation.recognized || confirmed.expressionText,
      "student-confirmed",
      confirmed.calculation.result
    )
    void gradeWithAI(confirmed.expressionText, confirmed.answerText, confirmed.calculation, confirmed.checkId, {
      equivalent: false,
      basis: "none"
    })
  }

  const redrawPendingRead = () => {
    setPendingRead(null)
    drawingCanvasRef.current?.clear()
    setWorkings("")
    setResult("")
    setHasChecked(false)
    setFeedback(null)
    setCalculationStatus(null)
  }

  /**
   * The student has told us the reading was wrong. Their version is now the
   * authority, so it is graded directly rather than gated again.
   */
  const correctPendingRead = async (correctedText: string) => {
    if (!pendingRead) return
    const superseded = pendingRead
    setPendingRead(null)
    setIsGrading(true)

    const evaluated = await evaluateExpressionText(correctedText)
    const evaluatedResultText =
      evaluated && evaluated.result !== undefined && evaluated.result !== null
        ? String(evaluated.result)
        : ""

    void saveRecognitionSample(superseded, correctedText, "student-corrected", evaluated?.result)

    const { displayExpression, displayResult } = interpretGuidedResult(correctedText, evaluatedResultText)
    // A correction that will not evaluate is still an answer - compare the text
    // itself, the way the typed-answer tab does.
    const answerText = displayResult || toSchoolMath(correctedText)

    setWorkings(displayExpression || toSchoolMath(correctedText))
    setResult(answerText)
    setCalculationStatus(
      `Student corrected the reading to: ${toSchoolMath(correctedText)}. Interpreted answer: ${answerText || "(no result)"}.`
    )

    // Their own answer still gets the full equivalence check - they may have
    // written the right value in a form the answer key did not anticipate.
    const verdict = await judgeAnswer(answerText)

    await gradeWithAI(
      correctedText,
      answerText,
      { ...superseded.calculation, expression: correctedText, recognized: correctedText },
      superseded.checkId,
      verdict
    )
  }

  const showSolution = () => {
    // In a real app, this would fetch a solution from the API
    // For demo purposes, we'll just provide sample solutions
    
    if (currentExercise?.solution) {
      setWorkings(currentExercise.solution)
      setResult(currentExercise.expectedAnswers?.[0] || "")
    } else if (currentExercise?.problem.includes("3x + 7 = 22")) {
      setWorkings("3x + 7 = 22\n3x = 22 - 7\n3x = 15\nx = 15/3\nx = 5")
      setResult("x = 5")
    } else if (currentExercise?.problem.includes("2x² - 5x - 3 = 0")) {
      setWorkings("2x² - 5x - 3 = 0\nUsing the quadratic formula: x = (-b ± √(b² - 4ac))/2a\na = 2, b = -5, c = -3\nx = (5 ± √(25 + 24))/4\nx = (5 ± √49)/4\nx = (5 ± 7)/4\nx₁ = (5 + 7)/4 = 12/4 = 3\nx₂ = (5 - 7)/4 = -2/4 = -0.5")
      setResult("x = 3 or x = -0.5")
    } else if (currentExercise?.problem.includes("Find the derivative")) {
      setWorkings("f(x) = 3x⁴ - 2x² + 5x - 7\nf'(x) = 3·4x³ - 2·2x + 5\nf'(x) = 12x³ - 4x + 5")
      setResult("f'(x) = 12x³ - 4x + 5")
    } else {
      setWorkings("Example solution steps would be shown here.")
      setResult("Example answer would be shown here.")
    }
    
    setShowingSolution(true)
    setFeedback(null)
  }
  
  const modeSwitch = (
    <div className="flex items-center gap-0.5 rounded-md border bg-background p-0.5">
      {MODES.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          onClick={() => setMode(id)}
          className={`rounded px-2 py-0.5 text-xs font-medium transition-colors ${
            mode === id
              ? "bg-muted text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )

  // The scratchpad is somewhere to work a thing out, not somewhere to be
  // marked. The tutor, the problem and the verdict all belong to checking an
  // answer, so none of them appear here - and all three were taking width from
  // the only thing this surface is for.
  if (mode === "scratch") {
    return (
      <div className="flex h-full min-h-0 flex-col gap-3">
        <div className="flex shrink-0 items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Scratchpad
            </div>
            <div className="text-sm text-muted-foreground">
              Work it out here. Nothing on this page is marked or kept.
            </div>
          </div>
          {/* The only way back to the marked surfaces, since the tutor's title
              bar that usually carries this switch is not rendered here. */}
          {modeSwitch}
        </div>

        <div className="min-h-0 flex-1">
          <CalculatorSurface fillHeight resetKey={scratchpadResetKey} showHelperText={false} />
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 gap-4">
      {/* A portrait page on a landscape screen leaves a column of dead space on
          either side. The problem, the tools and the verdict live in those
          margins rather than above the paper, where every one of them shortened
          the page each time it appeared. */}
      <aside className="hidden w-60 shrink-0 flex-col gap-4 md:flex lg:w-72">
        <div className="shrink-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Problem
          </div>
          {currentExercise ? (
            <>
              <div className="mt-1 text-lg font-medium leading-snug">
                {toSchoolMath(currentExercise.displayProblem || currentExercise.problem)}
              </div>
              <div className="mt-2 inline-block rounded-full bg-muted/60 px-2 py-0.5 text-xs text-muted-foreground">
                {currentExercise.difficulty.charAt(0).toUpperCase() + currentExercise.difficulty.slice(1)}
              </div>
            </>
          ) : (
            <div className="mt-1 text-sm text-muted-foreground">
              No problem loaded yet. Ask the tutor below for one.
            </div>
          )}
        </div>

        <div className="flex shrink-0 gap-2">
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={clearWorkspace}>
            <Trash className="h-3.5 w-3.5 mr-1" />
            Clear
          </Button>
          {currentExercise && (
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={showSolution}>
              <HelpCircle className="h-3.5 w-3.5 mr-1" />
              Solution
            </Button>
          )}
        </div>

        {/* The surface switch rides in the tutor's title bar rather than taking
            a row of its own: it is a small control and the margin's height is
            better spent on the conversation. */}
        {tutorPanel && <div className="min-h-0 flex-1">{tutorPanel(modeSwitch)}</div>}
      </aside>
      
      {/* The page. Held in the proportions of a sheet of paper and given the
          full height of the window, so its size is fixed and nothing that
          happens around it can shorten it. */}
      <main className="flex min-h-0 min-w-0 flex-1 justify-center">
        {mode === "type" && (
          <div className="flex h-full w-full max-w-2xl flex-col gap-3 rounded-lg border bg-background p-4">
            <Textarea
              placeholder="Show your work here..."
              className="w-full flex-1 resize-none font-mono"
              value={workings}
              onChange={handleChangeWorkings}
            />
            <div className="flex shrink-0 gap-2">
              <Textarea
                placeholder="Your answer..."
                className="flex-grow font-mono"
                value={result}
                onChange={(e) => setResult(e.target.value)}
              />
              <Button onClick={() => void checkAnswer()} disabled={isGrading}>
                <Check className="h-4 w-4 mr-2" />
                {isGrading ? "Checking..." : "Check"}
              </Button>
            </div>
            {showingSolution && (
              <div className="shrink-0 rounded-md bg-blue-100 p-2 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                This is an example solution. In a real application, more detailed step-by-step guidance would be provided.
              </div>
            )}
          </div>
        )}

        {mode === "write" && (
          <div className="relative h-full w-full">
            <DrawingCanvas
              ref={drawingCanvasRef}
              onCalculationResult={(calculation, strokes) => void handleCalculationResult(calculation, strokes)}
              variant="sheet"
              actionLabel={isGrading ? "Checking..." : "Check"}
            />
          </div>
        )}
      </main>

      {/* Right margin: everything the app has to say about the answer, and
          nothing that can move the page. */}
      <aside className="hidden w-60 shrink-0 flex-col gap-3 overflow-y-auto md:flex lg:w-72">
        {/* Asked here rather than over the page. It is a question about the
            answer, so it belongs with the rest of the answer; floating it over
            the paper buried the working the student needs to look at to answer
            it. The verdict below stays hidden while this is open, because it
            names the expected answer and seeing it would turn confirmation into
            a guess at the answer key. */}
        {pendingRead && (
          <div className="shrink-0">
            <RecognitionConfirm
              // The recognizer's own reading, not what it evaluated to.
              // The question is whether this is what the student wrote,
              // and an evaluated value answers a different question: a
              // column read as 12/27/39 was shown back as 0.0113, which
              // nobody could recognise as their own handwriting.
              read={
                pendingRead.calculation.recognized ||
                pendingRead.expressionText ||
                pendingRead.answerText
              }
              interpretedAs={pendingRead.answerText}
              alternatives={pendingRead.calculation.alternatives}
              isBusy={isGrading}
              onConfirm={confirmPendingRead}
              onCorrect={text => void correctPendingRead(text)}
              onRedraw={redrawPendingRead}
            />
          </div>
        )}

        {/* Hidden while a reading is awaiting confirmation: this shows the
            expected answer, and seeing it would turn confirmation into a guess
            at the answer key rather than a report of what was written. */}
        {(hasChecked || gradingStatus || result) && !pendingRead && (
          <div className="shrink-0 space-y-3">
            {/* Without an answer key nothing can be judged, so no verdict is
                offered and the expected-answer line is dropped rather than
                shown empty. Reporting "Needs Retry" against a dash reads as a
                fail for an answer nobody checked. */}
            <div className={`rounded-md border px-3 py-2 text-sm font-semibold ${
              !hasAnswerKey
                ? "bg-background text-muted-foreground"
                : gradingStatus === "correct"
                  ? "border-green-500/40 bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300"
                  : gradingStatus === "incorrect"
                    ? "border-red-500/40 bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                    : "bg-background text-muted-foreground"
            }`}>
              {!hasAnswerKey
                ? "Not graded"
                : gradingStatus === "correct"
                  ? "Correct"
                  : gradingStatus === "incorrect"
                    ? "Incorrect"
                    : "Needs Retry"}
            </div>

            <div className="space-y-1 text-sm">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground">{hasAnswerKey ? "You" : "I read"}</span>
                <span className="font-mono">{result ? toSchoolMath(result) : "-"}</span>
              </div>
              {hasAnswerKey && (
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-muted-foreground">Key</span>
                  <span className="font-mono">
                    {hasChecked && currentExercise?.expectedAnswers?.[0]
                      ? toSchoolMath(currentExercise.expectedAnswers[0])
                      : "-"}
                  </span>
                </div>
              )}
            </div>

            {feedback && <div className="text-sm text-muted-foreground">{feedback}</div>}
          </div>
        )}
        {!hasChecked && !result && (
          <div className="shrink-0 text-sm text-muted-foreground">
            Write your work on the page and press <span className="font-semibold">Check</span>.
            The app reads what you wrote and marks it against the problem.
          </div>
        )}

        {/* What the recognizer made of the writing. This is a diagnostic, not a
            result: it repeats the verdict above in the app's own terms and is
            only worth reading when a mark looks wrong, so it stays folded away
            rather than occupying the margin permanently. */}
        {(workings || result) && (
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setShowReadDetails(value => !value)}
              className="text-xs text-muted-foreground underline-offset-2 hover:underline"
            >
              {showReadDetails ? "Hide how it was read" : "How was this read?"}
            </button>

            {showReadDetails && (
              <div className="mt-2 space-y-2">
                <div>
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    Parsed expression
                  </div>
                  <div className="mt-1 rounded-md border bg-background p-2 font-mono text-xs break-words">
                    {workings || "-"}
                  </div>
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    Interpreted answer
                  </div>
                  <div className="mt-1 rounded-md border bg-background p-2 font-mono text-xs break-words">
                    {result || "-"}
                  </div>
                </div>
                {calculationStatus && (
                  <div className="text-xs text-muted-foreground">{calculationStatus}</div>
                )}
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  )
} 
