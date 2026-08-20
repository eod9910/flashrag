"use client"

import { useState, useCallback } from "react"
import { MathAIAssistant } from "@/components/calculator/math-ai-assistant"
import { MathWorkspace } from "@/components/calculator/math-workspace"

interface Exercise {
  problem: string
  difficulty: "easy" | "medium" | "hard"
  displayProblem?: string
  expectedAnswers?: string[]
  solution?: string
}

interface WorkspaceContext {
  currentExercise?: Exercise
  workings: string
  result: string
  feedback: string | null
  gradingStatus: "correct" | "incorrect" | null
  calculationStatus: string | null
}

export default function MathPracticePage() {
  const [currentExercise, setCurrentExercise] = useState<Exercise | undefined>()
  const [workspaceContext, setWorkspaceContext] = useState<WorkspaceContext>({
    workings: "",
    result: "",
    feedback: null,
    gradingStatus: null,
    calculationStatus: null
  })
  
  const handleExerciseSelect = useCallback((exercise: Exercise) => {
    setCurrentExercise(exercise)
  }, [])
  
  const handleWorkspaceChange = useCallback((context: WorkspaceContext) => {
    setWorkspaceContext(context)
  }, [])
  
  // The page is sized to the window rather than to its contents, and does not
  // scroll: the sheet is meant to be a fixed surface you can settle into, and a
  // page that grows a scrollbar every time a verdict appears is not that. The
  // subtraction covers the app header and the calculator's own tab bar.
  return (
    <div className="h-[calc(100vh-7.5rem)] overflow-hidden px-4 py-2">
      <MathWorkspace
        exercise={currentExercise}
        onWorkspaceChange={handleWorkspaceChange}
        tutorPanel={modeSwitch => (
          <MathAIAssistant
            onExerciseSelect={handleExerciseSelect}
            workspaceContext={workspaceContext}
            headerActions={modeSwitch}
          />
        )}
      />
    </div>
  )
} 
