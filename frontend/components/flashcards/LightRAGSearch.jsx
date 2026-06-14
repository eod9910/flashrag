'use client';

import { useState } from 'react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../ui/card';
import { Textarea } from '../ui/textarea';
import { Loader2 } from 'lucide-react';

export default function LightRAGSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSearch = async () => {
    if (!query.trim()) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/lightrag/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query }),
      });
      
      if (!response.ok) {
        throw new Error(`Error: ${response.statusText}`);
      }
      
      const data = await response.json();
      setResults(data);
    } catch (err) {
      console.error('Error searching with LightRAG:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto p-4">
      <Card>
        <CardHeader>
          <CardTitle>Search Knowledge Base</CardTitle>
          <CardDescription>
            Ask a question to search through your study materials using LightRAG
          </CardDescription>
        </CardHeader>
        
        <CardContent>
          <div className="flex gap-2 mb-4">
            <Input
              placeholder="Enter your question..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="flex-1"
            />
            <Button onClick={handleSearch} disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Searching...
                </>
              ) : (
                'Search'
              )}
            </Button>
          </div>
          
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-md mb-4">
              {error}
            </div>
          )}
          
          {results && (
            <div className="mt-4">
              <h3 className="font-medium text-lg mb-2">Result:</h3>
              <div className="bg-gray-50 p-4 rounded-md">
                <p>{results.result}</p>
              </div>
              
              {results.retrieval?.documents?.length > 0 && (
                <div className="mt-4">
                  <h3 className="font-medium text-lg mb-2">Supporting Documents:</h3>
                  {results.retrieval.documents.map((doc, idx) => (
                    <div key={idx} className="border border-gray-200 p-3 rounded-md mb-2">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm font-medium">Document {idx + 1}</span>
                        <span className="text-xs text-gray-500">
                          Score: {typeof doc.score === 'number' ? doc.score.toFixed(2) : 'N/A'}
                        </span>
                      </div>
                      <Textarea readOnly value={doc.content} className="mt-2 h-24" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
        
        <CardFooter className="flex justify-end">
          <div className="text-xs text-gray-500">
            Powered by LightRAG
          </div>
        </CardFooter>
      </Card>
    </div>
  );
} 