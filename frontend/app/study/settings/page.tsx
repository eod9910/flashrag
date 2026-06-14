"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Slider } from "@/components/ui/slider"

export default function FlashcardSettingsPage() {
  return (
    <div className="container py-8 max-w-screen-xl">
      <div className="flex flex-col space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Flashcard Settings</h1>
          <p className="text-muted-foreground">
            Customize your flashcard study experience and preferences.
          </p>
        </div>

        <Tabs defaultValue="study">
          <div className="flex items-center">
            <TabsList>
              <TabsTrigger value="study">Study Mode</TabsTrigger>
              <TabsTrigger value="appearance">Appearance</TabsTrigger>
              <TabsTrigger value="reminders">Reminders</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="study" className="mt-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Study Method</CardTitle>
                <CardDescription>
                  Configure how flashcards are presented and scheduled
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="method">Learning Method</Label>
                    <div className="text-sm text-muted-foreground">
                      Choose your preferred flashcard learning method
                    </div>
                  </div>
                  <RadioGroup defaultValue="spaced" className="flex">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="spaced" id="spaced" />
                      <Label htmlFor="spaced">Spaced Repetition</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="standard" id="standard" />
                      <Label htmlFor="standard">Standard</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="writing" id="writing" />
                      <Label htmlFor="writing">Writing Mode</Label>
                    </div>
                  </RadioGroup>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="new-cards">New Cards per Day</Label>
                    <div className="text-sm text-muted-foreground">
                      Maximum number of new cards to show each day
                    </div>
                  </div>
                  <div className="w-[200px]">
                    <Slider defaultValue={[20]} max={50} step={5} />
                    <div className="flex justify-between mt-1 text-xs text-muted-foreground">
                      <span>5</span>
                      <span>20</span>
                      <span>50</span>
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="reviews">Reviews per Day</Label>
                    <div className="text-sm text-muted-foreground">
                      Maximum number of review cards to show each day
                    </div>
                  </div>
                  <div className="w-[200px]">
                    <Slider defaultValue={[100]} max={200} step={10} />
                    <div className="flex justify-between mt-1 text-xs text-muted-foreground">
                      <span>20</span>
                      <span>100</span>
                      <span>200</span>
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="auto-play">Auto-advance Cards</Label>
                    <div className="text-sm text-muted-foreground">
                      Automatically move to the next card after answering
                    </div>
                  </div>
                  <Switch id="auto-play" defaultChecked />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="appearance" className="mt-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Card Appearance</CardTitle>
                <CardDescription>
                  Customize how flashcards look and display
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="font-size">Text Size</Label>
                    <div className="text-sm text-muted-foreground">
                      Adjust the text size on flashcards
                    </div>
                  </div>
                  <RadioGroup defaultValue="medium" className="flex">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="small" id="small" />
                      <Label htmlFor="small">Small</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="medium" id="medium" />
                      <Label htmlFor="medium">Medium</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="large" id="large" />
                      <Label htmlFor="large">Large</Label>
                    </div>
                  </RadioGroup>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="card-style">Card Style</Label>
                    <div className="text-sm text-muted-foreground">
                      Choose the visual style for flashcards
                    </div>
                  </div>
                  <RadioGroup defaultValue="classic" className="flex">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="classic" id="classic" />
                      <Label htmlFor="classic">Classic</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="modern" id="modern" />
                      <Label htmlFor="modern">Modern</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="minimal" id="minimal" />
                      <Label htmlFor="minimal">Minimal</Label>
                    </div>
                  </RadioGroup>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="card-flip">Card Flip Animation</Label>
                    <div className="text-sm text-muted-foreground">
                      Enable flip animation when revealing answers
                    </div>
                  </div>
                  <Switch id="card-flip" defaultChecked />
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button>Save Changes</Button>
            </div>
          </TabsContent>

          <TabsContent value="reminders" className="mt-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Study Reminders</CardTitle>
                <CardDescription>
                  Configure reminders for your flashcard studies
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="daily">Daily Reminders</Label>
                    <div className="text-sm text-muted-foreground">
                      Receive daily reminders to study your flashcards
                    </div>
                  </div>
                  <Switch id="daily" defaultChecked />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="streak">Streak Notifications</Label>
                    <div className="text-sm text-muted-foreground">
                      Get notified about your study streak status
                    </div>
                  </div>
                  <Switch id="streak" defaultChecked />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="due">Due Cards Notifications</Label>
                    <div className="text-sm text-muted-foreground">
                      Receive alerts when you have many due cards
                    </div>
                  </div>
                  <Switch id="due" defaultChecked />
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