'use client';

import { toast } from '@/components/ui/use-toast';

export interface LearningInfo {
  usedLearning: boolean;
  learningSource?: 'structure' | 'segmentation' | 'symbol' | 'correction';
  confidence?: number;
  structureHints?: {
    type: string;
    confidence: number;
  }[];
}

export interface CalculationResult {
  id?: string;
  expression: string;
  latex: string;
  result: any;
  resultLatex?: string;
  steps?: string[];
  conceptTopics?: string[];
  timestamp?: string;
  userId?: string;
  learning?: LearningInfo;
}

export interface CalculationQuery {
  expression: string;
  userId?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: 'asc' | 'desc';
}

export interface FlashcardData {
  calculationId: string;
  front: string;
  back: string;
  conceptId?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
}

export interface ConceptNode {
  name: string;
  calculationId: string;
  description?: string;
  relatedConcepts?: string[];
}

// Interface for the expected API response structure
export interface ProcessApiResponse {
  status: 'success' | 'error';
  data?: Array<{ expr: string; result: any; assign: boolean }>; // Array of results from Python
  message?: string;
  error?: string;
}

// Standalone function to evaluate an expression (can be used outside of hooks)
export async function evaluateExpression(expression: string): Promise<{ success: boolean; result?: any; error?: string }> {
  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  
  try {
    const response = await fetch(`${API_URL}/api/math/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expression }),
    });
    
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error evaluating expression:', error);
    return { success: false, error: 'Failed to evaluate expression' };
  }
}

export function useCalculatorApi() {
  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'; // Ensure this points to the Node.js backend
  const CALCULATOR_ENDPOINT = `${API_URL}/api/calculator`; // Base path for calculator API

  // Helper to handle API errors consistently
  const handleApiError = (error: any, message: string): ProcessApiResponse => {
    console.error(`Calculator API Error: ${message}`, error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    toast({
      title: "API Error",
      description: `${message}: ${errorMessage}`,
      variant: "destructive",
    });
    return { status: 'error', message, error: errorMessage };
  };

  /**
   * Process a handwritten calculation image
   * @param imageData Base64 encoded image data URL
   * @param dictOfVars Dictionary of current variables
   */
  const processCalculation = async (
    imageData: string,
    dictOfVars: { [key: string]: any }
  ): Promise<ProcessApiResponse> => {
    try {
      const response = await fetch(`${CALCULATOR_ENDPOINT}/process`, { // <-- Use /process endpoint
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Add authorization headers if needed later
        },
        // Include both imageData and dictOfVars in the body
        body: JSON.stringify({ imageData, dictOfVars }),
      });

      const responseData: ProcessApiResponse = await response.json();

      if (!response.ok || responseData.status === 'error') {
         throw new Error(responseData.message || responseData.error || `API Error: ${response.status}`);
      }

      // Expecting { status: 'success', data: [...] }
      return responseData;

    } catch (error) {
      return handleApiError(error, "Failed to process calculation image");
    }
  };

  /**
   * Backwards-compatible helper expected by legacy components.
   * Wraps `processCalculation` and normalises the response into a CalculationResult.
   */
  const calculateFromImage = async (
    imageData: string,
    dictOfVars: { [key: string]: any } = {}
  ): Promise<CalculationResult | null> => {
    const response = await processCalculation(imageData, dictOfVars);

    if (response.status !== "success" || !response.data || response.data.length === 0) {
      if (response.message || response.error) {
        toast({
          title: "Calculation Failed",
          description: response.message || response.error,
          variant: "destructive",
        });
      }
      return null;
    }

    const firstResult = response.data[0];

    return {
      expression: firstResult.expr,
      latex: firstResult.expr,
      result: firstResult.result,
      resultLatex: typeof firstResult.result === "string"
        ? firstResult.result
        : JSON.stringify(firstResult.result),
      timestamp: new Date().toISOString(),
    };
  };

  /**
   * Calculate a mathematical expression from text
   */
  const calculateFromText = async (expression: string): Promise<CalculationResult | null> => {
    // ... existing code ...
    // This likely needs its own backend endpoint if kept
    return handleApiError(new Error("Not implemented"), "Calculate from text not implemented"); 
  };
  
    /**
   * Save a calculation result
   */
  const saveCalculation = async (calculation: CalculationResult): Promise<string | null> => {
    // ... existing code ...
    // Needs review based on backend changes
    return handleApiError(new Error("Not implemented"), "Save calculation needs review");
  };
  
  // ... other existing functions stubbed or needing review ...
   const getCalculation = async (id: string): Promise<CalculationResult | null> => {
     return handleApiError(new Error("Not implemented"), "Get calculation needs review");
   };
   const getUserCalculations = async ( query: Omit<CalculationQuery, 'expression'> ): Promise<{ calculations: CalculationResult[]; total: number } | null> => {
     return handleApiError(new Error("Not implemented"), "Get user calculations needs review");
   };
   const searchCalculations = async ( query: string, userId?: string ): Promise<CalculationResult[] | null> => {
     return handleApiError(new Error("Not implemented"), "Search calculations needs review");
   };
   const createFlashcard = async (data: FlashcardData): Promise<string | null> => {
     return handleApiError(new Error("Not implemented"), "Create flashcard needs review");
   };
   const createConceptNode = async (data: ConceptNode): Promise<string | null> => {
     return handleApiError(new Error("Not implemented"), "Create concept node needs review");
   };
   const deleteCalculation = async (id: string): Promise<boolean> => {
     handleApiError(new Error("Not implemented"), "Delete calculation needs review");
     return false;
   };


  /**
   * Calculate from stroke data using Windows Ink recognition
   * This is the new deterministic approach - no LLM required
   */
  const calculateFromStrokes = async (
    strokes: Array<{ points: Array<{ x: number; y: number; pressure?: number }>; color: string; size: number }>
  ): Promise<CalculationResult | null> => {
    try {
      const response = await fetch(`${API_URL}/api/math/recognize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ strokes }),
      });

      const data = await response.json();

      if (!data.success) {
        toast({
          title: "Recognition Failed",
          description: data.error || "Could not recognize the expression",
          variant: "destructive",
        });
        return null;
      }

      return {
        expression: data.recognized || data.expression,
        latex: data.latex || data.expression,
        result: data.result,
        resultLatex: String(data.result),
        timestamp: new Date().toISOString(),
        learning: data.learning ? {
          usedLearning: data.learning.usedLearning || false,
          learningSource: data.learning.learningSource,
          confidence: data.learning.confidence,
          structureHints: data.learning.structureHints
        } : undefined
      };
    } catch (error) {
      return handleApiError(error, "Failed to process calculation");
    }
  };

  return {
    // Export the function the page uses
    processCalculation,
    calculateFromImage,
    calculateFromStrokes, // New: Windows Ink based
    
    // Keep others exported, but they are mostly stubbed/need review
    calculateFromText,
    saveCalculation,
    getCalculation,
    getUserCalculations,
    searchCalculations,
    createFlashcard,
    createConceptNode,
    deleteCalculation,
  };
} 