"use client"

import type React from "react"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { FileText, Upload, X, FileCheck, Loader2, FileSpreadsheet, Info, Library, Settings, Sparkles } from "lucide-react"
import { uploadDocument } from "@/lib/document-service"
import Link from "next/link"

// API endpoint configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export default function DocumentManagementPage() {
  return (
    <div className="container p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Document Module</h1>
        <p className="text-muted-foreground">Upload and manage your documents for flashcard generation and learning</p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-primary" />
              Upload Documents
            </CardTitle>
            <CardDescription>Upload new files to generate flashcards</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Upload PDF, DOC, TXT, or Excel files to automatically generate flashcards using advanced AI processing.
            </p>
            <ul className="text-sm space-y-1 list-disc pl-5 mb-4">
              <li>Multiple file formats supported</li>
              <li>Customizable processing options</li>
              <li>AI-powered extraction and analysis</li>
            </ul>
          </CardContent>
          <CardFooter>
            <Button asChild className="w-full">
              <Link href="/upload/new">Upload New Documents</Link>
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Library className="h-5 w-5 text-primary" />
              Document Library
            </CardTitle>
            <CardDescription>Browse and manage your documents</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Access all your uploaded documents, view their status, and manage generated flashcards.
            </p>
            <ul className="text-sm space-y-1 list-disc pl-5 mb-4">
              <li>View all uploaded documents</li>
              <li>Check processing status</li>
              <li>Delete or update documents</li>
            </ul>
          </CardContent>
          <CardFooter>
            <Button asChild variant="outline" className="w-full">
              <Link href="/upload/library">View Library</Link>
            </Button>
          </CardFooter>
        </Card>

        <Card className="border-primary/50 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Generate Study Materials
            </CardTitle>
            <CardDescription>Create CRDs, flashcards, and synopses</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Generate smart flashcards, competency requirement documents (CRDs), and chapter synopses from your documents.
            </p>
            <ul className="text-sm space-y-1 list-disc pl-5 mb-4">
              <li>AI-powered CRD generation</li>
              <li>Smart flashcards per chapter</li>
              <li>Bulk generation with progress tracking</li>
            </ul>
          </CardContent>
          <CardFooter>
            <Button asChild className="w-full">
              <Link href="/upload/study-materials">Generate Materials</Link>
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-primary" />
              Processing Settings
            </CardTitle>
            <CardDescription>Configure document processing options</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Customize how your documents are processed, set default options, and manage API configurations.
            </p>
            <ul className="text-sm space-y-1 list-disc pl-5 mb-4">
              <li>Set default document settings</li>
              <li>Configure AI processing options</li>
              <li>Manage API keys and connections</li>
            </ul>
          </CardContent>
          <CardFooter>
            <Button asChild variant="outline" className="w-full">
              <Link href="/upload/settings">Configure Settings</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
      
      <div className="mt-12">
        <h2 className="text-xl font-semibold mb-4">Recent Documents</h2>
        <div className="border rounded-lg overflow-hidden">
          <div className="grid grid-cols-4 gap-4 p-4 bg-muted font-medium">
            <div>Document Name</div>
            <div>Date Uploaded</div>
            <div>Status</div>
            <div className="text-right">Actions</div>
          </div>
          
          <div className="divide-y">
            {recentDocuments.map((doc) => (
              <div key={doc.id} className="grid grid-cols-4 gap-4 p-4 items-center">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span>{doc.name}</span>
                </div>
                <div className="text-muted-foreground">{doc.uploadDate}</div>
                <div>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${doc.statusClass}`}>
                    {doc.status}
                  </span>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm">View</Button>
                  <Button variant="ghost" size="sm">Study</Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// Sample data for recent documents
const recentDocuments = [
  {
    id: 1,
    name: "Biology Textbook Chapter 3.pdf",
    uploadDate: "Today, 2:30 PM",
    status: "Processing",
    statusClass: "bg-amber-100 text-amber-800"
  },
  {
    id: 2,
    name: "Physics Formulas.docx",
    uploadDate: "Yesterday",
    status: "Complete",
    statusClass: "bg-green-100 text-green-800"
  },
  {
    id: 3,
    name: "History Notes.pdf",
    uploadDate: "May 1, 2023",
    status: "Complete",
    statusClass: "bg-green-100 text-green-800"
  },
  {
    id: 4,
    name: "Spanish Vocabulary.xlsx",
    uploadDate: "April 28, 2023",
    status: "Failed",
    statusClass: "bg-red-100 text-red-800"
  }
]
