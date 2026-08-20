'use client';

/**
 * Turns strokes into the shapes that get drawn.
 *
 * This was private to WritingCanvas until generated training samples needed to
 * be drawn too. Copying it would have been the obvious move and the wrong one:
 * training data drawn by a second renderer would differ, in pen width and in
 * tapering, from what the recognizer meets in use, and the model would learn
 * the difference along with everything else. One renderer, used by both.
 */

import getStroke from 'perfect-freehand';
import { svgToPngDataUrl } from './canvas-capture';

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface Stroke {
  points: Point[];
  color: string;
  size: number;
}

/** Tuned for natural handwriting with a stylus. */
export const getStrokeOptions = (size: number) => ({
  size,
  thinning: 0.5,
  smoothing: 0.5,
  streamline: 0.5,
  easing: (t: number) => t,
  start: { taper: 0, cap: true },
  end: { taper: 25, cap: true },
});

/** Converts a perfect-freehand outline to SVG path data. */
export function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return '';

  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ['M', ...stroke[0], 'Q'] as (string | number)[]
  );

  d.push('Z');
  return d.join(' ');
}

/** The outline of one stroke, as SVG path data. */
export function strokeToPathData(points: Point[], size: number): string {
  return getSvgPathFromStroke(
    getStroke(
      points.map((p) => [p.x, p.y, p.pressure ?? 0.5]),
      getStrokeOptions(size)
    )
  );
}

/**
 * Builds an SVG of the given strokes, detached from the document.
 *
 * Detached because this is used to draw samples that are never shown on screen.
 * It still goes through the same serialise-and-rasterise path as a live canvas
 * capture, which is the point.
 */
export function strokesToSvgElement(strokes: Stroke[], width: number, height: number): SVGSVGElement {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('xmlns', namespace);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  for (const stroke of strokes) {
    const path = document.createElementNS(namespace, 'path');
    path.setAttribute('d', strokeToPathData(stroke.points, stroke.size));
    path.setAttribute('fill', stroke.color || '#000000');
    path.setAttribute('stroke', 'none');
    svg.appendChild(path);
  }

  return svg;
}

/** Draws strokes straight to a PNG data URL, as the live canvas would. */
export function strokesToPngDataUrl(
  strokes: Stroke[],
  canvas: HTMLCanvasElement,
  { width, height, backgroundColor = '#ffffff' }: { width: number; height: number; backgroundColor?: string }
): Promise<string | null> {
  return svgToPngDataUrl(strokesToSvgElement(strokes, width, height), canvas, {
    width,
    height,
    backgroundColor,
  });
}
