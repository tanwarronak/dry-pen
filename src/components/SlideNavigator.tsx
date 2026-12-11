import React, { useEffect, useRef } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Contrast,
  Copy,
  FilePlus2,
  FileUp,
  Trash2,
} from 'lucide-react';
import { useDeckStore } from '../store/useDeckStore';
import { DryPenDocument, STAGE_HEIGHT, STAGE_WIDTH } from '../types/document';
import { renderSlideToContext } from '../engine/renderer';

const SlideThumbnailCanvas: React.FC<{
  doc: DryPenDocument;
  slideIndex: number;
}> = ({ doc, slideIndex }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 224;
    const h = 126;
    canvas.width = w;
    canvas.height = h;

    ctx.save();
    ctx.scale(w / STAGE_WIDTH, h / STAGE_HEIGHT);
    renderSlideToContext(ctx, {
      doc,
      slideIndex,
    });
    ctx.restore();
  }, [doc, slideIndex]);

  return <canvas ref={ref} className="w-full aspect-video rounded-md block bg-[#16181c]" />;
};

interface SlideNavigatorProps {
  onTriggerPdfImport: () => void;
}

export const SlideNavigator: React.FC<SlideNavigatorProps> = ({ onTriggerPdfImport }) => {
  const doc = useDeckStore((s) => s.doc);
  const activeSlideIndex = useDeckStore((s) => s.activeSlideIndex);
  const showSlidePanel = useDeckStore((s) => s.showSlidePanel);
  const zenMode = useDeckStore((s) => s.zenMode);
  const setActiveSlide = useDeckStore((s) => s.setActiveSlide);
  const addSlide = useDeckStore((s) => s.addSlide);
  const duplicateSlide = useDeckStore((s) => s.duplicateSlide);
  const deleteSlide = useDeckStore((s) => s.deleteSlide);
  const moveSlide = useDeckStore((s) => s.moveSlide);
  const toggleSlideInvertBg = useDeckStore((s) => s.toggleSlideInvertBg);

  if (zenMode || !showSlidePanel) return null;

  return (
    <aside className="w-56 shrink-0 h-full bg-[#111318] border-r border-white/8 flex flex-col z-20">
      <div className="px-3 py-2.5 border-b border-white/8 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Slides ({doc.slides.length})
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onTriggerPdfImport}
            title="Import PDF as Slides"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-cyan-300 hover:bg-white/8 cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => addSlide()}
            title="New Blank Chalkboard Slide"
            className="p-1.5 rounded-lg bg-amber-400/15 text-amber-300 hover:bg-amber-400/25 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
        {doc.slides.map((slide, idx) => {
          const active = idx === activeSlideIndex;
          return (
            <div
              key={slide.id}
              onClick={() => setActiveSlide(idx)}
              className={`group rounded-xl p-1.5 transition cursor-pointer border ${
                active
                  ? 'bg-amber-400/10 border-amber-400/60 shadow-lg'
                  : 'bg-white/[0.02] border-white/6 hover:border-white/20'
              }`}
            >
              <div className="relative">
                <SlideThumbnailCanvas doc={doc} slideIndex={idx} />
                <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-mono text-zinc-200">
                  {String(idx + 1).padStart(2, '0')}
                </span>
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                <span className="text-[11px] text-zinc-300 truncate">{slide.title}</span>
                <div
                  className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition"
                  onClick={(e) => e.stopPropagation()}
                >
                  {slide.backgroundAssetId && (
                    <button
                      type="button"
                      onClick={() => toggleSlideInvertBg(idx)}
                      title="Invert PDF page for dark chalkboard"
                      className={`p-1 rounded hover:bg-white/10 cursor-pointer ${
                        slide.invertBackground ? 'text-cyan-300' : 'text-zinc-400'
                      }`}
                    >
                      <Contrast className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveSlide(idx, idx - 1)}
                    title="Move Up"
                    className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === doc.slides.length - 1}
                    onClick={() => moveSlide(idx, idx + 1)}
                    title="Move Down"
                    className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateSlide(idx)}
                    title="Duplicate Slide"
                    className="p-1 rounded text-zinc-400 hover:text-amber-300 hover:bg-white/10 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSlide(idx)}
                    title="Delete Slide"
                    className="p-1 rounded text-zinc-400 hover:text-red-400 hover:bg-white/10 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-2.5 border-t border-white/8">
        <button
          type="button"
          onClick={() => addSlide()}
          className="w-full py-2 rounded-xl border border-dashed border-white/15 hover:border-amber-400/50 text-xs text-zinc-300 hover:text-amber-300 transition flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          Add Slide
        </button>
      </div>
    </aside>
  );
};
