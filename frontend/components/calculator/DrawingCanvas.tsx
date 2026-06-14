"use client";

import React, { useRef, useState, useCallback, useEffect } from 'react';
import getStroke from 'perfect-freehand';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Trash2, Undo2, Redo2, SendIcon, Pen } from 'lucide-react';
import { useCalculatorApi, CalculationResult } from '@/lib/calculator-api';
import { cn } from '@/lib/utils';

/**
 * Options for perfect-freehand stroke generation
 * Tuned for mathematical notation
 */
const getStrokeOptions = (size: number) => ({
  size,
  thinning: 0.4,              // Slightly less thinning for math symbols
  smoothing: 0.5,
  streamline: 0.4,            // Less streamline to preserve sharp angles
  easing: (t: number) => t,
  start: {
    taper: 0,
    cap: true,
  },
  end: {
    taper: 20,
    cap: true,
  },
});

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

interface DrawingCanvasProps {
  onCalculationResult?: (result: CalculationResult | null, strokes?: Stroke[]) => void;
  className?: string;
}

/**
 * Convert stroke points from perfect-freehand to SVG path data
 */
function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return '';

  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ['M', ...stroke[0], 'Q']
  );

  d.push('Z');
  return d.join(' ');
}

export function DrawingCanvas({ onCalculationResult, className }: DrawingCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement>(null);

  const [dimensions, setDimensions] = useState({ width: 800, height: 300 });
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [currentStroke, setCurrentStroke] = useState<Point[] | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isCalculating, setIsCalculating] = useState(false);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [strokeHistory, setStrokeHistory] = useState<Stroke[][]>([[]]);
  const [currentSize, setCurrentSize] = useState(6);

  const { calculateFromStrokes } = useCalculatorApi();

  // Pen sizes for math (generally want thinner strokes for equations)
  const penSizes = [
    { label: 'Fine', size: 4 },
    { label: 'Medium', size: 6 },
    { label: 'Bold', size: 10 },
  ];

  // Set up canvas dimensions based on container
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setDimensions({
          width: Math.floor(rect.width) || 800,
          height: 300
        });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  // Initialize capture canvas
  useEffect(() => {
    const canvas = captureCanvasRef.current;
    if (canvas) {
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
    }
  }, [dimensions]);

  // Get pointer coordinates relative to SVG
  const getPointerPosition = useCallback((e: React.PointerEvent): Point => {
    // Use currentTarget (the SVG element) to get accurate bounding rect
    // This works correctly regardless of sidebar state
    const target = e.currentTarget as SVGSVGElement;
    const rect = target.getBoundingClientRect();
    
    // Calculate position relative to SVG using viewport coordinates
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Scale from screen coordinates to viewBox coordinates
    const scaleX = dimensions.width / rect.width;
    const scaleY = dimensions.height / rect.height;

    return {
      x: x * scaleX,
      y: y * scaleY,
      pressure: e.pressure || 0.5,
    };
  }, [dimensions]);

  // Start drawing
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (isCalculating) return;
    e.preventDefault();

    (e.target as Element).setPointerCapture(e.pointerId);

    const point = getPointerPosition(e);
    setCurrentStroke([point]);
    setIsDrawing(true);
  }, [getPointerPosition, isCalculating]);

  // Continue drawing
  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDrawing || !currentStroke || isCalculating) return;

    e.preventDefault();
    const point = getPointerPosition(e);

    setCurrentStroke(prev => prev ? [...prev, point] : [point]);
  }, [isDrawing, currentStroke, getPointerPosition, isCalculating]);

  // End drawing
  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (!isDrawing || !currentStroke || isCalculating) return;

    e.preventDefault();
    (e.target as Element).releasePointerCapture(e.pointerId);

    // Save the completed stroke
    const newStroke = { points: currentStroke, color: '#000000', size: currentSize };
    const newStrokes = [...strokes, newStroke];
    
    setStrokes(newStrokes);
    setCurrentStroke(null);
    setIsDrawing(false);

    // Update history for undo/redo
    const newHistory = strokeHistory.slice(0, historyIndex + 1);
    newHistory.push(newStrokes);
    setStrokeHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [isDrawing, currentStroke, strokes, strokeHistory, historyIndex, currentSize, isCalculating]);

  // Clear canvas
  const clearCanvas = useCallback(() => {
    if (isCalculating) return;
    
    setStrokes([]);
    setCurrentStroke(null);
    
    // Add to history
    const newHistory = strokeHistory.slice(0, historyIndex + 1);
    newHistory.push([]);
    setStrokeHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [strokeHistory, historyIndex, isCalculating]);

  // Undo
  const undo = useCallback(() => {
    if (historyIndex <= 0 || isCalculating) return;
    
    const newIndex = historyIndex - 1;
    setStrokes(strokeHistory[newIndex]);
    setHistoryIndex(newIndex);
  }, [historyIndex, strokeHistory, isCalculating]);

  // Redo
  const redo = useCallback(() => {
    if (historyIndex >= strokeHistory.length - 1 || isCalculating) return;
    
    const newIndex = historyIndex + 1;
    setStrokes(strokeHistory[newIndex]);
    setHistoryIndex(newIndex);
  }, [historyIndex, strokeHistory, isCalculating]);

  // Calculate - send strokes to Windows Ink recognition
  const handleCalculate = useCallback(async () => {
    if (strokes.length === 0 || isCalculating) return;

    setIsCalculating(true);

    try {
      // Send stroke data directly to Windows Ink (no image conversion needed)
      const result = await calculateFromStrokes(strokes);

      if (onCalculationResult) {
        onCalculationResult(result, strokes);
      }
    } catch (error) {
      console.error('Error calculating expression:', error);
    } finally {
      setIsCalculating(false);
    }
  }, [strokes, calculateFromStrokes, onCalculationResult, isCalculating]);

  // Render a stroke
  const renderStroke = useCallback((points: Point[], color: string, size: number, key: string | number) => {
    const strokePoints = points.map(p => [p.x, p.y, p.pressure || 0.5]);
    const outlinePoints = getStroke(strokePoints, getStrokeOptions(size));
    const pathData = getSvgPathFromStroke(outlinePoints);

    return (
      <path
        key={key}
        d={pathData}
        fill={color}
        stroke="none"
      />
    );
  }, []);

  return (
    <Card className={cn("p-2", className)}>
      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 mb-2 items-center">
        {/* Pen sizes */}
        <div className="flex gap-1 items-center border-r pr-2 mr-2">
          <Pen className="h-4 w-4 text-gray-500" />
          {penSizes.map(({ label, size }) => (
            <Button
              key={size}
              variant={currentSize === size ? "default" : "outline"}
              size="sm"
              onClick={() => setCurrentSize(size)}
              disabled={isCalculating}
              className="px-2 py-1 h-7 text-xs"
            >
              {label}
            </Button>
          ))}
        </div>

        {/* Actions */}
        <Button
          variant="outline"
          size="icon"
          onClick={undo}
          disabled={historyIndex <= 0 || isCalculating}
          className="h-8 w-8"
        >
          <Undo2 size={16} />
        </Button>
        <Button
          variant="outline"
          size="icon"
          onClick={redo}
          disabled={historyIndex >= strokeHistory.length - 1 || isCalculating}
          className="h-8 w-8"
        >
          <Redo2 size={16} />
        </Button>
        <Button
          variant="outline"
          size="icon"
          onClick={clearCanvas}
          disabled={isCalculating}
          className="h-8 w-8"
        >
          <Trash2 size={16} />
        </Button>

        <div className="flex-grow" />

        <Button
          onClick={handleCalculate}
          disabled={strokes.length === 0 || isCalculating}
          className="flex items-center gap-2"
        >
          {isCalculating ? "Processing..." : "Calculate"}
          <SendIcon size={16} />
        </Button>
      </div>

      {/* Canvas */}
      <div 
        ref={containerRef}
        className="relative bg-white border rounded-md overflow-hidden" 
        style={{ height: "300px", touchAction: 'none' }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
          className="absolute inset-0 w-full h-full"
          style={{ 
            backgroundColor: '#ffffff', 
            touchAction: 'none',
            // Custom crosshair cursor (black with white outline for visibility)
            cursor: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cline x1='12' y1='0' x2='12' y2='24' stroke='white' stroke-width='3'/%3E%3Cline x1='0' y1='12' x2='24' y2='12' stroke='white' stroke-width='3'/%3E%3Cline x1='12' y1='0' x2='12' y2='24' stroke='black' stroke-width='1'/%3E%3Cline x1='0' y1='12' x2='24' y2='12' stroke='black' stroke-width='1'/%3E%3C/svg%3E") 12 12, crosshair`,
            // Force hardware acceleration for smoother tablet input
            transform: 'translateZ(0)',
            willChange: 'auto'
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* Render completed strokes */}
          {strokes.map((stroke, i) => renderStroke(stroke.points, stroke.color, stroke.size, i))}

          {/* Render current stroke being drawn */}
          {currentStroke && currentStroke.length > 0 &&
            renderStroke(currentStroke, '#000000', currentSize, 'current')
          }
        </svg>

        {/* Hidden canvas for capture */}
        <canvas
          ref={captureCanvasRef}
          width={dimensions.width}
          height={dimensions.height}
          className="hidden"
        />

        {/* Loading overlay */}
        {isCalculating && (
          <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-70">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto" />
              <p className="mt-2 text-sm text-gray-600">Recognizing expression...</p>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

export default DrawingCanvas;
