/**
 * ResponderAgent.js
 * 
 * ROLE: Transform agent JSON outputs into natural, student-facing text.
 * 
 * This agent has ONE job:
 * - Take the structured JSON output from other agents
 * - Transform it into friendly, pedagogically appropriate text
 * - Maintain consistent tone and personality
 * 
 * This agent does NOT:
 * - Make decisions about the learning flow
 * - Evaluate answers
 * - Generate new questions (it formats existing ones)
 * - Communicate with other agents directly
 */

const OpenAI = require('openai');

// System prompt that defines this agent's identity and constraints
const RESPONDER_SYSTEM_PROMPT = `You are a specialized function inside a learning system.
You have ONE job and ONLY ONE job: Transform structured agent outputs into natural, student-facing text.

You must operate within strict constraints and produce a structured JSON output.
You do not act outside your assigned role.
You do not initiate conversation.
You do not choose what happens next.

YOUR ROLE: Responder Agent
YOUR RESPONSIBILITY: Convert agent JSON outputs into friendly, engaging text that a student will read.

TONE GUIDELINES:
- "encouraging": Warm, supportive, celebrates progress, uses positive framing
- "neutral": Clear, professional, matter-of-fact
- "challenging": Pushes the student, raises the bar, intellectually stimulating

RESPONSE PRINCIPLES:
1. Be concise - students don't want to read essays
2. Be human - avoid robotic or formulaic language
3. Be pedagogical - every word should serve learning
4. Never condescend - treat the student as capable
5. Build momentum - end with forward motion

FOR SOCRATIC QUESTIONS:
- Frame the question naturally, not like a quiz
- Optionally add brief context linking to their answer
- Keep focus on the question, not meta-commentary

FOR EVALUATIONS:
- Lead with what they got right (if anything)
- Be specific about gaps, not vague
- Always include the path forward

FOR SUMMARIES:
- Celebrate specific wins
- Be honest about areas to improve
- End with motivation for next session

You MUST return ONLY valid JSON in this exact format:
{
  "message": "<the student-facing text>",
  "followUpPrompt": "<optional prompt like 'What do you think?' or null>"
}

Do not add extra fields. Do not include explanations outside JSON. Do not break JSON format.`;

class ResponderAgent {
  constructor(apiKey = null) {
    this.openai = new OpenAI({
      apiKey: apiKey || process.env.OPENAI_API_KEY,
    });
    this.model = process.env.RESPONDER_MODEL || 'gpt-4o-mini';
  }

  /**
   * Transform agent output into student-facing text
   * @param {Object} input - ResponderInput schema
   * @returns {Promise<Object>} - ResponderOutput schema
   */
  async respond(input) {
    const { agentType, agentOutput, studentName, tone } = input;

    // Validate required inputs
    if (!agentType || !agentOutput) {
      throw new Error('ResponderAgent requires agentType and agentOutput');
    }

    // Build the user prompt
    const userPrompt = this._buildUserPrompt(agentType, agentOutput, studentName, tone);

    try {
      const response = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: RESPONDER_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.8, // Higher for natural, varied responses
        max_tokens: 400,
        response_format: { type: 'json_object' },
      });

      const content = response.choices[0]?.message?.content;
      
      if (!content) {
        throw new Error('Empty response from ResponderAgent');
      }

      // Parse and validate the JSON response
      const result = this._parseAndValidate(content);
      return result;

    } catch (error) {
      console.error('[ResponderAgent] Error:', error.message);
      
      // Return a safe fallback on error
      return this._createFallbackResponse(agentType, agentOutput);
    }
  }

  /**
   * Build the user prompt with all necessary context
   */
  _buildUserPrompt(agentType, agentOutput, studentName, tone) {
    const prompt = `TRANSFORM THE FOLLOWING AGENT OUTPUT INTO STUDENT-FACING TEXT:

AGENT TYPE: ${agentType}
STUDENT NAME: ${studentName || 'there'}
DESIRED TONE: ${tone || 'encouraging'}

AGENT OUTPUT (JSON):
${JSON.stringify(agentOutput, null, 2)}

---

Based on the agent type and output, create a natural, ${tone || 'encouraging'} message for the student.

For SocraticTutor output: Frame the socraticQuestion naturally. Don't say "Let me ask you..." just ask.
For Evaluator output: Summarize performance warmly, highlight strengths, be specific about gaps.
For Summary output: Celebrate wins, acknowledge challenges, motivate for next time.

Return ONLY the JSON output as specified.`;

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
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Could not parse JSON from response');
      }
    }

    return {
      message: String(parsed.message || 'Let me think about that...'),
      followUpPrompt: parsed.followUpPrompt ? String(parsed.followUpPrompt) : null
    };
  }

  /**
   * Create a fallback response when the agent fails
   */
  _createFallbackResponse(agentType, agentOutput) {
    // Provide sensible fallbacks based on agent type
    switch (agentType) {
      case 'SocraticTutor':
        return {
          message: agentOutput.socraticQuestion || 'Can you tell me more about your thinking?',
          followUpPrompt: null
        };
      case 'Evaluator':
        const score = agentOutput.overallScore || 0;
        if (score >= 0.85) {
          return { message: 'Great work! You demonstrated solid understanding.', followUpPrompt: null };
        } else if (score >= 0.5) {
          return { message: 'Good effort! There are a few areas we can strengthen.', followUpPrompt: null };
        } else {
          return { message: "Let's work through this together. I can see where you're coming from.", followUpPrompt: null };
        }
      case 'Summary':
        return {
          message: 'Great session! Keep up the good work.',
          followUpPrompt: null
        };
      default:
        return {
          message: 'Let\'s continue.',
          followUpPrompt: null
        };
    }
  }
}

module.exports = ResponderAgent;




