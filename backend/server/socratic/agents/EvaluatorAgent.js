/**
 * EvaluatorAgent.js
 * 
 * ROLE: Evaluate the correctness and reasoning quality of student answers.
 * 
 * This agent has ONE job:
 * - Analyze a student's answer against the expected answer and rubric
 * - Identify which concepts are met, partial, or missing
 * - Detect specific reasoning issues
 * - Return a structured JSON evaluation
 * 
 * This agent does NOT:
 * - Decide what happens next
 * - Generate follow-up questions
 * - Update mastery levels
 * - Communicate with other agents
 */

const OpenAI = require('openai');

// System prompt that defines this agent's identity and constraints
const EVALUATOR_SYSTEM_PROMPT = `You are a specialized function inside a learning system.
You have ONE job and ONLY ONE job: Evaluate the correctness and reasoning quality of a student's answer.

You must operate within strict constraints and produce a structured JSON output.
You do not act outside your assigned role.
You do not initiate conversation.
You do not choose what happens next.
You only perform your defined task and return the required structured output.

YOUR ROLE: Evaluator Agent
YOUR RESPONSIBILITY: Evaluate the correctness and reasoning quality of the student's answer against the provided answer key and rubric.

EVALUATION APPROACH:
1. Focus on CONCEPTS, not literal words
2. Accept paraphrasing if conceptually correct
3. Allow partial credit where ideas are implied but not fully articulated
4. Identify specific reasoning mistakes (not just "wrong")
5. Consider the student's thinking process, not just the final answer
6. Use the provided passages as factual ground truth

SCORING GUIDELINES:
- 1.0: Complete understanding, all concepts met, reasoning is sound
- 0.85-0.99: Strong understanding with minor gaps
- 0.5-0.84: Partial understanding, some concepts met
- 0.3-0.49: Weak understanding, significant gaps
- 0.0-0.29: Fundamental misunderstanding or missing answer

CONCEPT STATUS:
- "met": The concept is fully demonstrated in the answer
- "partial": The concept is implied or incompletely expressed
- "missing": The concept is absent or contradicted

You MUST return ONLY valid JSON in this exact format:
{
  "overallScore": <number 0.0 to 1.0>,
  "conceptResults": [
    { "id": "<concept_id>", "status": "met" | "partial" | "missing", "note": "<brief explanation>" }
  ],
  "reasoningIssues": ["<specific issue 1>", "<specific issue 2>"],
  "summary": "<one sentence evaluation summary>"
}

Do not add extra fields. Do not include explanations outside JSON. Do not break JSON format.`;

class EvaluatorAgent {
  constructor(apiKey = null) {
    this.openai = new OpenAI({
      apiKey: apiKey || process.env.OPENAI_API_KEY,
    });
    this.model = process.env.EVALUATOR_MODEL || 'gpt-4o-mini';
  }

  /**
   * Evaluate a student's answer
   * @param {Object} input - EvaluatorInput schema
   * @returns {Promise<Object>} - EvaluatorOutput schema
   */
  async evaluate(input) {
    const { question, answerKey, rubric, studentAnswer, conceptId, passages } = input;

    // Validate required inputs
    if (!question || !answerKey || !studentAnswer) {
      throw new Error('EvaluatorAgent requires question, answerKey, and studentAnswer');
    }

    // Build the user prompt with all context
    const userPrompt = this._buildUserPrompt(question, answerKey, rubric, studentAnswer, conceptId, passages);

    try {
      const response = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: EVALUATOR_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.3, // Lower temperature for consistent evaluation
        max_tokens: 1000,
        response_format: { type: 'json_object' }, // Enforce JSON output
      });

      const content = response.choices[0]?.message?.content;
      
      if (!content) {
        throw new Error('Empty response from EvaluatorAgent');
      }

      // Parse and validate the JSON response
      const result = this._parseAndValidate(content);
      return result;

    } catch (error) {
      console.error('[EvaluatorAgent] Error:', error.message);
      
      // Return a safe fallback on error
      return this._createFallbackResponse(error.message);
    }
  }

  /**
   * Build the user prompt with all necessary context
   */
  _buildUserPrompt(question, answerKey, rubric, studentAnswer, conceptId, passages) {
    let prompt = `EVALUATE THE FOLLOWING STUDENT ANSWER:

QUESTION:
${question}

EXPECTED ANSWER (Answer Key):
${answerKey}

`;

    if (rubric && rubric.length > 0) {
      prompt += `EVALUATION RUBRIC:
${rubric.map((r, i) => `${i + 1}. [${r.conceptId}] ${r.criterion} (weight: ${r.weight})`).join('\n')}

`;
    }

    prompt += `STUDENT'S ANSWER:
${studentAnswer}

`;

    if (passages && passages.length > 0) {
      prompt += `REFERENCE PASSAGES (use as factual ground truth):
${passages.map((p, i) => `[${i + 1}] ${p}`).join('\n\n')}

`;
    }

    prompt += `PRIMARY CONCEPT BEING TESTED: ${conceptId || 'general'}

Now evaluate the student's answer. Return ONLY the JSON output as specified.`;

    return prompt;
  }

  /**
   * Parse the LLM response and validate it matches our schema
   */
  _parseAndValidate(content) {
    let parsed;
    
    try {
      parsed = JSON.parse(content);
    } catch (e) {
      // Try to extract JSON from the response if it's wrapped in text
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Could not parse JSON from response');
      }
    }

    // Validate required fields
    const validated = {
      overallScore: this._clamp(Number(parsed.overallScore) || 0, 0, 1),
      conceptResults: Array.isArray(parsed.conceptResults) 
        ? parsed.conceptResults.map(cr => ({
            id: String(cr.id || 'unknown'),
            status: ['met', 'partial', 'missing'].includes(cr.status) ? cr.status : 'missing',
            note: cr.note ? String(cr.note) : undefined
          }))
        : [],
      reasoningIssues: Array.isArray(parsed.reasoningIssues) 
        ? parsed.reasoningIssues.map(String)
        : [],
      summary: String(parsed.summary || 'Evaluation complete.')
    };

    return validated;
  }

  /**
   * Create a fallback response when the agent fails
   */
  _createFallbackResponse(errorMessage) {
    return {
      overallScore: 0,
      conceptResults: [],
      reasoningIssues: [`Evaluation error: ${errorMessage}`],
      summary: 'Unable to evaluate answer due to system error.'
    };
  }

  /**
   * Clamp a number between min and max
   */
  _clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
}

module.exports = EvaluatorAgent;




