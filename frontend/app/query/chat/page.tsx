"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import axios from "axios"
import { ResizableBox } from 'react-resizable';
import 'react-resizable/css/styles.css';
import { DiscussionAIAssistant } from "@/components/query/discussion-ai-assistant"
import { DiscussionWorkspace, type LibraryDocument } from "@/components/query/discussion-workspace"

interface DiscussionTopic {
  topic: string
  question: string
  level: "basic" | "intermediate" | "advanced"
}

export default function QueryChatPage() {
  const searchParams = useSearchParams()
  const requestedDocId = searchParams.get("docId")

  const [currentTopic, setCurrentTopic] = useState<DiscussionTopic | undefined>()
  // State for the currently selected document (lifted from Workspace)
  const [activeDocument, setActiveDocument] = useState<LibraryDocument | null>(null);

  // Arriving from "Discuss" on a document means that document is already chosen;
  // load it rather than presenting the library again.
  useEffect(() => {
    if (!requestedDocId) return
    let cancelled = false

    axios
      .get("/api/documents/library")
      .then((response) => {
        if (cancelled) return
        const statuses = response.data?.statuses || {}
        const all = Object.values(statuses).flat() as LibraryDocument[]
        const match = all.find((doc) => doc.id === requestedDocId)
        if (match) setActiveDocument(match)
      })
      .catch(() => {
        // Leaving activeDocument null falls back to the library picker.
      })

    return () => {
      cancelled = true
    }
  }, [requestedDocId]);
  // State for the width of the assistant panel
  const [assistantWidth, setAssistantWidth] = useState(350); // Initial width 
  const [workspaceWidth, setWorkspaceWidth] = useState(Number.POSITIVE_INFINITY); // Initialize to infinity, will be calculated
  
  const handleTopicSelect = (topic: DiscussionTopic) => {
    setCurrentTopic(topic)
    // Optionally clear active document when a new discussion topic is selected
    setActiveDocument(null);
  }
  
  // Handler to update the active document (to be passed to Workspace)
  const handleDocumentSelect = (doc: LibraryDocument | null) => {
    setActiveDocument(doc);
  };

  const handleResize = (event: React.SyntheticEvent, { size }: { size: { width: number, height: number } }) => {
    setAssistantWidth(size.width);
    // Optionally adjust workspace width dynamically if needed, though grid might handle it
    // Consider the gap size in calculations if implementing manual workspace width adjustment
  };

  return (
    <div className="container max-w-screen-xl mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Socratic Discussion</h1>
      </div>

      <div 
         className="grid gap-6"
         style={{ gridTemplateColumns: `${assistantWidth}px 1fr`}}
      >
        <ResizableBox
          width={assistantWidth} 
          height={650}
          axis="x"
          minConstraints={[250, 650]}
          maxConstraints={[800, 650]}
          resizeHandles={['e']}
          className="overflow-hidden border-r border-border bg-background"
          onResize={handleResize}
        >
          <div className="h-full">
              <DiscussionAIAssistant 
                onTopicSelect={handleTopicSelect} 
                activeDocument={activeDocument}
                queryType="document_query"
              />
          </div>
        </ResizableBox>
        
        <div className="h-[650px]">
          <DiscussionWorkspace 
            topic={currentTopic} 
            activeDocument={activeDocument} 
            onDocumentSelect={handleDocumentSelect} 
          />
        </div>
      </div>
      
      <div className="mt-8 text-center text-muted-foreground">
        <p>
          Engage in Socratic discussions about your learning materials. The AI will help guide your thinking with
          thought-provoking questions and references to relevant documents in your library.
        </p>
      </div>
    </div>
  )
} 
