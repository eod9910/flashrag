"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function MathSettingsPage() {
  return (
    <div className="container py-8 max-w-screen-xl">
      <div className="flex flex-col space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Mathematics Settings</h1>
          <p className="text-muted-foreground">
            Customize your mathematics learning experience and preferences.
          </p>
        </div>

        <Tabs defaultValue="general">
          <div className="flex items-center">
            <TabsList>
              <TabsTrigger value="general">General</TabsTrigger>
              <TabsTrigger value="difficulty">Difficulty</TabsTrigger>
              <TabsTrigger value="notifications">Notifications</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="general" className="mt-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Display Settings</CardTitle>
                <CardDescription>
                  Customize how mathematics content is displayed
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="notation">Mathematical Notation</Label>
                    <div className="text-sm text-muted-foreground">
                      Choose your preferred mathematical notation style
                    </div>
                  </div>
                  <RadioGroup defaultValue="standard" className="flex">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="standard" id="standard" />
                      <Label htmlFor="standard">Standard</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="scientific" id="scientific" />
                      <Label htmlFor="scientific">Scientific</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="engineering" id="engineering" />
                      <Label htmlFor="engineering">Engineering</Label>
                    </div>
                  </RadioGroup>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="animation">Animations</Label>
                    <div className="text-sm text-muted-foreground">
                      Enable animations for mathematical concepts
                    </div>
                  </div>
                  <Switch id="animation" defaultChecked />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="solutions">Step-by-step Solutions</Label>
                    <div className="text-sm text-muted-foreground">
                      Show detailed step-by-step solutions for problems
                    </div>
                  </div>
                  <Switch id="solutions" defaultChecked />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="difficulty" className="mt-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Difficulty Settings</CardTitle>
                <CardDescription>
                  Adjust the difficulty level of mathematics problems
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="difficulty">Default Difficulty</Label>
                    <div className="text-sm text-muted-foreground">
                      Set your default difficulty level for new topics
                    </div>
                  </div>
                  <RadioGroup defaultValue="medium" className="flex">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="easy" id="easy" />
                      <Label htmlFor="easy">Easy</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="medium" id="medium" />
                      <Label htmlFor="medium">Medium</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="hard" id="hard" />
                      <Label htmlFor="hard">Hard</Label>
                    </div>
                  </RadioGroup>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="adaptive">Adaptive Difficulty</Label>
                    <div className="text-sm text-muted-foreground">
                      Automatically adjust difficulty based on performance
                    </div>
                  </div>
                  <Switch id="adaptive" defaultChecked />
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
                  Manage notifications for mathematics learning
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="reminders">Daily Reminders</Label>
                    <div className="text-sm text-muted-foreground">
                      Receive daily reminders to practice mathematics
                    </div>
                  </div>
                  <Switch id="reminders" defaultChecked />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="achievements">Achievement Notifications</Label>
                    <div className="text-sm text-muted-foreground">
                      Get notified when you earn badges or achievements
                    </div>
                  </div>
                  <Switch id="achievements" defaultChecked />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="updates">Content Updates</Label>
                    <div className="text-sm text-muted-foreground">
                      Receive notifications about new math content
                    </div>
                  </div>
                  <Switch id="updates" defaultChecked />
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