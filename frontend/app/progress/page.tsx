"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { BarChart, LineChart, PieChart } from "@/components/ui/chart"
import { Calendar } from "@/components/ui/calendar"
import { Brain, CalendarIcon, Clock, Target } from "lucide-react"
import { SidebarTrigger } from "@/components/ui/sidebar"

export default function ProgressPage() {
  // Sample data for charts
  const weeklyStudyData = {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    datasets: [
      {
        label: "Cards Studied",
        data: [45, 32, 67, 54, 23, 78, 42],
        backgroundColor: "hsl(var(--primary))",
      },
    ],
  }

  const subjectProgressData = {
    labels: ["Biology", "Chemistry", "Physics", "History", "Mathematics"],
    datasets: [
      {
        label: "Mastery Level",
        data: [75, 60, 45, 80, 55],
        backgroundColor: [
          "rgba(255, 99, 132, 0.7)",
          "rgba(54, 162, 235, 0.7)",
          "rgba(255, 206, 86, 0.7)",
          "rgba(75, 192, 192, 0.7)",
          "rgba(153, 102, 255, 0.7)",
        ],
        borderColor: [
          "rgba(255, 99, 132, 1)",
          "rgba(54, 162, 235, 1)",
          "rgba(255, 206, 86, 1)",
          "rgba(75, 192, 192, 1)",
          "rgba(153, 102, 255, 1)",
        ],
        borderWidth: 1,
      },
    ],
  }

  const retentionData = {
    labels: ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5", "Week 6"],
    datasets: [
      {
        label: "Retention Rate",
        data: [95, 88, 82, 78, 75, 72],
        borderColor: "hsl(var(--primary))",
        backgroundColor: "transparent",
        tension: 0.3,
      },
    ],
  }

  // Sample study streak data
  const date = new Date()
  const studyDates = [
    new Date(date.getFullYear(), date.getMonth(), date.getDate() - 6),
    new Date(date.getFullYear(), date.getMonth(), date.getDate() - 5),
    new Date(date.getFullYear(), date.getMonth(), date.getDate() - 4),
    new Date(date.getFullYear(), date.getMonth(), date.getDate() - 3),
    new Date(date.getFullYear(), date.getMonth(), date.getDate() - 2),
    new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1),
    new Date(date.getFullYear(), date.getMonth(), date.getDate()),
  ]

  return (
    <div className="container py-6">
      <div className="flex items-center gap-2 mb-6">
        <SidebarTrigger className="md:hidden mr-2" />
        <h1 className="text-3xl font-bold">Learning Progress</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Cards Studied</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">1,248</div>
            <p className="text-xs text-muted-foreground">+124 this week</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Study Streak</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">7 days</div>
            <p className="text-xs text-muted-foreground">Keep it up!</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Average Retention</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">78%</div>
            <p className="text-xs text-muted-foreground">+2% from last month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Study Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">14.5 hrs</div>
            <p className="text-xs text-muted-foreground">This month</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="mb-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="subjects">Subjects</TabsTrigger>
          <TabsTrigger value="calendar">Study Calendar</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Weekly Study Activity</CardTitle>
                <CardDescription>Cards studied per day</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  <BarChart data={weeklyStudyData} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Retention Over Time</CardTitle>
                <CardDescription>Memory retention rate</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  <LineChart data={retentionData} />
                </div>
              </CardContent>
            </Card>

            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle>Spaced Repetition Schedule</CardTitle>
                <CardDescription>Upcoming review schedule</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[
                    { day: "Today", count: 42, subject: "Biology", topic: "Cell Structure" },
                    { day: "Tomorrow", count: 28, subject: "Chemistry", topic: "Periodic Table" },
                    { day: "In 3 days", count: 15, subject: "Physics", topic: "Newton's Laws" },
                    { day: "In 5 days", count: 36, subject: "Biology", topic: "Photosynthesis" },
                    { day: "In 7 days", count: 22, subject: "Mathematics", topic: "Calculus" },
                  ].map((item, index) => (
                    <div key={index} className="flex items-center justify-between p-3 border rounded-md">
                      <div className="flex items-center gap-3">
                        <div className="bg-primary/10 p-2 rounded-full">
                          <Clock className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{item.day}</p>
                          <p className="text-sm text-muted-foreground">
                            {item.subject}: {item.topic}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">{item.count} cards</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="subjects">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle>Subject Mastery</CardTitle>
                <CardDescription>Progress across different subjects</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[
                    { subject: "Biology", progress: 75, cards: 248, lastStudied: "Today" },
                    { subject: "Chemistry", progress: 60, cards: 186, lastStudied: "Yesterday" },
                    { subject: "Physics", progress: 45, cards: 124, lastStudied: "3 days ago" },
                    { subject: "History", progress: 80, cards: 312, lastStudied: "Today" },
                    { subject: "Mathematics", progress: 55, cards: 178, lastStudied: "2 days ago" },
                  ].map((item, index) => (
                    <div key={index} className="space-y-2">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <Brain className="h-4 w-4 text-primary" />
                          <span className="font-medium">{item.subject}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <span>{item.cards} cards</span>
                          <span>•</span>
                          <span>Last studied: {item.lastStudied}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Progress value={item.progress} className="flex-1" />
                        <span className="text-sm font-medium">{item.progress}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Subject Distribution</CardTitle>
                <CardDescription>Cards by subject</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  <PieChart data={subjectProgressData} />
                </div>
              </CardContent>
            </Card>

            <Card className="md:col-span-3">
              <CardHeader>
                <CardTitle>Learning Goals</CardTitle>
                <CardDescription>Track your progress towards goals</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[
                    { goal: "Master Cell Biology", deadline: "2 weeks", progress: 65, target: "100 cards" },
                    { goal: "Complete Chemistry Fundamentals", deadline: "1 month", progress: 40, target: "150 cards" },
                    { goal: "Prepare for Physics Exam", deadline: "3 weeks", progress: 25, target: "200 cards" },
                  ].map((item, index) => (
                    <div key={index} className="flex items-center justify-between p-4 border rounded-md">
                      <div className="flex items-center gap-3">
                        <div className="bg-primary/10 p-2 rounded-full">
                          <Target className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{item.goal}</p>
                          <p className="text-sm text-muted-foreground">
                            Deadline: {item.deadline} • Target: {item.target}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-32">
                          <Progress value={item.progress} />
                        </div>
                        <span className="font-medium">{item.progress}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="calendar">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Study Calendar</CardTitle>
                <CardDescription>Track your study sessions</CardDescription>
              </CardHeader>
              <CardContent>
                <Calendar
                  mode="single"
                  selected={new Date()}
                  className="rounded-md border"
                  modifiers={{
                    studied: studyDates,
                  }}
                  modifiersStyles={{
                    studied: {
                      backgroundColor: "hsl(var(--primary) / 0.1)",
                      color: "hsl(var(--primary))",
                      fontWeight: "bold",
                    },
                  }}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Study Sessions</CardTitle>
                <CardDescription>Recent activity</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[
                    { date: "Today", duration: "45 min", cards: 42, subject: "Biology" },
                    { date: "Yesterday", duration: "30 min", cards: 28, subject: "Chemistry" },
                    { date: "2 days ago", duration: "60 min", cards: 54, subject: "Mathematics" },
                    { date: "3 days ago", duration: "25 min", cards: 22, subject: "Physics" },
                    { date: "4 days ago", duration: "40 min", cards: 36, subject: "History" },
                  ].map((session, index) => (
                    <div key={index} className="flex items-center justify-between p-3 border rounded-md">
                      <div className="flex items-center gap-3">
                        <div className="bg-primary/10 p-2 rounded-full">
                          <CalendarIcon className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{session.date}</p>
                          <p className="text-sm text-muted-foreground">{session.subject}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">{session.duration}</p>
                        <p className="text-sm text-muted-foreground">{session.cards} cards</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
