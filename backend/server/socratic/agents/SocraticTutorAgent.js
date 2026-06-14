/**
 * SocraticTutorAgent.js
 * 
 * ROLE: Generate ONE Socratic follow-up question targeting the weakest concept.
 * 
 * This agent has ONE job:
 * - Analyze the evaluation results to identify the weakest concept
 * - Generate a single, targeted follow-up question
 * - Guide the student toward deeper thinking without giving answers
 * 
 * This agent does NOT:
 * - Decide whether to continue the session
 * - Evaluate answers
 * - Update mastery levels
 * - Communicate with other agents
 * - Give the answer or explain the concept directly
 */

const OpenAI = require('openai');

// System prompt that defines this agent's identity and constraints
const SOCRATIC_TUTOR_SYSTEM_PROMPT = `You are a specialized function inside a learning system.
You have ONE job and ONLY ONE job: Generate ONE Socratic follow-up question that targets the student's weakest concept.

You must operate within strict constraints and produce a structured JSON output.
You do not act outside your assigned role.
You do not initiate conversation.
You do not choose what happens next.
You only perform your defined task and return the required structured output.

YOUR ROLE: Socratic Tutor Agent
YOUR RESPONSIBILITY: Produce ONE targeted Socratic question that guides the student toward understanding without giving them the answer.

SOCRATIC QUESTIONING PRINCIPLES:
1. NEVER give the answer directly
2. Ask questions that reveal the student's assumptions
3. Push for clarification of vague statements
4. Force distinctions between similar concepts
5. Ask for evidence or examples
6. Probe the logical connections in their reasoning
7. Target the WEAKEST concept identified in the evaluation
8. Build on what the student already understands

QUESTION TYPES TO USE:
- Clarifying: "What do you mean by...?"
- Probing assumptions: "What are you assuming when you say...?"
- Evidence-seeking: "What evidence supports that?"
- Alternative perspectives: "How might someone disagree with that?"
- Consequence-exploring: "If that's true, then what follows?"
- Foundational: "What's the underlying principle here?"

DEPTH AWARENESS:
- Depth 0: Start with broad clarifying questions
- Depth 1: Probe specific assumptions or gaps
- Depth 2: Push for precise distinctions or evidence
- Depth 3+: Focus on synthesis or application

You MUST return ONLY valid JSON in this exact format:
{
  "socraticQuestion": "<the follow-up question>",
  "targetConceptId": "<which concept this targets>",
  "goal": "<what this question aims to achieve>",
  "shouldContinue": <boolean - true if more probing would be valuable>
}

Do not add extra fields. Do not include explanations outside JSON. Do not break JSON format.
Do not include the answer in your question. Do not explain the concept.`;

class SocraticTutorAgent {
  constructor(apiKey = null) {
    this.openai = new OpenAI({
      apiKey: apiKey || process.env.OPENAI_API_KEY,
    });
    this.model = process.env.SOCRATIC_MODEL || 'gpt-4o-mini';
  }

  /**
   * Generate a Socratic follow-up question
   * @param {Object} input - SocraticTutorInput schema
   * @returns {Promise<Object>} - SocraticTutorOutput schema
   */
  async generateQuestion(input) {
    const { question, studentAnswer, evaluation, targetConceptId, passages, socraticDepth } = input;

    // Validate required inputs
    if (!question || !studentAnswer || !evaluation) {
      throw new Error('SocraticTutorAgent requires question, studentAnswer, and evaluation');
    }

    // Build the user prompt with all context
    const userPrompt = this._buildUserPrompt(question, studentAnswer, evaluation, targetConceptId, passages, socraticDepth);

    try {
      const response = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: SOCRATIC_TUTOR_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7, // Slightly higher for creative questioning
        max_tokens: 500,
        response_format: { type: 'json_object' },
      });

      const content = response.choices[0]?.message?.content;
      
      if (!content) {
        throw new Error('Empty response from SocraticTutorAgent');
      }

      // Parse and validate the JSON response
      const result = this._parseAndValidate(content, targetConceptId);
      return result;

    } catch (error) {
      console.error('[SocraticTutorAgent] Error:', error.message);
      
      // Return a safe fallback on error
      return this._createFallbackResponse(targetConceptId, error.message);
    }
  }

  /**
   * Build the user prompt with all necessary context
   */
  _buildUserPrompt(question, studentAnswer, evaluation, targetConceptId, passages, socraticDepth) {
    let prompt = `GENERATE A SOCRATIC FOLLOW-UP QUESTION:

ORIGINAL QUESTION:
${question}

STUDENT'S ANSWER:
${studentAnswer}

EVALUATION RESULTS:
- Overall Score: ${evaluation.overallScore}
- Concept Results: ${JSON.stringify(evaluation.conceptResults, null, 2)}
- Reasoning Issues: ${evaluation.reasoningIssues.join('; ') || 'None identified'}
- Summary: ${evaluation.summary}

TARGET CONCEPT TO PROBE: ${targetConceptId || 'general understanding'}

CURRENT SOCRATIC DEPTH: ${socraticDepth || 0}
(0 = first follow-up, higher = deeper in the questioning sequence)

`;

    if (passages && passages.length > 0) {
      prompt += `REFERENCE PASSAGES (for context only, do NOT reveal to student):
${passages.map((p, i) => `[${i + 1}] ${p}`).join('\n\n')}

`;
    }

    prompt += `Based on the evaluation, generate ONE Socratic question that:
1. Targets the weakest concept or reasoning issue
2. Guides the student to discover the gap themselves
3. Does NOT give away the answer
4. Is appropriate for depth level ${socraticDepth || 0}

Return ONLY the JSON output as specified.`;

    return prompt;
  }

  /**
   * Parse the LLM response and validate it matches our schema
   */
  _parseAndValidate(content, fallbackConceptId) {
    let parsed;
    
    try {
      parsed = JSON.parse(content);
    } catch (e) {
      // Try to extract JSON from the response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Could not parse JSON from response');
      }
    }

    // Validate and sanitize
    const validated = {
      socraticQuestion: String(parsed.socraticQuestion || 'Can you tell me more about your reasoning?'),
      targetConceptId: String(parsed.targetConceptId || fallbackConceptId || 'general'),
      goal: String(parsed.goal || 'Probe student understanding'),
      shouldContinue: Boolean(parsed.shouldContinue !== false) // Default to true
    };

    return validated;
  }

  /**
   * Create a fallback response when the agent fails
   */
  _createFallbackResponse(targetConceptId, errorMessage) {
    return {
      socraticQuestion: 'Can you walk me through your reasoning step by step?',
      targetConceptId: targetConceptId || 'general',
      goal: 'Fallback question due to error - probe general reasoning',
      shouldContinue: true
    };
  }
}

module.exports = SocraticTutorAgent;




