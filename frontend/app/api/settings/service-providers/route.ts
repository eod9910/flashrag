import { NextResponse } from 'next/server';
import { getBackendUrl } from '@/lib/api-config';

/**
 * API Route: /api/settings/service-providers
 * Proxies service provider mappings from the frontend to the backend service
 */
export async function POST(request: Request) {
  try {
    const data = await request.json();
    
    // Forward the request to the backend
    const backendUrl = getBackendUrl();
    const response = await fetch(`${backendUrl}/api/settings/service-providers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });
    
    const result = await response.json();
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error saving service provider configurations:', error);
    return NextResponse.json(
      { error: 'Failed to save service provider configurations' },
      { status: 500 }
    );
  }
} 
