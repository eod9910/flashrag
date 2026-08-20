'use client';

/**
 * Renders a handwriting surface's live SVG to a PNG data URL.
 *
 * Image-based recognizers need a picture rather than stroke coordinates.
 * Serializing the SVG that is already on screen, rather than re-rendering the
 * strokes a second way, means the model is shown exactly what the student sees
 * and there is no second rendering path to drift out of sync with the first.
 */
export interface CaptureRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CaptureOptions {
  width: number;
  height: number;
  backgroundColor?: string;
  /**
   * Capture only part of the surface, in the same coordinates the strokes use.
   * Used to show a recogniser one row of a column in isolation, so the rows
   * around it cannot be read as part of the same expression.
   */
  region?: CaptureRegion;
  /** Enlarge the output. A tightly cropped row is small, and small reads badly. */
  scale?: number;
}

export function svgToPngDataUrl(
  svg: SVGSVGElement,
  canvas: HTMLCanvasElement,
  { width, height, backgroundColor = '#ffffff', region, scale = 1 }: CaptureOptions
): Promise<string | null> {
  return new Promise(resolve => {
    const ctx = canvas.getContext('2d');
    if (!ctx || width <= 0 || height <= 0) {
      resolve(null);
      return;
    }

    const source = region ?? { x: 0, y: 0, width, height };
    if (source.width <= 0 || source.height <= 0) {
      resolve(null);
      return;
    }

    const outWidth = Math.round(source.width * scale);
    const outHeight = Math.round(source.height * scale);

    // Sizing the canvas here rather than relying on the caller keeps a cropped
    // capture from inheriting the previous capture's dimensions, and clears it.
    canvas.width = outWidth;
    canvas.height = outHeight;

    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, outWidth, outHeight);

    const svgData = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const image = new Image();

    image.onload = () => {
      // Scale the whole surface to the requested size, then shift it so the
      // region lands at the origin. Sizing by destination rather than by source
      // rectangle keeps this correct whatever intrinsic size the SVG rasterises
      // to, and puts the crop on exactly the coordinates the strokes use.
      ctx.save();
      ctx.translate(-source.x * scale, -source.y * scale);
      ctx.drawImage(image, 0, 0, width * scale, height * scale);
      ctx.restore();
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };

    // A capture failure must not block recognition: the caller falls back to
    // stroke-only recognition rather than surfacing an error to the student.
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };

    image.src = url;
  });
}
