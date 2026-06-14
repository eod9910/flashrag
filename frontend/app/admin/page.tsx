"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Check, Edit, FileText, Loader2, Save, Trash, User, X } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { SidebarTrigger } from "@/components/ui/sidebar"

export default function AdminPage() {
  const [selectedTab, setSelectedTab] = useState("flashcards")
  const [editingCard, setEditingCard] = useState<number | null>(null)
  const { toast } = useToast()

  // Sample data for demonstration
  const pendingFlashcards = [
    {
      id: 1,
      question: "What is the process by which plants convert light energy into chemical energy?",
      answer: "Photosynthesis",
      source: "Biology 101",
      confidence: 0.92,
    },
    {
      id: 2,
      question: "What is the powerhouse of the cell?",
      answer: "Mitochondria",
      source: "Biology 101",
      confidence: 0.95,
    },
    {
      id: 3,
      question: "What is the chemical symbol for gold?",
      answer: "Au",
      source: "Chemistry Basics",
      confidence: 0.98,
    },
  ]

  const users = [
    {
      id: 1,
      name: "John Doe",
      email: "john@example.com",
      role: "Student",
      progress: 68,
      lastActive: "Today",
    },
    {
      id: 2,
      name: "Jane Smith",
      email: "jane@example.com",
      role: "Teacher",
      progress: 92,
      lastActive: "Yesterday",
    },
    {
      id: 3,
      name: "Bob Johnson",
      email: "bob@example.com",
      role: "Student",
      progress: 45,
      lastActive: "3 days ago",
    },
  ]

  const documents = [
    {
      id: 1,
      name: "Biology 101 Textbook.pdf",
      size: "4.2 MB",
      uploaded: "2 days ago",
      cards: 42,
      status: "Processed",
    },
    {
      id: 2,
      name: "Chemistry Notes.docx",
      size: "1.8 MB",
      uploaded: "Yesterday",
      cards: 28,
      status: "Processing",
    },
    {
      id: 3,
      name: "Physics Formulas.pdf",
      size: "2.5 MB",
      uploaded: "Today",
      cards: 0,
      status: "Queued",
    },
  ]

  const approveCard = (id: number) => {
    toast({
      title: "Flashcard Approved",
      description: "The flashcard has been added to the deck.",
    })
  }

  const rejectCard = (id: number) => {
    toast({
      title: "Flashcard Rejected",
      description: "The flashcard has been removed from the queue.",
    })
  }

  const saveCard = (id: number) => {
    setEditingCard(null)
    toast({
      title: "Flashcard Updated",
      description: "Your changes have been saved.",
    })
  }

  const deleteDocument = (id: number) => {
    toast({
      title: "Document Deleted",
      description: "The document has been removed from the system.",
    })
  }

  return (
    <div className="container py-6">
      <div className="flex items-center gap-2 mb-6">
        <SidebarTrigger className="md:hidden mr-2" />
        <h1 className="text-3xl font-bold">Admin Dashboard</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Pending Flashcards</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">24</div>
            <p className="text-xs text-muted-foreground">Awaiting review</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Documents</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12</div>
            <p className="text-xs text-muted-foreground">3 processing</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Active Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">8</div>
            <p className="text-xs text-muted-foreground">2 new this week</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">System Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-500">Online</div>
            <p className="text-xs text-muted-foreground">All services operational</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="flashcards">Flashcard Review</TabsTrigger>
          <TabsTrigger value="users">User Management</TabsTrigger>
          <TabsTrigger value="documents">Document Management</TabsTrigger>
          <TabsTrigger value="settings">System Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="flashcards">
          <Card>
            <CardHeader>
              <CardTitle>Pending Flashcards</CardTitle>
              <CardDescription>Review and approve automatically generated flashcards</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {pendingFlashcards.map((card) => (
                  <Card key={card.id}>
                    <CardContent className="pt-6">
                      {editingCard === card.id ? (
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label htmlFor={`question-${card.id}`}>Question</Label>
                            <Textarea id={`question-${card.id}`} defaultValue={card.question} rows={2} />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`answer-${card.id}`}>Answer</Label>
                            <Textarea id={`answer-${card.id}`} defaultValue={card.answer} rows={2} />
                          </div>
                          <div className="flex justify-end gap-2">
                            <Button variant="outline" onClick={() => setEditingCard(null)}>
                              Cancel
                            </Button>
                            <Button onClick={() => saveCard(card.id)} className="gap-2">
                              <Save className="h-4 w-4" />
                              Save Changes
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <h3 className="font-medium">Question:</h3>
                              <p className="mt-1">{card.question}</p>
                            </div>
                            <Badge variant="outline">{Math.round(card.confidence * 100)}% confidence</Badge>
                          </div>
                          <div className="mb-4">
                            <h3 className="font-medium">Answer:</h3>
                            <p className="mt-1">{card.answer}</p>
                          </div>
                          <div className="flex items-center text-sm text-muted-foreground">
                            <FileText className="h-4 w-4 mr-1" />
                            <span>Source: {card.source}</span>
                          </div>
                        </>
                      )}
                    </CardContent>
                    {editingCard !== card.id && (
                      <CardFooter className="flex justify-between">
                        <Button variant="outline" onClick={() => setEditingCard(card.id)} className="gap-2">
                          <Edit className="h-4 w-4" />
                          Edit
                        </Button>
                        <div className="flex gap-2">
                          <Button variant="destructive" onClick={() => rejectCard(card.id)} className="gap-2">
                            <X className="h-4 w-4" />
                            Reject
                          </Button>
                          <Button onClick={() => approveCard(card.id)} className="gap-2">
                            <Check className="h-4 w-4" />
                            Approve
                          </Button>
                        </div>
                      </CardFooter>
                    )}
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle>User Management</CardTitle>
              <CardDescription>Manage user accounts and permissions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {users.map((user) => (
                  <div key={user.id} className="flex items-center justify-between p-4 border rounded-md">
                    <div className="flex items-center gap-3">
                      <div className="bg-primary/10 p-2 rounded-full">
                        <User className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{user.name}</p>
                        <p className="text-sm text-muted-foreground">{user.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right mr-4">
                        <Badge variant={user.role === "Teacher" ? "default" : "secondary"}>{user.role}</Badge>
                        <p className="text-sm text-muted-foreground mt-1">Last active: {user.lastActive}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm">
                          Edit
                        </Button>
                        <Button variant="destructive" size="sm">
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
            <CardFooter>
              <Button className="ml-auto">Add New User</Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <Card>
            <CardHeader>
              <CardTitle>Document Management</CardTitle>
              <CardDescription>Manage uploaded documents and processing status</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {documents.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between p-4 border rounded-md">
                    <div className="flex items-center gap-3">
                      <div className="bg-primary/10 p-2 rounded-full">
                        <FileText className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{doc.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {doc.size} • Uploaded {doc.uploaded}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right mr-4">
                        <Badge
                          variant={
                            doc.status === "Processed"
                              ? "default"
                              : doc.status === "Processing"
                                ? "secondary"
                                : "outline"
                          }
                        >
                          {doc.status === "Processing" && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
                          {doc.status}
                        </Badge>
                        <p className="text-sm text-muted-foreground mt-1">{doc.cards} cards generated</p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" disabled={doc.status !== "Processed"}>
                          View Cards
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => deleteDocument(doc.id)}>
                          <Trash className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>RAG Configuration</CardTitle>
                <CardDescription>Configure the Retrieval-Augmented Generation settings</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="embedding-model">Embedding Model</Label>
                  <Select defaultValue="openai">
                    <SelectTrigger id="embedding-model">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="openai">OpenAI Embeddings</SelectItem>
                      <SelectItem value="local">Local Embeddings</SelectItem>
                      <SelectItem value="huggingface">HuggingFace Embeddings</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="api-key">OpenAI API Key</Label>
                  <Input id="api-key" type="password" value="••••••••••••••••••••••" />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="chunk-size">Chunk Size</Label>
                  <Select defaultValue="512">
                    <SelectTrigger id="chunk-size">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="256">256 tokens</SelectItem>
                      <SelectItem value="512">512 tokens</SelectItem>
                      <SelectItem value="1024">1024 tokens</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="chunk-overlap">Chunk Overlap</Label>
                  <Select defaultValue="50">
                    <SelectTrigger id="chunk-overlap">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">0 tokens</SelectItem>
                      <SelectItem value="50">50 tokens</SelectItem>
                      <SelectItem value="100">100 tokens</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between">
                  <Label htmlFor="auto-approve">Auto-approve Flashcards</Label>
                  <Switch id="auto-approve" />
                </div>
              </CardContent>
              <CardFooter>
                <Button className="ml-auto">Save Settings</Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>System Settings</CardTitle>
                <CardDescription>Configure general system settings</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="max-upload-size">Maximum Upload Size (MB)</Label>
                  <Input id="max-upload-size" type="number" defaultValue="10" />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="max-concurrent">Max Concurrent Processing</Label>
                  <Input id="max-concurrent" type="number" defaultValue="3" />
                </div>

                <div className="flex items-center justify-between">
                  <Label htmlFor="maintenance-mode">Maintenance Mode</Label>
                  <Switch id="maintenance-mode" />
                </div>

                <div className="flex items-center justify-between">
                  <Label htmlFor="debug-mode">Debug Mode</Label>
                  <Switch id="debug-mode" />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="backup-frequency">Backup Frequency</Label>
                  <Select defaultValue="daily">
                    <SelectTrigger id="backup-frequency">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hourly">Hourly</SelectItem>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
              <CardFooter className="flex justify-between">
                <Button variant="outline">Reset to Defaults</Button>
                <Button>Save Settings</Button>
              </CardFooter>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
