import { NextResponse } from 'next/server';
import { getBackendUrl } from '@/lib/api-config';

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ChatRequest {
  messages: Message[];
  context?: {
    language: string;
    code: string;
    terminalOutput?: string;
    tutorContext?: {
      lastTestResult: unknown;
      currentFeedback: unknown;
    };
    isTutorCoach?: boolean;
    isCodeCheck?: boolean;
    isChallengeRequest?: boolean;
    isSilentUpdate?: boolean;
    isErrorCheck?: boolean;
    queryType?: string;
    documentContent?: string;
  };
}

function safeTruncate(value: string, maxChars: number) {
  if (value.length <= maxChars) return value;
  return value.slice(0, maxChars) + "\n…(truncated)…";
}

/**
 * POST /api/code-learning/chat
 * Forwards the chat request to the backend server which will use the configured provider and model
 */
export async function POST(request: Request) {
  try {
    const data: ChatRequest = await request.json();
    
    // Prepare messages based on context type
    let finalMessages: Message[] = [];
    const userMessages = data.messages.filter(msg => msg.role !== 'system'); // Original user/assistant messages

    if (data.context?.queryType === 'document_query') {
      // --- Handling for Document Queries ---
      const systemMessage: Message = {
        role: 'system',
        content: 'You are a helpful assistant answering questions based on the user\'s documents and conversation history.' // Query-specific prompt
      };
      
      // Prepend document context if provided
      const contextMessages: Message[] = [];
      if (data.context.documentContent) {
          // Truncate context to avoid exceeding token limits (e.g., first 3000 chars)
          // In a real system, smarter chunking/selection would be better
          const truncatedContent = data.context.documentContent.substring(0, 3000); 
          contextMessages.push({
              role: 'user', // Presenting context as if user provided it
              content: `Use the following document content as the primary source to answer the next user question:\n\n--- DOCUMENT START --- \n${truncatedContent}\n--- DOCUMENT END ---`
          });
      }
      
      // Combine: System + (Optional) Document Context + User Messages
      finalMessages = [systemMessage, ...contextMessages, ...userMessages];
      console.log('Handling document query... Context included:', contextMessages.length > 0);

    } else if (data.context) {
      // --- Handling for Code Learning Context ---
      console.log('Handling code learning context...');
      const systemMessage: Message = {
        role: 'system',
        content: 'You are a coding assistant.' // Coding-specific prompt
      };
      const contextMessages: Message[] = [];

      // Add code/language context if present
      if (data.context.code && data.context.code.trim()) {
        contextMessages.push({
          role: 'user',
          content: `Language: ${data.context.language}\n\nCode:\n${data.context.code}`
        });
      }
      // Add terminal context if present
      if (data.context.terminalOutput && data.context.terminalOutput.trim()) {
        contextMessages.push({
          role: 'user',
          content: `Terminal output:\n${data.context.terminalOutput}`
        });
      }
      // Add tutor check context if present (AI Tutor mode)
      if (data.context.tutorContext) {
        const tutorJson = safeTruncate(JSON.stringify(data.context.tutorContext, null, 2), 4000);
        contextMessages.push({
          role: "user",
          content: `Latest tutor check results (JSON):\n${tutorJson}`
        });
      }
      // Add task-specific prompts
      if (data.context.isTutorCoach) {
        contextMessages.push({
          role: "user",
          content:
            "You are an AI tutor. Use the provided code and the latest tutor check results to guide the student.\n" +
            "- If the check PASSED: confirm what they did right, call out 1–2 potential pitfalls, and propose a small next improvement or next challenge.\n" +
            "- If the check FAILED: start with a short diagnosis (based on error/assertion), then provide step-by-step fixes one step at a time.\n" +
            "- After each step, ask the student to try it and report what changed.\n" +
            "- Keep answers concrete and tied to their code."
        });
      } else if (data.context.isErrorCheck) { 
        contextMessages.push({
          role: 'user',
          content: `Analyze the provided code for syntax errors and potential runtime issues for the language ${data.context.language}. Respond ONLY with a valid JSON array of error objects. Each object must have these properties: 'lineNumber' (number), 'startColumn' (number), 'endColumn' (number), and 'message' (string). If there are no errors, return an empty JSON array: []. Do not include any other text, explanations, or conversational filler in your response.`
        });
      } else if (data.context.isCodeCheck) {
        contextMessages.push({
          role: 'user',
          content: `Please review the user's code provided in the previous message context for the language ${data.context.language}. Explain any errors or potential issues found. If you include a code block in your response (either the original code with issues or a corrected version), PLEASE prepend the specific line(s) containing the primary error(s) or changes with '-> '. If the code is correct, simply say so.`
        });
      } else if (data.context.isChallengeRequest) {
        contextMessages.push({
          role: 'user',
          content: `Create a coding challenge for ${data.context.language}.`
        });
      }
      // Combine: System + Context + User Messages
      finalMessages = [systemMessage, ...contextMessages, ...userMessages];

    } else {
      // --- Fallback/Default Handling (no specific context) ---
      // Use a generic system prompt or just pass user messages
      console.log('Handling generic context...');
       const systemMessage: Message = {
        role: 'system',
        content: 'You are a helpful assistant.'
      };
      finalMessages = [systemMessage, ...userMessages];
    }
    
    console.log('Total messages being sent to backend:', finalMessages.length);
    
    // Forward the request to the backend (always port 3001)
    const backendUrl = getBackendUrl();
    try {
      const response = await fetch(`${backendUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        // Send the correctly constructed messages based on context
        body: JSON.stringify({ messages: finalMessages }), 
      }).catch(fetchError => {
        console.error('Network error fetching from backend:', fetchError);
        throw new Error(`Failed to connect to backend server: ${fetchError.message}`);
      });

      if (!response.ok) {
        console.error(`Backend API error: ${response.status} ${response.statusText}`);
        return NextResponse.json(
          { 
            success: false, 
            error: `Backend server error: ${response.status} ${response.statusText}` 
          },
          { status: response.status }
        );
      }

      let result;
      try {
        result = await response.json();
      } catch (parseError) {
        console.error('Error parsing backend response:', parseError);
        return NextResponse.json(
          { success: false, error: 'Invalid response from backend server' },
          { status: 500 }
        );
      }

      return NextResponse.json(result);
    } catch (error) {
      console.error('Error in backend communication:', error);
      return NextResponse.json(
        { success: false, error: error instanceof Error ? error.message : 'Failed to communicate with backend' },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Error processing request:', error);
    return NextResponse.json(
      { error: 'Failed to process chat request', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
} 
