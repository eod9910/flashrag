/**
 * API route for LightRAG queries
 */

import { NextResponse } from 'next/server';
import { getBackendUrl } from '@/lib/api-config';

export async function POST(request) {
  try {
    const body = await request.json();
    
    // Get the backend URL from environment variable or use a default
    const backendUrl = getBackendUrl();
    
    // Forward the request to our backend
    const response = await fetch(`${backendUrl}/api/lightrag/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    
    if (!response.ok) {
      throw new Error(`Backend API error: ${response.statusText}`);
    }
    
    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error in LightRAG query API route:', error);
    
    return NextResponse.json(
      { 
        status: 'error', 
        message: error.message || 'Failed to process LightRAG query'
      },
      { status: 500 }
    );
  }
} 
