"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"

export default function QuerySettingsPage() {
  return (
    <div className="container py-8 max-w-screen-xl">
      <div className="flex flex-col space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Query Settings</h1>
          <p className="text-muted-foreground">
            Customize your Socratic learning experience and discussion preferences.
          </p>
        </div>

        <Tabs defaultValue="general">
          <div className="flex items-center">
            <TabsList>
              <TabsTrigger value="general">General</TabsTrigger>
              <TabsTrigger value="model">AI Model</TabsTrigger>
              <TabsTrigger value="privacy">Privacy</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="general" className="mt-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Conversation Settings</CardTitle>
                <CardDescription>
                  Customize how the Socratic discussion system works
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="discussion-style">Discussion Style</Label>
                    <div className="text-sm text-muted-foreground">
                      Choose your preferred teaching style for discussions
                    </div>
                  </div>
                  <RadioGroup defaultValue="socratic" className="flex">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="socratic" id="socratic" />
                      <Label htmlFor="socratic">Socratic</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="instructive" id="instructive" />
                      <Label htmlFor="instructive">Instructive</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="exploratory" id="exploratory" />
                      <Label htmlFor="exploratory">Exploratory</Label>
                    </div>
                  </RadioGroup>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="citations">Show Source Citations</Label>
                    <div className="text-sm text-muted-foreground">
                      Display citations for information from your documents
                    </div>
                  </div>
                  <Switch id="citations" defaultChecked />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="followup">Suggested Follow-ups</Label>
                    <div className="text-sm text-muted-foreground">
                      Show suggested follow-up questions during discussions
                    </div>
                  </div>
                  <Switch id="followup" defaultChecked />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="model" className="mt-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>AI Model Settings</CardTitle>
                <CardDescription>
                  Configure the AI model used for discussions
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="model">AI Model</Label>
                    <div className="text-sm text-muted-foreground">
                      Select which AI model to use for discussions
                    </div>
                  </div>
                  <RadioGroup defaultValue="gpt4" className="flex">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="gpt3" id="gpt3" />
                      <Label htmlFor="gpt3">GPT-3.5</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="gpt4" id="gpt4" />
                      <Label htmlFor="gpt4">GPT-4</Label>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <RadioGroupItem value="claude" id="claude" />
                      <Label htmlFor="claude">Claude</Label>
                    </div>
                  </RadioGroup>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="context">Use Document Context</Label>
                    <div className="text-sm text-muted-foreground">
                      Include your document library as context for discussions
                    </div>
                  </div>
                  <Switch id="context" defaultChecked />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Custom System Prompt</CardTitle>
                <CardDescription>
                  Define a custom instruction for the AI assistant
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="You are a helpful AI tutor specializing in Socratic teaching. Guide students to understanding through thoughtful questions rather than direct answers."
                  className="min-h-[100px]"
                />
                <div className="mt-2 text-sm text-muted-foreground">
                  This will override the default system prompt.
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button>Save Changes</Button>
            </div>
          </TabsContent>

          <TabsContent value="privacy" className="mt-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Privacy Settings</CardTitle>
                <CardDescription>
                  Manage how your conversation data is used
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="save-history">Save Conversation History</Label>
                    <div className="text-sm text-muted-foreground">
                      Store past conversations for future reference
                    </div>
                  </div>
                  <Switch id="save-history" defaultChecked />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="improve">Help Improve the AI</Label>
                    <div className="text-sm text-muted-foreground">
                      Allow anonymized conversations to improve AI models
                    </div>
                  </div>
                  <Switch id="improve" defaultChecked />
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button variant="outline" className="mr-2">Reset All Data</Button>
              <Button>Save Changes</Button>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
} 