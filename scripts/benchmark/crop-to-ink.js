/**
 * Crops a captured sheet down to the writing on it, and enlarges what is left.
 *
 * The canvas is sent whole today, so a short expression on a big sheet reaches
 * the model as a few percent of a mostly blank frame - `x^2+C` measured 5.8%.
 * A vision model resizes its input to a fixed budget before it sees anything,
 * so most of that budget is spent on blank paper and the writing arrives far
 * smaller than it was captured. The answer-row path already crops and doubles
 * for this reason; this is the same treatment for the whole sheet.
 *
 * Offline twin of what the browser would do with the `region` and `scale`
 * options `svgToPngDataUrl` already accepts, so the change can be measured
 * against saved samples before it is put in front of anyone.
 */

const { PNG } = require(require('path').join(
  __dirname,
  '..',
  '..',
  'backend',
  'node_modules',
  'pngjs'
));

/** Ink bounds in canvas coordinates, or null when there are no strokes. */
function inkBounds(strokes) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const stroke of strokes || []) {
    for (const point of stroke.points || []) {
      if (typeof point.x !== 'number' || typeof point.y !== 'number') continue;
      if (point.x < minX) minX = point.x;
      if (point.y < minY) minY = point.y;
      if (point.x > maxX) maxX = point.x;
      if (point.y > maxY) maxY = point.y;
    }
  }

  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

/** Bilinear sample, matching how a browser canvas resamples on drawImage. */
function sampleBilinear(src, sx, sy) {
  const x0 = Math.max(0, Math.min(src.width - 1, Math.floor(sx)));
  const y0 = Math.max(0, Math.min(src.height - 1, Math.floor(sy)));
  const x1 = Math.min(src.width - 1, x0 + 1);
  const y1 = Math.min(src.height - 1, y0 + 1);
  const fx = sx - x0;
  const fy = sy - y0;

  const out = [0, 0, 0, 0];
  for (let c = 0; c < 4; c += 1) {
    const p00 = src.data[(y0 * src.width + x0) * 4 + c];
    const p10 = src.data[(y0 * src.width + x1) * 4 + c];
    const p01 = src.data[(y1 * src.width + x0) * 4 + c];
    const p11 = src.data[(y1 * src.width + x1) * 4 + c];
    const top = p00 + (p10 - p00) * fx;
    const bottom = p01 + (p11 - p01) * fx;
    out[c] = Math.round(top + (bottom - top) * fy);
  }
  return out;
}

/**
 * @param {string} imageDataUrl - the captured sheet, as a PNG data URL
 * @param {Array} strokes - the strokes on it, in canvas coordinates
 * @param {Object} [options]
 * @param {number} [options.padding=24] - breathing room around the writing
 * @param {number} [options.scale=2] - enlargement applied after cropping
 * @param {number} [options.maxEdge=1400] - ceiling, so a big crop is not blown
 *   up past what the model will use anyway
 * @returns {string|null} a PNG data URL, or null when there is nothing to crop
 */
function cropToInk(imageDataUrl, strokes, options = {}) {
  const { padding = 24, scale = 2, maxEdge = 1400 } = options;
  if (typeof imageDataUrl !== 'string' || !imageDataUrl.includes(',')) return null;

  const bounds = inkBounds(strokes);
  if (!bounds) return null;

  const src = PNG.sync.read(Buffer.from(imageDataUrl.split(',')[1], 'base64'));

  const left = Math.max(0, Math.floor(bounds.minX - padding));
  const top = Math.max(0, Math.floor(bounds.minY - padding));
  const right = Math.min(src.width, Math.ceil(bounds.maxX + padding));
  const bottom = Math.min(src.height, Math.ceil(bounds.maxY + padding));

  const cropWidth = right - left;
  const cropHeight = bottom - top;
  if (cropWidth <= 0 || cropHeight <= 0) return null;

  const limit = Math.min(scale, maxEdge / Math.max(cropWidth, cropHeight));
  const effectiveScale = Math.max(1, limit);
  const outWidth = Math.round(cropWidth * effectiveScale);
  const outHeight = Math.round(cropHeight * effectiveScale);

  const out = new PNG({ width: outWidth, height: outHeight });
  for (let y = 0; y < outHeight; y += 1) {
    for (let x = 0; x < outWidth; x += 1) {
      const [r, g, b, a] = sampleBilinear(src, left + x / effectiveScale, top + y / effectiveScale);
      const i = (y * outWidth + x) * 4;
      out.data[i] = r;
      out.data[i + 1] = g;
      out.data[i + 2] = b;
      out.data[i + 3] = a;
    }
  }

  return `data:image/png;base64,${PNG.sync.write(out).toString('base64')}`;
}

module.exports = { cropToInk, inkBounds };
