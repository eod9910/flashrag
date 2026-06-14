"use client"

import { useState, useCallback } from "react"
import { MathAIAssistant } from "@/components/calculator/math-ai-assistant"
import { MathWorkspace } from "@/components/calculator/math-workspace"

interface Exercise {
  problem: string
  difficulty: "easy" | "medium" | "hard"
}

interface WorkspaceContext {
  currentExercise?: Exercise
  workings: string
  result: string
  feedback: string | null
  calculationStatus: string | null
}

export default function MathPracticePage() {
  const [currentExercise, setCurrentExercise] = useState<Exercise | undefined>()
  const [workspaceContext, setWorkspaceContext] = useState<WorkspaceContext>({
    workings: "",
    result: "",
    feedback: null,
    calculationStatus: null
  })
  
  const handleExerciseSelect = useCallback((exercise: Exercise) => {
    setCurrentExercise(exercise)
  }, [])
  
  const handleWorkspaceChange = useCallback((context: WorkspaceContext) => {
    setWorkspaceContext(context)
  }, [])
  
  return (
    <div className="container max-w-screen-xl mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Guided Math Practice</h1>
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-3">
        <div className="h-[580px]">
          <MathAIAssistant 
            onExerciseSelect={handleExerciseSelect}
            workspaceContext={workspaceContext}
          />
        </div>
        
        <div className="lg:col-span-2 h-[580px]">
          <MathWorkspace 
            exercise={currentExercise}
            onWorkspaceChange={handleWorkspaceChange}
          />
        </div>
      </div>
      
      <div className="mt-8 text-center text-muted-foreground">
        <p>
          Chat with the AI assistant to get help with math concepts or request practice problems. 
          Use the workspace to solve problems and get instant feedback.
        </p>
      </div>
    </div>
  )
} 