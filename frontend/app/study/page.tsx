"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { BookOpen, ChevronDown, ChevronRight, Search } from "lucide-react"
import { SidebarTrigger } from "@/components/ui/sidebar"

// Move the subjects array definition to the top of the component, before any state that references it
const subjects = [
  {
    id: 1,
    name: "Biology",
    description: "Study of living organisms",
    totalDecks: 3,
    totalCards: 120,
    icon: "🧬",
    decks: [
      {
        id: 101,
        title: "Biology 101",
        description: "Introduction to cellular biology and organisms",
        cards: 42,
        progress: 65,
        lastStudied: "2 hours ago",
      },
      {
        id: 102,
        title: "Biology 201",
        description: "Advanced cellular structures and functions",
        cards: 38,
        progress: 30,
        lastStudied: "3 days ago",
      },
      {
        id: 103,
        title: "Genetics",
        description: "Principles of inheritance and genetic variation",
        cards: 40,
        progress: 15,
        lastStudied: "1 week ago",
      },
    ],
  },
  {
    id: 2,
    name: "History",
    description: "Study of past events",
    totalDecks: 4,
    totalCards: 156,
    icon: "📜",
    decks: [
      {
        id: 201,
        title: "World History",
        description: "Major historical events and civilizations",
        cards: 48,
        progress: 40,
        lastStudied: "Yesterday",
      },
      {
        id: 202,
        title: "American History",
        description: "History of the United States",
        cards: 36,
        progress: 75,
        lastStudied: "4 days ago",
      },
      {
        id: 203,
        title: "Ancient Civilizations",
        description: "Early human societies and empires",
        cards: 45,
        progress: 20,
        lastStudied: "2 weeks ago",
      },
      {
        id: 204,
        title: "Civil War",
        description: "American Civil War 1861-1865",
        cards: 27,
        progress: 0,
        lastStudied: "Never",
      },
    ],
  },
  {
    id: 3,
    name: "Chemistry",
    description: "Study of matter and its properties",
    totalDecks: 2,
    totalCards: 86,
    icon: "⚗️",
    decks: [
      {
        id: 301,
        title: "Chemistry Basics",
        description: "Fundamental concepts in chemistry",
        cards: 36,
        progress: 85,
        lastStudied: "3 days ago",
      },
      {
        id: 302,
        title: "Organic Chemistry",
        description: "Study of carbon compounds",
        cards: 50,
        progress: 10,
        lastStudied: "1 month ago",
      },
    ],
  },
  {
    id: 4,
    name: "Physics",
    description: "Study of matter, energy, and the fundamental forces",
    totalDecks: 2,
    totalCards: 94,
    icon: "🔭",
    decks: [
      {
        id: 401,
        title: "Physics Fundamentals",
        description: "Basic principles of physics",
        cards: 44,
        progress: 50,
        lastStudied: "1 week ago",
      },
      {
        id: 402,
        title: "Quantum Mechanics",
        description: "Introduction to quantum theory",
        cards: 50,
        progress: 5,
        lastStudied: "2 months ago",
      },
    ],
  },
  {
    id: 5,
    name: "Mathematics",
    description: "Study of numbers, quantities, and shapes",
    totalDecks: 3,
    totalCards: 112,
    icon: "🔢",
    decks: [
      {
        id: 501,
        title: "Algebra",
        description: "Study of mathematical symbols and rules",
        cards: 38,
        progress: 60,
        lastStudied: "5 days ago",
      },
      {
        id: 502,
        title: "Calculus",
        description: "Study of continuous change",
        cards: 42,
        progress: 25,
        lastStudied: "2 weeks ago",
      },
      {
        id: 503,
        title: "Geometry",
        description: "Study of shapes and their properties",
        cards: 32,
        progress: 40,
        lastStudied: "10 days ago",
      },
    ],
  },
]

