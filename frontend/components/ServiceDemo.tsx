'use client';

import { useState } from 'react';
import api from '../lib/api';

interface DemoResult {
  service: string;
  data: any;
  error?: string;
}

export default function ServiceDemo() {
  const [results, setResults] = useState<DemoResult[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const testRagQuery = async () => {
    setLoading(true);
    try {
      const data = await api.rag.query("What is spaced repetition?", { max_results: 3 });
      setResults(prev => [...prev, { service: 'LightRAG Query', data }]);
    } catch (error) {
      setResults(prev => [...prev, { 
        service: 'LightRAG Query', 
        data: null, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }]);
    } finally {
      setLoading(false);
    }
  };

  const testGenerateFlashcards = async () => {
    setLoading(true);
    try {
      // Using a placeholder document ID
      const data = await api.rag.generateFlashcards("doc123", { count: 5, difficulty: "intermediate" });
      setResults(prev => [...prev, { service: 'LightRAG Flashcard Generation', data }]);
    } catch (error) {
      setResults(prev => [...prev, { 
        service: 'LightRAG Flashcard Generation', 
        data: null, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }]);
    } finally {
      setLoading(false);
    }
  };

  const testKnowledgeGraph = async () => {
    setLoading(true);
    try {
      // Using placeholder document IDs
      const data = await api.rag.updateKnowledgeGraph(["doc123", "doc456"]);
      setResults(prev => [...prev, { service: 'LightRAG Knowledge Graph', data }]);
    } catch (error) {
      setResults(prev => [...prev, { 
        service: 'LightRAG Knowledge Graph', 
        data: null, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }]);
    } finally {
      setLoading(false);
    }
  };

  const testAiTutor = async () => {
    setLoading(true);
    try {
      const data = await api.aiTutor.getExplanation("memory techniques", "intermediate");
      setResults(prev => [...prev, { service: 'AI Tutor', data }]);
    } catch (error) {
      setResults(prev => [...prev, { 
        service: 'AI Tutor', 
        data: null, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }]);
    } finally {
      setLoading(false);
    }
  };

  const testHandwritingAnalysis = async () => {
    setLoading(true);
    try {
      // For demo purposes, we're sending a placeholder image data
      const imageData = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
      const data = await api.handwriting.analyzeHandwriting(imageData);
      setResults(prev => [...prev, { service: 'Handwriting Analysis', data }]);
    } catch (error) {
      setResults(prev => [...prev, { 
        service: 'Handwriting Analysis', 
        data: null, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }]);
    } finally {
      setLoading(false);
    }
  };

  const clearResults = () => {
    setResults([]);
  };

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Service Integration Demo</h1>
      
      <div className="flex flex-wrap gap-2 mb-4">
        <button 
          onClick={testRagQuery}
          disabled={loading}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
        >
          Test LightRAG Query
        </button>
        
        <button 
          onClick={testGenerateFlashcards}
          disabled={loading}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
        >
          Test LightRAG Flashcards
        </button>
        
        <button 
          onClick={testKnowledgeGraph}
          disabled={loading}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
        >
          Test LightRAG Knowledge Graph
        </button>
        
        <button 
          onClick={testAiTutor}
          disabled={loading}
          className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
        >
          Test AI Tutor
        </button>
        
        <button 
          onClick={testHandwritingAnalysis}
          disabled={loading}
          className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50"
        >
          Test Handwriting Analysis
        </button>
        
        <button 
          onClick={clearResults}
          className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
        >
          Clear Results
        </button>
      </div>
      
      {loading && (
        <div className="my-4 p-4 border rounded bg-gray-50">
          <p className="text-center">Loading...</p>
        </div>
      )}
      
      {results.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Results</h2>
          
          {results.map((result, index) => (
            <div key={index} className="p-4 border rounded bg-gray-50">
              <h3 className="font-medium">{result.service}</h3>
              
              {result.error ? (
                <div className="mt-2 p-2 bg-red-100 text-red-800 rounded">
                  Error: {result.error}
                </div>
              ) : (
                <pre className="mt-2 p-2 bg-gray-100 rounded overflow-x-auto">
                  {JSON.stringify(result.data, null, 2)}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
} 