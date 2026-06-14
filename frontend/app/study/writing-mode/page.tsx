"use client"

import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { useWindowsInkRecognition } from '@/lib/hooks/useWindowsInkRecognition';
import WritingCanvas from '@/components/handwriting/WritingCanvas';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, ArrowRight, BookOpen, Settings, Loader2, FolderOpen } from 'lucide-react';
import Link from 'next/link';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Flashcard interface matching backend structure
interface Flashcard {
  id?: string;
  type: string;
  front: string;
  back: string;
  difficulty: string;
  tags?: string[];
  reference?: string;
}

// Sample flashcards as fallback
const sampleFlashcards: Flashcard[] = [
  {
    id: "france-capital",
    type: "question-answer",
    front: "What is the capital of France?",
    back: "Paris",
    difficulty: "easy",
  },
  {
    id: "photosynthesis",
    type: "question-answer",
    front: "What is the process by which plants make food using sunlight?",
    back: "Photosynthesis",
    difficulty: "medium",
  },
  {
    id: "gravity-law",
    type: "question-answer",
    front: "What is Newton's law that describes the attraction between bodies with mass?",
    back: "Law of Universal Gravitation",
    difficulty: "hard",
  }
];

// Stroke type from WritingCanvas
interface Point {
  x: number;
  y: number;
  pressure?: number;
}

interface Stroke {
  points: Point[];
  color: string;
  size: number;
}

