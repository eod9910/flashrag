"use client"

import React, { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Send, Copy, Check, Zap, Dumbbell } from "lucide-react"
import { Card } from "@/components/ui/card"
import { useEditorStore } from "@/lib/editor-store"
import { useToast } from "@/hooks/use-toast"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import type { TestResult } from "@/lib/code-executor"
import type { FeedbackResponse } from "@/lib/grading-types"

interface Message {
  id: string
  role: "user" | "assistant" | "system"
  content: string
  timestamp: Date
  codeSnippet?: {
    language: string
    code: string
  }
}

interface AIAssistantProps {
  onErrorMarkersChange?: (errors: Array<{ lineNumber: number; startColumn: number; endColumn: number; message: string }>) => void;
  currentCode?: string;
  currentLanguage?: string;
  tutorContext?: {
    lastTestResult: TestResult | null;
    currentFeedback: FeedbackResponse | null;
    lastRunLogs?: string[];
    status?: string;
    statusMessage?: string;
    lastCheckTimestamp?: number;
  };
  autoCoachOnFail?: boolean;
}

export function AIAssistant({ onErrorMarkersChange, currentCode, currentLanguage, tutorContext, autoCoachOnFail }: AIAssistantProps) {
  const { toast } = useToast()
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi there! I'm your coding assistant. I can help with code explanations, debugging, and suggestions. What are you working on today?",
      timestamp: new Date(),
    },
  ])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null)
  const [terminalOutput, setTerminalOutput] = useState("")
  const isTutorMode = currentCode !== undefined
  // In tutor mode we always keep code context synced (no toggle).
  const [autoSync, setAutoSync] = useState(isTutorMode)
  const [lastSyncedCode, setLastSyncedCode] = useState("")
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const scrollAreaRootRef = useRef<HTMLDivElement | null>(null)
  const shouldStickToBottomRef = useRef(true)
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const editorStore = useEditorStore()
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastTutorContextKeyRef = useRef<string>("")
  const lastAutoCoachKeyRef = useRef<string>("")
  const lastPostedCheckTsRef = useRef<number>(0)
  const lastStatusNoteKeyRef = useRef<string>("")
  const [isAutoCoaching, setIsAutoCoaching] = useState(false)
  
  // Use props if provided (AI Tutor page), otherwise fall back to store (old editor page)
  const language = currentLanguage || editorStore.language
  const code = currentCode !== undefined ? currentCode : editorStore.code
  const setCode = editorStore.setCode

  const renderInlineCode = (text: string) => {
    // Split by `inline code` (simple, non-nested)
    const parts = text.split(/`([^`]+)`/g)
    return parts.map((part, i) => {
      // Odd indices are captured groups (code)
      if (i % 2 === 1) {
        return (
          <code
            key={`inline-code-${i}`}
            className="mx-0.5 rounded bg-black/70 px-1 py-0.5 font-mono text-[0.75rem] text-emerald-300"
          >
            {part}
          </code>
        )
      }
      return <React.Fragment key={`inline-text-${i}`}>{part}</React.Fragment>
    })
  }

  const renderMessageContent = (content: string) => {
    // Render fenced code blocks distinctly.
    // Format: ```lang\ncode\n```
    const regex = /```([\w-]*)\n([\s\S]*?)```/g

    const nodes: React.ReactNode[] = []
    let lastIndex = 0
    let match: RegExpExecArray | null

    while ((match = regex.exec(content)) !== null) {
      const [full, langRaw, codeRaw] = match
      const start = match.index
      const end = start + full.length

      const before = content.slice(lastIndex, start)
      if (before) {
        nodes.push(
          <div key={`text-${lastIndex}`} className="whitespace-pre-wrap text-sm break-words">
            {renderInlineCode(before)}
          </div>
        )
      }

      const lang = (langRaw || "").trim()
      const code = (codeRaw || "").replace(/\n$/, "")
      nodes.push(
        <div key={`code-${start}`} className="mt-2 overflow-hidden rounded-md border bg-black/90">
          {lang ? (
            <div className="flex items-center justify-between bg-muted/30 px-3 py-1.5">
              <span className="text-xs font-medium text-muted-foreground">{lang}</span>
            </div>
          ) : null}
          <pre className="p-3 font-mono text-xs text-emerald-300 whitespace-pre-wrap break-words">
            <code>{code}</code>
          </pre>
        </div>
      )

      lastIndex = end
    }

    const rest = content.slice(lastIndex)
    if (rest) {
      nodes.push(
        <div key={`text-${lastIndex}`} className="whitespace-pre-wrap text-sm break-words">
          {renderInlineCode(rest)}
        </div>
      )
    }

    // If there were no code blocks, we still need a wrapper to keep spacing consistent.
    if (nodes.length === 0) {
      return (
        <div className="whitespace-pre-wrap text-sm break-words">
          {renderInlineCode(content)}
        </div>
      )
    }

    return <div className="space-y-2">{nodes}</div>
  }

  // Track whether the user is near the bottom of the chat.
  // If the user scrolls up to read, we stop auto-jumping to the bottom.
  useEffect(() => {
    const root = scrollAreaRootRef.current
    if (!root) return

    const viewport = root.querySelector("[data-radix-scroll-area-viewport]") as HTMLElement | null
    if (!viewport) return

    const thresholdPx = 80

    const updateStickiness = () => {
      const distanceFromBottom = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight
      shouldStickToBottomRef.current = distanceFromBottom < thresholdPx
    }

    updateStickiness()
    viewport.addEventListener("scroll", updateStickiness, { passive: true })
    return () => viewport.removeEventListener("scroll", updateStickiness)
  }, [])

  // Auto-scroll only if the user is already at (or near) the bottom.
  useEffect(() => {
    if (!shouldStickToBottomRef.current) return
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  // When a "Check my code" run completes, surface results in the chat transcript.
  // Important: do NOT post on every code edit (snapshot updates) to avoid unwanted auto-scroll.
  useEffect(() => {
    if (!isTutorMode || !tutorContext) return

    const hasResults = !!tutorContext.lastTestResult || !!tutorContext.currentFeedback
    const checkTs = tutorContext.lastCheckTimestamp ?? 0

    // Post results only once per check run, when the tutor reports completion.
    const isCheckComplete = tutorContext.status === "feedback-ready"
    if (hasResults && isCheckComplete && checkTs && checkTs !== lastPostedCheckTsRef.current) {
      lastPostedCheckTsRef.current = checkTs

      const lines: string[] = []
      if (tutorContext.lastTestResult) {
        const tr = tutorContext.lastTestResult
        lines.push(
          `Check results: ${tr.ok ? "PASS" : "FAIL"} (${tr.passedCount}/${tr.testCount} tests, ${tr.ms}ms)`
        )
        if (tr.firstError?.message) lines.push(`First error: ${tr.firstError.message}`)
        if (tr.assertion?.message) lines.push(`Assertion: ${tr.assertion.message}`)
      }
      if (tutorContext.currentFeedback) {
        const fb = tutorContext.currentFeedback
        lines.push(`Tutor verdict: ${fb.verdict.toUpperCase()}`)
        if (fb.pinpoint?.reason) lines.push(`Pinpoint: ${fb.pinpoint.reason}`)
      }
      if (tutorContext.lastRunLogs && tutorContext.lastRunLogs.length > 0) {
        lines.push(`Last run output lines: ${tutorContext.lastRunLogs.length}`)
      }

      const infoMessage: Message = {
        id: `tutor-check-${Date.now()}`,
        role: "system",
        content: `[Tutor] ${lines.join("\n")}`,
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, infoMessage])
      return
    }

    // If the check couldn't run (throttle/backend error), surface that once (won't trigger on code edits).
    const isNotableError =
      tutorContext.status === "error" &&
      !!tutorContext.statusMessage &&
      tutorContext.statusMessage !== "Ready"

    if (isNotableError) {
      const errKey = `${tutorContext.status}:${tutorContext.statusMessage}`
      if (errKey === lastStatusNoteKeyRef.current) return
      lastStatusNoteKeyRef.current = errKey

      const infoMessage: Message = {
        id: `tutor-status-${Date.now()}`,
        role: "system",
        content: `[Tutor] Status: ${tutorContext.statusMessage}`,
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, infoMessage])
    }
  }, [isTutorMode, tutorContext])

  // Auto-coach: when a check completes, automatically ask the AI to tutor the student.
  useEffect(() => {
    if (!isTutorMode) return
    if (!autoCoachOnFail) return
    if (!tutorContext) return

    const checkTs = tutorContext.lastCheckTimestamp ?? 0
    const isCheckComplete = tutorContext.status === "feedback-ready"
    if (!isCheckComplete) return
    if (!checkTs) return
    if (!tutorContext.lastTestResult && !tutorContext.currentFeedback) return

    const outcome =
      tutorContext.lastTestResult
        ? (tutorContext.lastTestResult.ok ? "pass" : "fail")
        : tutorContext.currentFeedback?.verdict ?? "unknown"

    const key = JSON.stringify({
      outcome,
      firstError: tutorContext.lastTestResult?.firstError?.message ?? null,
      testCount: tutorContext.lastTestResult?.testCount ?? null,
      passedCount: tutorContext.lastTestResult?.passedCount ?? null,
      status: tutorContext.status ?? null,
      statusMessage: tutorContext.statusMessage ?? null,
      checkTs,
    })

    if (key === lastAutoCoachKeyRef.current) return
    lastAutoCoachKeyRef.current = key

    const run = async () => {
      if (isAutoCoaching) return
      if (!code.trim()) return

      setIsAutoCoaching(true)

      // Add a lightweight system marker so the student sees what's happening.
      setMessages((prev) => [
        ...prev,
        {
          id: `auto-coach-${Date.now()}`,
          role: "system",
          content:
            outcome === "pass"
              ? "[Tutor] Your check passed — reviewing what you did right…"
              : "[Tutor] Your check finished — generating step-by-step help…",
          timestamp: new Date(),
        },
      ])

      try {
        const response = await fetch("/api/code-learning/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [
              {
                role: "user",
                content:
                  "My 'Check my code' just completed. Use the provided code + the latest check results in context.\n" +
                  "- If it PASSED: tell me what I did right and what to watch out for.\n" +
                  "- If it FAILED: explain what went wrong and guide me step-by-step.\n" +
                  "Ask me a quick question if you need clarification before the next step.",
              },
            ],
            context: {
              language,
              code,
              tutorContext,
              isTutorCoach: true,
            },
          }),
        })

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`)
        }

        const result = await response.json()
        if (!result.success || !result.message || !result.message.content) {
          throw new Error(`Invalid response format: ${JSON.stringify(result)}`)
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `auto-coach-reply-${Date.now()}`,
            role: "assistant",
            content: result.message.content,
            timestamp: new Date(),
          },
        ])
      } catch (e) {
        console.error("Auto coach failed:", e)
        setMessages((prev) => [
          ...prev,
          {
            id: `auto-coach-error-${Date.now()}`,
            role: "assistant",
            content:
              "I couldn't auto-generate tutoring help due to an error. Try asking: “Why did my check fail?” and I’ll walk through it.",
            timestamp: new Date(),
          },
        ])
      } finally {
        setIsAutoCoaching(false)
      }
    }

    void run()
  }, [isTutorMode, autoCoachOnFail, tutorContext, code, language, isAutoCoaching])

  // Reset copied state after 2 seconds
  useEffect(() => {
    if (copiedSnippet) {
      const timer = setTimeout(() => {
        setCopiedSnippet(null)
      }, 2000)
      return () => clearTimeout(timer)
    }
  }, [copiedSnippet])

  // Auto-sync code changes effect WITH DEBOUNCING
  useEffect(() => {
    if (autoSync && code !== lastSyncedCode) {
      // Clear any existing timeout to reset the debounce timer
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }

      // Set a new timeout to trigger the update after 1 second (1000ms) of inactivity
      debounceTimeoutRef.current = setTimeout(() => {
        setLastSyncedCode(code)
        if (code.trim()) {
          // Send updated code context to the AI (silent background check)
          updateAIAboutCodeChanges()
        }
      }, 1000); // 1 second debounce delay
    }

    // Cleanup function to clear timeout if component unmounts or dependencies change
    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, [autoSync, code, lastSyncedCode]) // Added lastSyncedCode to dependencies

  // Function to update AI about code changes AND check for errors
  const updateAIAboutCodeChanges = async () => {
    if (!code.trim()) {
      // Optional: Clear existing markers if code is empty
      // setEditorMarkers([]); // We'll add marker logic later
      return;
    }

    console.log("Triggering debounced AI error check...");

    try {
      // Send request to check for errors - expect structured JSON back
      const response = await fetch('/api/code-learning/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          // Send minimal messages, the proxy will add the real prompt
          messages: [], 
          context: {
            language,
            code,
            isErrorCheck: true, // New flag for error checking
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const result = await response.json();

      // --- TEMPORARY LOGGING --- 
      // Log the raw result to see what the backend/AI returns
      // console.log("AI Error Check Response:", result); // Keep this commented or remove
      
      // Extract and parse JSON from the AI response content
      let errors = []; // Default to empty array
      if (result.success && result.message && result.message.content) {
          const content = result.message.content;
          // Regex to find JSON within ```json ... ``` block
          const jsonRegex = /```json\n([\s\S]*?)\n```/;
          const match = content.match(jsonRegex);
          
          if (match && match[1]) {
              try {
                  errors = JSON.parse(match[1]);
                  console.log("Parsed Errors from AI:", errors); // Log the parsed array
              } catch (e) {
                  console.error("Failed to parse JSON from AI response:", e, "\nContent:", match[1]);
              }
          } else {
              // Handle cases where the AI didn't return the expected format
              console.warn("AI did not return JSON in the expected format. Content:", content);
              // Check if the content itself might be the JSON (e.g., just '[]')
              try {
                  errors = JSON.parse(content); 
                  console.log("Parsed Errors directly from content:", errors);
              } catch (e) { 
                  // Ignore if direct parsing fails too
              }
          }
      }
      
      // Pass the 'errors' array up to the parent
      if (onErrorMarkersChange) {
        // Ensure errors is always an array, even if parsing failed
        onErrorMarkersChange(Array.isArray(errors) ? errors : []); 
      }
      // --- END TEMPORARY LOGGING --- 
    } catch (error) {
      console.error('Error during AI error check:', error);
      // Clear markers on error?
      if (onErrorMarkersChange) {
         onErrorMarkersChange([]);
      }
    }
  }

  // Toggle auto-sync
  const toggleAutoSync = () => {
    const newState = !autoSync
    setAutoSync(newState)
    toast({
      title: newState ? "Auto-sync enabled" : "Auto-sync disabled",
      description: newState ? 
        "The AI will now automatically see all changes to your code." : 
        "Auto-sync disabled. The AI will only see your code when you use Check My Work.",
    })
    if (newState) {
      setLastSyncedCode(code)
      updateAIAboutCodeChanges()
    }
  }

  const handleSendMessage = async () => {
    if (!input.trim()) return

    // If the user is sending a message, we should keep them pinned to the bottom.
    shouldStickToBottomRef.current = true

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
      // Send chat request to backend
      const response = await fetch('/api/code-learning/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: messages.concat(userMessage).map(msg => ({
            role: msg.role,
            content: msg.content
          })),
          // Include current code context and terminal output if available
          context: {
            language,
            code,
            terminalOutput: !isTutorMode ? (terminalOutput || undefined) : undefined,
            tutorContext: isTutorMode ? tutorContext : undefined,
            isTutorCoach: false,
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const result = await response.json();
      
      // Check if result has the expected format
      if (!result.success || !result.message || !result.message.content) {
        throw new Error(`Invalid response format: ${JSON.stringify(result)}`);
      }
      
      // Process response to extract code snippets if any
      const content = result.message.content;
      const codeSnippet = extractCodeSnippet(content, language);
      
      // Add assistant message
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: codeSnippet ? content.replace(/```[\s\S]*?```/g, '') : content,
        timestamp: new Date(),
        codeSnippet: codeSnippet,
      }
      
      setMessages((prev) => [...prev, assistantMessage])
    } catch (error) {
      console.error('Error calling chat API:', error);
      
      // Create a more helpful error message based on the error
      let errorMessage = "Failed to get a response from the AI. Please try again.";
      
      // If we have a more specific error from the backend
      if (error instanceof Error && error.message.includes('Invalid response format')) {
        try {
          // Try to parse the error message to get more details
          const errorJson = JSON.parse(error.message.replace('Invalid response format: ', ''));
          if (errorJson.error) {
            errorMessage = errorJson.error;
            
            // Special case for API key or model errors
            if (errorMessage.includes('No API key configured') || 
                errorMessage.includes('No model specified')) {
              errorMessage = `${errorMessage}. Please go to Settings → API & Services to configure your API keys and models.`;
            }
          }
        } catch (e) {
          // If we can't parse the error, just use the default message
        }
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive"
      });
      
      // Add error message
      const errorAssistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: errorMessage,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, errorAssistantMessage])
    } finally {
      setIsLoading(false)
    }
  }

  // Extract code snippet from markdown content
  const extractCodeSnippet = (content: string, defaultLanguage: string): { language: string; code: string } | undefined => {
    const codeBlockRegex = /```([\w-]*)\n([\s\S]*?)```/;
    const match = content.match(codeBlockRegex);
    
    if (match) {
      const language = match[1].trim() || defaultLanguage;
      const code = match[2].trim();
      return { language, code };
    }
    
    return undefined;
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const copyToClipboard = (code: string, id: string) => {
    navigator.clipboard.writeText(code)
    setCopiedSnippet(id)
  }

  const insertCodeToEditor = (code: string) => {
    setCode(code)
  }

  // Function to check the user's work
  const checkMyWork = async () => {
    if (isTutorMode) return;
    if (!code.trim()) {
      toast({
        title: "No code to check",
        description: "Please write some code in the editor first.",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);

    // Create a check work message
    const checkMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: "Please check my code and tell me if it's correct. If not, explain what mistakes I made and how to fix them.",
      timestamp: new Date(),
    }
    
    setMessages((prev) => [...prev, checkMessage]);

    try {
      // Send chat request with current code
      const response = await fetch('/api/code-learning/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [{
             role: checkMessage.role,
             content: checkMessage.content
          }],
          // Include current code for evaluation
          context: {
            language,
            code,
            terminalOutput: terminalOutput || undefined,
            isCodeCheck: true // Flag to indicate this is a code check request
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const result = await response.json();
      
      // Check if result has the expected format
      if (!result.success || !result.message || !result.message.content) {
        throw new Error(`Invalid response format: ${JSON.stringify(result)}`);
      }
      
      // Process response
      const content = result.message.content;
      const codeSnippet = extractCodeSnippet(content, language);
      
      // Add assistant message with feedback
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: codeSnippet ? content.replace(/```[\s\S]*?```/g, '') : content,
        timestamp: new Date(),
        codeSnippet: codeSnippet,
      }
      
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Error calling chat API:', error);
      
      // Handle errors similarly to the existing error handling
      let errorMessage = "Failed to check your code. Please try again.";
      
      if (error instanceof Error && error.message.includes('Invalid response format')) {
        try {
          const errorJson = JSON.parse(error.message.replace('Invalid response format: ', ''));
          if (errorJson.error) {
            errorMessage = errorJson.error;
          }
        } catch (e) {
          // If parsing fails, use default message
        }
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive"
      });
      
      // Add error message
      const errorAssistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: errorMessage,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, errorAssistantMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Generate a coding challenge
  const generateChallenge = async () => {
    setIsLoading(true);

    // Create a challenge request message
    const challengeMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: `Please give me a coding challenge in ${language}. Make it a specific function to implement with clear requirements and examples of input/output.`,
      timestamp: new Date(),
    }
    
    setMessages((prev) => [...prev, challengeMessage]);

    try {
      // Send chat request for a challenge
      const response = await fetch('/api/code-learning/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: messages.concat(challengeMessage).map(msg => ({
            role: msg.role,
            content: msg.content
          })),
          context: {
            language,
            code: code || "",
            isChallengeRequest: true
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const result = await response.json();
      
      // Check if result has the expected format
      if (!result.success || !result.message || !result.message.content) {
        throw new Error(`Invalid response format: ${JSON.stringify(result)}`);
      }
      
      // Process response
      const content = result.message.content;
      const codeSnippet = extractCodeSnippet(content, language);
      
      // Add assistant message with challenge
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: codeSnippet ? content.replace(/```[\s\S]*?```/g, '') : content,
        timestamp: new Date(),
        codeSnippet: codeSnippet,
      }
      
      setMessages((prev) => [...prev, assistantMessage]);
      
      // If there's a code snippet, set it in the editor as a template
      if (codeSnippet) {
        setCode(codeSnippet.code);
      }
    } catch (error) {
      // Error handling (similar to existing error handling)
      console.error('Error generating challenge:', error);
      
      let errorMessage = "Failed to generate a challenge. Please try again.";
      
      // Handle specific error formats
      if (error instanceof Error && error.message.includes('Invalid response format')) {
        try {
          const errorJson = JSON.parse(error.message.replace('Invalid response format: ', ''));
          if (errorJson.error) {
            errorMessage = errorJson.error;
          }
        } catch (e) {
          // If parsing fails, use default message
        }
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive"
      });
      
      // Add error message
      const errorAssistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: errorMessage,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, errorAssistantMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Function to adjust textarea height
  const adjustTextareaHeight = (textarea: HTMLTextAreaElement | null) => {
    if (textarea) {
      textarea.style.height = 'auto'; // Reset height first
      // Add a small buffer (e.g., 2px) to prevent scrollbar flickering in some browsers
      textarea.style.height = `${textarea.scrollHeight + 2}px`; 
    }
  };

  // Adjust height on initial mount and when input changes programmatically
  useEffect(() => {
    adjustTextareaHeight(textareaRef.current);
  }, [input]); // Re-run when input changes

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    adjustTextareaHeight(e.target); // Adjust height immediately on input
  };

  return (
    <Card className="flex h-full flex-col border rounded-md overflow-hidden">
      <div className="bg-muted/50 p-2 text-sm border-b flex justify-between items-center">
        <span className="font-medium">AI Assistant</span>
        <div className="flex gap-2 items-center flex-wrap justify-end">
          {!isTutorMode && (
            <div className="flex items-center mr-2">
              <Switch
                checked={autoSync}
                onCheckedChange={toggleAutoSync}
                id="auto-sync"
                className="mr-2"
              />
              <Label htmlFor="auto-sync" className="text-xs cursor-pointer">
                Auto-Sync Code
              </Label>
            </div>
          )}
          
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-xs"
            onClick={generateChallenge}
            disabled={isLoading}
          >
            <Dumbbell className="h-3.5 w-3.5 mr-1" />
            Give Me a Challenge
          </Button>
          {!isTutorMode && (
            <>
              <Button 
                variant="ghost" 
                size="sm" 
                className="text-xs"
                onClick={checkMyWork}
                disabled={isLoading || !code.trim()}
              >
                Check My Work
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                className="text-xs"
                onClick={() => {
                  const terminal = prompt("Paste your terminal output here to help the AI understand your code better:");
                  if (terminal) {
                    setTerminalOutput(terminal);
                    toast({
                      title: "Terminal context added",
                      description: "The AI will now have access to your terminal output context."
                    });
                  }
                }}
              >
                {terminalOutput ? "Update Terminal Context" : "Add Terminal Context"}
              </Button>
            </>
          )}
        </div>
      </div>
      <ScrollArea ref={scrollAreaRootRef} className="flex-1 p-4">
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
                  <div className="flex-1 min-w-0">
                    {renderMessageContent(message.content)}
                    <div className="mt-1 text-right text-xs text-muted-foreground">
                      {message.timestamp.toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                </div>

                {message.codeSnippet && (
                  <div className="mt-2 overflow-hidden rounded-md border bg-black">
                    <div className="flex items-center justify-between bg-muted/30 px-3 py-1.5">
                      <span className="text-xs font-medium">{message.codeSnippet.language}</span>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => insertCodeToEditor(message.codeSnippet!.code)}
                          title="Insert into editor"
                        >
                          <Zap className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => copyToClipboard(message.codeSnippet!.code, message.id)}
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
                    <pre className="p-3 text-xs text-green-400 whitespace-pre-wrap break-words">
                      <code>{message.codeSnippet.code}</code>
                    </pre>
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
        <div className="flex gap-2 items-end">
          <Textarea
            ref={textareaRef}
            placeholder="Ask a coding question... (Shift+Enter for newline)"
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            rows={1}
            className="flex-1 resize-none border rounded-md p-2 text-sm"
          />
          <Button size="icon" onClick={handleSendMessage} disabled={isLoading}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Card>
  )
} 