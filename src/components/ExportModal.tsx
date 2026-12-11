import React, { useState } from 'react';
import { Download, FileCode2, FileText, Image as ImageIcon, Loader2, X } from 'lucide-react';
import { useDeckStore } from '../store/useDeckStore';
import {
  renderDeckToPdfBytes,
  renderSlideToPngBytes,
  renderSlideToSvgString,
} from '../io/exporter';
import { saveExportedBytes } from '../io/fileService';

export const ExportModal: React.FC = () => {
  const show = useDeckStore((s) => s.showExportModal);
  const setShow = useDeckStore((s) => s.setShowExportModal);
  const doc = useDeckStore((s) => s.doc);
  const activeSlideIndex = useDeckStore((s) => s.activeSlideIndex);
  const showToast = useDeckStore((s) => s.showToast);

  const [scale, setScale] = useState<1 | 2>(1);
  const [busy, setBusy] = useState<string | null>(null);

  if (!show) return null;

  const baseName =
    doc.title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'hustle-craft-slides';

  const handlePng = async () => {
    setBusy('png');
    try {
      const bytes = await renderSlideToPngBytes(doc, activeSlideIndex, scale);
      const ok = await saveExportedBytes(
        bytes,
        `${baseName}-slide-${activeSlideIndex + 1}.png`,
        'image/png',
        'PNG Image',
        'png'
      );
      if (ok) {
        showToast(`Exported Slide ${activeSlideIndex + 1} as ${scale === 2 ? '4K' : '1080p'} PNG`);
        setShow(false);
      }
    } catch (err) {
      showToast(`PNG export failed: ${(err as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  const handleSvg = async () => {
    setBusy('svg');
    try {
      const svg = renderSlideToSvgString(doc, activeSlideIndex);
      const bytes = new TextEncoder().encode(svg);
      const ok = await saveExportedBytes(
        bytes,
        `${baseName}-slide-${activeSlideIndex + 1}.svg`,
        'image/svg+xml',
        'SVG Vector',
        'svg'
      );
      if (ok) {
        showToast(`Exported Slide ${activeSlideIndex + 1} as SVG`);
        setShow(false);
      }
    } catch (err) {
      showToast(`SVG export failed: ${(err as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  const handlePdf = async () => {
    setBusy('pdf');
    try {
      const bytes = await renderDeckToPdfBytes(doc, scale);
      const ok = await saveExportedBytes(
        bytes,
        `${baseName}-deck.pdf`,
        'application/pdf',
        'PDF Document',
        'pdf'
      );
      if (ok) {
        showToast(`Exported ${doc.slides.length}-slide deck as PDF`);
        setShow(false);
      }
    } catch (err) {
      showToast(`PDF export failed: ${(err as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) setShow(false);
      }}
    >
      <div className="studio-glass rounded-2xl w-full max-w-md p-6 text-zinc-100 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Download className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold">Export Slides</h2>
          </div>
          <button
            type="button"
            disabled={!!busy}
            onClick={() => setShow(false)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-400">
          Exports include your chalkboard texture, slide annotations, and{' '}
          <span className="text-amber-300 font-semibold">{doc.brand.name}</span> brand lockup.
        </p>

        {/* Resolution Selector */}
        <div className="flex items-center justify-between bg-white/5 rounded-xl px-3 py-2 text-xs">
          <span className="text-zinc-300 font-medium">Raster Resolution</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setScale(1)}
              className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                scale === 1 ? 'bg-amber-400 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
              }`}
            >
              1080p (1x)
            </button>
            <button
              type="button"
              onClick={() => setScale(2)}
              className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                scale === 2 ? 'bg-amber-400 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
              }`}
            >
              4K UHD (2x)
            </button>
          </div>
        </div>

        {/* Export Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={!!busy}
            onClick={handlePdf}
            className="w-full p-3.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 flex items-center justify-between transition cursor-pointer disabled:opacity-50"
          >
            <div className="flex items-center gap-3 text-left">
              <FileText className="w-5 h-5 text-amber-300 shrink-0" />
              <div>
                <div className="text-sm font-semibold text-white">
                  Full Deck PDF ({doc.slides.length} slides)
                </div>
                <div className="text-[11px] text-zinc-400">
                  16:9 widescreen PDF lecture notes ready to share with students
                </div>
              </div>
            </div>
            {busy === 'pdf' && <Loader2 className="w-4 h-4 animate-spin text-amber-300" />}
          </button>

          <button
            type="button"
            disabled={!!busy}
            onClick={handlePng}
            className="w-full p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-between transition cursor-pointer disabled:opacity-50"
          >
            <div className="flex items-center gap-3 text-left">
              <ImageIcon className="w-5 h-5 text-cyan-300 shrink-0" />
              <div>
                <div className="text-sm font-semibold text-white">
                  Current Slide PNG (Slide {activeSlideIndex + 1})
                </div>
                <div className="text-[11px] text-zinc-400">
                  Crisp {scale === 2 ? '3840×2160' : '1920×1080'} raster snapshot for thumbnails or posts
                </div>
              </div>
            </div>
            {busy === 'png' && <Loader2 className="w-4 h-4 animate-spin text-cyan-300" />}
          </button>

          <button
            type="button"
            disabled={!!busy}
            onClick={handleSvg}
            className="w-full p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-between transition cursor-pointer disabled:opacity-50"
          >
            <div className="flex items-center gap-3 text-left">
              <FileCode2 className="w-5 h-5 text-emerald-300 shrink-0" />
              <div>
                <div className="text-sm font-semibold text-white">
                  Current Slide SVG Vector
                </div>
                <div className="text-[11px] text-zinc-400">
                  Editable scalable vector strokes, shapes, arrays &amp; typography
                </div>
              </div>
            </div>
            {busy === 'svg' && <Loader2 className="w-4 h-4 animate-spin text-emerald-300" />}
          </button>
        </div>
      </div>
    </div>
  );
};
