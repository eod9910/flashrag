import { NextResponse } from 'next/server';
import { getBackendUrl } from '@/lib/api-config';

/**
 * API Route: /api/settings
 * Proxies settings requests from the frontend to the backend service
 */
export async function GET() {
  try {
    const backendUrl = getBackendUrl();
    const response = await fetch(`${backendUrl}/api/settings`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });
    
    if (!response.ok) {
      throw new Error(`Backend returned ${response.status}`);
    }

    const data = await response.json();
    return NextResponse.json(data);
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
            chat: '',
            metadataExtraction: ''
          },
          degraded: true
        } 
      },
      { status: 200 }
    );
  }
} 
