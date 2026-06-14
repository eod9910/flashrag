import { NextResponse } from 'next/server';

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
    isCodeCheck?: boolean;
    isChallengeRequest?: boolean;
    isSilentUpdate?: boolean;
  };
}

/**
 * POST /api/code-learning/chat
 * Forwards the chat request to the backend server which will use the configured provider and model
 */
export async function POST(request: Request) {
  try {
    const data: ChatRequest = await request.json();
    
    // Handle silent updates differently - we don't want to send these to the AI every time
    if (data.context?.isSilentUpdate) {
      return NextResponse.json({
        success: true,
        message: {
          role: 'system',
          content: 'Code update received'
        }
      });
    }
    
    // Add proper context based on code context
    if (data.context) {
      // Filter out any existing system messages - Gemini 2.5 doesn't accept system messages
      const userMessages = data.messages.filter(msg => msg.role !== 'system');
      
      // Create a new array for our messages - no system messages, only user messages
      const newMessages: Message[] = [];
      
      // Build context instructions as user messages
      if (data.context.isCodeCheck) {
        newMessages.push({
          role: 'user',
          content: `I need you to evaluate my ${data.context.language} code.`
        });
      } else if (data.context.isChallengeRequest) {
        newMessages.push({
          role: 'user',
          content: `Create a coding challenge for ${data.context.language}.`
        });
      } else {
        newMessages.push({
          role: 'user',
          content: `Help me with my ${data.context.language} code.`
        });
      }
      
      // Add context as user messages
      if (data.context.code && data.context.code.trim()) {
        newMessages.push({
          role: 'user',
          content: `Here's my code:\n\n${data.context.code}`
        });
      }
      
      if (data.context.terminalOutput && data.context.terminalOutput.trim()) {
        newMessages.push({
          role: 'user',
          content: `Here's my terminal output:\n\n${data.context.terminalOutput}`
        });
      }
      
      // Add user messages from the original conversation
      data.messages = [...newMessages, ...userMessages];
      
      console.log('Total messages:', data.messages.length, 'No system messages included');
    }
    
    // Forward the request to the backend (always port 3001)
    const backendUrl = 'http://localhost:3001';
    try {
      const response = await fetch(`${backendUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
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