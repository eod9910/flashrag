'use client';

import { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Label } from './ui/label';

interface TestResponse {
  success: boolean;
  message: string;
  data?: {
    timestamp: string;
    server: string;
    features: string[];
  };
  receivedData?: any;
  error?: string;
}

export default function BackendConnectionTest() {
  const [getResponse, setGetResponse] = useState<TestResponse | null>(null);
  const [postResponse, setPostResponse] = useState<TestResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [postLoading, setPostLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testData, setTestData] = useState<string>('');
  const [connectionStatus, setConnectionStatus] = useState<'unknown' | 'connected' | 'failed'>('unknown');

  const testGetEndpoint = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('http://localhost:3001/api/test');
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      setGetResponse(data);
      setConnectionStatus('connected');
    } catch (err) {
      console.error('Connection test failed:', err);
      setError(err instanceof Error ? err.message : 'Unknown error occurred');
      setConnectionStatus('failed');
    } finally {
      setLoading(false);
    }
  };

  const testPostEndpoint = async () => {
    setPostLoading(true);
    setError(null);
    
    try {
      const response = await fetch('http://localhost:3001/api/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ data: testData }),
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      setPostResponse(data);
    } catch (err) {
      console.error('Post test failed:', err);
      setError(err instanceof Error ? err.message : 'Unknown error occurred');
    } finally {
      setPostLoading(false);
    }
  };

  // Auto-test connection on component mount
  useEffect(() => {
    testGetEndpoint();
  }, []);

  return (
    <div className="space-y-6 p-6 max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold">Backend Connection Test</h2>
      
      <Card>
        <CardHeader>
          <CardTitle>GET Test</CardTitle>
          <CardDescription>Test basic API connectivity to the backend server</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <div className="text-sm">Connection Status:</div>
              <div className="flex items-center">
                <div
                  className={`h-3 w-3 rounded-full mr-2 ${
                    connectionStatus === 'connected'
                      ? 'bg-green-500'
                      : connectionStatus === 'failed'
                      ? 'bg-red-500'
                      : 'bg-yellow-500'
                  }`}
                />
                <span className="text-sm">
                  {connectionStatus === 'connected'
                    ? 'Connected'
                    : connectionStatus === 'failed'
                    ? 'Failed'
                    : 'Unknown'}
                </span>
              </div>
            </div>

            {getResponse && (
              <div className="p-4 bg-muted rounded-md">
                <pre className="whitespace-pre-wrap text-sm">
                  {JSON.stringify(getResponse, null, 2)}
                </pre>
              </div>
            )}

            {error && (
              <div className="p-4 bg-red-100 text-red-800 rounded-md">
                <p className="font-semibold">Error:</p>
                <p>{error}</p>
              </div>
            )}
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={testGetEndpoint} disabled={loading}>
            {loading ? 'Testing...' : 'Test GET Endpoint'}
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>POST Test</CardTitle>
          <CardDescription>Test data submission to the backend server</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid w-full items-center gap-1.5">
              <Label htmlFor="test-data">Test Data</Label>
              <Input
                id="test-data"
                value={testData}
                onChange={(e) => setTestData(e.target.value)}
                placeholder="Enter any test data to send to the server"
              />
            </div>

            {postResponse && (
              <div className="p-4 bg-muted rounded-md">
                <pre className="whitespace-pre-wrap text-sm">
                  {JSON.stringify(postResponse, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={testPostEndpoint} disabled={postLoading}>
            {postLoading ? 'Submitting...' : 'Test POST Endpoint'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
} 