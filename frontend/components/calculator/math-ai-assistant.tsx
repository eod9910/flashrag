"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Send, Copy, Check, Zap } from "lucide-react"
import { Card } from "@/components/ui/card"
import { postJson } from "@/lib/http-json"
import { toSchoolMath } from "@/lib/math-display-format"
import {
  buildExercise,
  buildFollowUpExercise,
  detectTopic,
  inferDifficulty,
  requestedTopicSwitch,
  OPERATOR_FOR_TOPIC
} from "@/lib/math-exercises"
import {
  adoptPosedProblem,
  describesSameProblem,
  extractPosedProblem,
  usesDisallowedOperation
} from "@/lib/posed-problem"
import katex from "katex"
import "katex/dist/katex.min.css"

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
    displayProblem?: string
    expectedAnswers?: string[]
    solution?: string
  }
}

interface Exercise {
  problem: string
  difficulty: "easy" | "medium" | "hard"
  displayProblem?: string
  expectedAnswers?: string[]
  solution?: string
}

interface WorkspaceContext {
  currentExercise?: Exercise
  workings?: string
  result?: string
  feedback?: string | null
  gradingStatus?: "correct" | "incorrect" | null
  calculationStatus?: string | null
}

function renderMath(math: string, displayMode = false) {
  return katex.renderToString(math, {
    displayMode,
    throwOnError: false,
    strict: false,
  })
}

function InlineMathContent({ content }: { content: string }) {
  const parts: React.ReactNode[] = []
  const mathPattern = /\\\((.*?)\\\)|\\\[(.*?)\\\]/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = mathPattern.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push(toSchoolMath(content.slice(lastIndex, match.index)))
    }

    const displayMode = Boolean(match[2])
    const math = match[1] || match[2] || ""
    parts.push(
      <span
        key={`${match.index}-${math}`}
        className={displayMode ? "block my-2 overflow-x-auto" : "inline-block align-baseline"}
        dangerouslySetInnerHTML={{ __html: renderMath(math, displayMode) }}
      />
    )

    lastIndex = mathPattern.lastIndex
  }

  if (lastIndex < content.length) {
    parts.push(toSchoolMath(content.slice(lastIndex)))
  }

  return <>{parts}</>
}

function MessageContent({ content }: { content: string }) {
  const lines = content.split(/\r?\n/)

  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {lines.map((line, index) => {
        const trimmed = line.trim()

        if (!trimmed) {
          return <div key={index} className="h-1" />
        }

        const heading = trimmed.match(/^#{1,4}\s+(.*)$/)
        if (heading) {
          return (
            <div key={index} className="pt-1 font-semibold">
              <InlineMathContent content={heading[1]} />
            </div>
          )
        }

        const numbered = trimmed.match(/^(\d+)\.\s+(.*)$/)
        if (numbered) {
          return (
            <div key={index} className="flex gap-2">
              <span className="shrink-0 tabular-nums">{numbered[1]}.</span>
              <span>
                <InlineMathContent content={numbered[2]} />
              </span>
            </div>
          )
        }

        const bullet = trimmed.match(/^[-*]\s+(.*)$/)
        if (bullet) {
          return (
            <div key={index} className="flex gap-2">
              <span className="shrink-0">-</span>
              <span>
                <InlineMathContent content={bullet[1]} />
              </span>
            </div>
          )
        }

        return (
          <div key={index}>
            <InlineMathContent content={trimmed} />
          </div>
        )
      })}
    </div>
  )
}

