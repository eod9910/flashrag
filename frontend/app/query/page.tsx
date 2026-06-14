"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Loader2, Search, Plus, BookOpen, FileText } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { SidebarTrigger } from "@/components/ui/sidebar"
import Link from "next/link"
import { MessageSquare, History, BookmarkIcon } from "lucide-react"

export default function QueryOverviewPage() {
  return (
    <div className="container p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Query Module</h1>
        <p className="text-muted-foreground">Ask questions about your documents and get accurate answers from your knowledge base</p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              Chat with Documents
            </CardTitle>
            <CardDescription>Interactive chat with your knowledge base</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Have a conversation with an AI that has access to all your documents. Ask questions, get explanations, and explore concepts interactively.
            </p>
            <ul className="text-sm space-y-1 list-disc pl-5 mb-4">
              <li>Natural language conversation</li>
              <li>Asks follow-up questions</li>
              <li>Sources and citations provided</li>
            </ul>
          </CardContent>
          <CardFooter>
            <Button asChild className="w-full">
              <Link href="/query/chat">Start Chat</Link>
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Chat History
            </CardTitle>
            <CardDescription>View your previous conversations</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Access your previous conversations, continue where you left off, or review earlier explanations.
            </p>
            <ul className="text-sm space-y-1 list-disc pl-5 mb-4">
              <li>Browse all past conversations</li>
              <li>Pick up where you left off</li>
              <li>Organize by date or topic</li>
            </ul>
          </CardContent>
          <CardFooter>
            <Button asChild variant="outline" className="w-full">
              <Link href="/query/history">View History</Link>
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookmarkIcon className="h-5 w-5 text-primary" />
              Saved Answers
            </CardTitle>
            <CardDescription>Access saved responses and important insights</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Quickly access your saved responses and important explanations from past conversations.
            </p>
            <ul className="text-sm space-y-1 list-disc pl-5 mb-4">
              <li>Bookmark important explanations</li>
              <li>Organize by categories or tags</li>
              <li>Export for reference</li>
            </ul>
          </CardContent>
          <CardFooter>
            <Button asChild variant="outline" className="w-full">
              <Link href="/query/saved">View Saved</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
      
      <div className="mt-12">
        <h2 className="text-xl font-semibold mb-4">Quick Search</h2>
        <div className="relative max-w-2xl">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-muted-foreground" />
          </div>
          <input 
            type="text" 
            placeholder="Ask a question about your documents..." 
            className="w-full pl-10 pr-4 py-2 border rounded-md" 
          />
          <Button className="absolute right-1 top-1 bottom-1">
            Search
          </Button>
        </div>
        
        <div className="mt-8">
          <h3 className="text-lg font-medium mb-4">Popular Questions</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {popularQuestions.map((q, i) => (
              <Button key={i} variant="outline" className="justify-start h-auto py-3 font-normal">
                <Search className="h-4 w-4 mr-2 flex-shrink-0" />
                <span className="text-left">{q}</span>
              </Button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// Sample data
const popularQuestions = [
  "What are the key concepts in Chapter 3 of my Biology textbook?",
  "Explain the relationship between photosynthesis and cellular respiration",
  "What were the main causes of World War I according to my history notes?",
  "Can you help me understand the quadratic formula from my math notes?"
]
