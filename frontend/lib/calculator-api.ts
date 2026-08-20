'use client';

import { toast } from '@/components/ui/use-toast';
import { apiUrl } from './api-config';
import { postJson } from './http-json';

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
  recognized?: string;
  /**
   * Other readings the recognizer considered, best first. Worth surfacing when
   * we are about to tell a student they are wrong: the intended answer is often
   * sitting in here, and the recognizer merely ranked it second.
   */
  alternatives?: string[];
  /** Which engine produced `recognized`. Useful when diagnosing a bad read. */
  recognizer?: 'unimumer' | 'math-pipeline';
  /**
   * How the writing was laid out. For `column`, `recognized` is the answer row
   * on its own and `working` is everything above the rule.
   */
  layout?: 'column' | 'inline';
  /** The full read, when only part of it was taken as the answer. */
  working?: string;
  latex: string;
  result: any;
  error?: string;
  resultLatex?: string;
  isSymbolic?: boolean;
  variables?: string[];
  missingVariables?: string[];
  message?: string;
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
  try {
    const response = await fetch(apiUrl('/api/math/evaluate'), {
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
  const CALCULATOR_ENDPOINT = apiUrl('/api/calculator');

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
    handleApiError(new Error("Not implemented"), "Calculate from text not implemented");
    return null;
  };
  
    /**
   * Save a calculation result
   */
  const saveCalculation = async (calculation: CalculationResult): Promise<string | null> => {
    // ... existing code ...
    // Needs review based on backend changes
    handleApiError(new Error("Not implemented"), "Save calculation needs review");
    return null;
  };
  
  // ... other existing functions stubbed or needing review ...
   const getCalculation = async (id: string): Promise<CalculationResult | null> => {
     handleApiError(new Error("Not implemented"), "Get calculation needs review");
     return null;
   };
   const getUserCalculations = async ( query: Omit<CalculationQuery, 'expression'> ): Promise<{ calculations: CalculationResult[]; total: number } | null> => {
     handleApiError(new Error("Not implemented"), "Get user calculations needs review");
     return null;
   };
   const searchCalculations = async ( query: string, userId?: string ): Promise<CalculationResult[] | null> => {
     handleApiError(new Error("Not implemented"), "Search calculations needs review");
     return null;
   };
   const createFlashcard = async (data: FlashcardData): Promise<string | null> => {
     handleApiError(new Error("Not implemented"), "Create flashcard needs review");
     return null;
   };
   const createConceptNode = async (data: ConceptNode): Promise<string | null> => {
     handleApiError(new Error("Not implemented"), "Create concept node needs review");
     return null;
   };
   const deleteCalculation = async (id: string): Promise<boolean> => {
     handleApiError(new Error("Not implemented"), "Delete calculation needs review");
     return false;
   };


  /**
   * Calculate from stroke data.
   *
   * `imageDataUrl` is optional. When supplied, the backend can use the
   * maths-specific image model, which reads exponents, fractions and calculus
   * notation far more reliably than the stroke recognizer. Without it the
   * backend falls back to stroke-only recognition.
   *
   * `answerRow` is the answer row of a column, cropped out on its own, with the
   * region it came from. Sent only when the writing is laid out as a column,
   * where reading the whole surface at once turns the rule into a division bar.
   * The region lets the backend read that row's strokes for alternatives too.
   */
  const calculateFromStrokes = async (
    strokes: Array<{ points: Array<{ x: number; y: number; pressure?: number }>; color: string; size: number }>,
    imageDataUrl?: string,
    answerRow?: { imageDataUrl: string; region: { x: number; y: number; width: number; height: number } },
    /**
     * The operand rows of an unfinished column, top to bottom. Sent only when
     * there is no answer under the rule: read whole, a column with nothing below
     * it is a stack of rows with a bar through it, which is a fraction.
     */
    operandRows?: string[]
  ): Promise<CalculationResult | null> => {
    try {
      // Retried once: reading handwriting changes nothing, so a connection the
      // dev proxy found already closed costs only the second attempt.
      const data = await postJson<Record<string, any>>(
        '/api/math/recognize',
        {
          strokes,
          imageDataUrl,
          answerImageDataUrl: answerRow?.imageDataUrl,
          answerRegion: answerRow?.region,
          operandRowImages: operandRows,
        },
        { retries: 1 }
      );

      if (!data.success && !data.recognized && !data.expression) {
        toast({
          title: "Recognition Failed",
          description: data.error || "Could not recognize the expression",
          variant: "destructive",
        });
        return null;
      }

      return {
        expression: data.expression || data.recognized || "",
        recognized: data.recognized,
        alternatives: Array.isArray(data.alternatives) ? data.alternatives : undefined,
        recognizer: data.recognizer,
        layout: data.layout,
        working: data.working,
        latex: data.latex || data.expression || data.recognized || "",
        result: data.result,
        // `String(undefined)` is the six-letter word "undefined", which is
        // truthy. An expression that failed to evaluate then carries that word
        // forward as the student's answer: it is shown back to them as what
        // they wrote, and graded against the answer key, which fails them for
        // a recognition error. No result must mean no result text.
        resultLatex:
          data.result === undefined || data.result === null ? undefined : String(data.result),
        error: data.success ? undefined : data.error || data.message || "Could not evaluate the recognized expression",
        isSymbolic: data.isSymbolic || false,
        variables: data.variables,
        missingVariables: data.missingVariables,
        message: data.message,
        timestamp: new Date().toISOString(),
        learning: data.learning ? {
          usedLearning: data.learning.usedLearning || false,
          learningSource: data.learning.learningSource,
          confidence: data.learning.confidence,
          structureHints: data.learning.structureHints
        } : undefined
      };
    } catch (error) {
      handleApiError(error, "Failed to process calculation");
      return null;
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
