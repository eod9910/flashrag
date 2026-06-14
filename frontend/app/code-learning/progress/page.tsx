"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BarChart, LineChart, PieChart, Calendar, Code, Trophy, Clock, RefreshCw } from "lucide-react"
import { useCodeLearningProgress } from "@/lib/hooks/useCodeLearningProgress"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { useState } from "react"

export default function ProgressPage() {
  const { progress, getOverallProgress, getRecentActivity, resetProgress, isLoaded } = useCodeLearningProgress()
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  
  // Calculate overall progress
  const overallProgress = getOverallProgress()
  
  // Get recent activity data
  const recentActivity = getRecentActivity(14) // Last 14 days
  
  // Format streak dates
  const formatDate = (dateString?: string) => {
    if (!dateString) return "Never";
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  }

  // Format short date 
  const formatShortDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, { 
      month: 'short', 
      day: 'numeric' 
    });
  }
  
  // Format time spent
  const formatTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    
    if (hours === 0) {
      return `${mins} minutes`;
    } else if (mins === 0) {
      return `${hours} hour${hours > 1 ? 's' : ''}`;
    } else {
      return `${hours} hour${hours > 1 ? 's' : ''} ${mins} minute${mins > 1 ? 's' : ''}`;
    }
  }

  // Reset progress handler
  const handleReset = () => {
    if (showResetConfirm) {
      resetProgress();
      setShowResetConfirm(false);
    } else {
      setShowResetConfirm(true);
    }
  }

  return (
    <div className="container max-w-screen-xl mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Learning Progress</h1>
        <Button 
          variant={showResetConfirm ? "destructive" : "outline"} 
          size="sm"
          onClick={handleReset}
          className="flex items-center gap-1"
        >
          <RefreshCw className="h-4 w-4" />
          {showResetConfirm ? "Confirm Reset" : "Reset Progress"}
        </Button>
      </div>

      <Tabs defaultValue="overview" className="mb-8">
        <TabsList>
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <PieChart className="h-4 w-4" />
            <span>Overview</span>
          </TabsTrigger>
          <TabsTrigger value="languages" className="flex items-center gap-2">
            <BarChart className="h-4 w-4" />
            <span>Languages</span>
          </TabsTrigger>
          <TabsTrigger value="activity" className="flex items-center gap-2">
            <LineChart className="h-4 w-4" />
            <span>Activity</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Overall Progress</CardTitle>
                <CardDescription>Your learning journey so far</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold mb-2">{overallProgress}%</div>
                <Progress value={overallProgress} className="h-2 mb-4" />
                <p className="text-sm text-muted-foreground">
                  {Object.values(progress.exercises).filter(ex => ex.completed).length} of {Object.keys(progress.exercises).length} exercises completed.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Trophy className="h-5 w-5 mr-2 text-yellow-500" />
                  <span>Current Streak</span>
                </CardTitle>
                <CardDescription>Your consistent learning</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold mb-2">{progress.streak} day{progress.streak !== 1 ? 's' : ''}</div>
                <div className="flex gap-1 mb-4">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <div 
                      key={i} 
                      className={`h-4 w-full rounded-sm ${i < progress.streak ? 'bg-primary' : 'bg-muted'}`}
                      title={`Day ${i+1}`}
                    />
                  ))}
                </div>
                <p className="text-sm text-muted-foreground flex items-center">
                  <Calendar className="h-4 w-4 mr-1" />
                  <span>Last active: {formatDate(progress.lastActive)}</span>
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Clock className="h-5 w-5 mr-2 text-blue-500" />
                  <span>Time Spent Coding</span>
                </CardTitle>
                <CardDescription>Your dedication to learning</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold mb-2">{formatTime(progress.totalTime)}</div>
                <p className="text-sm text-muted-foreground">
                  Great work! Keep practicing to improve your skills.
                </p>
                <div className="mt-4">
                  <Link href="/code-learning/exercises">
                    <Button variant="outline" className="w-full">Practice More</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Recent activity chart */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Your coding sessions in the last 14 days</CardDescription>
            </CardHeader>
            <CardContent>
              {recentActivity.length > 0 ? (
                <div>
                  <div className="h-36 flex items-end gap-1">
                    {recentActivity.map((session, index) => (
                      <div key={index} className="flex-1 flex flex-col items-center justify-end h-full">
                        <div
                          className="bg-primary/80 w-full rounded-t-md"
                          style={{ 
                            height: `${Math.min(100, (session.timeSpent / 60) * 100)}%`,
                            minHeight: session.timeSpent > 0 ? '4px' : '0'
                          }}
                          title={`${session.timeSpent} minutes`}
                        />
                        <div className="text-xs text-muted-foreground mt-1 whitespace-nowrap">
                          {formatShortDate(session.date)}
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  <div className="mt-4 grid grid-cols-2 gap-4">
                    <div className="border rounded-md p-3">
                      <div className="text-sm text-muted-foreground mb-1">Total exercises completed</div>
                      <div className="text-2xl font-semibold">
                        {recentActivity.reduce((total, session) => total + session.exercisesCompleted.length, 0)}
                      </div>
                    </div>
                    <div className="border rounded-md p-3">
                      <div className="text-sm text-muted-foreground mb-1">Average time per day</div>
                      <div className="text-2xl font-semibold">
                        {formatTime(Math.round(recentActivity.reduce((total, session) => total + session.timeSpent, 0) / recentActivity.length))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="rounded-full bg-muted p-3 mb-4">
                    <Calendar className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <p className="text-muted-foreground mb-6">No activity recorded in the last 14 days</p>
                </div>
              )}
            </CardContent>
          </Card>

          <h2 className="text-xl font-bold mt-8 mb-4">Languages Progress</h2>
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                {Object.values(progress.languages).map((language) => (
                  <div key={language.language} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">{language.language}</span>
                      <span className="text-sm text-muted-foreground">{language.progress}%</span>
                    </div>
                    <Progress value={language.progress} className="h-2" />
                    <div className="flex justify-between text-xs">
                      <div className="text-muted-foreground">
                        {language.exercisesCompleted} of {language.totalExercises} exercises completed
                      </div>
                      {language.timeSpent > 0 && (
                        <div className="text-muted-foreground">
                          Time spent: {formatTime(language.timeSpent)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="languages" className="mt-6">
          <div className="grid gap-6 md:grid-cols-2">
            {Object.values(progress.languages).map((language) => (
              <Card key={language.language}>
                <CardHeader>
                  <CardTitle>{language.language}</CardTitle>
                  <CardDescription>
                    {language.exercisesCompleted} of {language.totalExercises} exercises completed
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="mb-4">
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium">{language.progress}% complete</span>
                    </div>
                    <Progress value={language.progress} className="h-2" />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 mb-4">
                    <div className="border rounded-md p-2">
                      <div className="text-xs text-muted-foreground">Time spent</div>
                      <div className="text-sm font-medium">{formatTime(language.timeSpent)}</div>
                    </div>
                    <div className="border rounded-md p-2">
                      <div className="text-xs text-muted-foreground">Exercises</div>
                      <div className="text-sm font-medium">{language.exercisesCompleted} completed</div>
                    </div>
                  </div>
                  
                  {language.exercisesCompleted > 0 ? (
                    <div className="flex items-center text-sm text-green-600 dark:text-green-400">
                      <Code className="h-4 w-4 mr-1" />
                      <span>You're making great progress with {language.language}!</span>
                    </div>
                  ) : (
                    <div className="flex items-center text-sm text-muted-foreground">
                      <Code className="h-4 w-4 mr-1" />
                      <span>Start learning {language.language} today.</span>
                    </div>
                  )}
                  <div className="mt-4">
                    <Link href="/code-learning/exercises">
                      <Button variant="outline" size="sm" className="w-full">
                        {language.exercisesCompleted > 0 ? "Continue Learning" : "Start Learning"}
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="activity" className="mt-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Learning Activity</CardTitle>
                <CardDescription>Your coding journey</CardDescription>
              </CardHeader>
              <CardContent>
                {Object.values(progress.exercises).filter(ex => ex.completed).length > 0 ? (
                  <div className="rounded-md border">
                    <div className="grid grid-cols-4 bg-muted/50 p-3 text-sm font-medium">
                      <div>Exercise</div>
                      <div>Language</div>
                      <div>Completed</div>
                      <div>Score</div>
                    </div>
                    {Object.values(progress.exercises)
                      .filter(exercise => exercise.completed)
                      .sort((a, b) => {
                        const dateA = a.lastAttempted ? new Date(a.lastAttempted).getTime() : 0;
                        const dateB = b.lastAttempted ? new Date(b.lastAttempted).getTime() : 0;
                        return dateB - dateA; // Sort by most recent first
                      })
                      .map((exercise) => (
                        <div 
                          key={exercise.id} 
                          className="grid grid-cols-4 p-3 text-sm border-t"
                        >
                          <div className="font-medium">{exercise.title}</div>
                          <div>{exercise.language}</div>
                          <div className="text-muted-foreground">{formatDate(exercise.lastAttempted)}</div>
                          <div>
                            <span 
                              className="inline-flex items-center rounded-full px-2 py-1 text-xs bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
                            >
                              {exercise.score || 100}%
                            </span>
                          </div>
                        </div>
                      ))
                    }
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="rounded-full bg-muted p-3 mb-4">
                      <Code className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <p className="text-muted-foreground mb-6">You haven't completed any exercises yet</p>
                    <Link href="/code-learning/exercises">
                      <Button>Start Your First Exercise</Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Activity Sessions</CardTitle>
                <CardDescription>Your recent coding sessions</CardDescription>
              </CardHeader>
              <CardContent>
                {progress.activityHistory.length > 0 ? (
                  <div className="rounded-md border">
                    <div className="grid grid-cols-3 bg-muted/50 p-3 text-sm font-medium">
                      <div>Date</div>
                      <div>Time Spent</div>
                      <div>Exercises</div>
                    </div>
                    {progress.activityHistory
                      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                      .slice(0, 7) // Show most recent 7 sessions
                      .map((session, index) => (
                        <div 
                          key={index} 
                          className="grid grid-cols-3 p-3 text-sm border-t"
                        >
                          <div className="font-medium">{formatDate(session.date)}</div>
                          <div>{formatTime(session.timeSpent)}</div>
                          <div>
                            {session.exercisesCompleted.length > 0 ? (
                              <span 
                                className="inline-flex items-center rounded-full px-2 py-1 text-xs bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300"
                              >
                                {session.exercisesCompleted.length} completed
                              </span>
                            ) : (
                              <span className="text-muted-foreground">Practice only</span>
                            )}
                          </div>
                        </div>
                      ))
                    }
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="rounded-full bg-muted p-3 mb-4">
                      <Calendar className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <p className="text-muted-foreground mb-6">No activity sessions recorded</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
} 