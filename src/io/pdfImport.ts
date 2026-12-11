import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { createId, EmbeddedAsset, Slide, STAGE_HEIGHT, STAGE_WIDTH } from '../types/document';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfImportResult {
  slides: Slide[];
  assets: Record<string, EmbeddedAsset>;
}

/**
 * Renders every page of an uploaded PDF into high-DPI images and converts them
 * into annotatable slides ready for chalkboard teaching.
 */
export async function importPdfToSlides(
  file: File,
  invertForChalkboard = false,
  maxPages = 40
): Promise<PdfImportResult> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pageCount = Math.min(pdf.numPages, maxPages);
  const slides: Slide[] = [];
  const assets: Record<string, EmbeddedAsset> = {};
  const baseTitle = file.name.replace(/\.pdf$/i, '');

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const unscaled = page.getViewport({ scale: 1 });
    const scale = Math.min(STAGE_WIDTH / unscaled.width, STAGE_HEIGHT / unscaled.height, 2.2);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    const dataUrl = canvas.toDataURL('image/png');
    const assetId = createId('pdfpg');
    assets[assetId] = {
      id: assetId,
      mimeType: 'image/png',
      dataUrl,
      width: canvas.width,
      height: canvas.height,
      name: `${baseTitle}-p${pageNum}.png`,
    };

    slides.push({
      id: createId('slide'),
      title: `${baseTitle} · p${pageNum}`,
      backgroundAssetId: assetId,
      invertBackground: invertForChalkboard,
      elements: [],
    });
  }

  return { slides, assets };
}
