export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

export type BoardTheme = 'chalkboard' | 'obsidian' | 'dot-dark' | 'whiteboard';

export type ElementLayer = 'base' | 'ink';

export type ToolType =
  | 'select'
  | 'pen'
  | 'chalk'
  | 'highlighter'
  | 'eraser'
  | 'laser'
  | 'arrow'
  | 'curved-arrow'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'array'
  | 'text'
  | 'hand';

export interface InkPaletteSwatch {
  id: string;
  name: string;
  hotkey: string;
  hex: string;
  lightThemeHex: string;
}

export const CHALK_PALETTE: InkPaletteSwatch[] = [
  { id: 'white', name: 'Chalk White', hotkey: '1', hex: '#F5F7FA', lightThemeHex: '#181A1F' },
  { id: 'gold', name: 'Hustle Gold', hotkey: '2', hex: '#F5B942', lightThemeHex: '#D97706' },
  { id: 'cyan', name: 'Electric Cyan', hotkey: '3', hex: '#45C4E8', lightThemeHex: '#0284C7' },
  { id: 'coral', name: 'Warm Coral', hotkey: '4', hex: '#F26D6D', lightThemeHex: '#DC2626' },
  { id: 'mint', name: 'Fresh Mint', hotkey: '5', hex: '#5CE0A0', lightThemeHex: '#059669' },
];

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
  t?: number;
}

export interface BaseElement {
  id: string;
  layer: ElementLayer;
  opacity?: number;
  locked?: boolean;
}

export interface StrokeElement extends BaseElement {
  type: 'stroke';
  tool: 'pen' | 'chalk' | 'highlighter';
  color: string;
  size: number;
  points: StrokePoint[];
}

export interface ShapeElement extends BaseElement {
  type: 'rect' | 'ellipse' | 'line';
  x: number;
  y: number;
  width: number;
  height: number;
  strokeColor: string;
  strokeWidth: number;
  fillColor?: string;
  dashed?: boolean;
}

export interface ArrowElement extends BaseElement {
  type: 'arrow';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx: number; // control point for quadratic curve (midpoint = straight)
  cy: number;
  curved: boolean;
  strokeColor: string;
  strokeWidth: number;
}

export interface ArrayGridElement extends BaseElement {
  type: 'array';
  x: number;
  y: number;
  rows: number;
  cols: number;
  cellWidth: number;
  cellHeight: number;
  values: string[]; // row-major values, length = rows * cols
  showIndices: boolean;
  strokeColor: string;
  textColor: string;
  indexColor: string;
  label?: string; // e.g., "dp" or "f"
}

export interface TextSpan {
  text: string;
  color: string;
  bold?: boolean;
  italic?: boolean;
  mono?: boolean;
}

export interface TextLine {
  spans: TextSpan[];
  bullet?: boolean;
  indent?: number;
}

export interface TextElement extends BaseElement {
  type: 'text';
  x: number;
  y: number;
  width: number;
  fontSize: number;
  lineHeight: number;
  fontFamily: 'display' | 'sans' | 'mono';
  lines: TextLine[];
}

export interface ImageElement extends BaseElement {
  type: 'image';
  assetId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  invert?: boolean;
}

export type CanvasElement =
  | StrokeElement
  | ShapeElement
  | ArrowElement
  | ArrayGridElement
  | TextElement
  | ImageElement;

export interface EmbeddedAsset {
  id: string;
  mimeType: string;
  dataUrl: string;
  width: number;
  height: number;
  name?: string;
}

export interface Slide {
  id: string;
  title: string;
  backgroundAssetId?: string;
  invertBackground?: boolean;
  elements: CanvasElement[];
}

export interface BrandConfig {
  name: string;
  accentWordCount: number; // e.g., 1 => "Hustle" in gold, "Craft" in chalk white
  visible: boolean;
  position: 'top-left' | 'top-right' | 'bottom-left';
  accentColor: string;
  showSlideNumber: boolean;
  logoAssetId?: string;
}

export interface DryPenDocument {
  version: 1;
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  theme: BoardTheme;
  brand: BrandConfig;
  slides: Slide[];
  assets: Record<string, EmbeddedAsset>;
}

