import {
  ArrayGridElement,
  ArrowElement,
  BoardTheme,
  BrandConfig,
  CanvasElement,
  DryPenDocument,
  EmbeddedAsset,
  ImageElement,
  ShapeElement,
  Slide,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  StrokeElement,
  TextElement,
} from '../types/document';
import { getElementBounds } from './geometry';
import { buildStrokeSvgPath } from './ink';

// Cached procedural chalkboard texture canvas (generated once, reused at 60-120fps)
let chalkboardCache: HTMLCanvasElement | null = null;
const imageCache = new Map<string, HTMLImageElement>();

export function getLoadedImage(asset: EmbeddedAsset): HTMLImageElement | null {
  const existing = imageCache.get(asset.id);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  const img = new Image();
  img.src = asset.dataUrl;
  imageCache.set(asset.id, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadAssetImage(asset: EmbeddedAsset): Promise<HTMLImageElement> {
  const existing = imageCache.get(asset.id);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve, reject) => {
    const img = existing ?? new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    if (!img.src) img.src = asset.dataUrl;
    imageCache.set(asset.id, img);
  });
}

/**
 * Deterministic PRNG so the chalkboard texture looks natural and consistent across frames/exports.
 */
function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getChalkboardCanvas(): HTMLCanvasElement {
  if (chalkboardCache) return chalkboardCache;

  const canvas = document.createElement('canvas');
  canvas.width = STAGE_WIDTH;
  canvas.height = STAGE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Base deep matte charcoal slate gradient
  const baseGrad = ctx.createRadialGradient(
    STAGE_WIDTH * 0.48,
    STAGE_HEIGHT * 0.42,
    120,
    STAGE_WIDTH * 0.5,
    STAGE_HEIGHT * 0.5,
    STAGE_WIDTH * 0.72
  );
  baseGrad.addColorStop(0, '#25282D');
  baseGrad.addColorStop(0.55, '#1B1D21');
  baseGrad.addColorStop(1, '#121417');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

  const rand = mulberry32(42197);

  // Soft cloudy chalk-eraser smudges across the slate (matches realistic blackboard feel)
  for (let i = 0; i < 28; i++) {
    const cx = rand() * STAGE_WIDTH;
    const cy = rand() * STAGE_HEIGHT;
    const rx = 180 + rand() * 440;
    const alpha = 0.012 + rand() * 0.022;
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, rx);
    g.addColorStop(0, `rgba(220, 228, 240, ${alpha.toFixed(4)})`);
    g.addColorStop(1, 'rgba(220, 228, 240, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rx, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle diagonal wipe streaks (signature organic chalkboard texture)
  ctx.save();
  ctx.filter = 'blur(18px)';
  for (let i = 0; i < 16; i++) {
    const x1 = rand() * STAGE_WIDTH;
    const y1 = rand() * STAGE_HEIGHT;
    const len = 340 + rand() * 720;
    const angle = -0.55 + (rand() - 0.5) * 0.45;
    ctx.strokeStyle = `rgba(215, 224, 236, ${(0.008 + rand() * 0.012).toFixed(4)})`;
    ctx.lineWidth = 48 + rand() * 80;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + Math.cos(angle) * len, y1 + Math.sin(angle) * len);
    ctx.stroke();
  }
  ctx.restore();

  // Fine chalk dust speckles
  for (let i = 0; i < 6500; i++) {
    const x = rand() * STAGE_WIDTH;
    const y = rand() * STAGE_HEIGHT;
    const r = rand() < 0.85 ? 0.8 : 1.4;
    const bright = rand() > 0.45;
    ctx.fillStyle = bright
      ? `rgba(235, 240, 248, ${(0.018 + rand() * 0.045).toFixed(3)})`
      : `rgba(8, 10, 12, ${(0.04 + rand() * 0.06).toFixed(3)})`;
    ctx.fillRect(x, y, r, r);
  }

  // Subtle vignette along edges for studio polish
  const vig = ctx.createRadialGradient(
    STAGE_WIDTH / 2,
    STAGE_HEIGHT / 2,
    STAGE_WIDTH * 0.34,
    STAGE_WIDTH / 2,
    STAGE_HEIGHT / 2,
    STAGE_WIDTH * 0.68
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

  chalkboardCache = canvas;
  return canvas;
}

export function drawBoardBackground(ctx: CanvasRenderingContext2D, theme: BoardTheme): void {
  if (theme === 'chalkboard') {
    const tex = getChalkboardCanvas();
    ctx.drawImage(tex, 0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    return;
  }

  if (theme === 'obsidian') {
    ctx.fillStyle = '#13161B';
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    return;
  }

  if (theme === 'dot-dark') {
    ctx.fillStyle = '#14171D';
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    ctx.fillStyle = 'rgba(180, 195, 218, 0.16)';
    const step = 40;
    for (let y = step; y < STAGE_HEIGHT; y += step) {
      for (let x = step; x < STAGE_WIDTH; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  // Crisp studio whiteboard
  ctx.fillStyle = '#F8F9FB';
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  ctx.fillStyle = 'rgba(20, 30, 50, 0.07)';
  const step = 44;
  for (let y = step; y < STAGE_HEIGHT; y += step) {
    for (let x = step; x < STAGE_WIDTH; x += step) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

export function drawBrandHeader(
  ctx: CanvasRenderingContext2D,
  brand: BrandConfig,
  theme: BoardTheme,
  slideIndex: number,
  totalSlides: number,
  assets: Record<string, EmbeddedAsset>
): void {
  if (!brand.visible) return;

  const isLight = theme === 'whiteboard';
  const primaryText = isLight ? '#181A1F' : '#F5F7FA';
  const accent = isLight && brand.accentColor === '#F5B942' ? '#D97706' : brand.accentColor;

  ctx.save();

  // Optional custom logo image or built-in minimal Hustle Craft nib mark
  const padX = 48;
  const padY = 34;

  const words = brand.name.trim().split(/\s+/).filter(Boolean);
  const accentCount = Math.max(0, Math.min(words.length, brand.accentWordCount));
  const part1 = words.slice(0, accentCount).join(' ');
  const part2 = words.slice(accentCount).join(' ');

  ctx.font = '800 24px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
  ctx.textBaseline = 'middle';

  const iconSize = 26;
  const iconGap = 12;
  const part1Width = part1 ? ctx.measureText(part1 + (part2 ? ' ' : '')).width : 0;
  const part2Width = part2 ? ctx.measureText(part2).width : 0;
  const totalWidth = iconSize + iconGap + part1Width + part2Width;

  let startX = padX;
  let centerY = padY + 14;
  if (brand.position === 'top-right') {
    startX = STAGE_WIDTH - padX - totalWidth;
  } else if (brand.position === 'bottom-left') {
    centerY = STAGE_HEIGHT - padY - 14;
  }

  // Subtle badge backing pill for crisp legibility over imported PDFs/images
  const pillPadX = 14;
  ctx.fillStyle = isLight ? 'rgba(255,255,255,0.75)' : 'rgba(18, 20, 24, 0.52)';
  ctx.strokeStyle = isLight ? 'rgba(20,24,32,0.12)' : 'rgba(245, 247, 250, 0.11)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(
    startX - pillPadX,
    centerY - 19,
    totalWidth + pillPadX * 2,
    38,
    10
  );
  ctx.fill();
  ctx.stroke();

  // Brand Mark (custom uploaded logo OR sleek built-in geometric pen/spark icon)
  const logoAsset = brand.logoAssetId ? assets[brand.logoAssetId] : undefined;
  const logoImg = logoAsset ? getLoadedImage(logoAsset) : null;
  if (logoImg) {
    ctx.drawImage(logoImg, startX, centerY - iconSize / 2, iconSize, iconSize);
  } else {
    ctx.save();
    ctx.translate(startX + iconSize / 2, centerY);
    // Rounded accent badge
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(-12, -12, 24, 24, 6);
    ctx.fill();
    // Stylized chalk-pen nib / H-spark cutout
    ctx.strokeStyle = isLight ? '#FFFFFF' : '#14161A';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-5, 5);
    ctx.lineTo(4, -5);
    ctx.moveTo(-1, -5);
    ctx.lineTo(5, -5);
    ctx.lineTo(5, 1);
    ctx.stroke();
    ctx.restore();
  }

  let cursorX = startX + iconSize + iconGap;
  if (part1) {
    ctx.fillStyle = accent;
    ctx.fillText(part1 + (part2 ? ' ' : ''), cursorX, centerY + 1);
    cursorX += part1Width;
  }
  if (part2) {
    ctx.fillStyle = primaryText;
    ctx.fillText(part2, cursorX, centerY + 1);
  }

  // Optional slide number at top-right (or top-left if brand is top-right)
  if (brand.showSlideNumber && totalSlides > 1) {
    const label = `${String(slideIndex + 1).padStart(2, '0')} / ${String(totalSlides).padStart(2, '0')}`;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillStyle = isLight ? 'rgba(24,26,31,0.45)' : 'rgba(245,247,250,0.38)';
    ctx.textAlign = brand.position === 'top-right' ? 'left' : 'right';
    ctx.fillText(
      label,
      brand.position === 'top-right' ? padX : STAGE_WIDTH - padX,
      padY + 14
    );
  }

  ctx.restore();
}

function drawStrokeElement(ctx: CanvasRenderingContext2D, el: StrokeElement): void {
  if (el.points.length === 0) return;
  const pathStr = buildStrokeSvgPath(el);
  if (!pathStr) return;

  ctx.save();
  const baseOpacity = el.opacity ?? 1;
  if (el.tool === 'highlighter') {
    ctx.globalAlpha = baseOpacity * 0.34;
  } else if (el.tool === 'chalk') {
    ctx.globalAlpha = baseOpacity * 0.88;
    ctx.shadowColor = el.color;
    ctx.shadowBlur = 1.6;
  } else {
    ctx.globalAlpha = baseOpacity;
  }
  ctx.fillStyle = el.color;
  const path = new Path2D(pathStr);
  ctx.fill(path);
  ctx.restore();
}

function drawShapeElement(ctx: CanvasRenderingContext2D, el: ShapeElement): void {
  ctx.save();
  ctx.globalAlpha = el.opacity ?? 1;
  ctx.strokeStyle = el.strokeColor;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (el.dashed) ctx.setLineDash([12, 8]);

  if (el.type === 'rect') {
    if (el.fillColor) {
      ctx.fillStyle = el.fillColor;
      ctx.fillRect(el.x, el.y, el.width, el.height);
    }
    ctx.strokeRect(el.x, el.y, el.width, el.height);
  } else if (el.type === 'ellipse') {
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const rx = Math.abs(el.width) / 2;
    const ry = Math.abs(el.height) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    if (el.fillColor) {
      ctx.fillStyle = el.fillColor;
      ctx.fill();
    }
    ctx.stroke();
  } else if (el.type === 'line') {
    ctx.beginPath();
    ctx.moveTo(el.x, el.y);
    ctx.lineTo(el.x + el.width, el.y + el.height);
    ctx.stroke();
  }

  ctx.restore();
}

function drawArrowElement(ctx: CanvasRenderingContext2D, el: ArrowElement): void {
  ctx.save();
  ctx.globalAlpha = el.opacity ?? 1;
  ctx.strokeStyle = el.strokeColor;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(el.x1, el.y1);
  if (el.curved) {
    ctx.quadraticCurveTo(el.cx, el.cy, el.x2, el.y2);
  } else {
    ctx.lineTo(el.x2, el.y2);
  }
  ctx.stroke();

  // Compute arrowhead tangent angle at end point
  const tx = el.curved ? el.x2 - el.cx : el.x2 - el.x1;
  const ty = el.curved ? el.y2 - el.cy : el.y2 - el.y1;
  const angle = Math.atan2(ty, tx);
  const headLen = Math.max(18, el.strokeWidth * 4.2);
  const spread = 0.48;

  ctx.beginPath();
  ctx.moveTo(el.x2 - headLen * Math.cos(angle - spread), el.y2 - headLen * Math.sin(angle - spread));
  ctx.lineTo(el.x2, el.y2);
  ctx.lineTo(el.x2 - headLen * Math.cos(angle + spread), el.y2 - headLen * Math.sin(angle + spread));
  ctx.stroke();
  ctx.restore();
}

function drawArrayGridElement(ctx: CanvasRenderingContext2D, el: ArrayGridElement): void {
  ctx.save();
  ctx.globalAlpha = el.opacity ?? 1;
  ctx.strokeStyle = el.strokeColor;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  const totalW = el.cols * el.cellWidth;
  const totalH = el.rows * el.cellHeight;

  // Outer rectangle
  ctx.strokeRect(el.x, el.y, totalW, totalH);

  // Vertical dividers
  for (let c = 1; c < el.cols; c++) {
    const x = el.x + c * el.cellWidth;
    ctx.beginPath();
    ctx.moveTo(x, el.y);
    ctx.lineTo(x, el.y + totalH);
    ctx.stroke();
  }

  // Horizontal dividers
  for (let r = 1; r < el.rows; r++) {
    const y = el.y + r * el.cellHeight;
    ctx.beginPath();
    ctx.moveTo(el.x, y);
    ctx.lineTo(el.x + totalW, y);
    ctx.stroke();
  }

  // Cell values
  ctx.font = '600 32px "JetBrains Mono", "Inter", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let r = 0; r < el.rows; r++) {
    for (let c = 0; c < el.cols; c++) {
      const val = el.values[r * el.cols + c] ?? '';
      if (!val) continue;
      // Highlight positive / non-negative values in textColor, "-1" in softer chalk white
      ctx.fillStyle = val === '-1' ? el.strokeColor : el.textColor;
      ctx.fillText(
        val,
        el.x + c * el.cellWidth + el.cellWidth / 2,
        el.y + r * el.cellHeight + el.cellHeight / 2 + 2
      );
    }
  }

  // Indices underneath (for 1D or columns)
  if (el.showIndices) {
    ctx.font = '500 24px "JetBrains Mono", monospace';
    ctx.fillStyle = el.indexColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let c = 0; c < el.cols; c++) {
      ctx.fillText(
        String(c),
        el.x + c * el.cellWidth + el.cellWidth / 2,
        el.y + totalH + 14
      );
    }
    if (el.rows > 1) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let r = 0; r < el.rows; r++) {
        ctx.fillText(
          String(r),
          el.x - 16,
          el.y + r * el.cellHeight + el.cellHeight / 2
        );
      }
    }
  }

  // Optional variable name label (e.g., "dp" or "f")
  if (el.label) {
    ctx.font = 'italic 600 36px "Plus Jakarta Sans", "Inter", serif';
    ctx.fillStyle = el.strokeColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.label, el.x + totalW + 24, el.y + totalH / 2);
  }

  ctx.restore();
}

