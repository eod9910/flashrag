"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { BookOpen, ChevronLeft, Search } from "lucide-react"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { useParams } from "next/navigation"

// Sample data for demonstration - organized by subject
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

export default function SubjectPage() {
  const params = useParams<{ id: string }>()
  const [searchTerm, setSearchTerm] = useState("")

  // Find the subject based on the ID from the URL
  const subject = subjects.find((s) => s.id === Number.parseInt(params.id)) || subjects[0]

  // Filter decks based on search term
  const filteredDecks = subject.decks.filter(
    (deck) =>
      deck.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      deck.description.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  return (
    <div className="container py-6 pt-16">
      <div className="flex items-center gap-2 mb-2">
        <SidebarTrigger className="md:hidden mr-2" />
        <Button variant="ghost" size="sm" asChild className="gap-1">
          <Link href="/study">
            <ChevronLeft className="h-4 w-4" />
            Back to Subjects
          </Link>
        </Button>
      </div>

      <div className="flex items-center gap-3 mb-6">
        <span className="text-3xl">{subject.icon}</span>
        <h1 className="text-3xl font-bold">{subject.name}</h1>
      </div>

      <p className="text-muted-foreground mb-6">{subject.description}</p>

      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={`Search ${subject.name} decks...`}
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Button asChild>
          <Link href={`/upload?subject=${subject.id}`}>Create New {subject.name} Deck</Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredDecks.length === 0 ? (
          <div className="col-span-full text-center py-12">
            <p className="text-muted-foreground">No decks found matching your search.</p>
          </div>
        ) : (
          filteredDecks.map((deck) => (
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
                  <Link href={`/study/${deck.id}`}>{deck.progress > 0 ? "Continue" : "Start Studying"}</Link>
                </Button>
              </CardFooter>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
