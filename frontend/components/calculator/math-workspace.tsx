"use client"

import { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Save, Play, Trash, Check, Edit, HelpCircle } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { DrawingCanvas } from "@/components/calculator/DrawingCanvas"
import type { CalculationResult } from "@/lib/calculator-api"

interface Exercise {
  problem: string
  difficulty: "easy" | "medium" | "hard"
}

interface MathWorkspaceProps {
  exercise?: Exercise
  onWorkspaceChange?: (context: {
    currentExercise?: Exercise
    workings: string
    result: string
    feedback: string | null
    calculationStatus: string | null
  }) => void
}

export function MathWorkspace({ exercise, onWorkspaceChange }: MathWorkspaceProps) {
  const [currentExercise, setCurrentExercise] = useState<Exercise | undefined>(exercise)
  const [workings, setWorkings] = useState("")
  const [result, setResult] = useState("")
  const [feedback, setFeedback] = useState<string | null>(null)
  const [showingSolution, setShowingSolution] = useState(false)
  const [calculationStatus, setCalculationStatus] = useState<string | null>(null)
  
  // Update exercise when prop changes
  useEffect(() => {
    setCurrentExercise(exercise)
  }, [exercise])
  
  // Notify parent of workspace changes
  useEffect(() => {
    if (onWorkspaceChange) {
      onWorkspaceChange({
        currentExercise,
        workings,
        result,
        feedback,
        calculationStatus
      })
    }
  }, [currentExercise, workings, result, feedback, calculationStatus, onWorkspaceChange])
  
  const handleChangeWorkings = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setWorkings(e.target.value)
  }
  
  const clearWorkspace = () => {
    setWorkings("")
    setResult("")
    setFeedback(null)
    setShowingSolution(false)
    setCalculationStatus(null)
  }
  
  const checkAnswer = () => {
    // In a real app, this would send the workings and result to an API to check
    // For demo purposes, we'll just simulate some feedback
    
    if (!workings || !result) {
      setFeedback("Please show your work and provide an answer.")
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
      setFeedback("Thanks for submitting your solution. In a real app, this would be checked against the correct answer.")
    }
  }

  const handleCalculationResult = (calculation: CalculationResult | null) => {
    if (!calculation) {
      setCalculationStatus("Unable to interpret handwriting. Try writing more clearly or using text mode.")
      return
    }

    const expressionText = calculation.expression || ""
    const resultText =
      typeof calculation.result === "number"
        ? calculation.result.toString()
        : calculation.resultLatex || String(calculation.result ?? "")

    setWorkings(expressionText)
    setResult(resultText)
    setFeedback("Handwritten expression recognized and solved automatically.")
    setCalculationStatus(
      `Parsed expression: ${expressionText || "(unknown)"}. Result: ${resultText || "(no result)"}.`
    )
    setShowingSolution(false)
  }
  
  const showSolution = () => {
    // In a real app, this would fetch a solution from the API
    // For demo purposes, we'll just provide sample solutions
    
    if (currentExercise?.problem.includes("3x + 7 = 22")) {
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
  
  return (
    <Card className="flex flex-col border rounded-md overflow-hidden h-full">
      <div className="bg-muted/50 p-2 text-sm border-b flex justify-between items-center">
        <span className="font-medium">Math Workspace</span>
        <div className="flex gap-2">
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-7 px-2 text-xs"
            onClick={clearWorkspace}
          >
            <Trash className="h-3.5 w-3.5 mr-1" />
            Clear
          </Button>
          {currentExercise && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-7 px-2 text-xs"
              onClick={showSolution}
            >
              <HelpCircle className="h-3.5 w-3.5 mr-1" />
              Solution
            </Button>
          )}
        </div>
      </div>
      
      <div className="flex flex-col flex-grow">
        {currentExercise && (
          <div className="p-3 bg-muted/20 border-b">
            <div className="flex justify-between items-center mb-1">
              <div className="font-medium">Problem</div>
              <div className="text-xs text-muted-foreground px-2 py-0.5 bg-muted/50 rounded-full">
                {currentExercise.difficulty.charAt(0).toUpperCase() + currentExercise.difficulty.slice(1)}
              </div>
            </div>
            <div>{currentExercise.problem}</div>
          </div>
        )}
        
        <Tabs defaultValue="text" className="flex-grow flex flex-col">
          <div className="border-b px-3 pt-2">
            <TabsList>
              <TabsTrigger value="text">Text</TabsTrigger>
              <TabsTrigger value="drawing">Drawing</TabsTrigger>
            </TabsList>
          </div>
          
          <TabsContent value="text" className="flex-grow flex flex-col p-0 m-0">
            <div className="p-3 flex-grow overflow-auto">
              <Textarea
                placeholder="Show your work here..."
                className="w-full h-full min-h-[200px] resize-none font-mono"
                value={workings}
                onChange={handleChangeWorkings}
              />
            </div>
            
            <div className="border-t p-3">
              <div className="flex flex-col gap-2">
                <div className="font-medium text-sm">Result</div>
                <div className="flex gap-2">
                  <Textarea
                    placeholder="Your answer..."
                    className="flex-grow font-mono"
                    value={result}
                    onChange={(e) => setResult(e.target.value)}
                  />
                  <Button onClick={checkAnswer}>
                    <Check className="h-4 w-4 mr-2" />
                    Check
                  </Button>
                </div>
                
                {feedback && (
                  <div className={`mt-2 p-2 rounded-md ${feedback.includes("Correct") ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"}`}>
                    {feedback}
                  </div>
                )}
                
                {showingSolution && (
                  <div className="mt-2 p-2 rounded-md bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    This is an example solution. In a real application, more detailed step-by-step guidance would be provided.
                  </div>
                )}
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="drawing" className="flex-grow p-0 m-0">
            <div className="flex-grow h-full flex flex-col">
              <div className="flex-grow">
                <DrawingCanvas onCalculationResult={handleCalculationResult} />
              </div>
              <div className="border-t p-3">
                <div className="flex justify-end">
                  <Button variant="outline" className="mr-2">
                    <Trash className="h-4 w-4 mr-2" />
                    Clear
                  </Button>
                  <Button>
                    <Save className="h-4 w-4 mr-2" />
                    Save
                  </Button>
                </div>
                <div className="mt-4 border rounded-md bg-muted/30 p-4 space-y-4">
                  <div>
                    <div className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      Parsed Expression
                    </div>
                    <Textarea
                      value={workings}
                      readOnly
                      placeholder="Handwriting recognition output will appear here..."
                      className="min-h-[100px] resize-none font-mono bg-background mt-2"
                    />
                  </div>
                  <div>
                    <div className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      Calculated Result
                    </div>
                    <Textarea
                      value={result}
                      readOnly
                      placeholder="Calculated answer will appear here..."
                      className="min-h-[60px] resize-none font-mono bg-background mt-2"
                    />
                  </div>
                  {calculationStatus && (
                    <div className="text-sm text-muted-foreground border border-dashed border-muted rounded-md p-2 bg-background/80">
                      {calculationStatus}
                    </div>
                  )}
                  {!workings && !result && (
                    <div className="text-sm text-muted-foreground">
                      Draw a problem above and press <span className="font-semibold">Calculate</span>. The
                      recognized expression and solution will appear here automatically.
                    </div>
                  )}
                  {(workings || result) && (
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">
                      Handwriting recognized and solved automatically.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </Card>
  )
} 