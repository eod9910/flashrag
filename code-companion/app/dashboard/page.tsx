"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { ExerciseCard } from "@/components/dashboard/exercise-card"
import { Button } from "@/components/ui/button"
import { ArrowRight, BookOpen, Code, Trophy } from "lucide-react"
import { useRouter } from "next/navigation"
import { AppSidebar } from "@/components/app-sidebar"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function DashboardPage() {
  const router = useRouter()

  // Mock data for dashboard
  const progressData = [
    { id: 1, name: "JavaScript Fundamentals", progress: 75 },
    { id: 2, name: "React Basics", progress: 45 },
    { id: 3, name: "TypeScript", progress: 30 },
    { id: 4, name: "Algorithms", progress: 15 },
  ]

  const recentExercises = [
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
  ]

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex min-h-screen relative">
        <AppSidebar />
        <main className="flex-1 w-full p-4 md:p-6 lg:p-8 overflow-x-hidden">
          <div className="container mx-auto max-w-full px-0 sm:px-4">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              <Card className="h-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">Learning Progress</CardTitle>
                  <Trophy className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">42%</div>
                  <p className="text-xs text-muted-foreground">Overall completion</p>
                  <div className="mt-4 space-y-4">
                    {progressData.map((item) => (
                      <div key={item.id} className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span>{item.name}</span>
                          <span className="font-medium">{item.progress}%</span>
                        </div>
                        <Progress value={item.progress} />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card className="h-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
                  <Code className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">12 Sessions</div>
                  <p className="text-xs text-muted-foreground">Last 7 days</p>
                  <div className="mt-4 h-[120px] w-full rounded-md bg-muted/30 flex items-center justify-center">
                    <p className="text-sm text-muted-foreground">Activity chart placeholder</p>
                  </div>
                </CardContent>
              </Card>

              <Card className="h-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">Learning Path</CardTitle>
                  <BookOpen className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">Full-Stack Developer</div>
                  <p className="text-xs text-muted-foreground">Current path</p>
                  <div className="mt-4 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Next milestone:</span>
                      <span className="font-medium">React Advanced</span>
                    </div>
                    <Button variant="outline" size="sm" className="w-full" onClick={() => router.push("/exercises")}>
                      View Path <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>

            <h2 className="mt-8 mb-4 text-xl font-semibold">Recent Exercises</h2>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {recentExercises.map((exercise) => (
                <ExerciseCard
                  key={exercise.id}
                  exercise={exercise}
                  onSelect={() => router.push(`/editor?exercise=${exercise.id}`)}
                />
              ))}
            </div>

            <div className="mt-8 flex justify-center">
              <Button onClick={() => router.push("/exercises")}>View All Exercises</Button>
            </div>
          </div>
        </main>
      </div>
    </SidebarProvider>
  )
}

export { DashboardPage }
