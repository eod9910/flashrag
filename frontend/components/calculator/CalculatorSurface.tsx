"use client"

import { useEffect, useRef, useState } from "react"
import { Card } from "@/components/ui/card"
import DrawingCanvas, { type DrawingCanvasHandle } from "@/components/calculator/DrawingCanvas"
import ResultDisplay from "@/components/calculator/ResultDisplay"
import { useToast } from "@/components/ui/use-toast"
import { apiUrl } from "@/lib/api-config"
import type { CalculationResult } from "@/lib/calculator-api"

type Stroke = {
  points: Array<{ x: number; y: number; pressure?: number }>
  color: string
  size: number
}

interface CalculatorSurfaceProps {
  canvasHeight?: number
  resetKey?: number
  showHelperText?: boolean
  /**
   * Take the parent's full height and keep the result to a narrow column beside
   * the canvas, rather than splitting the width evenly between the two.
   *
   * An even split spends half the window on an answer that is usually one line
   * long. On a scratchpad the writing surface is the point, so it gets the room.
   */
  fillHeight?: boolean
}

export function CalculatorSurface({
  canvasHeight,
  resetKey,
  showHelperText = true,
  fillHeight = false
}: CalculatorSurfaceProps) {
  const drawingCanvasRef = useRef<DrawingCanvasHandle>(null)
  const [calculationResult, setCalculationResult] = useState<CalculationResult | null>(null)
  const [currentStrokes, setCurrentStrokes] = useState<Stroke[]>([])
  const { toast } = useToast()

  useEffect(() => {
    drawingCanvasRef.current?.clear()
    setCalculationResult(null)
    setCurrentStrokes([])
  }, [resetKey])

  const handleCalculationResult = (result: CalculationResult | null, strokes?: Stroke[]) => {
    setCalculationResult(result)
    if (strokes) {
      setCurrentStrokes(strokes)
    }
  }

  const handleExpressionCorrected = async (original: string, corrected: string, newResult: unknown) => {
    try {
      const response = await fetch(apiUrl("/api/math/corrections"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          original,
          corrected,
          recognized: calculationResult?.recognized,
          rawRecognized: calculationResult?.recognized,
          interpretedExpression: calculationResult?.expression,
          strokes: currentStrokes,
          result: newResult,
          metadata: {
            source: "calculator-result-edit",
            trainingVersion: "math-recognition-v2",
            previousResult: calculationResult?.result,
            correctedAt: new Date().toISOString()
          }
        }),
      })

      const data = await response.json()

      if (data.success && data.saved) {
        toast({
          title: "Correction Saved",
          description: "Your correction has been recorded for training.",
        })
      }
    } catch (error) {
      console.error("Error saving correction:", error)
    }
  }

  const resultPanel = calculationResult ? (
    <ResultDisplay result={calculationResult} onExpressionCorrected={handleExpressionCorrected} />
  ) : (
    <Card className="flex h-full items-center justify-center p-6 text-muted-foreground">
      <div className="text-center text-sm">
        <p className="mb-2">Write something and press Calculate.</p>
        <p className="text-xs">Handles +, -, ×, ÷, powers and brackets.</p>
      </div>
    </Card>
  )

  if (fillHeight) {
    return (
      <div className="flex h-full min-h-0 gap-4">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <DrawingCanvas
            ref={drawingCanvasRef}
            onCalculationResult={handleCalculationResult}
            fillHeight
          />
        </div>

        <div className="w-64 shrink-0 overflow-y-auto xl:w-80">{resultPanel}</div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="flex flex-col space-y-4">
        <DrawingCanvas
          ref={drawingCanvasRef}
          onCalculationResult={handleCalculationResult}
          canvasHeight={canvasHeight}
        />

        {showHelperText && (
          <div className="text-sm text-gray-500">
            <p>Draw your mathematical expression and click Calculate.</p>
            <p>Uses Windows Ink for fast, free, local recognition.</p>
          </div>
        )}
      </div>

      <div>{resultPanel}</div>
    </div>
  )
}

export default CalculatorSurface
