"use client"

import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { ArrowUpRight, Award, Calendar, Clock } from "lucide-react"

export default function ProgressPage() {
  // Mock data for progress tracking
  const skillProgress = [
    { id: 1, name: "JavaScript", progress: 85, level: "Advanced" },
    { id: 2, name: "React", progress: 70, level: "Intermediate" },
    { id: 3, name: "TypeScript", progress: 60, level: "Intermediate" },
    { id: 4, name: "HTML/CSS", progress: 90, level: "Advanced" },
    { id: 5, name: "Node.js", progress: 50, level: "Intermediate" },
    { id: 6, name: "Git", progress: 75, level: "Intermediate" },
    { id: 7, name: "Data Structures", progress: 40, level: "Beginner" },
    { id: 8, name: "Algorithms", progress: 35, level: "Beginner" },
  ]

  const completedExercises = [
    { id: 1, name: "JavaScript Arrays", date: "2023-04-25", score: 95 },
    { id: 2, name: "React Hooks", date: "2023-04-22", score: 88 },
    { id: 3, name: "TypeScript Basics", date: "2023-04-18", score: 92 },
    { id: 4, name: "CSS Flexbox", date: "2023-04-15", score: 90 },
    { id: 5, name: "Async JavaScript", date: "2023-04-10", score: 85 },
    { id: 6, name: "React Components", date: "2023-04-05", score: 94 },
  ]

  const streakData = {
    current: 12,
    longest: 28,
    total: 145,
    averageTime: "45 minutes",
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Learning Progress</h1>
          <p className="text-muted-foreground">Track your coding journey and skill development.</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Current Streak</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{streakData.current} days</div>
              <p className="text-xs text-muted-foreground">Keep it going!</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Longest Streak</CardTitle>
              <Award className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{streakData.longest} days</div>
              <p className="text-xs text-muted-foreground">Your record</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{streakData.total}</div>
              <p className="text-xs text-muted-foreground">Since you started</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Avg. Session Time</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{streakData.averageTime}</div>
              <p className="text-xs text-muted-foreground">Per coding session</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="skills" className="space-y-4">
          <TabsList>
            <TabsTrigger value="skills">Skills</TabsTrigger>
            <TabsTrigger value="completed">Completed Exercises</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>

          <TabsContent value="skills" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Skill Progress</CardTitle>
                <CardDescription>Your proficiency level in different programming skills.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {skillProgress.map((skill) => (
                  <div key={skill.id} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span>{skill.name}</span>
                        <Badge variant="outline">{skill.level}</Badge>
                      </div>
                      <span className="text-sm font-medium">{skill.progress}%</span>
                    </div>
                    <Progress value={skill.progress} />
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="completed" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Completed Exercises</CardTitle>
                <CardDescription>Exercises you've successfully completed.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {completedExercises.map((exercise) => (
                    <div key={exercise.id} className="flex items-center justify-between rounded-md border p-3">
                      <div>
                        <h3 className="font-medium">{exercise.name}</h3>
                        <p className="text-sm text-muted-foreground">
                          Completed on {new Date(exercise.date).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={exercise.score >= 90 ? "default" : "secondary"}>{exercise.score}%</Badge>
                        <Button variant="ghost" size="icon">
                          <ArrowUpRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="activity" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Activity History</CardTitle>
                <CardDescription>Your coding activity over time.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[300px] w-full rounded-md border border-dashed flex items-center justify-center">
                  <p className="text-sm text-muted-foreground">Activity chart placeholder</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}
