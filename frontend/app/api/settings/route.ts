import { NextResponse } from 'next/server';

/**
 * API Route: /api/settings
 * Proxies settings requests from the frontend to the backend service
 */
export async function GET() {
  try {
    // Forward the request to the backend
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';
    const response = await fetch(`${backendUrl}/api/settings`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    }).catch(err => {
      console.error('Error connecting to backend:', err);
      
      // Return fallback settings when backend is unavailable
      return new Response(JSON.stringify({
        success: true,
        settings: {
          serviceProviders: {
            rag: '',
            embeddings: '',
            handwriting: '',
            chat: ''
          }
        }
      }));
    });
    
    // If we got an actual response, return it
    if (response instanceof Response) {
      if (!response.ok) {
        throw new Error(`Backend returned ${response.status}`);
      }
      
      const data = await response.json();
      return NextResponse.json(data);
    } else {
      // This means we already created a fallback Response above
      return new NextResponse(response);
    }
  } catch (error) {
    console.error('Error fetching settings:', error);
    
    // Return fallback settings on error
    return NextResponse.json(
      { 
        success: true, 
        settings: {
          serviceProviders: {
            rag: '',
            embeddings: '',
            handwriting: '',
            chat: ''
          }
        } 
      },
      { status: 200 }
    );
  }
} 