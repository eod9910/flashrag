'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, Eye, EyeOff, ChevronLeft, ChevronRight } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

interface Point {
  x: number;
  y: number;
  pressure?: number;
}

interface Stroke {
  points: Point[];
  color: string;
  size: number;
}

interface Correction {
  id: string;
  original: string;
  corrected: string;
  strokes: Stroke[];
  timestamp: string;
}

interface PatternVisualizerProps {
  className?: string;
}

export default function PatternVisualizer({ className }: PatternVisualizerProps) {
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showLabels, setShowLabels] = useState(true);
  const { toast } = useToast();

  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

  const fetchCorrections = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/math/corrections`);
      const data = await response.json();
      
      if (data.success) {
        // Filter corrections that have stroke data
        const withStrokes = (data.corrections || []).filter(
          (c: Correction) => c.strokes && c.strokes.length > 0
        );
        setCorrections(withStrokes);
      }
    } catch (err) {
      toast({
        title: 'Error',
        description: 'Could not load patterns',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCorrections();
  }, []);

  // Render strokes to SVG path
  const renderStrokes = (strokes: Stroke[]) => {
    if (!strokes || strokes.length === 0) return null;
    
    // Calculate bounding box
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    
    for (const stroke of strokes) {
      for (const point of stroke.points) {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
      }
    }
    
    // Add padding
    const padding = 20;
    minX -= padding;
    minY -= padding;
    maxX += padding;
    maxY += padding;
    
    const width = maxX - minX;
    const height = maxY - minY;
    
    // Scale to fit in a reasonable size
    const targetSize = 200;
    const scale = Math.min(targetSize / width, targetSize / height, 1);
    
    return (
      <svg
        width={width * scale}
        height={height * scale}
        viewBox={`${minX} ${minY} ${width} ${height}`}
        className="bg-white rounded-lg border"
      >
        {strokes.map((stroke, strokeIdx) => {
          if (stroke.points.length < 2) return null;
          
          const pathData = stroke.points.reduce((acc, point, idx) => {
            if (idx === 0) {
              return `M ${point.x} ${point.y}`;
            }
            return `${acc} L ${point.x} ${point.y}`;
          }, '');
          
          return (
            <path
              key={strokeIdx}
              d={pathData}
              stroke={stroke.color || '#000'}
              strokeWidth={stroke.size || 3}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          );
        })}
      </svg>
    );
  };

  const currentCorrection = corrections[currentIndex];
  
  const goToNext = () => {
    setCurrentIndex((prev) => (prev + 1) % corrections.length);
  };
  
  const goToPrev = () => {
    setCurrentIndex((prev) => (prev - 1 + corrections.length) % corrections.length);
  };

  if (loading) {
    return (
      <Card className={className}>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center">
            <RefreshCw className="h-5 w-5 animate-spin text-gray-400 mr-2" />
            <span className="text-gray-500">Loading patterns...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (corrections.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Eye className="h-5 w-5 text-purple-500" />
            Pattern Visualization
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-gray-500">
            <p>No patterns with stroke data yet</p>
            <p className="text-sm mt-1">
              Write and correct expressions to see your patterns here
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Eye className="h-5 w-5 text-purple-500" />
              Pattern Visualization
            </CardTitle>
            <CardDescription>
              View learned handwriting patterns ({currentIndex + 1} of {corrections.length})
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowLabels(!showLabels)}
          >
            {showLabels ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {currentCorrection && (
          <div className="space-y-4">
            {/* Navigation */}
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                onClick={goToPrev}
                disabled={corrections.length <= 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              
              <div className="flex-1 flex justify-center">
                {renderStrokes(currentCorrection.strokes)}
              </div>
              
              <Button
                variant="outline"
                size="sm"
                onClick={goToNext}
                disabled={corrections.length <= 1}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            
            {/* Labels */}
            {showLabels && (
              <div className="text-center space-y-2">
                <div className="flex items-center justify-center gap-2">
                  <Badge variant="outline" className="text-red-600">
                    Original: {currentCorrection.original}
                  </Badge>
                  <span className="text-gray-400">→</span>
                  <Badge variant="outline" className="text-green-600">
                    Corrected: {currentCorrection.corrected}
                  </Badge>
                </div>
                <div className="text-xs text-gray-400">
                  {currentCorrection.strokes.length} stroke{currentCorrection.strokes.length !== 1 ? 's' : ''} •{' '}
                  {new Date(currentCorrection.timestamp).toLocaleDateString()}
                </div>
              </div>
            )}
            
            {/* Quick navigation dots */}
            {corrections.length > 1 && corrections.length <= 10 && (
              <div className="flex justify-center gap-1">
                {corrections.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentIndex(idx)}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      idx === currentIndex ? 'bg-purple-500' : 'bg-gray-200 hover:bg-gray-300'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