export function MathAIAssistant({ 
  onExerciseSelect,
  workspaceContext,
  headerActions
}: { 
  onExerciseSelect?: (exercise: Exercise) => void
  workspaceContext?: WorkspaceContext
  /** Controls mounted in the title bar, to save the panel a row of its own. */
  headerActions?: React.ReactNode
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
  const lastHandledCorrectRef = useRef<string>("")
  const pendingNextTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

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

  useEffect(() => {
    return () => {
      if (pendingNextTimeoutRef.current) {
        clearTimeout(pendingNextTimeoutRef.current)
      }
    }
  }, [])

  const startExercise = useCallback((exercise: Exercise) => {
    if (pendingNextTimeoutRef.current) {
      clearTimeout(pendingNextTimeoutRef.current)
      pendingNextTimeoutRef.current = null
    }
    onExerciseSelect?.(exercise)
  }, [onExerciseSelect])

  const isExerciseRequest = (text: string) =>
    /\b(tests?|quizzes?|questions?|problems?|practices?|exercises?|give me (?:a|one|some)|try one)\b/i.test(text)

  const isFollowUpExerciseRequest = (text: string) =>
    /\b(different|another|next|new)\b/i.test(text)

  const createExerciseFromPrompt = useCallback(
    (text: string): Exercise => buildExercise(detectTopic(text), inferDifficulty(text)),
    []
  )

  const createFollowUpExercise = useCallback(
    (exercise: Exercise): Exercise =>
      buildFollowUpExercise(exercise.displayProblem || exercise.problem, exercise.difficulty),
    []
  )

  useEffect(() => {
    if (workspaceContext?.gradingStatus !== "correct" || !workspaceContext.currentExercise) return

    const completionKey = [
      workspaceContext.currentExercise.problem,
      workspaceContext.result,
    ].join("|")

    if (lastHandledCorrectRef.current === completionKey) return
    lastHandledCorrectRef.current = completionKey

    const nextExercise = createFollowUpExercise(workspaceContext.currentExercise)
    const assistantMessage: Message = {
      id: `${Date.now()}-next`,
      role: "assistant",
      content: "Correct. Good work. Moving to the next problem now.",
      timestamp: new Date(),
      exercisePrompt: nextExercise,
    }

    setMessages((prev) => [...prev, assistantMessage])
    pendingNextTimeoutRef.current = setTimeout(() => {
      startExercise(nextExercise)
      pendingNextTimeoutRef.current = null
    }, 2500)
  }, [workspaceContext?.gradingStatus, workspaceContext?.currentExercise, workspaceContext?.result, createFollowUpExercise, startExercise])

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
      const wantsFollowUpExercise = Boolean(workspaceContext?.currentExercise && isFollowUpExerciseRequest(input))

      // A named topic that is not the one already open. Handled here rather than
      // by the tutor, which answers a request to change subject by steering back
      // to the open problem.
      const activeProblem = workspaceContext?.currentExercise
        ? workspaceContext.currentExercise.displayProblem || workspaceContext.currentExercise.problem
        : undefined
      const switchTo = requestedTopicSwitch(input)
      const wantsTopicSwitch = Boolean(switchTo && (!activeProblem || switchTo !== detectTopic(activeProblem)))

      if (wantsTopicSwitch || wantsFollowUpExercise || isExerciseRequest(input)) {
        const exercise =
          wantsTopicSwitch && switchTo
            ? buildExercise(switchTo, inferDifficulty(input))
            : wantsFollowUpExercise && workspaceContext?.currentExercise
              ? createFollowUpExercise(workspaceContext.currentExercise)
              : createExerciseFromPrompt(input)
        startExercise(exercise)

        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content:
            "Here is one test question. I loaded it in the workspace. Write the final answer, then press Check.",
          timestamp: new Date(),
          exercisePrompt: exercise,
        }

        setMessages((prev) => [...prev, assistantMessage])
        return
      }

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

      systemInstruction += "\n\nIf the student asks to work on one operation, every problem you set must use only that operation. Asked for addition, set a problem that only adds: 5 + 2 x 9 is a problem about the order of operations, not about addition, however many plus signs it contains."

      systemInstruction += "\n\nIf you set the student a problem, you must end your reply with that problem on its own line, in exactly this form:\nPROBLEM: <the problem>\nSet at most one problem per reply, write it only in that line, and never solve it or state its answer. The app loads that line into the student's workspace, and the workspace is what marks their answer, so a problem written any other way never reaches them and they will be marked against the wrong question. Leave the line out entirely when you are not setting a problem."

      // Retried once: asking the tutor again changes nothing on the server, and
      // a connection dropped between the proxy and the backend is a one-off.
      const data = await postJson<{ success?: boolean; error?: string; message?: { content: string } }>(
        "/api/chat",
        {
          messages: [
            { role: 'system', content: systemInstruction },
            ...messages.map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: input }
          ],
          queryType: 'standard_chat'
        },
        { retries: 1 }
      )

      if (!data.success || !data.message) {
        throw new Error(data.error || 'Failed to get AI response')
      }

      // A problem the tutor set itself has to become the problem the workspace
      // is grading, or the two panels ask the student different questions. A
      // restatement of the problem already open is not adopted: the tutor
      // restates it even when only asked to explain something, and adopting it
      // would reset the workspace and clear the student's canvas.
      const posed = extractPosedProblem(data.message.content)
      const posedIsNew = Boolean(posed && !describesSameProblem(posed.problem, activeProblem))

      // A request for one operation is a request for that operation only. Asked
      // for addition, the tutor will still set 5 + 2 x 6, so a problem that
      // works an operation the student did not ask for is replaced by one that
      // does not, rather than adopted.
      const requestedOperator = switchTo ? OPERATOR_FOR_TOPIC[switchTo] : undefined
      const posedMixesOperations = Boolean(
        posed && requestedOperator && usesDisallowedOperation(posed.problem, requestedOperator)
      )

      let adopted: Exercise | undefined
      if (posedMixesOperations && switchTo) {
        adopted = buildExercise(switchTo, inferDifficulty(input))
      } else if (posed && posedIsNew) {
        adopted = await adoptPosedProblem(posed.problem, inferDifficulty(`${input} ${posed.problem}`))
      }

      if (adopted) startExercise(adopted)

      // The declaration is scaffolding for us, not for the student, who reads the
      // problem in the workspace and on this message's own exercise card. Where
      // the tutor's problem was replaced, its prose goes with it: describing the
      // problem it wanted to set is exactly the mismatch being avoided.
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: posedMixesOperations
          ? "Here is one question on just that operation. I loaded it in the workspace. Write the final answer, then press Check."
          : posed
            ? posed.narration ||
              (posedIsNew
                ? "Here is your next problem. I loaded it in the workspace."
                : "Let's keep working on the problem in the workspace.")
            : data.message.content,
        timestamp: new Date(),
        exercisePrompt: adopted,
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
      <div className="flex items-center justify-between gap-2 border-b bg-muted/50 p-2 text-sm">
        <span className="font-medium">Math AI Assistant</span>
        {headerActions}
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
                    <MessageContent content={message.content} />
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
                      {toSchoolMath(message.mathSnippet.latex)}
                    </div>
                  </div>
                )}

                {message.exercisePrompt && (
                  <div
                    className="mt-2 overflow-hidden rounded-md border bg-muted/20"
                    role="button"
                    tabIndex={0}
                    onClick={() => message.exercisePrompt && startExercise(message.exercisePrompt)}
                    onKeyDown={(event) => {
                      if ((event.key === "Enter" || event.key === " ") && message.exercisePrompt) {
                        event.preventDefault()
                        startExercise(message.exercisePrompt)
                      }
                    }}
                  >
                    <div className="flex items-center justify-between bg-muted/30 px-3 py-1.5">
                      <span className="text-xs font-medium">
                        Exercise - {message.exercisePrompt.difficulty.charAt(0).toUpperCase() + message.exercisePrompt.difficulty.slice(1)}
                      </span>
                      <Zap className="h-3.5 w-3.5 text-muted-foreground" />
                    </div>
                    <div className="space-y-3 p-3">
                      <div className="text-base">
                        {toSchoolMath(message.exercisePrompt.displayProblem || message.exercisePrompt.problem)}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        className="w-full"
                        onClick={(event) => {
                          event.stopPropagation()
                          if (message.exercisePrompt) {
                            startExercise(message.exercisePrompt)
                          }
                        }}
                      >
                        Start This Problem
                      </Button>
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
