"use client";

import React, { useRef, useState, useCallback, useEffect, useMemo, forwardRef, useImperativeHandle } from 'react';
import getStroke from 'perfect-freehand';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Trash2, Undo2, Redo2, SendIcon, Pen } from 'lucide-react';
import { useCalculatorApi, CalculationResult } from '@/lib/calculator-api';
import { cn } from '@/lib/utils';
import { WRITING_CURSOR } from '@/lib/writing-cursor';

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
  canvasHeight?: number;
  actionLabel?: string;
  showAction?: boolean;
}

export interface DrawingCanvasHandle {
  clear: () => void;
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

export const DrawingCanvas = forwardRef<DrawingCanvasHandle, DrawingCanvasProps>(function DrawingCanvas(
  { onCalculationResult, className, canvasHeight = 300, actionLabel = "Calculate", showAction = true },
  ref
) {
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
          height: canvasHeight
        });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, [canvasHeight]);

  // Initialize capture canvas
  useEffect(() => {
    const canvas = captureCanvasRef.current;
    if (canvas) {
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
    }
  }, [dimensions]);

  // Cached while a stroke is in progress. Calling getBoundingClientRect on
  // every pointer move forces a synchronous layout, which is one of the things
  // that made writing stall.
  const rectRef = useRef<DOMRect | null>(null);

  // Points are accumulated here and flushed to state once per animation frame.
  // A stylus reports far faster than the screen refreshes, so re-rendering per
  // event meant recomputing the whole stroke outline several times per frame
  // and throwing most of that work away.
  const pointsRef = useRef<Point[]>([]);
  const frameRef = useRef<number | null>(null);

  // Get pointer coordinates relative to SVG
  const getPointerPosition = useCallback((clientX: number, clientY: number, pressure: number): Point => {
    const rect = rectRef.current ?? svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0, pressure };

    // Scale from screen coordinates to viewBox coordinates
    const scaleX = dimensions.width / rect.width;
    const scaleY = dimensions.height / rect.height;

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
      pressure: pressure || 0.5,
    };
  }, [dimensions]);

  // Start drawing
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (isCalculating) return;
    e.preventDefault();

    // Capture on the SVG itself, never on e.target. e.target is whichever
    // <path> happens to be under the pen, and those paths are replaced whenever
    // a stroke is committed, undone or cleared. Capturing one of them leaves the
    // capture attached to an element that gets detached mid-gesture, which both
    // throws on release and leaves the browser showing a stale cursor until the
    // pointer moves far enough to force a fresh hit test.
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
  }, [getPointerPosition, isCalculating]);

  const flushPoints = useCallback(() => {
    frameRef.current = null;
    setCurrentStroke(pointsRef.current.slice());
  }, []);

  // Continue drawing
  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDrawing || isCalculating) return;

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
  }, [isDrawing, isCalculating, getPointerPosition, flushPoints]);

  // End drawing
  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (!isDrawing || isCalculating) return;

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
      const newStroke = { points, color: '#000000', size: currentSize };
      const newStrokes = [...strokes, newStroke];

      setStrokes(newStrokes);

      // Update history for undo/redo
      const newHistory = strokeHistory.slice(0, historyIndex + 1);
      newHistory.push(newStrokes);
      setStrokeHistory(newHistory);
      setHistoryIndex(newHistory.length - 1);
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
  }, [isDrawing, strokes, strokeHistory, historyIndex, currentSize, isCalculating]);

  const handlePointerLeave = useCallback((e: React.PointerEvent) => {
    // While the pointer is captured the stroke legitimately continues outside
    // the element, so ending it here would clip anything written near an edge.
    // Only treat leaving as the end of a stroke when capture was not granted.
    if (e.currentTarget.hasPointerCapture(e.pointerId)) return;
    handlePointerUp(e);
  }, [handlePointerUp]);

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
  }, []);

  // Clear canvas
  const clearCanvas = useCallback(() => {
    if (isCalculating) return;

    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    pointsRef.current = [];

    setStrokes([]);
    setCurrentStroke(null);
    
    // Add to history
    const newHistory = strokeHistory.slice(0, historyIndex + 1);
    newHistory.push([]);
    setStrokeHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [strokeHistory, historyIndex, isCalculating]);

  useImperativeHandle(ref, () => ({
    clear: clearCanvas,
  }), [clearCanvas]);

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
      onCalculationResult?.(null, strokes);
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

  // Finished strokes only change when a stroke is added, undone or cleared.
  // Without this they were re-outlined on every frame of the stroke in progress,
  // so writing got slower the more had already been written.
  const completedStrokes = useMemo(
    () => strokes.map((stroke, i) => renderStroke(stroke.points, stroke.color, stroke.size, i)),
    [strokes, renderStroke]
  );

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

        {showAction && (
          <>
            <div className="flex-grow" />

            <Button
              onClick={handleCalculate}
              disabled={strokes.length === 0 || isCalculating}
              className="flex items-center gap-2"
            >
              {isCalculating ? "Processing..." : actionLabel}
              <SendIcon size={16} />
            </Button>
          </>
        )}
      </div>

      {/* Canvas */}
      <div 
        ref={containerRef}
        className="relative bg-white border rounded-md overflow-hidden" 
        style={{ height: `${canvasHeight}px`, touchAction: 'none' }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
          className="absolute inset-0 w-full h-full"
          style={{ 
            backgroundColor: '#ffffff', 
            touchAction: 'none',
            cursor: WRITING_CURSOR,
            // Force hardware acceleration for smoother tablet input
            transform: 'translateZ(0)',
            willChange: 'auto'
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
});

export default DrawingCanvas;