export default function StudyPage() {
  const [searchTerm, setSearchTerm] = useState("")

  // Now subjects is defined before we use it here
  const [expandedSubjects, setExpandedSubjects] = useState<Record<number, boolean>>(() => {
    // Initialize with all subjects expanded by default
    const expanded: Record<number, boolean> = {}
    subjects.forEach((subject) => {
      expanded[subject.id] = true
    })
    return expanded
  })

  // Add a function to toggle subject expansion
  const toggleSubject = (subjectId: number) => {
    setExpandedSubjects((prev) => ({
      ...prev,
      [subjectId]: !prev[subjectId],
    }))
  }

  // Filter subjects and decks based on search term
  const filteredSubjects = subjects
    .map((subject) => ({
      ...subject,
      decks: subject.decks.filter(
        (deck) =>
          deck.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          deck.description.toLowerCase().includes(searchTerm.toLowerCase()),
      ),
    }))
    .filter(
      (subject) =>
        subject.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        subject.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        subject.decks.length > 0,
    )

  return (
    <div className="container py-6 pt-16">
      <div className="flex items-center gap-2 mb-6">
        <SidebarTrigger className="md:hidden mr-2" />
        <h1 className="text-3xl font-bold">Study Library</h1>
      </div>

      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search subjects or decks..."
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Button asChild>
          <Link href="/upload">Create New Deck</Link>
        </Button>
      </div>

      <Tabs defaultValue="subjects">
        <TabsList className="mb-6">
          <TabsTrigger value="subjects">By Subject</TabsTrigger>
          <TabsTrigger value="recent">Recently Studied</TabsTrigger>
          <TabsTrigger value="progress">In Progress</TabsTrigger>
        </TabsList>

        <TabsContent value="subjects">
          {/* Fixed container to ensure consistent layout */}
          <div className="w-full">
            {filteredSubjects.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">No subjects or decks found matching your search.</p>
              </div>
            ) : (
              <div className="flex flex-col w-full space-y-8">
                {filteredSubjects.map((subject) => (
                  <div key={subject.id} className="w-full">
                    {/* Subject header - always full width */}
                    <div className="w-full border border-border rounded-lg p-4">
                      <div className="flex items-center gap-2 cursor-pointer" onClick={() => toggleSubject(subject.id)}>
                        <span className="text-2xl">{subject.icon}</span>
                        <h2 className="text-2xl font-semibold">{subject.name}</h2>
                        <Button variant="ghost" size="sm" className="ml-2 h-8 w-8 p-0">
                          {expandedSubjects[subject.id] ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </Button>
                        <Badge variant="outline" className="ml-auto">
                          {subject.totalDecks} {subject.totalDecks === 1 ? "deck" : "decks"}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground mt-2">{subject.description}</p>
                    </div>

                    {/* Subject content - only shown when expanded */}
                    {expandedSubjects[subject.id] && (
                      <div className="w-full mt-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {/* Subject overview card */}
                          <Card className="bg-muted/50">
                            <CardHeader>
                              <CardTitle>Subject Overview</CardTitle>
                              <CardDescription>All decks in {subject.name}</CardDescription>
                            </CardHeader>
                            <CardContent>
                              <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                  <span>Total Decks:</span>
                                  <Badge variant="outline">{subject.totalDecks}</Badge>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span>Total Cards:</span>
                                  <Badge variant="outline">{subject.totalCards}</Badge>
                                </div>
                              </div>
                            </CardContent>
                            <CardFooter>
                              <Button asChild variant="outline" className="w-full">
                                <Link href={`/study/subjects/${subject.id}`}>
                                  View All Decks
                                  <ChevronRight className="ml-2 h-4 w-4" />
                                </Link>
                              </Button>
                            </CardFooter>
                          </Card>

                          {/* Individual deck cards */}
                          {subject.decks.map((deck) => (
                            <Card key={deck.id}>
                              <CardHeader>
                                <CardTitle>{deck.title}</CardTitle>
                                <CardDescription>{deck.description}</CardDescription>
                              </CardHeader>
                              <CardContent>
                                <div className="space-y-4">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center">
                                      <BookOpen className="h-4 w-4 mr-1 text-muted-foreground" />
                                      <span>{deck.cards} cards</span>
                                    </div>
                                    <Badge variant={deck.progress > 0 ? "default" : "outline"}>
                                      {deck.progress > 0 ? `${deck.progress}%` : "Not Started"}
                                    </Badge>
                                  </div>
                                  <div className="text-sm text-muted-foreground">Last studied: {deck.lastStudied}</div>
                                </div>
                              </CardContent>
                              <CardFooter>
                                <Button asChild className="w-full">
                                  <Link href={`/study/${deck.id}`}>
                                    {deck.progress > 0 ? "Continue" : "Start Studying"}
                                  </Link>
                                </Button>
                              </CardFooter>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="recent">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {subjects
              .flatMap((subject) =>
                subject.decks.map((deck) => ({
                  ...deck,
                  subject: subject.name,
                  subjectIcon: subject.icon,
                })),
              )
              .sort((a, b) => {
                // Sort by most recently studied
                if (a.lastStudied.includes("hour") && !b.lastStudied.includes("hour")) return -1
                if (!a.lastStudied.includes("hour") && b.lastStudied.includes("hour")) return 1
                if (a.lastStudied.includes("Yesterday") && !b.lastStudied.includes("Yesterday")) return -1
                if (a.lastStudied.includes("Never")) return 1
                if (b.lastStudied.includes("Never")) return -1
                return 0
              })
              .slice(0, 6)
              .map((deck) => (
                <Card key={deck.id}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle>{deck.title}</CardTitle>
                        <CardDescription>{deck.description}</CardDescription>
                      </div>
                      <Badge className="flex items-center gap-1">
                        <span>{deck.subjectIcon}</span> {deck.subject}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <BookOpen className="h-4 w-4 mr-1 text-muted-foreground" />
                          <span>{deck.cards} cards</span>
                        </div>
                        <Badge variant={deck.progress > 0 ? "default" : "outline"}>
                          {deck.progress > 0 ? `${deck.progress}%` : "Not Started"}
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">Last studied: {deck.lastStudied}</div>
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button asChild className="w-full">
                      <Link href={`/study/${deck.id}`}>{deck.progress > 0 ? "Continue" : "Start Studying"}</Link>
                    </Button>
                  </CardFooter>
                </Card>
              ))}
          </div>
        </TabsContent>

        <TabsContent value="progress">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {subjects
              .flatMap((subject) =>
                subject.decks.map((deck) => ({
                  ...deck,
                  subject: subject.name,
                  subjectIcon: subject.icon,
                })),
              )
              .filter((deck) => deck.progress > 0 && deck.progress < 100)
              .sort((a, b) => b.progress - a.progress)
              .map((deck) => (
                <Card key={deck.id}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle>{deck.title}</CardTitle>
                        <CardDescription>{deck.description}</CardDescription>
                      </div>
                      <Badge className="flex items-center gap-1">
                        <span>{deck.subjectIcon}</span> {deck.subject}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <BookOpen className="h-4 w-4 mr-1 text-muted-foreground" />
                          <span>{deck.cards} cards</span>
                        </div>
                        <Badge>{deck.progress}%</Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">Last studied: {deck.lastStudied}</div>
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button asChild className="w-full">
                      <Link href={`/study/${deck.id}`}>Continue</Link>
                    </Button>
                  </CardFooter>
                </Card>
              ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
