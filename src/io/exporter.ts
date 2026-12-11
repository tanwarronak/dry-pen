import { PDFDocument } from 'pdf-lib';
import {
  ArrayGridElement,
  ArrowElement,
  CanvasElement,
  DryPenDocument,
  ShapeElement,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  StrokeElement,
  TextElement,
} from '../types/document';
import { buildStrokeSvgPath } from '../engine/ink';
import { preloadAssetImage, renderSlideToContext } from '../engine/renderer';

async function ensureAllAssetsLoaded(doc: DryPenDocument): Promise<void> {
  const assets = Object.values(doc.assets);
  await Promise.allSettled(assets.map((a) => preloadAssetImage(a)));
}

export async function renderSlideToPngBytes(
  doc: DryPenDocument,
  slideIndex: number,
  scale: 1 | 2 = 1
): Promise<Uint8Array> {
  await ensureAllAssetsLoaded(doc);
  const canvas = document.createElement('canvas');
  canvas.width = STAGE_WIDTH * scale;
  canvas.height = STAGE_HEIGHT * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create export canvas context.');

  ctx.save();
  ctx.scale(scale, scale);
  renderSlideToContext(ctx, {
    doc,
    slideIndex,
  });
  ctx.restore();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('PNG export failed'))),
      'image/png'
    );
  });
  const buf = await blob.arrayBuffer();
  return new Uint8Array(buf);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function elementToSvg(el: CanvasElement): string {
  const opacity = el.opacity ?? 1;
  switch (el.type) {
    case 'stroke': {
      const s = el as StrokeElement;
      const d = buildStrokeSvgPath(s);
      if (!d) return '';
      const alpha = s.tool === 'highlighter' ? opacity * 0.34 : s.tool === 'chalk' ? opacity * 0.9 : opacity;
      return `<path d="${d}" fill="${s.color}" fill-opacity="${alpha.toFixed(3)}" />`;
    }
    case 'rect': {
      const r = el as ShapeElement;
      const x = r.width >= 0 ? r.x : r.x + r.width;
      const y = r.height >= 0 ? r.y : r.y + r.height;
      return `<rect x="${x}" y="${y}" width="${Math.abs(r.width)}" height="${Math.abs(
        r.height
      )}" fill="${r.fillColor ?? 'none'}" stroke="${r.strokeColor}" stroke-width="${
        r.strokeWidth
      }" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}" />`;
    }
    case 'ellipse': {
      const e = el as ShapeElement;
      const cx = e.x + e.width / 2;
      const cy = e.y + e.height / 2;
      return `<ellipse cx="${cx}" cy="${cy}" rx="${Math.abs(e.width) / 2}" ry="${
        Math.abs(e.height) / 2
      }" fill="${e.fillColor ?? 'none'}" stroke="${e.strokeColor}" stroke-width="${
        e.strokeWidth
      }" opacity="${opacity}" />`;
    }
    case 'line': {
      const l = el as ShapeElement;
      return `<line x1="${l.x}" y1="${l.y}" x2="${l.x + l.width}" y2="${
        l.y + l.height
      }" stroke="${l.strokeColor}" stroke-width="${l.strokeWidth}" stroke-linecap="round" opacity="${opacity}" />`;
    }
    case 'arrow': {
      const a = el as ArrowElement;
      const path = a.curved
        ? `M ${a.x1} ${a.y1} Q ${a.cx} ${a.cy} ${a.x2} ${a.y2}`
        : `M ${a.x1} ${a.y1} L ${a.x2} ${a.y2}`;
      const tx = a.curved ? a.x2 - a.cx : a.x2 - a.x1;
      const ty = a.curved ? a.y2 - a.cy : a.y2 - a.y1;
      const angle = Math.atan2(ty, tx);
      const headLen = Math.max(18, a.strokeWidth * 4.2);
      const spread = 0.48;
      const hx1 = a.x2 - headLen * Math.cos(angle - spread);
      const hy1 = a.y2 - headLen * Math.sin(angle - spread);
      const hx2 = a.x2 - headLen * Math.cos(angle + spread);
      const hy2 = a.y2 - headLen * Math.sin(angle + spread);
      return `<g fill="none" stroke="${a.strokeColor}" stroke-width="${a.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}">
        <path d="${path}" />
        <path d="M ${hx1.toFixed(1)} ${hy1.toFixed(1)} L ${a.x2.toFixed(1)} ${a.y2.toFixed(1)} L ${hx2.toFixed(1)} ${hy2.toFixed(1)}" />
      </g>`;
    }
    case 'array': {
      const arr = el as ArrayGridElement;
      const totalW = arr.cols * arr.cellWidth;
      const totalH = arr.rows * arr.cellHeight;
      const parts: string[] = [];
      parts.push(
        `<rect x="${arr.x}" y="${arr.y}" width="${totalW}" height="${totalH}" fill="none" stroke="${arr.strokeColor}" stroke-width="3" />`
      );
      for (let c = 1; c < arr.cols; c++) {
        const x = arr.x + c * arr.cellWidth;
        parts.push(
          `<line x1="${x}" y1="${arr.y}" x2="${x}" y2="${arr.y + totalH}" stroke="${arr.strokeColor}" stroke-width="3" />`
        );
      }
      for (let r = 1; r < arr.rows; r++) {
        const y = arr.y + r * arr.cellHeight;
        parts.push(
          `<line x1="${arr.x}" y1="${y}" x2="${arr.x + totalW}" y2="${y}" stroke="${arr.strokeColor}" stroke-width="3" />`
        );
      }
      for (let r = 0; r < arr.rows; r++) {
        for (let c = 0; c < arr.cols; c++) {
          const val = arr.values[r * arr.cols + c] ?? '';
          if (!val) continue;
          const fill = val === '-1' ? arr.strokeColor : arr.textColor;
          parts.push(
            `<text x="${arr.x + c * arr.cellWidth + arr.cellWidth / 2}" y="${
              arr.y + r * arr.cellHeight + arr.cellHeight / 2 + 10
            }" fill="${fill}" font-family="JetBrains Mono, monospace" font-size="32" font-weight="600" text-anchor="middle">${escapeXml(
              val
            )}</text>`
          );
        }
      }
      if (arr.showIndices) {
        for (let c = 0; c < arr.cols; c++) {
          parts.push(
            `<text x="${arr.x + c * arr.cellWidth + arr.cellWidth / 2}" y="${
              arr.y + totalH + 34
            }" fill="${arr.indexColor}" font-family="JetBrains Mono, monospace" font-size="24" text-anchor="middle">${c}</text>`
          );
        }
      }
      if (arr.label) {
        parts.push(
          `<text x="${arr.x + totalW + 24}" y="${
            arr.y + totalH / 2 + 10
          }" fill="${arr.strokeColor}" font-family="Plus Jakarta Sans, sans-serif" font-size="36" font-style="italic" font-weight="600">${escapeXml(
            arr.label
          )}</text>`
        );
      }
      return `<g opacity="${opacity}">${parts.join('')}</g>`;
    }
    case 'text': {
      const t = el as TextElement;
      const fontFamily =
        t.fontFamily === 'mono'
          ? 'JetBrains Mono, monospace'
          : t.fontFamily === 'display'
          ? 'Plus Jakarta Sans, Inter, sans-serif'
          : 'Inter, sans-serif';
      const lineStep = t.fontSize * t.lineHeight;
      const items: string[] = [];
      t.lines.forEach((line, idx) => {
        const y = t.y + idx * lineStep + t.fontSize * 0.9;
        let x = t.x + (line.indent ?? 0) * 42;
        if (line.bullet) {
          const bulletFill = line.spans[0]?.color ?? '#F5F7FA';
          items.push(
            `<circle cx="${x + 8}" cy="${y - t.fontSize * 0.34}" r="${Math.max(
              4,
              t.fontSize * 0.13
            )}" fill="${bulletFill}" />`
          );
          x += 28;
        }
        const tspans = line.spans
          .map(
            (sp) =>
              `<tspan fill="${sp.color}" font-weight="${sp.bold ? '700' : '400'}" font-style="${
                sp.italic ? 'italic' : 'normal'
              }">${escapeXml(sp.text)}</tspan>`
          )
          .join('');
        items.push(
          `<text x="${x}" y="${y}" font-family="${fontFamily}" font-size="${t.fontSize}">${tspans}</text>`
        );
      });
      return `<g opacity="${opacity}">${items.join('')}</g>`;
    }
    case 'image':
      return '';
  }
}

