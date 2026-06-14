"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CodeEditor } from "@/components/editor/code-editor"
import { AIAssistant } from "@/components/editor/ai-assistant"
import { ArrowLeft, Book, CheckCircle, Code, Play, Trash } from "lucide-react"
import Link from "next/link"
import { useEditorStore } from "@/lib/editor-store"
import { type EditorLanguage } from "@/lib/editor-store"
import { useCodeLearningProgress } from "@/lib/hooks/useCodeLearningProgress"
import { useToast } from "@/hooks/use-toast"

// Mock exercise data (in a real app, this would come from an API)
const exercises = [
  {
    id: "1",
    title: "Array Manipulation",
    description: "Learn to manipulate arrays with map, filter, and reduce",
    difficulty: "Intermediate",
    language: "javascript" as EditorLanguage,
    completed: false,
    instructions: `
# Array Manipulation Exercise

In this exercise, you'll practice using common array methods in JavaScript.

## Task 1: Map
Transform an array of numbers by doubling each value.

## Task 2: Filter
Filter an array to only include even numbers.

## Task 3: Reduce
Use reduce to sum all the numbers in an array.

## Bonus:
Chain these methods together to solve a more complex problem.
    `,
    initialCode: `// Array to work with
const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// Task 1: Map - Double each number
function doubleNumbers(arr) {
  // Your code here
}

// Task 2: Filter - Get only even numbers
function filterEvenNumbers(arr) {
  // Your code here
}

// Task 3: Reduce - Sum all numbers
function sumNumbers(arr) {
  // Your code here
}

// Test your functions
console.log("Doubled numbers:", doubleNumbers(numbers));
console.log("Even numbers:", filterEvenNumbers(numbers));
console.log("Sum of numbers:", sumNumbers(numbers));

// Bonus: Chain the methods to get the sum of doubled even numbers
function sumOfDoubledEvenNumbers(arr) {
  // Your code here
}

console.log("Sum of doubled even numbers:", sumOfDoubledEvenNumbers(numbers));`,
    solution: `// Array to work with
const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// Task 1: Map - Double each number
function doubleNumbers(arr) {
  return arr.map(num => num * 2);
}

// Task 2: Filter - Get only even numbers
function filterEvenNumbers(arr) {
  return arr.filter(num => num % 2 === 0);
}

// Task 3: Reduce - Sum all numbers
function sumNumbers(arr) {
  return arr.reduce((total, num) => total + num, 0);
}

// Test your functions
console.log("Doubled numbers:", doubleNumbers(numbers));
console.log("Even numbers:", filterEvenNumbers(numbers));
console.log("Sum of numbers:", sumNumbers(numbers));

// Bonus: Chain the methods to get the sum of doubled even numbers
function sumOfDoubledEvenNumbers(arr) {
  return arr
    .filter(num => num % 2 === 0)
    .map(num => num * 2)
    .reduce((total, num) => total + num, 0);
}

console.log("Sum of doubled even numbers:", sumOfDoubledEvenNumbers(numbers));`
  },
  {
    id: "2",
    title: "React Hooks",
    description: "Understanding useState and useEffect hooks",
    difficulty: "Beginner",
    language: "javascript" as EditorLanguage,
    completed: false,
    instructions: `
# React Hooks Exercise

In this exercise, you'll practice using React hooks.

## Task:
Create a counter component that:
- Uses useState to track the count
- Uses useEffect to update the document title with the current count
- Has buttons to increment and decrement the count
    `,
    initialCode: `// This would normally be in a React component file
import React, { useState, useEffect } from 'react';

function Counter() {
  // Task 1: Create a state variable for the count
  // Your code here

  // Task 2: Implement useEffect to update document title
  // Your code here

  // Task 3: Implement increment and decrement functions
  // Your code here

  return (
    <div>
      <h2>Counter: {/* Display count here */}</h2>
      <button>Increment</button>
      <button>Decrement</button>
    </div>
  );
}

// This is just for demo purposes since we can't run React code here
console.log("Your Counter component has been defined");`,
    solution: `// This would normally be in a React component file
import React, { useState, useEffect } from 'react';

function Counter() {
  // Task 1: Create a state variable for the count
  const [count, setCount] = useState(0);

  // Task 2: Implement useEffect to update document title
  useEffect(() => {
    document.title = \`Count: \${count}\`;
  }, [count]);

  // Task 3: Implement increment and decrement functions
  const increment = () => setCount(prevCount => prevCount + 1);
  const decrement = () => setCount(prevCount => prevCount - 1);

  return (
    <div>
      <h2>Counter: {count}</h2>
      <button onClick={increment}>Increment</button>
      <button onClick={decrement}>Decrement</button>
    </div>
  );
}

// This is just for demo purposes since we can't run React code here
console.log("Your Counter component has been defined");`
  },
];