export function createId(prefix = 'el'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createBlankSlide(title = 'Untitled Slide'): Slide {
  return {
    id: createId('slide'),
    title,
    elements: [],
  };
}

export function createStarterDocument(): DryPenDocument {
  const now = new Date().toISOString();

  const slide1: Slide = {
    id: createId('slide'),
    title: 'Dynamic Programming — Intro',
    elements: [
      {
        id: createId('txt'),
        type: 'text',
        layer: 'base',
        x: 112,
        y: 126,
        width: 1120,
        fontSize: 64,
        lineHeight: 1.2,
        fontFamily: 'display',
        lines: [
          {
            spans: [
              { text: 'Dynamic ', color: '#F5B942', bold: true },
              { text: 'Programming', color: '#F5F7FA', bold: true },
            ],
          },
        ],
      },
      {
        id: createId('txt'),
        type: 'text',
        layer: 'base',
        x: 112,
        y: 232,
        width: 1280,
        fontSize: 36,
        lineHeight: 1.65,
        fontFamily: 'sans',
        lines: [
          {
            spans: [
              { text: 'DP is an optimization technique that solves problems with:', color: '#E2E6EC' },
            ],
          },
          {
            bullet: true,
            indent: 1,
            spans: [{ text: 'overlapping subproblems', color: '#45C4E8' }],
          },
          {
            bullet: true,
            indent: 1,
            spans: [{ text: 'optimal substructure', color: '#45C4E8' }],
          },
          {
            spans: [
              {
                text: 'by storing intermediate results to avoid redundant computations.',
                color: '#E2E6EC',
              },
            ],
          },
        ],
      },
    ],
  };

  const slide2: Slide = {
    id: createId('slide'),
    title: 'Fibonacci Memoization',
    elements: [
      {
        id: createId('txt'),
        type: 'text',
        layer: 'base',
        x: 112,
        y: 126,
        width: 1000,
        fontSize: 64,
        lineHeight: 1.2,
        fontFamily: 'display',
        lines: [
          {
            spans: [
              { text: 'Dynamic ', color: '#F5B942', bold: true },
              { text: 'Programming', color: '#F5F7FA', bold: true },
            ],
          },
        ],
      },
      {
        id: createId('txt'),
        type: 'text',
        layer: 'base',
        x: 112,
        y: 222,
        width: 900,
        fontSize: 36,
        lineHeight: 1.5,
        fontFamily: 'sans',
        lines: [
          {
            spans: [
              { text: 'Fibonacci ', color: '#45C4E8', bold: true },
              { text: 'Problem', color: '#C8CFD8' },
            ],
          },
        ],
      },
      {
        id: createId('txt'),
        type: 'text',
        layer: 'base',
        x: 112,
        y: 298,
        width: 900,
        fontSize: 32,
        lineHeight: 1.4,
        fontFamily: 'mono',
        lines: [
          {
            spans: [{ text: '0  1  1  2  3  5  8  13  21  ....', color: '#D6DCE5', mono: true }],
          },
        ],
      },
      {
        id: createId('arr'),
        type: 'array',
        layer: 'base',
        x: 1030,
        y: 145,
        rows: 1,
        cols: 6,
        cellWidth: 94,
        cellHeight: 82,
        values: ['-1', '-1', '1', '2', '', '-1'],
        showIndices: true,
        strokeColor: '#F5F7FA',
        textColor: '#F5B942',
        indexColor: '#D6DCE5',
        label: 'dp',
      },
    ],
  };

  const slide3: Slide = createBlankSlide('Blank Chalkboard');

  return {
    version: 1,
    id: createId('deck'),
    title: 'Dynamic Programming Lecture',
    createdAt: now,
    updatedAt: now,
    theme: 'chalkboard',
    brand: {
      name: 'Hustle Craft',
      accentWordCount: 1,
      visible: true,
      position: 'top-left',
      accentColor: '#F5B942',
      showSlideNumber: true,
    },
    slides: [slide1, slide2, slide3],
    assets: {},
  };
}
