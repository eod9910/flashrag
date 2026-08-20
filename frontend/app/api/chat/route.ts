/**
 * API route for chat/conversational queries
 * Routes ordinary AI chat to the backend chat service and document-grounded
 * queries to the LightRAG-backed document service.
 */

import { NextResponse } from 'next/server';
import { getBackendUrl } from '@/lib/api-config';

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
    
    const backendUrl = getBackendUrl();

    if (queryType === 'document_query') {
      const history = messages.slice(0, -1).map((msg: any) => ({
        role: msg.role,
        content: msg.content
      }));

      const response = await fetch(`${backendUrl}/api/services/rag/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: lastUserMessage.content,
          history: history,
          options: {
            queryType: 'document_query'
          }
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || errorData.details || `Backend error: ${response.statusText}`);
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || data.details || 'Query failed');
      }

      return NextResponse.json({
        success: true,
        message: {
          role: 'assistant',
          content: data.response || data.result || 'No response received from LightRAG'
        }
      });
    }

    const response = await fetch(`${backendUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages,
        queryType: queryType || 'standard_chat'
      }),
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(errorData.error || errorData.details || `Backend error: ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (!data.success) {
      throw new Error(data.error || data.details || 'Chat request failed');
    }

    return NextResponse.json({
      success: true,
      message: data.message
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



