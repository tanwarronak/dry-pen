import { getStroke, StrokeOptions } from 'perfect-freehand';
import { StrokeElement } from '../types/document';

function average(a: number, b: number): number {
  return (a + b) / 2;
}

/**
 * Converts a polygon of [x, y] outline points from perfect-freehand into an SVG path string.
 */
export function getSvgPathFromStroke(points: number[][], closed = true): string {
  const len = points.length;
  if (len < 2) return '';
  if (len < 4) {
    return `M ${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)} L ${points
      .slice(1)
      .map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`)
      .join(' L ')} Z`;
  }

  let a = points[0];
  let b = points[1];
  const c = points[2];

  let result = `M${a[0].toFixed(2)},${a[1].toFixed(2)} Q${b[0].toFixed(2)},${b[1].toFixed(2)} ${average(
    b[0],
    c[0]
  ).toFixed(2)},${average(b[1], c[1]).toFixed(2)} T`;

  for (let i = 2, max = len - 1; i < max; i++) {
    a = points[i];
    b = points[i + 1];
    result += `${average(a[0], b[0]).toFixed(2)},${average(a[1], b[1]).toFixed(2)} `;
  }

  if (closed) {
    result += 'Z';
  }
  return result;
}

export function getStrokeOptions(el: Pick<StrokeElement, 'tool' | 'size'>): StrokeOptions {
  if (el.tool === 'highlighter') {
    return {
      size: el.size * 3.4,
      thinning: 0.08,
      smoothing: 0.6,
      streamline: 0.55,
      easing: (t) => t,
      simulatePressure: false,
      start: { cap: true, taper: 0 },
      end: { cap: true, taper: 0 },
    };
  }
  if (el.tool === 'chalk') {
    return {
      size: el.size * 1.45,
      thinning: 0.32,
      smoothing: 0.45,
      streamline: 0.42,
      simulatePressure: true,
      start: { cap: true, taper: el.size * 0.7 },
      end: { cap: true, taper: el.size * 0.9 },
    };
  }
  // Default crisp teaching dry-erase / chalk pen
  return {
    size: el.size * 1.15,
    thinning: 0.48,
    smoothing: 0.52,
    streamline: 0.48,
    simulatePressure: true,
    start: { cap: true, taper: el.size * 0.8 },
    end: { cap: true, taper: el.size * 1.1 },
  };
}

export function buildStrokeOutline(el: StrokeElement): number[][] {
  if (el.points.length === 0) return [];
  const hasRealPressure = el.points.some((p) => p.pressure > 0 && p.pressure !== 0.5);
  const options = getStrokeOptions(el);
  if (hasRealPressure && el.tool !== 'highlighter') {
    options.simulatePressure = false;
  }
  const input = el.points.map((p) => [p.x, p.y, p.pressure]);
  return getStroke(input, options);
}

export function buildStrokeSvgPath(el: StrokeElement): string {
  const outline = buildStrokeOutline(el);
  return getSvgPathFromStroke(outline, true);
}
