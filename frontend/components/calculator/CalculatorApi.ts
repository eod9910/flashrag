/**
 * Calculator API service for interacting with backend calculator services
 */

interface CalculationResult {
  result: string;
  latex: string;
  steps?: string[];
  id?: string;
}

interface CalculationRequest {
  expression: string;
  mode?: 'math' | 'economics';
  userId?: string;
}

interface FetchCalculationsOptions {
  userId: string;
  page?: number;
  limit?: number;
}

export class CalculatorApi {
  private readonly apiBaseUrl: string;

  constructor(baseUrl: string = '/api/calculator') {
    this.apiBaseUrl = baseUrl;
  }

  /**
   * Calculate a mathematical expression
   */
  async calculateExpression(data: CalculationRequest): Promise<CalculationResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/calculate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status} ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to calculate expression:', error);
      return {
        result: 'Error calculating expression',
        latex: '',
      };
    }
  }

  /**
   * Calculate from an image of a mathematical expression
   */
  async calculateFromImage(imageData: string, mode: 'math' | 'economics' = 'math', userId?: string): Promise<CalculationResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/calculate-image`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          image: imageData,
          mode,
          userId,
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status} ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to calculate from image:', error);
      return {
        result: 'Error processing image',
        latex: '',
      };
    }
  }

  /**
   * Get user's previous calculations
   */
  async getUserCalculations({ userId, page = 1, limit = 10 }: FetchCalculationsOptions): Promise<{
    calculations: CalculationResult[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    try {
      const response = await fetch(
        `${this.apiBaseUrl}/user-calculations?userId=${userId}&page=${page}&limit=${limit}`
      );

      if (!response.ok) {
        throw new Error(`API error: ${response.status} ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to fetch user calculations:', error);
      return {
        calculations: [],
        total: 0,
        page: 1,
        totalPages: 0,
      };
    }
  }

  /**
   * Get a specific calculation by ID
   */
  async getCalculation(id: string): Promise<CalculationResult | null> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/calculations/${id}`);

      if (!response.ok) {
        throw new Error(`API error: ${response.status} ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Failed to fetch calculation ${id}:`, error);
      return null;
    }
  }
}

export default CalculatorApi; 