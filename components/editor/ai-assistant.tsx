import { useToast } from "@/components/ui/use-toast"
import { useState, useRef } from "react"
import { useEditorStore } from "@/stores/editor"
import { Button } from "@/components/ui/button"

export function AIAssistant() {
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
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const { language, code, setCode } = useEditorStore()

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
          // Include current code and terminal context
          context: {
            language,
            code,
            terminalOutput
          }
        }),
      });

      // ... rest of the existing code ...

    } catch (error) {
      // ... rest of the existing code ...
    }
  }

  return (
    <Card className="flex h-full flex-col border rounded-md overflow-hidden">
      <div className="bg-muted/50 p-2 text-sm border-b flex justify-between items-center">
        <span className="font-medium">AI Assistant</span>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" className="text-xs" onClick={() => {
            const terminal = prompt("Paste your terminal output here to help the AI assistant understand your context:");
            if (terminal) {
              setTerminalOutput(terminal);
              toast({
                title: "Terminal context added",
                description: "The AI will now have access to your terminal output.",
              });
            }
          }}>
            {terminalOutput ? "Update Terminal Context" : "Add Terminal Context"}
          </Button>
        </div>
      </div>

      // ... rest of the existing code ...
    </Card>
  )
} 