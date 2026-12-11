import { describe, expect, it, beforeEach } from 'vitest';
import {
  fitStageToViewport,
  screenToStage,
  stageToScreen,
  zoomAtScreenPoint,
} from '../camera';
import {
  computeCurvedControlPoint,
  hitTestArrow,
  hitTestStroke,
  translateElement,
} from '../geometry';
import { markupToLines } from '../../components/TextEditorOverlay';
import { parseDocument, serializeDocument } from '../../io/fileService';
import { renderSlideToSvgString } from '../../io/exporter';
import { useDeckStore } from '../../store/useDeckStore';
import {
  ArrowElement,
  createId,
  createStarterDocument,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  StrokeElement,
} from '../../types/document';

describe('Camera & Stage Coordinate Transforms', () => {
  it('centers 16:9 stage cleanly inside viewport and round-trips coordinates', () => {
    const cam = fitStageToViewport(1280, 720, 20);
    expect(cam.zoom).toBeGreaterThan(0.6);
    expect(cam.zoom).toBeLessThan(0.7);

    const screen = stageToScreen(STAGE_WIDTH / 2, STAGE_HEIGHT / 2, cam);
    expect(screen.x).toBeCloseTo(640, 2);
    expect(screen.y).toBeCloseTo(360, 2);

    const back = screenToStage(screen.x, screen.y, cam);
    expect(back.x).toBeCloseTo(STAGE_WIDTH / 2, 2);
    expect(back.y).toBeCloseTo(STAGE_HEIGHT / 2, 2);
  });

  it('zooms anchored around cursor position', () => {
    const cam = fitStageToViewport(1280, 720, 0);
    const anchorScreen = { x: 400, y: 250 };
    const before = screenToStage(anchorScreen.x, anchorScreen.y, cam);
    const zoomed = zoomAtScreenPoint(cam, anchorScreen.x, anchorScreen.y, 1.5);
    const after = screenToStage(anchorScreen.x, anchorScreen.y, zoomed);
    expect(after.x).toBeCloseTo(before.x, 2);
    expect(after.y).toBeCloseTo(before.y, 2);
  });
});

describe('Geometry & Hit Testing', () => {
  it('detects hits along freehand strokes and translates points', () => {
    const stroke: StrokeElement = {
      id: 'stk_1',
      type: 'stroke',
      layer: 'ink',
      tool: 'pen',
      color: '#F5B942',
      size: 6,
      points: [
        { x: 100, y: 100, pressure: 0.5 },
        { x: 200, y: 100, pressure: 0.5 },
        { x: 300, y: 150, pressure: 0.5 },
      ],
    };

    expect(hitTestStroke(stroke, 150, 102, 12)).toBe(true);
    expect(hitTestStroke(stroke, 150, 200, 12)).toBe(false);

    const moved = translateElement(stroke, 50, -20) as StrokeElement;
    expect(moved.points[0].x).toBe(150);
    expect(moved.points[0].y).toBe(80);
  });

  it('detects hits along curved arrows', () => {
    const ctrl = computeCurvedControlPoint(100, 300, 300, 100, 0.25);
    const arrow: ArrowElement = {
      id: 'arw_1',
      type: 'arrow',
      layer: 'ink',
      x1: 100,
      y1: 300,
      x2: 300,
      y2: 100,
      cx: ctrl.cx,
      cy: ctrl.cy,
      curved: true,
      strokeColor: '#45C4E8',
      strokeWidth: 4,
    };
    // Midpoint on quadratic Bezier: 0.25*P0 + 0.5*C + 0.25*P2
    const midX = 0.25 * arrow.x1 + 0.5 * arrow.cx + 0.25 * arrow.x2;
    const midY = 0.25 * arrow.y1 + 0.5 * arrow.cy + 0.25 * arrow.y2;
    expect(hitTestArrow(arrow, midX, midY, 12)).toBe(true);
    expect(hitTestArrow(arrow, 500, 500, 12)).toBe(false);
  });
});

describe('Rich Multi-Color Slide Markup Parser', () => {
  it('parses two-tone titles and cyan bullet lists', () => {
    const lines = markupToLines(
      '{gold:**Dynamic** }Programming\n• {cyan:overlapping subproblems}',
      '#F5F7FA',
      false
    );
    expect(lines).toHaveLength(2);
    expect(lines[0].spans[0]).toMatchObject({ text: 'Dynamic', color: '#F5B942', bold: true });
    expect(lines[0].spans[2]).toMatchObject({ text: 'Programming', color: '#F5F7FA' });
    expect(lines[1].bullet).toBe(true);
    expect(lines[1].spans[0]).toMatchObject({ text: 'overlapping subproblems', color: '#45C4E8' });
  });
});

describe('Deck Store History, Clear Ink Only & Serialization', () => {
  beforeEach(() => {
    useDeckStore.getState().resetNewDocument();
  });

  it('preserves base slide text when Clear Ink Only is invoked and supports Undo/Redo', () => {
    const store = useDeckStore.getState();
    const initialCount = store.doc.slides[0].elements.length;
    expect(initialCount).toBeGreaterThan(0);

    const inkStroke: StrokeElement = {
      id: createId('stk'),
      type: 'stroke',
      layer: 'ink',
      tool: 'pen',
      color: '#F5B942',
      size: 5,
      points: [
        { x: 400, y: 400, pressure: 0.5 },
        { x: 450, y: 420, pressure: 0.5 },
      ],
    };

    store.addElement(inkStroke);
    expect(useDeckStore.getState().doc.slides[0].elements.length).toBe(initialCount + 1);

    useDeckStore.getState().clearInkLayer();
    expect(useDeckStore.getState().doc.slides[0].elements.length).toBe(initialCount);

    // Undo restores the cleared ink stroke
    useDeckStore.getState().undo();
    expect(useDeckStore.getState().doc.slides[0].elements.length).toBe(initialCount + 1);

    // Redo clears it again
    useDeckStore.getState().redo();
    expect(useDeckStore.getState().doc.slides[0].elements.length).toBe(initialCount);
  });

  it('round-trips .drypen JSON serialization and includes Hustle Craft branding in SVG export', () => {
    const doc = createStarterDocument();
    const raw = serializeDocument(doc);
    const parsed = parseDocument(raw);

    expect(parsed.brand.name).toBe('Hustle Craft');
    expect(parsed.brand.position).toBe('top-left');
    expect(parsed.slides.length).toBe(doc.slides.length);

    const svg = renderSlideToSvgString(parsed, 0);
    expect(svg).toContain('Hustle');
    expect(svg).toContain('Craft');
    expect(svg).toContain('Dynamic');
  });
});
