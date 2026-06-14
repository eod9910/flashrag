"use client"

import { ExerciseCard } from "@/components/dashboard/exercise-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useState } from "react"
import { Search } from "lucide-react"

// Mock data for exercises
const allExercises = [
  {
    id: 1,
    title: "Array Manipulation",
    description: "Learn to manipulate arrays with map, filter, and reduce",
    difficulty: "Intermediate",
    language: "JavaScript",
    completed: true,
  },
  {
    id: 2,
    title: "React Hooks",
    description: "Understanding useState and useEffect hooks",
    difficulty: "Beginner",
    language: "React",
    completed: false,
  },
  {
    id: 3,
    title: "TypeScript Interfaces",
    description: "Define and use interfaces in TypeScript",
    difficulty: "Intermediate",
    language: "TypeScript",
    completed: false,
  },
  {
    id: 4,
    title: "Async/Await",
    description: "Master asynchronous programming with async/await",
    difficulty: "Advanced",
    language: "JavaScript",
    completed: false,
  },
  {
    id: 5,
    title: "React Context API",
    description: "Learn state management with Context API",
    difficulty: "Intermediate",
    language: "React",
    completed: false,
  },
  {
    id: 6,
    title: "TypeScript Generics",
    description: "Understanding and implementing generics",
    difficulty: "Advanced",
    language: "TypeScript",
    completed: false,
  },
  {
    id: 7,
    title: "JavaScript Closures",
    description: "Understanding closures and their applications",
    difficulty: "Intermediate",
    language: "JavaScript",
    completed: false,
  },
  {
    id: 8,
    title: "React Performance",
    description: "Optimize React applications for better performance",
    difficulty: "Advanced",
    language: "React",
    completed: false,
  },
  {
    id: 9,
    title: "TypeScript Utility Types",
    description: "Using built-in utility types in TypeScript",
    difficulty: "Intermediate",
    language: "TypeScript",
    completed: false,
  },
]

export default function ExercisesPage() {
  const [searchTerm, setSearchTerm] = useState("")
  const [difficultyFilter, setDifficultyFilter] = useState("all")
  const [languageFilter, setLanguageFilter] = useState("all")

  const filteredExercises = allExercises.filter((exercise) => {
    const matchesSearch =
      exercise.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      exercise.description.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesDifficulty = difficultyFilter === "all" || exercise.difficulty === difficultyFilter
    const matchesLanguage = languageFilter === "all" || exercise.language === languageFilter

    return matchesSearch && matchesDifficulty && matchesLanguage
  })

  return (
    <div className="container mx-auto max-w-full px-0 sm:px-4">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold">Coding Exercises</h1>
          <div className="flex gap-2">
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
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredExercises.map((exercise) => (
            <ExerciseCard key={exercise.id} exercise={exercise} />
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
