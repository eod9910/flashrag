"use client"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Send, Copy, Check, Zap } from "lucide-react"
import { Card } from "@/components/ui/card"

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
  mathSnippet?: {
    latex: string
  }
  exercisePrompt?: {
    problem: string
    difficulty: "easy" | "medium" | "hard"
  }
}

interface WorkspaceContext {
  currentExercise?: {
    problem: string
    difficulty: "easy" | "medium" | "hard"
  }
  workings?: string
  result?: string
  feedback?: string | null
  calculationStatus?: string | null
}

export function MathAIAssistant({ 
  onExerciseSelect,
  workspaceContext 
}: { 
  onExerciseSelect?: (exercise: any) => void
  workspaceContext?: WorkspaceContext
}) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi there! I'm your math tutor. I can help with explanations, problem-solving, and provide practice exercises. What math topic would you like to work on?",
      timestamp: new Date(),
    },
  ])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const lastWorkspaceState = useRef<string>("")
  const notificationTimeout = useRef<NodeJS.Timeout | null>(null)

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  // Reset copied state after 2 seconds
  useEffect(() => {
    if (copiedSnippet) {
      const timer = setTimeout(() => {
        setCopiedSnippet(null)
      }, 2000)
      return () => clearTimeout(timer)
    }
  }, [copiedSnippet])

  // Monitor workspace changes and auto-notify AI
  useEffect(() => {
    if (!workspaceContext) return

    // Create a snapshot of current workspace state
    const currentState = JSON.stringify({
      workings: workspaceContext.workings,
      result: workspaceContext.result,
      feedback: workspaceContext.feedback
    })

    // Check if there's a meaningful change
    if (currentState !== lastWorkspaceState.current && lastWorkspaceState.current !== "") {
      // Clear any existing timeout
      if (notificationTimeout.current) {
        clearTimeout(notificationTimeout.current)
      }

      // Wait 2 seconds of inactivity before notifying AI
      notificationTimeout.current = setTimeout(() => {
        // Check if there's actual content to notify about
        const hasContent = workspaceContext.workings || workspaceContext.result
        
        if (hasContent && !isLoading) {
          // Auto-send a notification to the AI
          sendAutoNotification()
        }
      }, 2000)
    }

    lastWorkspaceState.current = currentState

    return () => {
      if (notificationTimeout.current) {
        clearTimeout(notificationTimeout.current)
      }
    }
  }, [workspaceContext, isLoading])

  const sendAutoNotification = async () => {
    if (!workspaceContext) return

    setIsLoading(true)

    try {
      // Build context-aware system instruction
      let systemInstruction = "You are a helpful math tutor observing a student's work. The student has just updated their workspace. Provide brief, encouraging feedback on their progress. If you see work that looks complete, ask if they'd like you to check it. If you see they're stuck or made a mistake, offer gentle guidance. Keep your response concise (2-3 sentences)."
      
      if (workspaceContext.currentExercise) {
        systemInstruction += `\n\nThe student is working on: "${workspaceContext.currentExercise.problem}" (${workspaceContext.currentExercise.difficulty} difficulty).`
      }
      
      if (workspaceContext.workings) {
        systemInstruction += `\n\nTheir current work:\n${workspaceContext.workings}`
      }
      
      if (workspaceContext.result) {
        systemInstruction += `\n\nTheir answer: ${workspaceContext.result}`
      }

      // Call the real chat API
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
      const response = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: systemInstruction },
            ...messages.map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: '[Student has updated their work in the workspace]' }
          ],
          queryType: 'standard_chat'
        }),
      })

      const data = await response.json()

      if (data.success && data.message) {
        const assistantMessage: Message = {
          id: Date.now().toString(),
          role: "assistant",
          content: data.message.content,
          timestamp: new Date(),
        }
        
        setMessages((prev) => [...prev, assistantMessage])
      }
      
    } catch (error) {
      console.error('Error sending auto-notification:', error)
      // Silently fail for auto-notifications
    } finally {
      setIsLoading(false)
    }
  }

  const handleSendMessage = async () => {
    if (!input.trim()) return

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input,
      timestamp: new Date(),
    }
    setMessages((prev) => [...prev, userMessage])
    setInput("")
    setIsLoading(true)

    try {
      // Build context-aware system instruction
      let systemInstruction = "You are a helpful math tutor. You can explain concepts, provide practice problems, and help students work through solutions step by step."
      
      if (workspaceContext?.currentExercise) {
        systemInstruction += `\n\nThe student is currently working on this problem: "${workspaceContext.currentExercise.problem}" (${workspaceContext.currentExercise.difficulty} difficulty).`
      }
      
      if (workspaceContext?.workings) {
        systemInstruction += `\n\nThe student's work so far:\n${workspaceContext.workings}`
      }
      
      if (workspaceContext?.result) {
        systemInstruction += `\n\nThe student's answer: ${workspaceContext.result}`
      }
      
      if (workspaceContext?.feedback) {
        systemInstruction += `\n\nPrevious feedback: ${workspaceContext.feedback}`
      }
      
      systemInstruction += "\n\nProvide clear, encouraging guidance. If the student asks for help or if their answer is wrong, guide them through the correct steps without giving away the full answer immediately."

      // Call the real chat API
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
      const response = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: systemInstruction },
            ...messages.map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: input }
          ],
          queryType: 'standard_chat'
        }),
      })

      const data = await response.json()

      if (!data.success || !data.message) {
        throw new Error(data.error || 'Failed to get AI response')
      }

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.message.content,
        timestamp: new Date(),
      }
      
      setMessages((prev) => [...prev, assistantMessage])
      
    } catch (error) {
      console.error('Error calling AI:', error)
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "Sorry, I encountered an error. Please try again.",
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }


  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const copyToClipboard = (latex: string, id: string) => {
    navigator.clipboard.writeText(latex)
    setCopiedSnippet(id)
  }

  return (
    <Card className="flex h-full flex-col border rounded-md overflow-hidden">
      <div className="bg-muted/50 p-2 text-sm border-b">
        <span className="font-medium">Math AI Assistant</span>
      </div>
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

                {message.mathSnippet && (
                  <div className="mt-2 overflow-hidden rounded-md border bg-muted/20">
                    <div className="flex items-center justify-between bg-muted/30 px-3 py-1.5">
                      <span className="text-xs font-medium">Math Formula</span>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => copyToClipboard(message.mathSnippet!.latex, message.id)}
                          title="Copy to clipboard"
                        >
                          {copiedSnippet === message.id ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    </div>
                    <div className="p-3 text-center text-lg font-medium">
                      {message.mathSnippet.latex}
                    </div>
                  </div>
                )}

                {message.exercisePrompt && (
                  <div className="mt-2 overflow-hidden rounded-md border bg-muted/20">
                    <div className="flex items-center justify-between bg-muted/30 px-3 py-1.5">
                      <span className="text-xs font-medium">
                        Exercise - {message.exercisePrompt.difficulty.charAt(0).toUpperCase() + message.exercisePrompt.difficulty.slice(1)}
                      </span>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => tryExercise(message.exercisePrompt)}
                          title="Try this exercise"
                        >
                          <Zap className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <div className="p-3 text-base">
                      {message.exercisePrompt.problem}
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
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      <div className="border-t p-4">
        <div className="flex gap-2">
          <Input
            placeholder="Ask a math question or request an exercise..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
          />
          <Button size="icon" onClick={handleSendMessage} disabled={isLoading}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Card>
  )
} 