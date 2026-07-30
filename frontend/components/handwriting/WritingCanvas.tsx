"use client";

import React, { useRef, useState, useCallback, useEffect, useMemo, forwardRef, useImperativeHandle } from 'react';
import getStroke from 'perfect-freehand';
import { Button } from '@/components/ui/button';
import { Check, Eraser, RotateCw, Undo2, Pen } from 'lucide-react';
import { WRITING_CURSOR } from '@/lib/writing-cursor';

/**
 * Options for perfect-freehand stroke generation
 * Tuned for natural handwriting with stylus
 */
const getStrokeOptions = (size: number) => ({
  size,                       // Base stroke size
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

interface WritingCanvasProps {
  width?: number;
  height?: number;
  lineWidth?: number;
  lineColor?: string;
  backgroundColor?: string;
  onCapture?: (dataUrl: string, strokes?: Stroke[]) => void;
  className?: string;
  showSizeControls?: boolean;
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

export interface WritingCanvasHandle {
  clear: () => void;
}

/**
 * WritingCanvas - A canvas optimized for handwriting with stylus/tablet
 * Uses perfect-freehand for natural, pressure-sensitive strokes
 *
 * Callers that need to reset between prompts should hold a ref and call
 * `clear()` rather than remounting via a changing `key`. Remounting replaces
 * the DOM element under a stationary pointer, and the browser will not
 * recompute the cursor until the pointer crosses an element boundary - which
 * leaves the writing surface showing an arrow until you move off it and back.
 */
const WritingCanvas = forwardRef<WritingCanvasHandle, WritingCanvasProps>(function WritingCanvas({
  width = 800,
  height = 400,
  lineWidth = 6,
  lineColor = '#1a1a2e',
  backgroundColor = '#ffffff',
  onCapture,
  className = '',
  showSizeControls = false,
}: WritingCanvasProps, ref) {
  const svgRef = useRef<SVGSVGElement>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement>(null);

  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [currentStroke, setCurrentStroke] = useState<Point[] | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasContent, setHasContent] = useState(false);
  const [currentSize, setCurrentSize] = useState(lineWidth);
  const [currentColor, setCurrentColor] = useState(lineColor);

  // Pen size options
  const penSizes = [
    { label: 'Fine', size: 4 },
    { label: 'Medium', size: 8 },
    { label: 'Bold', size: 14 },
  ];

  // Initialize capture canvas
  useEffect(() => {
    const canvas = captureCanvasRef.current;
    if (canvas) {
      canvas.width = width;
      canvas.height = height;
    }
  }, [width, height]);

  // Cached while a stroke is in progress. Calling getBoundingClientRect on
  // every pointer move forces a layout, which is one of the things that made
  // writing stall.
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

    // Scale from screen coordinates to viewBox coordinates
    const scaleX = width / rect.width;
    const scaleY = height / rect.height;

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
      pressure: pressure || 0.5,
    };
  }, [width, height]);

  // Start drawing
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();

    // Capture on the SVG itself, never on e.target. e.target is whichever
    // <path> happens to be under the pen, and those are removed on clear or
    // undo - capturing on one means the matching release later throws.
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
    const events: Array<{ clientX: number; clientY: number; pressure: number }> =
      typeof native.getCoalescedEvents === 'function' && native.getCoalescedEvents().length
        ? native.getCoalescedEvents()
        : [e];

    for (const sample of events) {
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
    // and losing what the student just wrote to a cleanup error is the worst
    // possible failure for a writing surface.
    const points = pointsRef.current;
    if (points.length > 0) {
      setStrokes(prev => [...prev, {
        points,
        color: currentColor,
        size: currentSize
      }]);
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
  }, [isDrawing, currentColor, currentSize]);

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
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    pointsRef.current = [];
    setStrokes([]);
    setCurrentStroke(null);
    setHasContent(false);
  }, []);

  useImperativeHandle(ref, () => ({ clear: clearCanvas }), [clearCanvas]);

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
      // Pass both the image and stroke data for recognition
      onCapture(dataUrl, strokes);
    };
    img.src = url;
  }, [hasContent, onCapture, backgroundColor, width, height, strokes]);

  // Generate path data for a stroke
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
  // Without this they were re-outlined on every frame of the stroke in
  // progress, so writing got slower the more you had already written.
  const completedStrokes = useMemo(
    () => strokes.map((stroke, i) => renderStroke(stroke.points, stroke.color, stroke.size, i)),
    [strokes, renderStroke]
  );

  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      {/* Size controls (optional) */}
      {showSizeControls && (
        <div className="flex gap-2 items-center">
          <Pen className="h-4 w-4 text-gray-500" />
          {penSizes.map(({ label, size }) => (
            <Button
              key={size}
              variant={currentSize === size ? "default" : "outline"}
              size="sm"
              onClick={() => setCurrentSize(size)}
              className="px-3"
            >
              {label}
            </Button>
          ))}
        </div>
      )}

      <div
        className="relative border rounded-md overflow-hidden bg-white"
        style={{
          aspectRatio: `${width}/${height}`,
          maxWidth: '100%',
          touchAction: 'none', // Prevent browser gestures
          // Inline rather than a utility class so the writing cursor is correct
          // on first paint, before the route's stylesheet has loaded.
          cursor: WRITING_CURSOR,
        }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="absolute inset-0 w-full h-full"
          style={{
            backgroundColor,
            touchAction: 'none',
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
            renderStroke(currentStroke, currentColor, currentSize, 'current')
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
});

export default WritingCanvas;
