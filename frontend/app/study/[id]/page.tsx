"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, ArrowRight, Check, Pencil, Rotate3dIcon as Rotate, ThumbsDown, ThumbsUp } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { WRITING_CURSOR } from "@/lib/writing-cursor"

export default function StudyPage() {
  const [flipped, setFlipped] = useState(false)
  const [currentCardIndex, setCurrentCardIndex] = useState(0)
  const [isDrawing, setIsDrawing] = useState(false)
  const [isAnswerChecked, setIsAnswerChecked] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const contextRef = useRef<CanvasRenderingContext2D | null>(null)
  const { toast } = useToast()

  // Sample flashcard data
  const flashcards = [
    {
      id: 1,
      question: "What is the process by which plants convert light energy into chemical energy?",
      answer: "Photosynthesis",
      difficulty: "medium",
    },
    {
      id: 2,
      question: "What is the powerhouse of the cell?",
      answer: "Mitochondria",
      difficulty: "easy",
    },
    {
      id: 3,
      question: "What is the largest organ in the human body?",
      answer: "Skin",
      difficulty: "easy",
    },
    {
      id: 4,
      question: "What is the chemical symbol for gold?",
      answer: "Au",
      difficulty: "medium",
    },
    {
      id: 5,
      question: "What is the process by which water changes from liquid to gas at the surface?",
      answer: "Evaporation",
      difficulty: "medium",
    },
  ]

  const currentCard = flashcards[currentCardIndex]
  const progress = ((currentCardIndex + 1) / flashcards.length) * 100

  useEffect(() => {
    if (canvasRef.current) {
      const canvas = canvasRef.current
      canvas.width = canvas.offsetWidth * 2
      canvas.height = canvas.offsetHeight * 2

      const context = canvas.getContext("2d")
      if (context) {
        context.scale(2, 2)
        context.lineCap = "round"
        context.lineWidth = 2
        context.strokeStyle = "black"
        contextRef.current = context
      }
    }
  }, [])

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    setIsDrawing(true)
    const context = contextRef.current
    if (context) {
      const { offsetX, offsetY } = getCoordinates(e)
      context.beginPath()
      context.moveTo(offsetX, offsetY)
    }
  }

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return

    const context = contextRef.current
    if (context) {
      const { offsetX, offsetY } = getCoordinates(e)
      context.lineTo(offsetX, offsetY)
      context.stroke()
    }
  }

  const stopDrawing = () => {
    setIsDrawing(false)
  }

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (canvasRef.current) {
      if ("touches" in e) {
        // Touch event
        const rect = canvasRef.current.getBoundingClientRect()
        return {
          offsetX: e.touches[0].clientX - rect.left,
          offsetY: e.touches[0].clientY - rect.top,
        }
      } else {
        // Mouse event
        return {
          offsetX: e.nativeEvent.offsetX,
          offsetY: e.nativeEvent.offsetY,
        }
      }
    }
    return { offsetX: 0, offsetY: 0 }
  }

  const clearCanvas = () => {
    const context = contextRef.current
    if (context && canvasRef.current) {
      context.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height)
    }
  }

  const checkAnswer = () => {
    // In a real app, this would use handwriting recognition API
    // For now, we'll just simulate checking
    setIsAnswerChecked(true)
    toast({
      title: "Answer Checked",
      description: "Your answer has been submitted for verification.",
    })
  }

  const nextCard = () => {
    if (currentCardIndex < flashcards.length - 1) {
      setCurrentCardIndex(currentCardIndex + 1)
      setFlipped(false)
      setIsAnswerChecked(false)
      clearCanvas()
    } else {
      toast({
        title: "Study Session Complete",
        description: "You've completed all flashcards in this deck!",
      })
    }
  }

  const prevCard = () => {
    if (currentCardIndex > 0) {
      setCurrentCardIndex(currentCardIndex - 1)
      setFlipped(false)
      setIsAnswerChecked(false)
      clearCanvas()
    }
  }

  const markDifficulty = (difficulty: string) => {
    toast({
      title: `Marked as ${difficulty}`,
      description: "Your rating has been saved.",
    })
    nextCard()
  }

  return (
    <div className="container py-6 pt-16">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold">Biology 101</h1>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">
            Card {currentCardIndex + 1} of {flashcards.length}
          </span>
          <Progress value={progress} className="w-40" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-[calc(100vh-12rem)]">
        {/* Question Side */}
        <div className="flex flex-col">
          <Card className={`flex-1 flex flex-col ${flipped ? "bg-primary/5" : ""}`}>
            <div className="p-6 flex-1 flex flex-col justify-center items-center">
              <div className="text-center">
                <h2 className="text-xl font-medium mb-4">{flipped ? "Answer" : "Question"}</h2>
                <p className="text-2xl">{flipped ? currentCard.answer : currentCard.question}</p>
              </div>
            </div>
            <div className="p-4 border-t flex justify-center">
              <Button variant="outline" size="lg" onClick={() => setFlipped(!flipped)} className="gap-2">
                <Rotate className="h-4 w-4" />
                Flip Card
              </Button>
            </div>
          </Card>
        </div>

        {/* Answer Side */}
        <div className="flex flex-col">
          <Tabs defaultValue="write" className="flex-1 flex flex-col">
            <TabsList className="self-center mb-4">
              <TabsTrigger value="write">Write Answer</TabsTrigger>
              <TabsTrigger value="check">Check Answer</TabsTrigger>
            </TabsList>

            <TabsContent value="write" className="flex-1 flex flex-col">
              <Card className="flex-1 flex flex-col">
                <div className="p-4 border-b">
                  <h3 className="font-medium flex items-center gap-2">
                    <Pencil className="h-4 w-4" />
                    Write your answer
                  </h3>
                </div>
                <div className="flex-1 relative">
                  <canvas
                    ref={canvasRef}
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                    className="absolute inset-0 w-full h-full border-b touch-none"
                    style={{ cursor: WRITING_CURSOR }}
                  />
                </div>
                <div className="p-4 flex justify-between">
                  <Button variant="outline" onClick={clearCanvas}>
                    Clear
                  </Button>
                  <Button onClick={checkAnswer}>Check Answer</Button>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="check" className="flex-1 flex flex-col">
              <Card className="flex-1 flex flex-col">
                <div className="p-6 flex-1 flex flex-col justify-center items-center">
                  {isAnswerChecked ? (
                    <div className="text-center space-y-4">
                      <div className="flex justify-center">
                        <div className="bg-green-100 text-green-800 p-3 rounded-full">
                          <Check className="h-8 w-8" />
                        </div>
                      </div>
                      <h3 className="text-xl font-medium">Correct!</h3>
                      <p>
                        The answer is: <strong>{currentCard.answer}</strong>
                      </p>
                      <p className="text-muted-foreground">How difficult was this card for you?</p>
                      <div className="flex justify-center gap-4 mt-4">
                        <Button variant="outline" onClick={() => markDifficulty("easy")} className="gap-2">
                          <ThumbsUp className="h-4 w-4" />
                          Easy
                        </Button>
                        <Button variant="outline" onClick={() => markDifficulty("hard")} className="gap-2">
                          <ThumbsDown className="h-4 w-4" />
                          Hard
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center">
                      <p className="text-muted-foreground">Write your answer first, then check it here.</p>
                    </div>
                  )}
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <div className="flex justify-between mt-6">
        <Button variant="outline" onClick={prevCard} disabled={currentCardIndex === 0} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Previous
        </Button>
        <Button
          onClick={nextCard}
          disabled={currentCardIndex === flashcards.length - 1 && !isAnswerChecked}
          className="gap-2"
        >
          Next
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
