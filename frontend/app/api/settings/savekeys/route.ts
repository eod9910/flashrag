import { NextResponse } from 'next/server';
import { getBackendUrl } from '@/lib/api-config';

const allowedProviders = new Set(['openai', 'huggingface', 'gemini', 'azure', 'anthropic', 'local']);

function isValidApiKeyEntry(value: unknown) {
  if (!value || typeof value !== 'object') return false;

  const entry = value as Record<string, unknown>;
  return (
    typeof entry.apiKey === 'string' &&
    entry.apiKey.trim().length > 0 &&
    typeof entry.provider === 'string' &&
    allowedProviders.has(entry.provider)
  );
}

/**
 * API Route: /api/settings/savekeys
 * Proxies API key settings from the frontend to the backend service
 */
export async function POST(request: Request) {
  try {
    const data = await request.json();
    const entries = Array.isArray(data?.apiKeys) ? data.apiKeys : [data];

    if (!entries.every(isValidApiKeyEntry)) {
      return NextResponse.json(
        { error: 'Invalid API key payload' },
        { status: 400 }
      );
    }
    
    // Forward the request to the backend
    const backendUrl = getBackendUrl();
    const response = await fetch(`${backendUrl}/api/settings/apikeys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });
    
    const result = await response.json();
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error saving API keys:', error);
    return NextResponse.json(
      { error: 'Failed to save API keys' },
      { status: 500 }
    );
  }
} 
