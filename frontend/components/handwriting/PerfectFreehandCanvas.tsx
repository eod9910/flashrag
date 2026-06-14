"use client";

import React, { useRef, useState, useCallback, useEffect } from 'react';
import getStroke from 'perfect-freehand';
import { Button } from '@/components/ui/button';
import { Check, Eraser, RotateCw, Undo2 } from 'lucide-react';

/**
 * Options for perfect-freehand stroke generation
 * Tuned for natural handwriting with stylus
 */
const STROKE_OPTIONS = {
  size: 8,                    // Base stroke size
  thinning: 0.5,              // How much pressure affects thickness
  smoothing: 0.5,             // Smoothing amount
  streamline: 0.5,            // How much to streamline the stroke
  easing: (t: number) => t,   // Easing function
  start: {
    taper: 0,                 // Taper at start
    cap: true,                // Round cap at start
  },
  end: {
    taper: 25,                // Taper at end for natural stroke ending
    cap: true,                // Round cap at end
  },
};

interface Point {
  x: number;
  y: number;
  pressure?: number;
}

interface Stroke {
  points: Point[];
  color: string;
}

interface PerfectFreehandCanvasProps {
  width?: number;
  height?: number;
  lineColor?: string;
  backgroundColor?: string;
  onCapture?: (dataUrl: string) => void;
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

export default function PerfectFreehandCanvas({
  width = 800,
  height = 400,
  lineColor = '#1a1a2e',
  backgroundColor = '#ffffff',
  onCapture,
  className = '',
}: PerfectFreehandCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement>(null);
  
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [currentStroke, setCurrentStroke] = useState<Point[] | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasContent, setHasContent] = useState(false);

  // Initialize capture canvas
  useEffect(() => {
    const canvas = captureCanvasRef.current;
    if (canvas) {
      canvas.width = width;
      canvas.height = height;
    }
  }, [width, height]);

  // Get pointer coordinates relative to SVG
  const getPointerPosition = useCallback((e: React.PointerEvent): Point => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0, pressure: 0.5 };

    const rect = svg.getBoundingClientRect();
    const scaleX = width / rect.width;
    const scaleY = height / rect.height;

    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      pressure: e.pressure || 0.5, // Use pressure from stylus, default to 0.5
    };
  }, [width, height]);

  // Start drawing
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    
    // Capture pointer to track even outside element
    (e.target as Element).setPointerCapture(e.pointerId);
    
    const point = getPointerPosition(e);
    setCurrentStroke([point]);
    setIsDrawing(true);
    setHasContent(true);
  }, [getPointerPosition]);

  // Continue drawing
  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDrawing || !currentStroke) return;
    
    e.preventDefault();
    const point = getPointerPosition(e);
    
    setCurrentStroke(prev => prev ? [...prev, point] : [point]);
  }, [isDrawing, currentStroke, getPointerPosition]);

  // End drawing
  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (!isDrawing || !currentStroke) return;
    
    e.preventDefault();
    (e.target as Element).releasePointerCapture(e.pointerId);
    
    // Save the completed stroke
    setStrokes(prev => [...prev, { points: currentStroke, color: lineColor }]);
    setCurrentStroke(null);
    setIsDrawing(false);
  }, [isDrawing, currentStroke, lineColor]);

  // Clear canvas
  const clearCanvas = useCallback(() => {
    setStrokes([]);
    setCurrentStroke(null);
    setHasContent(false);
  }, []);

  // Undo last stroke
  const undoLastStroke = useCallback(() => {
    setStrokes(prev => {
      const newStrokes = prev.slice(0, -1);
      if (newStrokes.length === 0) {
        setHasContent(false);
      }
      return newStrokes;
    });
  }, []);

  // Capture canvas as image
  const captureCanvas = useCallback(() => {
    const canvas = captureCanvasRef.current;
    const svg = svgRef.current;
    
    if (!canvas || !svg || !hasContent || !onCapture) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas with background color
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, width, height);

    // Convert SVG to image and draw on canvas
    const svgData = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      
      const dataUrl = canvas.toDataURL('image/png');
      onCapture(dataUrl);
    };
    img.src = url;
  }, [hasContent, onCapture, backgroundColor, width, height]);

  // Generate path data for a stroke
  const getStrokePath = useCallback((points: Point[], color: string) => {
    const strokePoints = points.map(p => [p.x, p.y, p.pressure || 0.5]);
    const outlinePoints = getStroke(strokePoints, STROKE_OPTIONS);
    const pathData = getSvgPathFromStroke(outlinePoints);
    
    return (
      <path
        key={Math.random()}
        d={pathData}
        fill={color}
        stroke="none"
      />
    );
  }, []);

  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      <div 
        className="relative border rounded-md overflow-hidden bg-white"
        style={{ 
          aspectRatio: `${width}/${height}`,
          maxWidth: '100%',
          touchAction: 'none', // Prevent browser gestures
        }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="absolute inset-0 w-full h-full cursor-crosshair"
          style={{ 
            backgroundColor,
            touchAction: 'none',
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* Render completed strokes */}
          {strokes.map((stroke, i) => (
            <g key={i}>
              {getStrokePath(stroke.points, stroke.color)}
            </g>
          ))}
          
          {/* Render current stroke being drawn */}
          {currentStroke && currentStroke.length > 0 && (
            <g>
              {getStrokePath(currentStroke, lineColor)}
            </g>
          )}
        </svg>
        
        {/* Hidden canvas for capturing as image */}
        <canvas
          ref={captureCanvasRef}
          width={width}
          height={height}
          className="hidden"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={clearCanvas}
          title="Clear canvas"
        >
          <Eraser className="h-4 w-4 mr-2" />
          Clear
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={undoLastStroke}
          disabled={strokes.length === 0}
          title="Undo last stroke"
        >
          <Undo2 className="h-4 w-4 mr-2" />
          Undo
        </Button>

        <Button
          variant="default"
          size="sm"
          onClick={captureCanvas}
          disabled={!hasContent}
          title="Submit your answer"
          className="ml-auto"
        >
          <Check className="h-4 w-4 mr-2" />
          Submit
        </Button>
      </div>
    </div>
  );
}