export function renderSlideToSvgString(doc: DryPenDocument, slideIndex: number): string {
  const slide = doc.slides[slideIndex];
  if (!slide) return '';
  const isLight = doc.theme === 'whiteboard';
  const bg = isLight ? '#F8F9FB' : '#1B1D21';
  const primaryText = isLight ? '#181A1F' : '#F5F7FA';

  const brandWords = doc.brand.name.trim().split(/\s+/).filter(Boolean);
  const p1 = brandWords.slice(0, doc.brand.accentWordCount).join(' ');
  const p2 = brandWords.slice(doc.brand.accentWordCount).join(' ');

  const brandSvg = doc.brand.visible
    ? `<g transform="translate(48, 48)">
        <rect x="-14" y="-19" width="${Math.max(190, doc.brand.name.length * 16 + 64)}" height="38" rx="10" fill="${
          isLight ? 'rgba(255,255,255,0.85)' : 'rgba(18,20,24,0.65)'
        }" stroke="${isLight ? 'rgba(20,24,32,0.14)' : 'rgba(255,255,255,0.12)'}" />
        <rect x="0" y="-12" width="24" height="24" rx="6" fill="${doc.brand.accentColor}" />
        <text x="36" y="8" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="24" font-weight="800">
          <tspan fill="${doc.brand.accentColor}">${escapeXml(p1 + (p2 ? ' ' : ''))}</tspan>
          <tspan fill="${primaryText}">${escapeXml(p2)}</tspan>
        </text>
      </g>`
    : '';

  const baseEls = slide.elements.filter((e) => e.layer === 'base');
  const inkEls = slide.elements.filter((e) => e.layer === 'ink');

  const body = [...baseEls, ...inkEls].map(elementToSvg).join('\n  ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}" width="${STAGE_WIDTH}" height="${STAGE_HEIGHT}">
  <rect width="100%" height="100%" fill="${bg}" />
  ${body}
  ${brandSvg}
</svg>`;
}

export async function renderDeckToPdfBytes(
  doc: DryPenDocument,
  scale: 1 | 2 = 1
): Promise<Uint8Array> {
  await ensureAllAssetsLoaded(doc);
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(doc.title);
  pdfDoc.setAuthor(doc.brand.name);
  pdfDoc.setCreator('Dry-Pen (Hustle Craft)');

  // 16:9 widescreen slide page dimensions in PDF points (960 x 540 pt)
  const pageW = 960;
  const pageH = 540;

  for (let i = 0; i < doc.slides.length; i++) {
    const pngBytes = await renderSlideToPngBytes(doc, i, scale);
    const pngImage = await pdfDoc.embedPng(pngBytes);
    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(pngImage, { x: 0, y: 0, width: pageW, height: pageH });
  }

  return pdfDoc.save();
}