function getFontStack(family: TextElement['fontFamily'], mono?: boolean): string {
  if (mono || family === 'mono') return '"JetBrains Mono", monospace';
  if (family === 'display') return '"Plus Jakarta Sans", "Inter", system-ui, sans-serif';
  return '"Inter", system-ui, sans-serif';
}

function drawTextElement(ctx: CanvasRenderingContext2D, el: TextElement): void {
  ctx.save();
  ctx.globalAlpha = el.opacity ?? 1;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  let cursorY = el.y;
  const lineStep = el.fontSize * el.lineHeight;

  for (const line of el.lines) {
    let cursorX = el.x + (line.indent ?? 0) * 42;
    if (line.bullet) {
      const bulletColor = line.spans[0]?.color ?? '#F5F7FA';
      ctx.fillStyle = bulletColor;
      ctx.beginPath();
      ctx.arc(cursorX + 8, cursorY + el.fontSize * 0.56, Math.max(4, el.fontSize * 0.13), 0, Math.PI * 2);
      ctx.fill();
      cursorX += 28;
    }

    for (const span of line.spans) {
      const weight = span.bold ? '700' : '400';
      const style = span.italic ? 'italic' : 'normal';
      const stack = getFontStack(el.fontFamily, span.mono);
      ctx.font = `${style} ${weight} ${el.fontSize}px ${stack}`;
      ctx.fillStyle = span.color;
      ctx.fillText(span.text, cursorX, cursorY);
      cursorX += ctx.measureText(span.text).width;
    }

    cursorY += lineStep;
  }

  ctx.restore();
}

