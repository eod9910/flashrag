'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import DrawingCanvas, { DrawingCanvasHandle } from '@/components/calculator/DrawingCanvas';
import { useToast } from '@/components/ui/use-toast';
import { CalculationResult } from '@/lib/calculator-api';
import { apiUrl } from '@/lib/api-config';
import { toSchoolMath } from '@/lib/math-display-format';
import {
  ArrowLeft,
  CheckCircle,
  XCircle,
  RefreshCw,
  Target,
  Trophy,
  Zap
} from 'lucide-react';
import Link from 'next/link';

// Practice expressions organized by difficulty
const PRACTICE_SETS = {
  basic: [
    { expression: '2+3', display: '2 + 3' },
    { expression: '5-2', display: '5 - 2' },
    { expression: '3*4', display: '3 × 4' },
    { expression: '8/2', display: '8 ÷ 2' },
    { expression: '10+5', display: '10 + 5' },
    { expression: '7-3', display: '7 - 3' },
    { expression: '6*2', display: '6 × 2' },
    { expression: '9/3', display: '9 ÷ 3' },
  ],
  intermediate: [
    { expression: '3^2', display: '3²' },
    { expression: '2^3', display: '2³' },
    { expression: 'sqrt(16)', display: '√16' },
    { expression: 'sqrt(25)', display: '√25' },
    { expression: '4^2+3', display: '4² + 3' },
    { expression: 'sqrt(9)+2', display: '√9 + 2' },
    { expression: '5^2-10', display: '5² - 10' },
    { expression: '2^4', display: '2⁴' },
  ],
  advanced: [
    { expression: 'sqrt(49)+3^2', display: '√49 + 3²' },
    { expression: '5^2+sqrt(16)', display: '5² + √16' },
    { expression: '(3+4)^2', display: '(3 + 4)²' },
    { expression: 'sqrt(81)-5', display: '√81 - 5' },
    { expression: '2^3*3', display: '2³ × 3' },
    { expression: '10-sqrt(4)', display: '10 - √4' },
    { expression: '3^2+4^2', display: '3² + 4²' },
    { expression: 'sqrt(100)/2', display: '√100 ÷ 2' },
  ]
};

type Difficulty = 'basic' | 'intermediate' | 'advanced';

interface Stroke {
  points: Array<{ x: number; y: number; pressure?: number }>;
  color: string;
  size: number;
}

