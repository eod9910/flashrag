"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import { Send, Lightbulb, BookOpen, Zap, Copy, Check } from "lucide-react"
import { useEditorStore } from "@/store/editor-store"

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
  codeSnippet?: {
    language: string
    code: string
  }
}

export function AIAssistant() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "assistant",
      content:
        "Hi there! I'm your coding assistant. I can help with code explanations, debugging, and suggestions. What are you working on today?",
      timestamp: new Date(),
    },
  ])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const { language, editorInstance } = useEditorStore()

  // Concepts being learned - for progress indicators
  const concepts = [
    { name: "Variables & Data Types", progress: 85 },
    { name: "Functions", progress: 70 },
    { name: "Control Flow", progress: 60 },
    { name: "Arrays & Objects", progress: 45 },
  ]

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

  const handleSendMessage = () => {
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

    // Get current code from editor if available
    const currentCode = editorInstance ? editorInstance.getValue() : null

    // Simulate AI response after a delay
    setTimeout(() => {
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: getAIResponse(input, currentCode),
        timestamp: new Date(),
        ...getCodeSnippet(input, currentCode),
      }
      setMessages((prev) => [...prev, assistantMessage])
      setIsLoading(false)
    }, 1500)
  }

  // Get code snippet based on user input
  const getCodeSnippet = (
    userInput: string,
    currentCode: string | null,
  ): { codeSnippet?: { language: string; code: string } } => {
    const input = userInput.toLowerCase()

    if (input.includes("example") || input.includes("show me") || input.includes("how to")) {
      if (input.includes("function") || input.includes("functions")) {
        return {
          codeSnippet: {
            language: "javascript",
            code: `// Example of different function types in JavaScript
// Regular function
function add(a, b) {
  return a + b;
}

// Arrow function
const multiply = (a, b) => a * b;

// Function with default parameters
function greet(name = "Guest") {
  return \`Hello, \${name}!\`;
}

// Function as a method in an object
const calculator = {
  add: function(a, b) {
    return a + b;
  },
  // Shorthand method syntax
  subtract(a, b) {
    return a - b;
  }
};

console.log(add(5, 3));          // 8
console.log(multiply(4, 2));     // 8
console.log(greet());            // Hello, Guest!
console.log(greet("Developer")); // Hello, Developer!
console.log(calculator.add(10, 5));    // 15
console.log(calculator.subtract(10, 5)); // 5`,
          },
        }
      }

      if (input.includes("array") || input.includes("arrays")) {
        return {
          codeSnippet: {
            language: "javascript",
            code: `// Common array methods in JavaScript
const fruits = ['Apple', 'Banana', 'Orange'];

// Adding elements
fruits.push('Mango');         // Add to end: ['Apple', 'Banana', 'Orange', 'Mango']
fruits.unshift('Strawberry'); // Add to beginning: ['Strawberry', 'Apple', 'Banana', 'Orange', 'Mango']

// Removing elements
const lastFruit = fruits.pop();   // Remove from end: 'Mango'
const firstFruit = fruits.shift(); // Remove from beginning: 'Strawberry'

// Finding elements
const hasOrange = fruits.includes('Orange'); // true
const bananaIndex = fruits.indexOf('Banana'); // 1

// Transforming arrays
const numbers = [1, 2, 3, 4, 5];
const doubled = numbers.map(num => num * 2);      // [2, 4, 6, 8, 10]
const evenNumbers = numbers.filter(num => num % 2 === 0); // [2, 4]
const sum = numbers.reduce((total, num) => total + num, 0); // 15

// Iterating
fruits.forEach((fruit, index) => {
  console.log(\`\${index}: \${fruit}\`);
});`,
          },
        }
      }

      if (input.includes("loop") || input.includes("for") || input.includes("while")) {
        return {
          codeSnippet: {
            language: "javascript",
            code: `// Different types of loops in JavaScript

// 1. for loop
for (let i = 0; i < 5; i++) {
  console.log(\`For loop iteration \${i}\`);
}

// 2. while loop
let count = 0;
while (count < 3) {
  console.log(\`While loop iteration \${count}\`);
  count++;
}

// 3. do-while loop
let j = 0;
do {
  console.log(\`Do-while loop iteration \${j}\`);
  j++;
} while (j < 3);

// 4. for...of loop (for iterables like arrays)
const colors = ['red', 'green', 'blue'];
for (const color of colors) {
  console.log(\`Color: \${color}\`);
}

// 5. for...in loop (for object properties)
const person = { name: 'John', age: 30, job: 'Developer' };
for (const key in person) {
  console.log(\`\${key}: \${person[key]}\`);
}

// 6. Array methods as loops
colors.forEach((color, index) => {
  console.log(\`Index \${index}: \${color}\`);
});`,
          },
        }
      }

      if (input.includes("debug") || input.includes("fix") || input.includes("error")) {
        return {
          codeSnippet: {
            language: "javascript",
            code: `// Common debugging techniques in JavaScript

// 1. Using console.log
function debugWithConsole(data) {
  console.log('Function called with:', data);
  
  // Log multiple values
  console.log('Multiple values:', data.id, data.name);
  
  // Log objects with descriptive labels
  console.log('Full data object:', data);
  
  return data;
}

// 2. Using console.table for arrays/objects
const users = [
  { id: 1, name: 'Alice', role: 'Admin' },
  { id: 2, name: 'Bob', role: 'User' },
  { id: 3, name: 'Charlie', role: 'User' }
];
console.table(users);

// 3. Using console.time to measure performance
console.time('operationTimer');
// ... some operation
console.timeEnd('operationTimer');

// 4. Using try-catch for error handling
function safeOperation(func) {
  try {
    return func();
  } catch (error) {
    console.error('An error occurred:', error.message);
    return null;
  }
}

// 5. Using debugger statement
function complexFunction(input) {
  let result = input;
  
  // The browser will pause execution here when dev tools are open
  debugger;
  
  // More code...
  return result;
}`,
          },
        }
      }
    }

    // If we have current code and the user is asking for help with it
    if (currentCode && (input.includes("help") || input.includes("explain") || input.includes("improve"))) {
      return {
        codeSnippet: {
          language: language || "javascript",
          code: `// Here's an improved version of your code
${currentCode.trim()}

// You could improve this by:
// 1. Adding more comments to explain your logic
// 2. Using more descriptive variable names
// 3. Breaking down complex operations into smaller functions`,
        },
      }
    }

    return {}
  }

  // Simple mock AI response generator
  const getAIResponse = (userInput: string, currentCode: string | null): string => {
    const input = userInput.toLowerCase()

    if (input.includes("function") || input.includes("functions")) {
      return "Functions are essential building blocks in JavaScript. They allow you to encapsulate code for reuse and organization. I've included an example showing different ways to define functions in JavaScript."
    }

    if (input.includes("loop") || input.includes("for") || input.includes("while")) {
      return "Loops are used to execute a block of code multiple times. JavaScript offers several types of loops, each with its own use case. I've included examples of the most common loop types."
    }

    if (input.includes("array") || input.includes("arrays")) {
      return "Arrays in JavaScript are versatile data structures for storing collections of items. They come with many built-in methods for adding, removing, finding, and transforming elements. Check out the examples I've provided."
    }

    if (input.includes("debug") || input.includes("fix") || input.includes("error")) {
      return "Debugging is a critical skill for any developer. I've shared some common debugging techniques in JavaScript that can help you identify and fix issues in your code."
    }

    if (currentCode && (input.includes("help") || input.includes("explain") || input.includes("improve"))) {
      return "I've analyzed your code and provided some suggestions for improvement. Focus on readability, maintainability, and performance. Consider adding more comments and using more descriptive variable names."
    }

    return "I'm here to help with your coding questions! You can ask me about JavaScript concepts, debugging help, or best practices. I can also provide code examples and suggestions for improvement."
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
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
    if (editorInstance) {
      editorInstance.executeEdits("ai-assistant", [
        {
          range: editorInstance.getSelection(),
          text: code,
          forceMoveMarkers: true,
        },
      ])
    }
  }

  return (
    <div className="flex h-full flex-col">
      <Tabs defaultValue="chat" className="h-full">
        <div className="border-b bg-muted/40 px-4">
          <TabsList className="h-10">
            <TabsTrigger value="chat" className="text-xs">
              Chat
            </TabsTrigger>
            <TabsTrigger value="concepts" className="text-xs">
              Concepts
            </TabsTrigger>
            <TabsTrigger value="hints" className="text-xs">
              Hints
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="chat" className="flex h-[calc(100%-2.5rem)] flex-col p-0">
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-4">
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
                          <AvatarImage src="/abstract-ai-network.png" alt="AI" />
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
                        <Textarea
                          readOnly
                          value={message.codeSnippet.code}
                          className="h-auto min-h-[100px] max-h-[300px] overflow-auto bg-black font-mono text-xs text-green-400 border-none focus-visible:ring-0 resize-none p-3"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="flex max-w-[80%] items-start gap-3 rounded-lg bg-muted p-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src="/abstract-ai-network.png" alt="AI" />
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
                placeholder="Ask a coding question..."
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
        </TabsContent>

        <TabsContent value="concepts" className="h-[calc(100%-2.5rem)] p-4">
          <h3 className="mb-4 text-sm font-medium">Learning Progress</h3>
          <div className="space-y-6">
            {concepts.map((concept, index) => (
              <div key={index} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm">{concept.name}</span>
                  <span className="text-sm font-medium">{concept.progress}%</span>
                </div>
                <Progress value={concept.progress} />
              </div>
            ))}
          </div>

          <h3 className="mb-4 mt-8 text-sm font-medium">Recommended Topics</h3>
          <div className="space-y-3">
            <Card className="p-3 hover:bg-muted/50 cursor-pointer transition-colors">
              <div className="flex items-start gap-3">
                <BookOpen className="mt-0.5 h-5 w-5 text-blue-500" />
                <div>
                  <h4 className="text-sm font-medium">Arrow Functions</h4>
                  <p className="text-xs text-muted-foreground">Learn the modern way to write JavaScript functions</p>
                </div>
              </div>
            </Card>
            <Card className="p-3 hover:bg-muted/50 cursor-pointer transition-colors">
              <div className="flex items-start gap-3">
                <Zap className="mt-0.5 h-5 w-5 text-yellow-500" />
                <div>
                  <h4 className="text-sm font-medium">Array Methods</h4>
                  <p className="text-xs text-muted-foreground">Master map, filter, and reduce for data manipulation</p>
                </div>
              </div>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="hints" className="h-[calc(100%-2.5rem)] p-4">
          <h3 className="mb-4 text-sm font-medium">Available Hints</h3>
          <div className="space-y-3">
            <Card className="p-3">
              <div className="flex items-start gap-3">
                <Lightbulb className="mt-0.5 h-5 w-5 text-yellow-500" />
                <div>
                  <h4 className="text-sm font-medium">Function Parameters</h4>
                  <p className="text-xs text-muted-foreground">
                    Your function might need parameters to work correctly.
                  </p>
                  <Button variant="link" className="h-auto p-0 text-xs">
                    Reveal hint
                  </Button>
                </div>
              </div>
            </Card>
            <Card className="p-3">
              <div className="flex items-start gap-3">
                <Lightbulb className="mt-0.5 h-5 w-5 text-yellow-500" />
                <div>
                  <h4 className="text-sm font-medium">Return Statement</h4>
                  <p className="text-xs text-muted-foreground">Don't forget to return a value from your function.</p>
                  <Button variant="link" className="h-auto p-0 text-xs">
                    Reveal hint
                  </Button>
                </div>
              </div>
            </Card>
            <Card className="p-3">
              <div className="flex items-start gap-3">
                <Lightbulb className="mt-0.5 h-5 w-5 text-yellow-500" />
                <div>
                  <h4 className="text-sm font-medium">String Interpolation</h4>
                  <p className="text-xs text-muted-foreground">Use template literals for string formatting.</p>
                  <Button variant="link" className="h-auto p-0 text-xs">
                    Reveal hint
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