function drawImageElement(
  ctx: CanvasRenderingContext2D,
  el: ImageElement,
  assets: Record<string, EmbeddedAsset>
): void {
  const asset = assets[el.assetId];
  if (!asset) return;
  const img = getLoadedImage(asset);
  if (!img) return;

  ctx.save();
  ctx.globalAlpha = el.opacity ?? 1;
  if (el.invert) {
    ctx.filter = 'invert(0.92) hue-rotate(180deg)';
  }
  ctx.drawImage(img, el.x, el.y, el.width, el.height);
  ctx.restore();
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  el: CanvasElement,
  assets: Record<string, EmbeddedAsset>
): void {
  switch (el.type) {
    case 'stroke':
      drawStrokeElement(ctx, el);
      break;
    case 'rect':
    case 'ellipse':
    case 'line':
      drawShapeElement(ctx, el);
      break;
    case 'arrow':
      drawArrowElement(ctx, el);
      break;
    case 'array':
      drawArrayGridElement(ctx, el);
      break;
    case 'text':
      drawTextElement(ctx, el);
      break;
    case 'image':
      drawImageElement(ctx, el, assets);
      break;
  }
}

export interface RenderSlideOptions {
  doc: DryPenDocument;
  slideIndex: number;
  activeElement?: CanvasElement | null;
  selectedId?: string | null;
  editingTextId?: string | null;
}

