"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { ArrowRight, CheckCircle2, Search } from "lucide-react"
import { useRouter } from "next/navigation"
import { useCodeLearningProgress } from "@/lib/hooks/useCodeLearningProgress"

export default function ExercisesPage() {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState("")
  const [difficultyFilter, setDifficultyFilter] = useState("all")
  const [languageFilter, setLanguageFilter] = useState("all")
  const { progress, isLoaded } = useCodeLearningProgress()

  // Mock data for exercises
  const allExercises = [
    {
      id: "1",
      title: "Array Manipulation",
      description: "Learn to manipulate arrays with map, filter, and reduce",
      difficulty: "Intermediate",
      language: "JavaScript",
      completed: false,
    },
    {
      id: "2",
      title: "React Hooks",
      description: "Understanding useState and useEffect hooks",
      difficulty: "Beginner",
      language: "React",
      completed: false,
    },
    {
      id: "3",
      title: "TypeScript Interfaces",
      description: "Define and use interfaces in TypeScript",
      difficulty: "Intermediate",
      language: "TypeScript",
      completed: false,
    },
    {
      id: "4",
      title: "Async/Await",
      description: "Master asynchronous programming with async/await",
      difficulty: "Advanced",
      language: "JavaScript",
      completed: false,
    },
    {
      id: "5",
      title: "React Context API",
      description: "Learn state management with Context API",
      difficulty: "Intermediate",
      language: "React",
      completed: false,
    },
    {
      id: "6",
      title: "Python List Comprehensions",
      description: "Use list comprehensions for cleaner code",
      difficulty: "Intermediate",
      language: "Python",
      completed: false,
    },
  ]

  // Update exercises with completion status from progress
  const exercisesWithProgress = allExercises.map(exercise => ({
    ...exercise,
    completed: isLoaded && !!progress.exercises[exercise.id]?.completed
  }))

  // Filter exercises based on search/filters
  const filteredExercises = exercisesWithProgress.filter((exercise) => {
    const matchesSearch =
      exercise.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      exercise.description.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesDifficulty = difficultyFilter === "all" || exercise.difficulty === difficultyFilter
    const matchesLanguage = languageFilter === "all" || exercise.language === languageFilter

    return matchesSearch && matchesDifficulty && matchesLanguage
  })
  
  const handleExerciseSelect = (exerciseId: string) => {
    router.push(`/code-learning/exercises/${exerciseId}`)
  }

  return (
    <div className="container max-w-screen-xl mx-auto py-8">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-3xl font-bold">Coding Exercises</h1>
          <div className="flex gap-2 items-center">
            <div className="text-sm text-muted-foreground">
              {exercisesWithProgress.filter(ex => ex.completed).length} of {exercisesWithProgress.length} completed
            </div>
            <Button variant="outline" size="sm">
              Recommended
            </Button>
            <Button variant="outline" size="sm">
              Popular
            </Button>
            <Button variant="outline" size="sm">
              New
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search exercises..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Select value={difficultyFilter} onValueChange={setDifficultyFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Difficulty" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Difficulties</SelectItem>
              <SelectItem value="Beginner">Beginner</SelectItem>
              <SelectItem value="Intermediate">Intermediate</SelectItem>
              <SelectItem value="Advanced">Advanced</SelectItem>
            </SelectContent>
          </Select>
          <Select value={languageFilter} onValueChange={setLanguageFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Language" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Languages</SelectItem>
              <SelectItem value="JavaScript">JavaScript</SelectItem>
              <SelectItem value="TypeScript">TypeScript</SelectItem>
              <SelectItem value="React">React</SelectItem>
              <SelectItem value="Python">Python</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredExercises.map((exercise) => (
            <ExerciseCard 
              key={exercise.id} 
              exercise={exercise} 
              onSelect={() => handleExerciseSelect(exercise.id)}
            />
          ))}
        </div>

        {filteredExercises.length === 0 && (
          <div className="flex h-40 flex-col items-center justify-center rounded-md border border-dashed p-8 text-center">
            <p className="text-sm text-muted-foreground">No exercises found matching your criteria</p>
            <Button
              variant="link"
              onClick={() => {
                setSearchTerm("")
                setDifficultyFilter("all")
                setLanguageFilter("all")
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

// Exercise Card Component (copied from code-companion)
interface Exercise {
  id: string
  title: string
  description: string
  difficulty: string
  language: string
  completed: boolean
}

interface ExerciseCardProps {
  exercise: Exercise
  onSelect: () => void
}

function ExerciseCard({ exercise, onSelect }: ExerciseCardProps) {
  return (
    <Card className="flex h-full flex-col hover:shadow-md transition-shadow cursor-pointer" onClick={onSelect}>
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
        <Button className="w-full">
          {exercise.completed ? "Review" : "Start"} <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </CardFooter>
    </Card>
  )
} 