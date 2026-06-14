"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { CodeIcon, BookOpenIcon, TrophyIcon, ArrowRight } from "lucide-react"
import Link from "next/link"
import { Progress } from "@/components/ui/progress"

export default function CodeLearningPage() {
  // Mock data for the page
  const learningPaths = [
    {
      id: 1,
      title: "JavaScript Fundamentals",
      description: "Learn the core concepts of JavaScript programming",
      progress: 65,
      exercises: 12,
      completed: 8,
    },
    {
      id: 2,
      title: "React Basics",
      description: "Introduction to React components and hooks",
      progress: 30,
      exercises: 10,
      completed: 3,
    },
    {
      id: 3,
      title: "Python for Beginners",
      description: "Start your journey with Python programming",
      progress: 15,
      exercises: 15,
      completed: 2,
    },
  ]

  return (
    <div className="container max-w-screen-xl mx-auto py-12">
      <div className="mb-10 text-center">
        <h1 className="text-4xl font-bold mb-4">Interactive Code Learning</h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
          Enhance your programming skills with interactive exercises, real-time feedback, and AI assistance.
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-3 mb-12">
        <Card className="relative overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center">
              <CodeIcon className="mr-2 h-5 w-5 text-primary" />
              AI Tutor
            </CardTitle>
            <CardDescription>Learn by coding with real-time guidance</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm mb-4">
              Practice inside the AI Tutor editor with structured feedback, hints, and chat assistance.
            </p>
            <Link href="/code-learning/ai-tutor">
              <Button className="w-full">
                Open AI Tutor
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center">
              <BookOpenIcon className="mr-2 h-5 w-5 text-primary" />
              Exercises
            </CardTitle>
            <CardDescription>Practice with guided coding exercises</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm mb-4">
              Learn by doing with our curated exercises ranging from beginner to advanced levels across multiple programming languages.
            </p>
            <Link href="/code-learning/exercises">
              <Button className="w-full">
                Browse Exercises
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center">
              <TrophyIcon className="mr-2 h-5 w-5 text-primary" />
              My Progress
            </CardTitle>
            <CardDescription>Track your learning journey</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm mb-4">
              Monitor your progression through various programming topics and visualize your improvement over time.
            </p>
            <Link href="/code-learning/progress">
              <Button className="w-full">
                View Progress
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      <h2 className="text-2xl font-bold mb-6">Learning Paths</h2>
      <div className="space-y-6">
        {learningPaths.map((path) => (
          <Card key={path.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-center">
                <CardTitle>{path.title}</CardTitle>
                <span className="text-sm text-muted-foreground">
                  {path.completed}/{path.exercises} exercises
                </span>
              </div>
              <CardDescription>{path.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <div className="flex justify-between mb-1">
                  <span className="text-sm font-medium">{path.progress}% complete</span>
                </div>
                <Progress value={path.progress} className="h-2" />
              </div>
              <div className="flex justify-end">
                <Button variant="outline" size="sm">
                  Continue Learning
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
} 