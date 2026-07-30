"use client";

import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import getStroke from 'perfect-freehand';
import { Button } from '@/components/ui/button';
import { Check, Eraser, RotateCw, Undo2 } from 'lucide-react';
import { WRITING_CURSOR } from '@/lib/writing-cursor';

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

  // Cached while a stroke is in progress. Calling getBoundingClientRect on
  // every pointer move forces a synchronous layout.
  const rectRef = useRef<DOMRect | null>(null);

  // Points are accumulated here and flushed to state once per animation frame.
  // A stylus reports far faster than the screen refreshes, so re-rendering per
  // event meant recomputing the whole stroke outline several times per frame.
  const pointsRef = useRef<Point[]>([]);
  const frameRef = useRef<number | null>(null);

  // Get pointer coordinates relative to SVG
  const getPointerPosition = useCallback((clientX: number, clientY: number, pressure: number): Point => {
    const rect = rectRef.current ?? svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0, pressure };

    const scaleX = width / rect.width;
    const scaleY = height / rect.height;

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
      pressure: pressure || 0.5, // Use pressure from stylus, default to 0.5
    };
  }, [width, height]);

  // Start drawing
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();

    // Capture on the SVG itself, never on e.target. e.target is whichever
    // <path> happens to be under the pen, and those paths are replaced whenever
    // a stroke is committed, undone or cleared. Capturing one leaves the capture
    // attached to an element that gets detached mid-gesture, which both throws on
    // release and leaves the browser showing a stale cursor.
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Capture is an optimisation for tracking outside the element; drawing
      // still works without it.
    }

    rectRef.current = e.currentTarget.getBoundingClientRect();

    const point = getPointerPosition(e.clientX, e.clientY, e.pressure);
    pointsRef.current = [point];
    setCurrentStroke([point]);
    setIsDrawing(true);
    setHasContent(true);
  }, [getPointerPosition]);

  const flushPoints = useCallback(() => {
    frameRef.current = null;
    setCurrentStroke(pointsRef.current.slice());
  }, []);

  // Continue drawing
  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDrawing) return;

    e.preventDefault();

    // Coalesced events give every sample the device reported since the last
    // frame, so throttling to a frame costs no fidelity in the captured stroke.
    const native = e.nativeEvent;
    const samples: Array<{ clientX: number; clientY: number; pressure: number }> =
      typeof native.getCoalescedEvents === 'function' && native.getCoalescedEvents().length
        ? native.getCoalescedEvents()
        : [e];

    for (const sample of samples) {
      pointsRef.current.push(
        getPointerPosition(sample.clientX, sample.clientY, sample.pressure)
      );
    }

    if (frameRef.current === null) {
      frameRef.current = requestAnimationFrame(flushPoints);
    }
  }, [isDrawing, getPointerPosition, flushPoints]);

  // End drawing
  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (!isDrawing) return;

    e.preventDefault();

    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    // Commit the stroke before touching pointer capture. Releasing can throw,
    // and losing what was just written to a cleanup error is the worst possible
    // failure for a writing surface.
    const points = pointsRef.current;
    if (points.length > 0) {
      setStrokes(prev => [...prev, { points, color: lineColor }]);
    }
    pointsRef.current = [];
    rectRef.current = null;
    setCurrentStroke(null);
    setIsDrawing(false);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Already released, or never captured.
    }
  }, [isDrawing, lineColor]);

  const handlePointerLeave = useCallback((e: React.PointerEvent) => {
    // While the pointer is captured the stroke legitimately continues outside
    // the element, so ending it here would clip anything written near an edge.
    if (e.currentTarget.hasPointerCapture(e.pointerId)) return;
    handlePointerUp(e);
  }, [handlePointerUp]);

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
  }, []);

  // Clear canvas
  const clearCanvas = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    pointsRef.current = [];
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
  const getStrokePath = useCallback((points: Point[], color: string, key: string | number) => {
    const strokePoints = points.map(p => [p.x, p.y, p.pressure || 0.5]);
    const outlinePoints = getStroke(strokePoints, STROKE_OPTIONS);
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

  // Finished strokes only change when a stroke is added, undone or cleared.
  // Without this they were re-outlined on every frame of the stroke in progress,
  // so writing got slower the more had already been written.
  const completedStrokes = useMemo(
    () => strokes.map((stroke, i) => getStrokePath(stroke.points, stroke.color, i)),
    [strokes, getStrokePath]
  );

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
          className="absolute inset-0 w-full h-full"
          style={{ 
            backgroundColor,
            touchAction: 'none',
            // Inline rather than a utility class so the writing cursor is correct
            // on first paint, before the route's stylesheet has loaded.
            cursor: WRITING_CURSOR,
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          onPointerCancel={handlePointerUp}
        >
          {/* Render completed strokes */}
          {completedStrokes}
          
          {/* Render current stroke being drawn */}
          {currentStroke && currentStroke.length > 0 &&
            getStrokePath(currentStroke, lineColor, 'current')
          }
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
