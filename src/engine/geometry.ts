import {
  ArrowElement,
  ArrayGridElement,
  CanvasElement,
  ImageElement,
  ShapeElement,
  StrokeElement,
  TextElement,
} from '../types/document';

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

export function quadraticBezierPoint(
  t: number,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number
): { x: number; y: number } {
  const inv = 1 - t;
  return {
    x: inv * inv * x1 + 2 * inv * t * cx + t * t * x2,
    y: inv * inv * y1 + 2 * inv * t * cy + t * t * y2,
  };
}

/**
 * Compute default curved arrow control point perpendicular to the line segment.
 */
export function computeCurvedControlPoint(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  bendRatio = 0.24
): { cx: number; cy: number } {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  return {
    cx: mx - dy * bendRatio,
    cy: my + dx * bendRatio,
  };
}

export function getTextBounds(el: TextElement): Bounds {
  const totalLines = Math.max(1, el.lines.length);
  const height = Math.max(el.fontSize * 1.3, totalLines * el.fontSize * el.lineHeight);
  return {
    x: el.x,
    y: el.y,
    width: Math.max(120, el.width),
    height,
  };
}

export function getElementBounds(el: CanvasElement): Bounds {
  switch (el.type) {
    case 'stroke': {
      if (el.points.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of el.points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      const pad = Math.max(6, el.size);
      return {
        x: minX - pad,
        y: minY - pad,
        width: Math.max(pad * 2, maxX - minX + pad * 2),
        height: Math.max(pad * 2, maxY - minY + pad * 2),
      };
    }
    case 'rect':
    case 'ellipse':
    case 'line': {
      const x = el.width >= 0 ? el.x : el.x + el.width;
      const y = el.height >= 0 ? el.y : el.y + el.height;
      return {
        x,
        y,
        width: Math.abs(el.width),
        height: Math.abs(el.height),
      };
    }
    case 'arrow': {
      const minX = Math.min(el.x1, el.x2, el.cx) - 14;
      const minY = Math.min(el.y1, el.y2, el.cy) - 14;
      const maxX = Math.max(el.x1, el.x2, el.cx) + 14;
      const maxY = Math.max(el.y1, el.y2, el.cy) + 14;
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    }
    case 'array': {
      const extraBottom = el.showIndices ? 42 : 0;
      const extraRight = el.label ? 72 : 0;
      return {
        x: el.x,
        y: el.y,
        width: el.cols * el.cellWidth + extraRight,
        height: el.rows * el.cellHeight + extraBottom,
      };
    }
    case 'text':
      return getTextBounds(el);
    case 'image':
      return { x: el.x, y: el.y, width: el.width, height: el.height };
  }
}

export function hitTestStroke(el: StrokeElement, px: number, py: number, threshold = 14): boolean {
  const b = getElementBounds(el);
  if (
    px < b.x - threshold ||
    px > b.x + b.width + threshold ||
    py < b.y - threshold ||
    py > b.y + b.height + threshold
  ) {
    return false;
  }
  const hitDist = Math.max(threshold, el.size * 0.75);
  if (el.points.length === 1) {
    return Math.hypot(px - el.points[0].x, py - el.points[0].y) <= hitDist;
  }
  for (let i = 1; i < el.points.length; i++) {
    const a = el.points[i - 1];
    const c = el.points[i];
    if (pointToSegmentDistance(px, py, a.x, a.y, c.x, c.y) <= hitDist) {
      return true;
    }
  }
  return false;
}

export function hitTestArrow(el: ArrowElement, px: number, py: number, threshold = 14): boolean {
  if (!el.curved) {
    return pointToSegmentDistance(px, py, el.x1, el.y1, el.x2, el.y2) <= threshold;
  }
  const samples = 16;
  let prev = { x: el.x1, y: el.y1 };
  for (let i = 1; i <= samples; i++) {
    const next = quadraticBezierPoint(i / samples, el.x1, el.y1, el.cx, el.cy, el.x2, el.y2);
    if (pointToSegmentDistance(px, py, prev.x, prev.y, next.x, next.y) <= threshold) {
      return true;
    }
    prev = next;
  }
  return false;
}

export function hitTestElement(el: CanvasElement, px: number, py: number, threshold = 14): boolean {
  switch (el.type) {
    case 'stroke':
      return hitTestStroke(el, px, py, threshold);
    case 'arrow':
      return hitTestArrow(el, px, py, threshold);
    case 'line':
      return pointToSegmentDistance(px, py, el.x, el.y, el.x + el.width, el.y + el.height) <= threshold;
    case 'rect':
    case 'ellipse':
    case 'array':
    case 'text':
    case 'image': {
      const b = getElementBounds(el);
      return (
        px >= b.x - 6 &&
        px <= b.x + b.width + 6 &&
        py >= b.y - 6 &&
        py <= b.y + b.height + 6
      );
    }
  }
}

export function translateElement(el: CanvasElement, dx: number, dy: number): CanvasElement {
  switch (el.type) {
    case 'stroke':
      return {
        ...el,
        points: el.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
      };
    case 'arrow':
      return {
        ...el,
        x1: el.x1 + dx,
        y1: el.y1 + dy,
        x2: el.x2 + dx,
        y2: el.y2 + dy,
        cx: el.cx + dx,
        cy: el.cy + dy,
      };
    case 'rect':
    case 'ellipse':
    case 'line':
      return { ...(el as ShapeElement), x: el.x + dx, y: el.y + dy };
    case 'array':
      return { ...(el as ArrayGridElement), x: el.x + dx, y: el.y + dy };
    case 'text':
      return { ...(el as TextElement), x: el.x + dx, y: el.y + dy };
    case 'image':
      return { ...(el as ImageElement), x: el.x + dx, y: el.y + dy };
  }
}