export default function FlashCardWritingModePage() {
  const searchParams = useSearchParams();
  const docId = searchParams.get('docId');
  
  // State for flashcards from API
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(!!docId); // Start loading if we have a docId
  const [error, setError] = useState<string | null>(null);
  const [documentTitle, setDocumentTitle] = useState<string>("");
  const [selectedReference, setSelectedReference] = useState<string>("all");
  const [references, setReferences] = useState<string[]>([]);
  
  // State for study session
  const [showAnswer, setShowAnswer] = useState(false);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [validation, setValidation] = useState<{
    isCorrect: boolean;
    similarity: number;
    feedback: string;
  } | null>(null);
  
  // State for tracking card review and mastery
  const [reviewedCards, setReviewedCards] = useState<Record<string, {
    lastReviewed: Date;
    nextReview: Date | null;
    masteryLevel: number;
    correctCount: number;
    incorrectCount: number;
  }>>({});
  
  // Fetch flashcards from API
  const fetchFlashcards = useCallback(async () => {
    if (!docId) {
      setFlashcards(sampleFlashcards);
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/documents/${docId}/study-materials`);
      if (!response.ok) {
        throw new Error("Failed to fetch study materials");
      }
      
      const result = await response.json();
      const data = result.data || result;
      
      const cards = Array.isArray(data.flashcards) ? data.flashcards : [];
      
      if (cards.length === 0) {
        setError("No flashcards found for this document. Generate them first in the Document Module.");
        setFlashcards(sampleFlashcards);
        return;
      }
      
      // Add IDs to cards if missing
      const cardsWithIds = cards.map((card: Flashcard, idx: number) => ({
        ...card,
        id: card.id || `card-${idx}`,
      }));
      
      setFlashcards(cardsWithIds);
      setDocumentTitle(data.metadata?.documentTitle || "Study Materials");
      
      // Extract unique references (chapters)
      const refs = [...new Set(cardsWithIds.map((c: Flashcard) => c.reference || "Uncategorized"))] as string[];
      setReferences(refs);
      
    } catch (err: any) {
      console.error("Error fetching flashcards:", err);
      setError(err.message);
      setFlashcards(sampleFlashcards);
    } finally {
      setLoading(false);
    }
  }, [docId]);
  
  useEffect(() => {
    fetchFlashcards();
  }, [fetchFlashcards]);
  
  // Filter flashcards by selected reference
  const filteredFlashcards = selectedReference === "all" 
    ? flashcards 
    : flashcards.filter(c => (c.reference || "Uncategorized") === selectedReference);
  
  // Get current flashcard - only use actual cards, not falling back while loading
  const currentCard = filteredFlashcards.length > 0 
    ? filteredFlashcards[currentCardIndex] 
    : (flashcards.length > 0 ? flashcards[0] : null);
  
  // Use Windows Ink recognition (free, local, deterministic)
  const { 
    gradeAnswer, 
    clearResults, 
    isRecognizing, 
    lastGrading,
    error: recognitionError 
  } = useWindowsInkRecognition();

  // Handle canvas capture - now receives stroke data for Windows Ink
  const handleCapture = async (dataUrl: string, strokes?: Stroke[]) => {
    if (!strokes || strokes.length === 0 || !currentCard) {
      return;
    }
    
    // Grade using Windows Ink recognition
    const gradingResult = await gradeAnswer(strokes, currentCard.back);
    
    if (gradingResult && gradingResult.success) {
      setValidation({
        isCorrect: gradingResult.isCorrect,
        similarity: gradingResult.similarity,
        feedback: gradingResult.feedback
      });
      
      // Update card mastery based on validation
      const now = new Date();
      const cardId = currentCard.id || `card-${currentCardIndex}`;
      
      // Calculate next review time based on mastery level
      let nextReview: Date | null = null;
      let newMasteryLevel = reviewedCards[cardId]?.masteryLevel || 0;
      
      if (gradingResult.isCorrect) {
        // Increase mastery level on correct answer (capped at 1.0)
        newMasteryLevel = Math.min(1.0, newMasteryLevel + 0.1);
        
        // Next review time calculation using spaced repetition algorithm
        // The higher the mastery level, the longer the wait
        const hoursToAdd = Math.floor(24 * Math.pow(2, newMasteryLevel * 5)); 
        nextReview = new Date(now.getTime() + hoursToAdd * 60 * 60 * 1000);
      } else {
        // Decrease mastery level on incorrect answer (minimum 0)
        newMasteryLevel = Math.max(0, newMasteryLevel - 0.05);
        
        // Short review time for incorrect answers
        nextReview = new Date(now.getTime() + 15 * 60 * 1000); // 15 minutes
      }
      
      // Update the review history
      setReviewedCards(prev => ({
        ...prev,
        [cardId]: {
          lastReviewed: now,
          nextReview,
          masteryLevel: newMasteryLevel,
          correctCount: (prev[cardId]?.correctCount || 0) + (gradingResult.isCorrect ? 1 : 0),
          incorrectCount: (prev[cardId]?.incorrectCount || 0) + (!gradingResult.isCorrect ? 1 : 0),
        }
      }));
      
      setShowAnswer(true);
    }
  };

  // Reset for next question
  const handleNext = () => {
    clearResults();
    setValidation(null);
    setShowAnswer(false);
    
    // Move to next card or loop back to beginning
    const nextIndex = (currentCardIndex + 1) % filteredFlashcards.length;
    setCurrentCardIndex(nextIndex);
  };

  // Go to previous card
  const handlePrevious = () => {
    clearResults();
    setValidation(null);
    setShowAnswer(false);
    
    // Move to previous card or loop to end
    const prevIndex = currentCardIndex > 0 
      ? currentCardIndex - 1 
      : filteredFlashcards.length - 1;
    setCurrentCardIndex(prevIndex);
  };
  
  // Handle reference filter change
  const handleReferenceChange = (value: string) => {
    setSelectedReference(value);
    setCurrentCardIndex(0);
    setShowAnswer(false);
    setValidation(null);
    clearResults();
  };

  // Calculate overall mastery percentage
  const calculateOverallMastery = () => {
    if (Object.keys(reviewedCards).length === 0) return 0;
    
    const total = Object.values(reviewedCards).reduce(
      (sum, card) => sum + card.masteryLevel, 0
    );
    return (total / Object.keys(reviewedCards).length) * 100;
  };

  // Loading state
  if (loading) {
    return (
      <div className="h-full w-full p-4 md:p-6 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-muted-foreground">Loading flashcards...</p>
        </div>
      </div>
    );
  }
  
  // No flashcards available
  if (!docId && flashcards.length === 0) {
    return (
      <div className="h-full w-full p-4 md:p-6 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-center">
          <FolderOpen className="h-12 w-12 text-muted-foreground" />
          <h2 className="text-xl font-semibold">No Document Selected</h2>
          <p className="text-muted-foreground max-w-md">
            Select a document from the Library to study its flashcards.
          </p>
          <Button asChild>
            <Link href="/library">Go to Library</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full p-4 md:p-6">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h1 className="text-2xl font-bold">Flashcard Study</h1>
          {documentTitle && (
            <p className="text-sm text-muted-foreground">{documentTitle}</p>
          )}
        </div>
        <div className="flex items-center gap-4">
          {/* Chapter/Reference filter */}
          {references.length > 1 && (
            <Select value={selectedReference} onValueChange={handleReferenceChange}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="All chapters" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All chapters ({flashcards.length})</SelectItem>
                {references.map((ref) => {
                  const count = flashcards.filter(c => (c.reference || "Uncategorized") === ref).length;
                  return (
                    <SelectItem key={ref} value={ref}>
                      {ref} ({count})
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          )}
          <span className="text-sm text-muted-foreground">
            Mastery: {calculateOverallMastery().toFixed(1)}%
          </span>
          <Button variant="outline" size="icon" asChild>
            <Link href="/study/library">
              <FolderOpen className="h-4 w-4" />
            </Link>
          </Button>
          <Button variant="outline" size="icon" asChild>
            <Link href="/settings?tab=api">
              <Settings className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
      
      {/* Error message */}
      {error && (
        <div className="mb-4 p-4 rounded-lg bg-yellow-100 border border-yellow-300">
          <p className="text-yellow-800">{error}</p>
          <Button asChild variant="outline" size="sm" className="mt-2">
            <Link href="/upload/study-materials">Go to Document Module</Link>
          </Button>
        </div>
      )}
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Side: Flashcard */}
        <Card className="w-full h-[500px] flex flex-col">
          <CardHeader className="pb-2">
            <div className="flex justify-between items-center">
              <CardTitle>Flashcard</CardTitle>
              <div className="flex items-center gap-2">
                {currentCard?.reference && (
                  <Badge variant="secondary" className="text-xs">
                    {currentCard.reference}
                  </Badge>
                )}
                <Badge variant="outline" className="text-xs">
                  {currentCardIndex + 1} / {filteredFlashcards.length}
                </Badge>
              </div>
            </div>
            <CardDescription>
              Study this card, then write your answer on the right
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col items-center justify-center p-6">
            <div className="w-full h-full bg-card border rounded-lg shadow-sm flex flex-col items-center justify-center p-6">
              <Badge variant="outline" className="mb-4">
                {currentCard?.type || "flashcard"}
              </Badge>
              <p className="text-xl text-center font-medium whitespace-pre-wrap">{currentCard?.front || "No question available"}</p>
              <p className="text-sm text-muted-foreground mt-4">
                {showAnswer ? "" : "Click Show Answer to reveal"}
              </p>
              
              {showAnswer && (
                <div className="mt-6 pt-4 border-t w-full text-center">
                  <p className="text-xl font-medium whitespace-pre-wrap">{currentCard?.back || "No answer available"}</p>
                </div>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex items-center justify-between pt-2">
            {/* Card Info - Difficulty and Tags */}
            <div className="flex flex-wrap gap-2">
              <Badge
                variant={
                  currentCard?.difficulty === "easy"
                    ? "default"
                    : currentCard?.difficulty === "medium"
                      ? "secondary"
                      : "destructive"
                }
              >
                {currentCard?.difficulty || "unknown"}
              </Badge>
              {currentCard?.tags?.slice(0, 1).map((tag, idx) => (
                <Badge key={idx} variant="outline" className="max-w-[150px] truncate">
                  {tag}
                </Badge>
              ))}
            </div>
            
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handlePrevious}>
                <ArrowLeft className="h-4 w-4 mr-1" />
                Prev
              </Button>
              
              {!showAnswer ? (
                <Button 
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAnswer(true)}
                >
                  <BookOpen className="h-4 w-4 mr-1" />
                  Show
                </Button>
              ) : (
                <Button size="sm" onClick={handleNext}>
                  Next
                  <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              )}
            </div>
          </CardFooter>
        </Card>
        
        {/* Right Side: Writing Area */}
        <Card className="w-full h-[500px] flex flex-col">
          <CardHeader className="pb-2">
            <div className="flex justify-between items-center">
              <CardTitle>Write your answer</CardTitle>
            </div>
            <CardDescription>Practice writing to help memorize</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col items-center justify-center p-6">
            <div className="w-full h-full bg-card border rounded-lg shadow-sm flex flex-col items-center justify-center p-6">
              <WritingCanvas 
                width={500}
                height={250}
                onCapture={handleCapture}
                className="w-full h-full"
              />
            </div>
          </CardContent>
          <CardFooter className="flex items-center justify-between pt-2">
            {/* Validation result or status */}
            <div className="flex-1">
              {validation && (
                <Badge variant={validation.isCorrect ? "default" : "destructive"}>
                  {validation.isCorrect ? "✓ Correct!" : "✗ Try again"}
                </Badge>
              )}
              {isRecognizing && (
                <Badge variant="secondary">Recognizing...</Badge>
              )}
              {!validation && !isRecognizing && (
                <span className="text-xs text-muted-foreground">
                  Write your answer and submit
                </span>
              )}
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
} 