/**
 * Renders an entire 1920x1080 slide into a Canvas2D context assumed to already be
 * transformed into stage coordinates (0..1920, 0..1080).
 */
export function renderSlideToContext(
  ctx: CanvasRenderingContext2D,
  opts: RenderSlideOptions
): void {
  const { doc, slideIndex, activeElement, selectedId, editingTextId } = opts;
  const slide: Slide | undefined = doc.slides[slideIndex];
  if (!slide) return;

  // 1. Board Surface
  drawBoardBackground(ctx, doc.theme);

  // 2. Imported PDF / Slide Background Image (if any)
  if (slide.backgroundAssetId) {
    const bgAsset = doc.assets[slide.backgroundAssetId];
    const bgImg = bgAsset ? getLoadedImage(bgAsset) : null;
    if (bgImg) {
      ctx.save();
      if (slide.invertBackground) {
        ctx.filter = 'invert(0.9) hue-rotate(180deg) contrast(1.08)';
      }
      const scale = Math.min(STAGE_WIDTH / bgImg.naturalWidth, STAGE_HEIGHT / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * scale;
      const dh = bgImg.naturalHeight * scale;
      ctx.drawImage(bgImg, (STAGE_WIDTH - dw) / 2, (STAGE_HEIGHT - dh) / 2, dw, dh);
      ctx.restore();
    }
  }

  // 3. Slide Elements (base layer first, then ink layer, with highlighters underneath solid ink)
  const baseEls = slide.elements.filter((e) => e.layer === 'base');
  const inkHighlighters = slide.elements.filter(
    (e) => e.layer === 'ink' && e.type === 'stroke' && e.tool === 'highlighter'
  );
  const inkForeground = slide.elements.filter(
    (e) => e.layer === 'ink' && !(e.type === 'stroke' && e.tool === 'highlighter')
  );

  for (const el of [...baseEls, ...inkHighlighters, ...inkForeground]) {
    if (editingTextId && el.id === editingTextId) continue;
    drawElement(ctx, el, doc.assets);
  }

  // 4. Active drawing preview element
  if (activeElement) {
    drawElement(ctx, activeElement, doc.assets);
  }

  // 5. Hustle Craft Brand Lockup & Slide Counter
  drawBrandHeader(ctx, doc.brand, doc.theme, slideIndex, doc.slides.length, doc.assets);

  // 6. Presenter-only selection box
  if (selectedId) {
    const selected = slide.elements.find((e) => e.id === selectedId);
    if (selected) {
      const b = getElementBounds(selected);
      ctx.save();
      ctx.strokeStyle = '#45C4E8';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(b.x - 8, b.y - 8, b.width + 16, b.height + 16);

      // Corner handles
      ctx.setLineDash([]);
      ctx.fillStyle = '#14171D';
      ctx.strokeStyle = '#45C4E8';
      ctx.lineWidth = 2.4;
      const corners = [
        [b.x - 8, b.y - 8],
        [b.x + b.width + 8, b.y - 8],
        [b.x - 8, b.y + b.height + 8],
        [b.x + b.width + 8, b.y + b.height + 8],
      ];
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
