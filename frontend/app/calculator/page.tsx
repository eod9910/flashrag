'use client';

import React, { useState, useRef } from 'react';
import { CalculationResult } from '@/lib/calculator-api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import ResultDisplay from '@/components/calculator/ResultDisplay';
import DrawingCanvas from '@/components/calculator/DrawingCanvas';
import { useToast } from '@/components/ui/use-toast';
import { Brain } from 'lucide-react';
import Link from 'next/link';

// Stroke type for training data
type Stroke = {
  points: Array<{ x: number; y: number; pressure?: number }>;
  color: string;
  size: number;
};

export default function CalculatorPage() {
  const [calculationResult, setCalculationResult] = useState<CalculationResult | null>(null);
  const [currentStrokes, setCurrentStrokes] = useState<Stroke[]>([]);
  const { toast } = useToast();

  const handleCalculationResult = (result: CalculationResult | null, strokes?: Stroke[]) => {
    setCalculationResult(result);
    if (strokes) {
      setCurrentStrokes(strokes);
    }
  };

  const handleExpressionCorrected = async (original: string, corrected: string, newResult: any) => {
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    
    try {
      const response = await fetch(`${API_URL}/api/math/corrections`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          original,
          corrected,
          strokes: currentStrokes,
          result: newResult
        }),
      });
      
      const data = await response.json();
      
      if (data.success && data.saved) {
        toast({
          title: 'Correction Saved',
          description: 'Your correction has been recorded for training.',
        });
      }
    } catch (error) {
      console.error('Error saving correction:', error);
    }
  };

  return (
    <div className="w-full px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Math Calculator</h1>
        <Link href="/calculator/training">
          <Button variant="outline" size="sm">
            <Brain className="h-4 w-4 mr-2" />
            Training Stats
          </Button>
        </Link>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="flex flex-col space-y-4">
          <DrawingCanvas onCalculationResult={handleCalculationResult} />
          
          <div className="text-sm text-gray-500">
            <p>Draw your mathematical expression and click Calculate.</p>
            <p>Uses Windows Ink for fast, free, local recognition.</p>
          </div>
        </div>
        
        <div>
          {calculationResult ? (
            <ResultDisplay 
              result={calculationResult} 
              onExpressionCorrected={handleExpressionCorrected}
            />
          ) : (
            <Card className="p-6 h-full flex items-center justify-center text-gray-500">
              <div className="text-center">
                <p className="mb-2">Draw an expression and click Calculate to see the result.</p>
                <p className="text-xs">Supported: +, -, *, /, ^, parentheses</p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