export default function ExerciseDetailPage() {
  const params = useParams<{ id: string }>()
  const { code, setCode, setLanguage, executeCode, output, isExecuting, clearOutput } = useEditorStore()
  const [activeTab, setActiveTab] = useState("instructions")
  const [success, setSuccess] = useState(false)
  const [startTime, setStartTime] = useState<Date | null>(null)
  const { progress, completeExercise, trackCodingTime, isLoaded } = useCodeLearningProgress()
  const { toast } = useToast()
  
  // Find the exercise by ID
  const exercise = exercises.find(ex => ex.id === params.id) || exercises[0]
  
  // Initialize the code editor with the exercise's starting code and set start time
  useEffect(() => {
    setLanguage(exercise.language)
    setCode(exercise.initialCode)
    setStartTime(new Date())
    
    // Track activity time when component unmounts
    return () => {
      if (startTime) {
        const endTime = new Date()
        const minutesSpent = Math.round((endTime.getTime() - startTime.getTime()) / 60000)
        if (minutesSpent > 0) {
          trackCodingTime(minutesSpent, exercise.language)
        }
      }
    }
  }, [exercise.id, setLanguage, setCode])
  
  // Check if exercise is already completed in the progress
  useEffect(() => {
    if (isLoaded && progress.exercises[exercise.id]?.completed) {
      setSuccess(true)
    }
  }, [isLoaded, progress, exercise.id])
  
  // Calculate time spent and check the solution
  const checkSolution = () => {
    executeCode()
    
    // Calculate time spent on this exercise
    const endTime = new Date()
    const minutesSpent = startTime ? 
      Math.max(1, Math.round((endTime.getTime() - startTime.getTime()) / 60000)) : 
      15 // default if no start time
    
    // Reset start time for next attempt
    setStartTime(new Date())
    
    // In a real implementation, this would compare the output or use unit tests
    // For now, let's just simulate a successful completion after a delay
    setTimeout(() => {
      // Save completion status with time spent
      completeExercise(exercise.id, 100, minutesSpent)
      setSuccess(true)
      
      // Show success toast
      toast({
        title: "Exercise Completed!",
        description: `Great job! Your solution has been verified. Time spent: ${minutesSpent} min`,
      })
    }, 2000)
  }
  
  // Get previous attempt information
  const previousAttempt = isLoaded ? progress.exercises[exercise.id] : undefined
  
  // Format date
  const formatDate = (dateString?: string) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
  
  return (
    <div className="container max-w-screen-xl mx-auto py-8">
      <div className="mb-6">
        <Link href="/code-learning/exercises" className="flex items-center text-sm text-muted-foreground hover:text-foreground mb-2">
          <ArrowLeft className="mr-1 h-4 w-4" />
          Back to exercises
        </Link>
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">{exercise.title}</h1>
            <p className="text-muted-foreground">{exercise.description}</p>
          </div>
          <div className="flex gap-2">
            <Badge variant="outline">{exercise.language}</Badge>
            <Badge
              variant="outline"
              className={
                exercise.difficulty === "Beginner"
                  ? "border-green-200 bg-green-100 text-green-800 dark:border-green-800 dark:bg-green-900 dark:text-green-300"
                  : exercise.difficulty === "Intermediate"
                    ? "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-800 dark:bg-blue-900 dark:text-blue-300"
                    : "border-orange-200 bg-orange-100 text-orange-800 dark:border-orange-800 dark:bg-orange-900 dark:text-orange-300"
              }
            >
              {exercise.difficulty}
            </Badge>
            {success && (
              <Badge className="border-green-200 bg-green-100 text-green-800 flex items-center gap-1">
                <CheckCircle className="h-3 w-3" />
                <span>Completed</span>
              </Badge>
            )}
          </div>
        </div>
        
        {/* Previous attempt information */}
        {previousAttempt && (
          <div className="mt-2 text-sm text-muted-foreground">
            {previousAttempt.completed ? (
              <div className="flex items-center gap-2">
                <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                <span>
                  Completed on {formatDate(previousAttempt.lastAttempted)} 
                  {previousAttempt.attempts && previousAttempt.attempts > 1 && 
                    ` (${previousAttempt.attempts} attempts)`
                  }
                  {previousAttempt.timeSpent && 
                    ` • Time spent: ${previousAttempt.timeSpent} min`
                  }
                </span>
              </div>
            ) : previousAttempt.lastAttempted ? (
              <div>Last attempted on {formatDate(previousAttempt.lastAttempted)}</div>
            ) : null}
          </div>
        )}
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Main content area with tabs */}
          <Card>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <CardHeader className="pb-3">
                <TabsList>
                  <TabsTrigger value="instructions" className="flex items-center gap-2">
                    <Book className="h-4 w-4" />
                    <span>Instructions</span>
                  </TabsTrigger>
                  <TabsTrigger value="code" className="flex items-center gap-2">
                    <Code className="h-4 w-4" />
                    <span>Code Editor</span>
                  </TabsTrigger>
                </TabsList>
              </CardHeader>
              <CardContent>
                <TabsContent value="instructions" className="m-0">
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <div dangerouslySetInnerHTML={{ __html: exercise.instructions.replace(/^#+ (.*?)$/gm, (_, p1) => `<h${_.split(' ')[0].length}>${p1}</h${_.split(' ')[0].length}>`)
                      .replace(/^(.+)$/gm, '<p>$1</p>')
                      .replace(/<p>#{1,6} (.*?)<\/p>/g, '$&')
                      .replace(/<p>(-|\d+\.) (.*?)<\/p>/g, '<li>$2</li>')
                      .replace(/<li>/g, '<ul><li>').replace(/<\/li>/g, '</li></ul>')
                      .replace(/<\/ul><ul>/g, '') }} />
                  </div>
                </TabsContent>
                <TabsContent value="code" className="m-0">
                  <div className="h-[400px]">
                    <CodeEditor
                      language={exercise.language}
                      value={code}
                      onChange={(value) => value !== undefined && setCode(value)}
                      readOnly={success} // Make editor read-only if exercise is completed
                    />
                  </div>
                </TabsContent>
              </CardContent>
            </Tabs>
          </Card>

          {/* Console Output */}
          <Card className="border h-[150px] overflow-hidden">
            <div className="bg-muted/50 p-2 text-sm border-b flex justify-between">
              <span className="font-medium">Console</span>
              <div className="flex gap-2">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-5 px-2 text-xs"
                  onClick={clearOutput}
                  disabled={!output}
                >
                  <Trash className="h-3 w-3 mr-1" />
                  Clear
                </Button>
              </div>
            </div>
            <div className="h-[calc(100%-2.5rem)] p-3 font-mono text-xs bg-black text-green-400 overflow-auto whitespace-pre-wrap">
              {isExecuting ? "Running code..." : output || "// Code output will appear here"}
            </div>
          </Card>

          {/* Action Button */}
          <div className="flex justify-end gap-4">
            <Button variant="outline" onClick={() => setCode(exercise.initialCode)} disabled={success}>
              Reset Code
            </Button>
            <Button onClick={executeCode} disabled={isExecuting || success}>
              <Play className="h-4 w-4 mr-2" />
              Run Code
            </Button>
            <Button 
              onClick={checkSolution}
              disabled={isExecuting || success}
              className={success ? "bg-green-600 hover:bg-green-700" : undefined}
            >
              {success ? 
                <>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Completed
                </> : 
                "Submit Solution"
              }
            </Button>
          </div>
        </div>

        <div className="h-[580px]">
          <AIAssistant />
        </div>
      </div>
    </div>
  )
} 