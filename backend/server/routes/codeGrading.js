/**
 * Code Grading Routes
 * AI Tutor grading endpoints
 * Part of AI Tutor Monaco Implementation
 */

const express = require('express');
const router = express.Router();
const { OpenAI } = require('openai');
const logger = require('../config/logger');

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || process.env.LLM_API_KEY
});

/**
 * POST /api/code-grading/grade
 * Grade student code with structured feedback
 */
router.post('/grade', async (req, res) => {
  try {
    const {
      exerciseId,
      prompt,
      rubric,
      code,
      cursorRange,
      testResults,
      consoleLogs,
      editorMeta,
      clientLimits
    } = req.body;

    logger.info(`[Code Grading] Received grading request for exercise: ${exerciseId}`);
    logger.info(`[Code Grading] Test Results: ${testResults.passedCount}/${testResults.testCount} passed`);

    // Build grading prompt
    const gradingPrompt = buildGradingPrompt({
      prompt,
      rubric,
      code,
      testResults,
      consoleLogs
    });

    // Call AI model for grading
    const completion = await openai.chat.completions.create({
      model: process.env.LLM_MODEL || 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `You are an expert coding tutor. Provide structured, pedagogical feedback.

RULES:
- If PASS: praise sparingly, suggest one improvement, provide one next challenge
- If FAIL: identify the SINGLE most proximal cause, give 3-6 concrete fix steps
- Always point to specific line ranges
- Prefer conceptual explanations tied to the rubric
- Never dump full solutions; suggest patches only when helpful
- Keep feedback concise and actionable

RESPONSE FORMAT (JSON):
{
  "verdict": "pass" or "fail",
  "pinpoint": {
    "reason": "concise explanation",
    "spans": [{"startLine": N, "endLine": M}]
  },
  "fixSteps": ["step 1", "step 2", ...],
  "qualityNote": "one paragraph about naming, purity, guards, complexity",
  "nextChallenge": "one targeted follow-up or edge case",
  "optionalPatch": null or {"type": "unified-diff", "content": "..."}
}`
        },
        {
          role: 'user',
          content: gradingPrompt
        }
      ],
      temperature: 0.3,
      max_tokens: clientLimits?.maxTokensHint || 1500,
      response_format: { type: 'json_object' }
    });

    const responseContent = completion.choices[0]?.message?.content;
    if (!responseContent) {
      throw new Error('No response from AI model');
    }

    const feedback = JSON.parse(responseContent);

    logger.info(`[Code Grading] Verdict: ${feedback.verdict}`);

    res.json({
      success: true,
      feedback
    });

  } catch (error) {
    logger.error('[Code Grading] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Grading failed'
    });
  }
});

/**
 * POST /api/code-grading/explain-failure
 * Explain a specific test failure (minimal, focused)
 */
router.post('/explain-failure', async (req, res) => {
  try {
    const {
      exerciseId,
      codeSlice,
      firstAssertion,
      stackTopFrame,
      cursorRange
    } = req.body;

    logger.info(`[Code Grading] Explain failure request for exercise: ${exerciseId}`);

    const explainPrompt = `
EXERCISE: ${exerciseId}

CODE SLICE:
\`\`\`javascript
${codeSlice}
\`\`\`

FAILING ASSERTION:
${firstAssertion.name}: ${firstAssertion.message}

STACK TOP:
${stackTopFrame}

Explain WHY this test is failing in 2-3 sentences. Focus on the conceptual misunderstanding.
Provide a brief hint about how to fix it (without giving the full solution).
`;

    const completion = await openai.chat.completions.create({
      model: process.env.LLM_MODEL || 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a coding tutor. Explain test failures concisely, focusing on concepts.'
        },
        {
          role: 'user',
          content: explainPrompt
        }
      ],
      temperature: 0.3,
      max_tokens: 300,
      response_format: { type: 'json_object' }
    });

    const responseContent = completion.choices[0]?.message?.content;
    if (!responseContent) {
      throw new Error('No response from AI model');
    }

    const explanation = JSON.parse(responseContent);

    res.json({
      success: true,
      explanation
    });

  } catch (error) {
    logger.error('[Code Grading] Explain failure error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Explanation failed'
    });
  }
});

/**
 * Build comprehensive grading prompt
 */
function buildGradingPrompt(data) {
  const { prompt, rubric, code, testResults, consoleLogs } = data;

  return `
EXERCISE PROMPT:
${prompt}

RUBRIC:
- Required exports: ${rubric.requiredExports.join(', ')}
${rubric.constraints ? `- Constraints: ${rubric.constraints.join(', ')}` : ''}

STUDENT CODE:
\`\`\`javascript
${code}
\`\`\`

TEST RESULTS:
- Tests passed: ${testResults.passedCount}/${testResults.testCount}
- Execution time: ${testResults.ms}ms
${testResults.firstError ? `- First error: ${testResults.firstError.message}` : ''}
${testResults.assertion ? `- Failed assertion: ${testResults.assertion.name} - ${testResults.assertion.message}` : ''}

CONSOLE OUTPUT:
${consoleLogs.slice(-10).join('\n')}

Provide structured feedback in JSON format as specified.
`;
}

module.exports = router;