export default function PracticePage() {
  const [difficulty, setDifficulty] = useState<Difficulty>('basic');
  const [currentExpression, setCurrentExpression] = useState(PRACTICE_SETS.basic[0]);
  const [recognizedResult, setRecognizedResult] = useState<CalculationResult | null>(null);
  const [currentStrokes, setCurrentStrokes] = useState<Stroke[]>([]);
  const [stats, setStats] = useState({ correct: 0, total: 0 });
  const [showResult, setShowResult] = useState(false);
  const [recognitionError, setRecognitionError] = useState('');
  const [customMode, setCustomMode] = useState(false);
  const [customExpression, setCustomExpression] = useState('');
  const [showCorrectionInput, setShowCorrectionInput] = useState(false);
  const [correctionText, setCorrectionText] = useState('');
  const drawingCanvasRef = useRef<DrawingCanvasHandle>(null);
  const { toast } = useToast();

  // Get next random expression
  const getNextExpression = useCallback(() => {
    const expressions = PRACTICE_SETS[difficulty];
    const randomIndex = Math.floor(Math.random() * expressions.length);
    return expressions[randomIndex];
  }, [difficulty]);

  // Start new practice round
  const startNewRound = useCallback(() => {
    drawingCanvasRef.current?.clear();
    if (customMode && customExpression.trim()) {
      setCurrentExpression({ expression: customExpression, display: toSchoolMath(customExpression) });
    } else {
      setCurrentExpression(getNextExpression());
    }
    setRecognizedResult(null);
    setCurrentStrokes([]);
    setShowResult(false);
    setRecognitionError('');
    setShowCorrectionInput(false);
    setCorrectionText('');
  }, [getNextExpression, customMode, customExpression]);

  // Handle calculation result from canvas
  const handleCalculationResult = (result: CalculationResult | null, strokes?: Stroke[]) => {
    if (strokes) {
      setCurrentStrokes(strokes);
    }

    if (result) {
      setRecognizedResult(result);
      setRecognitionError(result.error || '');
    } else {
      setRecognizedResult(null);
      setRecognitionError('The recognizer could not read this expression. Use Wrong to enter what you wrote and train it.');
    }

    setShowResult(true);
  };

  const recordRecognitionAttempt = async (
    userConfirmedCorrect: boolean,
    correctedExpression?: string
  ) => {
    try {
      await fetch(apiUrl('/api/math/learning/attempts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'calculator-training-practice',
          targetExpression: currentExpression.expression,
          recognized: recognizedResult?.recognized,
          interpretedExpression: recognizedResult?.expression,
          correctedExpression,
          result: recognizedResult?.result,
          userConfirmedCorrect,
          usedLearning: recognizedResult?.learning?.usedLearning,
          learningSource: recognizedResult?.learning?.learningSource,
          confidence: recognizedResult?.learning?.confidence,
          metadata: {
            difficulty,
            trainingVersion: 'math-recognition-v2',
          },
        }),
      });
    } catch (err) {
      console.error('Failed to record recognition attempt:', err);
    }
  };

  // Mark as correct
  const handleCorrect = async () => {
    await recordRecognitionAttempt(true, currentExpression.expression);
    setStats(prev => ({ correct: prev.correct + 1, total: prev.total + 1 }));
    toast({
      title: 'Correct!',
      description: 'Great job!',
    });
    startNewRound();
  };

  // Show correction input when wrong
  const handleIncorrect = () => {
    // Pre-fill with the target expression (what they were supposed to write)
    setCorrectionText(currentExpression.expression);
    setShowCorrectionInput(true);
  };
  
  // Save the correction after user confirms/edits
  const handleSaveCorrection = async () => {
    await recordRecognitionAttempt(false, correctionText.trim());
    setStats(prev => ({ ...prev, total: prev.total + 1 }));
    
    // Save correction
    if (currentStrokes.length > 0 && correctionText.trim()) {
      try {
        await fetch(apiUrl('/api/math/corrections'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            original: recognizedResult?.expression || recognitionError || 'unrecognized',
            corrected: correctionText.trim(),
            recognized: recognizedResult?.recognized,
            rawRecognized: recognizedResult?.recognized,
            interpretedExpression: recognizedResult?.expression,
            strokes: currentStrokes,
            result: recognizedResult?.result,
            metadata: {
              source: 'calculator-training-practice',
              trainingVersion: 'math-recognition-v2',
              targetExpression: currentExpression.expression,
              difficulty,
              correctedAt: new Date().toISOString(),
            },
          }),
        });
        
        toast({
          title: 'Correction Saved',
          description: `Learned: "${correctionText.trim()}" from your strokes`,
        });
      } catch (err) {
        console.error('Failed to save correction:', err);
        toast({
          title: 'Error',
          description: 'Failed to save correction',
          variant: 'destructive',
        });
      }
    }
    
    startNewRound();
  };

  // Change difficulty
  useEffect(() => {
    startNewRound();
  }, [difficulty]);

  const accuracy = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;

  return (
    <div className="w-full px-4 py-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <Link href="/calculator/training">
          <Button variant="ghost" size="sm" className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Training
          </Button>
        </Link>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Zap className="h-8 w-8 text-yellow-500" />
          Practice Mode
        </h1>
        <p className="text-gray-500 mt-2">
          Rapid-fire practice to train the system faster
        </p>
      </div>

      {/* Stats Bar */}
      <div className="mb-6 flex gap-4 flex-wrap">
        <Card className="flex-1 min-w-[150px]">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-blue-500" />
              <div>
                <div className="text-2xl font-bold">{stats.total}</div>
                <div className="text-xs text-gray-500">Attempts</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="flex-1 min-w-[150px]">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-yellow-500" />
              <div>
                <div className="text-2xl font-bold">{stats.correct}</div>
                <div className="text-xs text-gray-500">Correct</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="flex-1 min-w-[150px]">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              <div>
                <div className="text-2xl font-bold">{accuracy}%</div>
                <div className="text-xs text-gray-500">Accuracy</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Difficulty Selector */}
      <div className="mb-6">
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={difficulty === 'basic' ? 'default' : 'outline'}
            size="sm"
            onClick={() => { setDifficulty('basic'); setCustomMode(false); }}
          >
            Basic
          </Button>
          <Button
            variant={difficulty === 'intermediate' ? 'default' : 'outline'}
            size="sm"
            onClick={() => { setDifficulty('intermediate'); setCustomMode(false); }}
          >
            Intermediate
          </Button>
          <Button
            variant={difficulty === 'advanced' ? 'default' : 'outline'}
            size="sm"
            onClick={() => { setDifficulty('advanced'); setCustomMode(false); }}
          >
            Advanced
          </Button>
          <Button
            variant={customMode ? 'default' : 'outline'}
            size="sm"
            onClick={() => setCustomMode(true)}
          >
            Custom
          </Button>
        </div>
        
        {customMode && (
          <div className="mt-3 flex gap-2">
            <Input
              value={customExpression}
              onChange={(e) => setCustomExpression(e.target.value)}
              placeholder="Enter expression (e.g., √16 + 3²)"
              className="max-w-sm"
            />
            <Button onClick={startNewRound} disabled={!customExpression.trim()}>
              Set
            </Button>
          </div>
        )}
      </div>

      {/* Target Expression */}
      <Card className="mb-6">
        <CardHeader className="pb-2">
          <CardDescription>Write this expression:</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-4xl font-bold text-center py-4 font-mono">
            {toSchoolMath(currentExpression.display)}
          </div>
        </CardContent>
      </Card>

      {/* Drawing Canvas */}
      <div className="mb-6">
        <DrawingCanvas ref={drawingCanvasRef} onCalculationResult={handleCalculationResult} />
      </div>

      {/* Result and Feedback */}
      {showResult && (
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Recognition Result</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between mb-4">
              <div>
                {recognizedResult ? (
                  <>
                    <div className="text-lg font-mono">
                      Recognized: <span className="font-bold">{toSchoolMath(recognizedResult.expression || recognizedResult.recognized || 'Unreadable')}</span>
                    </div>
                    {recognizedResult.recognized && recognizedResult.recognized !== recognizedResult.expression && (
                      <div className="text-xs text-gray-500">
                        Raw read: {toSchoolMath(recognizedResult.recognized)}
                      </div>
                    )}
                    {recognizedResult.result !== undefined && recognizedResult.result !== null ? (
                      <div className="text-sm text-gray-500">
                        Result: {toSchoolMath(recognizedResult.result)}
                      </div>
                    ) : null}
                    {recognitionError ? (
                      <div className="text-sm text-amber-700 mt-1">
                        {recognitionError}
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div className="text-sm text-amber-700">
                    {recognitionError || 'The recognizer could not read this expression.'}
                  </div>
                )}
              </div>
              
              {!showCorrectionInput && (
                <div className="flex gap-2">
                  <Button
                    onClick={handleCorrect}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Correct
                  </Button>
                  <Button
                    onClick={handleIncorrect}
                    variant="destructive"
                  >
                    <XCircle className="h-4 w-4 mr-2" />
                    Wrong
                  </Button>
                </div>
              )}
            </div>
            
            {/* Correction Input */}
            {showCorrectionInput && (
              <div className="border-t pt-4 mt-4">
                <div className="mb-3">
                  <label className="text-sm font-medium text-gray-700 block mb-1">
                    What did you actually write?
                  </label>
                  <p className="text-xs text-gray-500 mb-2">
                    Edit if needed. This teaches the system that your strokes mean this expression.
                  </p>
                  <div className="flex gap-2">
                    <Input
                      value={correctionText}
                      onChange={(e) => setCorrectionText(e.target.value)}
                      placeholder="Enter the correct expression"
                      className="font-mono"
                      autoFocus
                    />
                    <Button
                      onClick={handleSaveCorrection}
                      className="bg-blue-600 hover:bg-blue-700"
                      disabled={!correctionText.trim()}
                    >
                      Save & Train
                    </Button>
                    <Button
                      onClick={startNewRound}
                      variant="outline"
                    >
                      Skip
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-gray-400">
                  Example formats: √16, 3², (2 + 3) × 4, x + 5
                </p>
              </div>
            )}
            
            {!showCorrectionInput && (
              <p className="text-xs text-gray-500 mt-3">
                Click "Correct" if the recognition matches what you wrote.
                Click "Wrong" to enter what you actually wrote and train the system.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Skip Button */}
      <div className="text-center">
        <Button variant="ghost" onClick={startNewRound}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Skip / Next Expression
        </Button>
      </div>
    </div>
  );
}
