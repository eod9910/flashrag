/**
 * Hook for Windows Ink handwriting recognition
 * Uses local Windows Ink API via backend for free, deterministic recognition
 */
import { useState, useCallback } from 'react';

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

interface RecognitionResult {
  success: boolean;
  text: string;
  alternatives: string[];
  error?: string;
}

interface GradingResult {
  success: boolean;
  recognized: string;
  expected: string;
  isCorrect: boolean;
  similarity: number;
  feedback: string;
  alternatives: string[];
  error?: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export function useWindowsInkRecognition() {
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [lastResult, setLastResult] = useState<RecognitionResult | null>(null);
  const [lastGrading, setLastGrading] = useState<GradingResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  /**
   * Recognize handwriting from stroke data
   */
  const recognize = useCallback(async (strokes: Stroke[]): Promise<RecognitionResult | null> => {
    setIsRecognizing(true);
    setError(null);
    
    try {
      const response = await fetch(`${API_BASE}/api/handwriting/recognize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ strokes })
      });
      
      const result: RecognitionResult = await response.json();
      setLastResult(result);
      
      if (!result.success) {
        setError(result.error || 'Recognition failed');
      }
      
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Recognition failed';
      setError(message);
      return null;
    } finally {
      setIsRecognizing(false);
    }
  }, []);

  /**
   * Recognize and grade handwriting against expected answer
   */
  const gradeAnswer = useCallback(async (
    strokes: Stroke[], 
    expectedAnswer: string
  ): Promise<GradingResult | null> => {
    setIsRecognizing(true);
    setError(null);
    
    try {
      const response = await fetch(`${API_BASE}/api/handwriting/grade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ strokes, expectedAnswer })
      });
      
      const result: GradingResult = await response.json();
      setLastGrading(result);
      
      if (!result.success) {
        setError(result.error || 'Grading failed');
      }
      
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Grading failed';
      setError(message);
      return null;
    } finally {
      setIsRecognizing(false);
    }
  }, []);

  /**
   * Clear results
   */
  const clearResults = useCallback(() => {
    setLastResult(null);
    setLastGrading(null);
    setError(null);
  }, []);

  return {
    recognize,
    gradeAnswer,
    clearResults,
    isRecognizing,
    lastResult,
    lastGrading,
    error
  };
}
