"use client"

import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Send, Copy, Check, Zap, BookOpen, Loader2 } from "lucide-react"
import { Card } from "@/components/ui/card"
import type { LibraryDocument } from "@/components/query/discussion-workspace"

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
  reference?: {
    source: string
    text: string
  }
  discussionPrompt?: {
    topic: string
    question: string
    level: "basic" | "intermediate" | "advanced"
  }
}

interface DiscussionAIAssistantProps {
  queryType: string;
  onTopicSelect?: (topic: any) => void;
  activeDocument?: LibraryDocument | null;
}

export function DiscussionAIAssistant({ 
  onTopicSelect,
  activeDocument,
}: DiscussionAIAssistantProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I'm your Socratic learning assistant. I can help you explore subjects through guided discussions and thought-provoking questions. What topic would you like to discuss today?",
      timestamp: new Date(),
    },
  ])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [copiedText, setCopiedText] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null);

  // Poll the library so we can tell the user when docs
  // are still being processed/indexed and might not be queryable yet.
  const [indexingDocs, setIndexingDocs] = useState<LibraryDocument[]>([])

  const fetchLibraryStatuses = useCallback(async () => {
    try {
      const res = await fetch("/api/documents/library")
      if (!res.ok) return
      const data = await res.json()
      const statuses = data?.statuses
      if (!statuses || typeof statuses !== "object") return

      const allDocs: LibraryDocument[] = []
      Object.values(statuses).forEach((list: any) => {
        if (Array.isArray(list)) allDocs.push(...(list as LibraryDocument[]))
      })

      setIndexingDocs(allDocs.filter((d) => d?.status && d.status !== "PROCESSED"))
    } catch {
      // best-effort; ignore
    }
  }, [])

  const tryHandleLibraryStatusQuestion = useCallback(
    async (questionRaw: string) => {
      const q = questionRaw.trim().toLowerCase()
      const looksLikeListProcessed =
        (q.includes("what") || q.includes("which") || q.includes("list")) &&
        (q.includes("doc") || q.includes("document")) &&
        (q.includes("processed") || q.includes("processing") || q.includes("indexing"))

      if (!looksLikeListProcessed) return { handled: false as const }

      try {
        const res = await fetch("/api/documents/library")
        if (!res.ok) {
          return {
            handled: true as const,
            content: `I couldn’t load the document library right now (status ${res.status}).`,
          }
        }

        const data = await res.json()
        const statuses = data?.statuses
        if (!statuses || typeof statuses !== "object") {
          return {
            handled: true as const,
            content: "I couldn’t read the library status response (unexpected format).",
          }
        }

        const allDocs: LibraryDocument[] = []
        Object.values(statuses).forEach((list: any) => {
          if (Array.isArray(list)) allDocs.push(...(list as LibraryDocument[]))
        })

        const processed = allDocs.filter((d) => d?.status === "PROCESSED")
        const processing = allDocs.filter((d) => d?.status && d.status !== "PROCESSED")

        const lines: string[] = []
        lines.push(`Here’s what I see in your library right now:`)

        lines.push("")
        lines.push(`Processed (${processed.length}):`)
        if (processed.length === 0) {
          lines.push("- (none)")
        } else {
          processed.forEach((d) => {
            const title = d.metadata?.suggestedTitle || d.file_path || d.id
            lines.push(`- ${title}`)
          })
        }

        lines.push("")
        lines.push(`Still processing/indexing (${processing.length}):`)
        if (processing.length === 0) {
          lines.push("- (none)")
        } else {
          processing.forEach((d) => {
            const title = d.metadata?.suggestedTitle || d.file_path || d.id
            lines.push(`- ${title} (${d.status})`)
          })
        }

        return { handled: true as const, content: lines.join("\n") }
      } catch (e) {
        return {
          handled: true as const,
          content: `I couldn’t load the document library right now.`,
        }
      }
    },
    []
  )

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  useEffect(() => {
    fetchLibraryStatuses()
    const interval = setInterval(() => fetchLibraryStatuses(), 5000)
    return () => clearInterval(interval)
  }, [fetchLibraryStatuses])

  useEffect(() => {
    if (copiedText) {
      const timer = setTimeout(() => {
        setCopiedText(null)
      }, 2000)
      return () => clearTimeout(timer)
    }
  }, [copiedText])

  const handleSendMessage = async () => {
    if (!input.trim()) return

    // If a document is selected but not ready, give a clear, friendly message.
    if (activeDocument && activeDocument.status !== "PROCESSED") {
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content:
          `That document is still processing/indexing (${activeDocument.status}). ` +
          `Once it changes to PROCESSED in the library, I’ll be able to use it for answers.`,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, assistantMessage])
      return
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input,
      timestamp: new Date(),
    }
    setMessages((prev) => [...prev, userMessage])
    const currentInput = input;
    setInput("")
    setIsLoading(true)
    setError(null);

    try {
      const maybeLibraryAnswer = await tryHandleLibraryStatusQuestion(currentInput)
      if (maybeLibraryAnswer.handled) {
        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: maybeLibraryAnswer.content,
          timestamp: new Date(),
        }
        setMessages((prev) => [...prev, assistantMessage])
        return
      }

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: messages.concat(userMessage).map(msg => ({ 
              role: msg.role, 
              content: msg.content 
          })),
          queryType: 'document_query',
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Failed to parse error response' }));
        throw new Error(`API error: ${response.status} - ${errorData?.error || response.statusText}`);
      }

      const result = await response.json();
      
      if (!result.success || !result.message || !result.message.content) {
        console.error("Invalid API response format:", result);
        throw new Error(`Invalid response format received from API.`);
      }
      
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: result.message.content, 
        timestamp: new Date(),
      }
      
      setMessages((prev) => [...prev, assistantMessage])
      
    } catch (error) {
        console.error('Error calling query chat API:', error);
        const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
        setError(errorMessage);
        const errorAssistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: `Sorry, I encountered an error: ${errorMessage}`,
          timestamp: new Date(),
        }
        setMessages((prev) => [...prev, errorAssistantMessage]);
    } finally {
        setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopiedText(id)
  }

  const selectTopic = (topic: any) => {
    if (onTopicSelect) {
      onTopicSelect(topic)
    }
  }

  return (
    <Card className="flex h-full flex-col border rounded-md overflow-hidden">
      <div className="bg-muted/50 p-2 text-sm border-b flex items-center justify-between">
        <span className="font-medium">AI Assistant</span>
      </div>

      {(activeDocument?.status && activeDocument.status !== "PROCESSED") || indexingDocs.length > 0 ? (
        <div className="border-b px-3 py-2 text-xs text-muted-foreground">
          {activeDocument?.status && activeDocument.status !== "PROCESSED" ? (
            <div>
              Selected doc <span className="font-medium">{activeDocument.file_path}</span> is{" "}
              <span className="font-medium">{activeDocument.status}</span>. It may not be queryable yet.
            </div>
          ) : (
            <div>
              Indexing {indexingDocs.length} document{indexingDocs.length === 1 ? "" : "s"} in the background. New uploads may not be available in answers yet.
            </div>
          )}
        </div>
      ) : null}

      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4 min-h-[200px]">
          {messages.map((message) => (
            <div key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`flex max-w-[85%] flex-col gap-3 rounded-lg p-3 ${
                  message.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
                }`}
              >
                <div className="flex items-start gap-3">
                  {message.role === "assistant" && (
                    <Avatar className="h-8 w-8">
                      <AvatarImage src="/ai-avatar.png" alt="AI" />
                      <AvatarFallback>AI</AvatarFallback>
                    </Avatar>
                  )}
                  <div className="flex-1">
                    <div className="whitespace-pre-wrap text-sm">{message.content}</div>
                    <div className="mt-1 text-right text-xs text-muted-foreground">
                      {message.timestamp.toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                </div>

                {message.reference && (
                  <div className="mt-2 overflow-hidden rounded-md border bg-muted/20">
                    <div className="flex items-center justify-between bg-muted/30 px-3 py-1.5">
                      <span className="text-xs font-medium">Reference: {message.reference.source}</span>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => copyToClipboard(message.reference!.text, message.id)}
                          title="Copy to clipboard"
                        >
                          {copiedText === message.id ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    </div>
                    <div className="p-3 text-sm italic">
                      "{message.reference.text}"
                    </div>
                  </div>
                )}

                {message.discussionPrompt && (
                  <div className="mt-2 overflow-hidden rounded-md border bg-muted/20">
                    <div className="flex items-center justify-between bg-muted/30 px-3 py-1.5">
                      <span className="text-xs font-medium">
                        Discussion Topic - {message.discussionPrompt.level.charAt(0).toUpperCase() + message.discussionPrompt.level.slice(1)}
                      </span>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => selectTopic(message.discussionPrompt)}
                          title="Explore this topic"
                        >
                          <Zap className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="font-medium mb-1">{message.discussionPrompt.topic}</div>
                      <div className="text-sm">{message.discussionPrompt.question}</div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="flex max-w-[80%] items-start gap-3 rounded-lg bg-muted p-3">
                <Avatar className="h-8 w-8">
                  <AvatarImage src="/ai-avatar.png" alt="AI" />
                  <AvatarFallback>AI</AvatarFallback>
                </Avatar>
                <div className="flex items-center gap-1">
                  <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground"></div>
                  <div
                    className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground"
                    style={{ animationDelay: "0.2s" }}
                  ></div>
                  <div
                    className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground"
                    style={{ animationDelay: "0.4s" }}
                  ></div>
                </div>
              </div>
            </div>
          )}
          {error && <p className="text-destructive text-sm p-2">Error: {error}</p>}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      <div className="border-t p-4">
        <div className="relative">
          <Input 
            placeholder="Ask a question..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            className="pr-12"
          />
          <Button 
             size="icon" 
             className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8" 
             onClick={handleSendMessage} 
             disabled={isLoading || !input.trim()}
             type="submit"
           >
             {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </Card>
  )
} 