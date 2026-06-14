"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export default function CodeLearningSettingsPage() {
  return (
    <div className="container py-8 max-w-screen-xl">
      <div className="flex flex-col space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Code Learning Settings</h1>
          <p className="text-muted-foreground">
            Customize your coding environment, preferences, and learning experience.
          </p>
        </div>

        <Tabs defaultValue="editor">
          <div className="flex items-center">
            <TabsList>
              <TabsTrigger value="editor">Editor</TabsTrigger>
              <TabsTrigger value="exercises">Exercises</TabsTrigger>
              <TabsTrigger value="notifications">Notifications</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="editor" className="mt-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Editor Settings</CardTitle>
                <CardDescription>
                  Customize how the code editor looks and behaves
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="theme">Editor Theme</Label>
                    <div className="text-sm text-muted-foreground">
                      Choose your preferred editor color scheme
                    </div>
                  </div>
                  <Select defaultValue="vs-dark">
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Select theme" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="vs">Light</SelectItem>
                      <SelectItem value="vs-dark">Dark</SelectItem>
                      <SelectItem value="hc-black">High Contrast</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="font-size">Font Size</Label>
                    <div className="text-sm text-muted-foreground">
                      Set your preferred editor font size
                    </div>
                  </div>
                  <Select defaultValue="14">
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Select size" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="12">12px</SelectItem>
                      <SelectItem value="14">14px</SelectItem>
                      <SelectItem value="16">16px</SelectItem>
                      <SelectItem value="18">18px</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="word-wrap">Word Wrap</Label>
                    <div className="text-sm text-muted-foreground">
                      Wrap long lines of code to fit the editor width
                    </div>
                  </div>
                  <Switch id="word-wrap" defaultChecked />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="auto-complete">Auto-completion</Label>
                    <div className="text-sm text-muted-foreground">
                      Enable code suggestions and auto-completion
                    </div>
                  </div>
                  <Switch id="auto-complete" defaultChecked />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="exercises" className="mt-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Exercise Settings</CardTitle>
                <CardDescription>
                  Configure how coding exercises are presented and evaluated
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="difficulty">Default Difficulty</Label>
                    <div className="text-sm text-muted-foreground">
                      Set the default difficulty level for new exercises
                    </div>
                  </div>
                  <RadioGroup defaultValue="medium" className="flex">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="beginner" id="beginner" />
                      <Label htmlFor="beginner">Beginner</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="medium" id="medium" />
                      <Label htmlFor="medium">Intermediate</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="advanced" id="advanced" />
                      <Label htmlFor="advanced">Advanced</Label>
                    </div>
                  </RadioGroup>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="hints">Show Hints</Label>
                    <div className="text-sm text-muted-foreground">
                      Display hints when you're stuck on an exercise
                    </div>
                  </div>
                  <Switch id="hints" defaultChecked />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="tests">Run Tests Automatically</Label>
                    <div className="text-sm text-muted-foreground">
                      Automatically run tests when code changes
                    </div>
                  </div>
                  <Switch id="tests" defaultChecked />
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button>Save Changes</Button>
            </div>
          </TabsContent>

          <TabsContent value="notifications" className="mt-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Notification Settings</CardTitle>
                <CardDescription>
                  Manage notifications for coding exercises and achievements
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="reminders">Daily Learning Reminders</Label>
                    <div className="text-sm text-muted-foreground">
                      Receive daily reminders to practice coding
                    </div>
                  </div>
                  <Switch id="reminders" defaultChecked />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="achievements">Achievement Notifications</Label>
                    <div className="text-sm text-muted-foreground">
                      Get notified when you complete challenges or earn badges
                    </div>
                  </div>
                  <Switch id="achievements" defaultChecked />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="new-exercises">New Exercise Alerts</Label>
                    <div className="text-sm text-muted-foreground">
                      Receive alerts when new coding exercises are available
                    </div>
                  </div>
                  <Switch id="new-exercises" defaultChecked />
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button>Save Changes</Button>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
} 