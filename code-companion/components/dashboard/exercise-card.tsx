"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowRight, CheckCircle2 } from "lucide-react"

interface Exercise {
  id: number
  title: string
  description: string
  difficulty: string
  language: string
  completed: boolean
}

interface ExerciseCardProps {
  exercise: Exercise
  onSelect?: () => void
}

export function ExerciseCard({ exercise, onSelect }: ExerciseCardProps) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <CardTitle className="text-base">{exercise.title}</CardTitle>
          {exercise.completed && <CheckCircle2 className="h-5 w-5 text-green-500" />}
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="outline">{exercise.language}</Badge>
          <Badge
            variant="outline"
            className={
              exercise.difficulty === "Beginner"
                ? "border-green-200 bg-green-100 text-green-800 dark:border-green-800 dark:bg-green-900 dark:text-green-300"
                : exercise.difficulty === "Intermediate"
                  ? "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-800 dark:bg-blue-900 dark:text-blue-300"
                  : "border-orange-200 bg-orange-100 text-orange-800 dark:border-orange-800 dark:bg-orange-900 dark:text-orange-300"
            }
          >
            {exercise.difficulty}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 pb-2">
        <p className="text-sm text-muted-foreground">{exercise.description}</p>
      </CardContent>
      <CardFooter>
        <Button className="w-full" onClick={onSelect}>
          {exercise.completed ? "Review" : "Start"} <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </CardFooter>
    </Card>
  )
}
