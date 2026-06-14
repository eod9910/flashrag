/**
 * API route for chat/conversational queries
 * Used by the discussion AI assistant to query documents via LightRAG
 */

import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { messages, queryType } = body;
    
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Messages array is required' 
        },
        { status: 400 }
      );
    }
    
    // Extract the last user message as the query
    const lastUserMessage = messages.filter((m: any) => m.role === 'user').pop();
    
    if (!lastUserMessage || !lastUserMessage.content) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'No user message found' 
        },
        { status: 400 }
      );
    }
    
    // Get the backend URL from environment variable or use default
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';
    
    // Build conversation history (excluding the last message as it's the query)
    const history = messages.slice(0, -1).map((msg: any) => ({
      role: msg.role,
      content: msg.content
    }));
    
    // Call the backend RAG query endpoint
    const response = await fetch(`${backendUrl}/api/services/rag/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: lastUserMessage.content,
        history: history,
        options: {
          queryType: queryType || 'document_query'
        }
      }),
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(errorData.error || errorData.details || `Backend error: ${response.statusText}`);
    }
    
    const data = await response.json();
    
    // Check if the response is successful
    if (!data.success) {
      throw new Error(data.error || data.details || 'Query failed');
    }
    
    // Format the response to match what the component expects
    return NextResponse.json({
      success: true,
      message: {
        role: 'assistant',
        content: data.response || data.result || 'No response received from LightRAG'
      }
    });
    
  } catch (error) {
    console.error('Error in chat API route:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Failed to process chat query';
    
    return NextResponse.json(
      { 
        success: false, 
        error: errorMessage
      },
      { status: 500 }
    );
  }
}



