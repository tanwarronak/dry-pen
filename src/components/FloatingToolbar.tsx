import React from 'react';
import {
  ArrowUpRight,
  Circle,
  Eraser,
  Grid3x3,
  Hand,
  Highlighter,
  Maximize2,
  Minus,
  MousePointer2,
  PenTool,
  Redo2,
  Square,
  Trash2,
  Type,
  Undo2,
  Wand2,
} from 'lucide-react';
import { CHALK_PALETTE, ToolType } from '../types/document';
import { useDeckStore } from '../store/useDeckStore';

interface ToolButtonDef {
  id: ToolType;
  label: string;
  shortcut: string;
  icon: React.ReactNode;
}

const TOOLS: ToolButtonDef[] = [
  { id: 'select', label: 'Select / Move', shortcut: 'V', icon: <MousePointer2 className="w-4 h-4" /> },
  { id: 'pen', label: 'Dry-Pen Ink', shortcut: 'P', icon: <PenTool className="w-4 h-4" /> },
  {
    id: 'chalk',
    label: 'Soft Chalk',
    shortcut: 'C',
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <circle cx="8" cy="8" r="4.2" />
      </svg>
    ),
  },
  { id: 'highlighter', label: 'Highlighter', shortcut: 'H', icon: <Highlighter className="w-4 h-4" /> },
  { id: 'eraser', label: 'Stroke Eraser', shortcut: 'E', icon: <Eraser className="w-4 h-4" /> },
  { id: 'laser', label: 'Laser Pointer', shortcut: 'L', icon: <Wand2 className="w-4 h-4" /> },
  { id: 'curved-arrow', label: 'Curved Arrow', shortcut: 'A', icon: <ArrowUpRight className="w-4 h-4" /> },
  { id: 'arrow', label: 'Straight Arrow', shortcut: 'S', icon: <ArrowUpRight className="w-4 h-4 rotate-45" /> },
  { id: 'rect', label: 'Rectangle', shortcut: 'R', icon: <Square className="w-4 h-4" /> },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: <Circle className="w-4 h-4" /> },
  { id: 'line', label: 'Line', shortcut: 'N', icon: <Minus className="w-4 h-4 -rotate-45" /> },
  { id: 'array', label: 'Array / DP Box', shortcut: 'G', icon: <Grid3x3 className="w-4 h-4" /> },
  { id: 'text', label: 'Slide Text', shortcut: 'T', icon: <Type className="w-4 h-4" /> },
  { id: 'hand', label: 'Pan Stage', shortcut: 'Space', icon: <Hand className="w-4 h-4" /> },
];

export const FloatingToolbar: React.FC = () => {
  const tool = useDeckStore((s) => s.tool);
  const color = useDeckStore((s) => s.color);
  const strokeSize = useDeckStore((s) => s.strokeSize);
  const theme = useDeckStore((s) => s.doc.theme);
  const zenMode = useDeckStore((s) => s.zenMode);
  const setTool = useDeckStore((s) => s.setTool);
  const selectColorIndex = useDeckStore((s) => s.selectColorIndex);
  const setStrokeSize = useDeckStore((s) => s.setStrokeSize);
  const undo = useDeckStore((s) => s.undo);
  const redo = useDeckStore((s) => s.redo);
  const clearInkLayer = useDeckStore((s) => s.clearInkLayer);
  const toggleZenMode = useDeckStore((s) => s.toggleZenMode);
  const showToast = useDeckStore((s) => s.showToast);

  if (zenMode) {
    return (
      <button
        type="button"
        onClick={() => toggleZenMode(false)}
        className="fixed bottom-4 right-4 z-30 opacity-20 hover:opacity-100 transition studio-glass rounded-full px-3 py-1.5 text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer"
        title="Exit Zen Recording Mode (Tab)"
      >
        <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
        Exit Zen (Tab)
      </button>
    );
  }

  const isLight = theme === 'whiteboard';

  return (
    <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 studio-glass rounded-2xl px-3 py-2 max-w-[calc(100%-24px)] overflow-x-auto">
      {/* Drawing & Teaching Tools */}
      <div className="flex items-center gap-0.5 pr-2.5 border-r border-white/10">
        {TOOLS.map((t) => {
          const active = tool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id)}
              title={`${t.label} (${t.shortcut})`}
              className={`relative p-2 rounded-xl transition cursor-pointer ${
                active
                  ? t.id === 'laser'
                    ? 'bg-red-500/25 text-red-300 ring-1 ring-red-400/50'
                    : 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/45'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/8'
              }`}
            >
              {t.icon}
            </button>
          );
        })}
      </div>

      {/* Signature 1-5 Chalk Color Swatches */}
      <div className="flex items-center gap-1.5 pr-2.5 border-r border-white/10">
        {CHALK_PALETTE.map((swatch, idx) => {
          const hex = isLight ? swatch.lightThemeHex : swatch.hex;
          const active = color.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={swatch.id}
              type="button"
              onClick={() => selectColorIndex(idx)}
              title={`${swatch.name} (${swatch.hotkey})`}
              className={`relative w-6 h-6 rounded-full transition cursor-pointer flex items-center justify-center ${
                active
                  ? 'scale-115 ring-2 ring-white ring-offset-2 ring-offset-[#14171d]'
                  : 'hover:scale-110 opacity-85 hover:opacity-100'
              }`}
              style={{ backgroundColor: hex }}
            >
              <span className="sr-only">{swatch.name}</span>
            </button>
          );
        })}
      </div>

      {/* Stroke Width Presets */}
      <div className="flex items-center gap-1 pr-2.5 border-r border-white/10" title="Stroke Thickness ([ / ])">
        {[3, 5, 9, 14].map((sz) => (
          <button
            key={sz}
            type="button"
            onClick={() => setStrokeSize(sz)}
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition cursor-pointer ${
              strokeSize === sz ? 'bg-white/15' : 'hover:bg-white/8'
            }`}
          >
            <span
              className="rounded-full"
              style={{
                width: Math.min(16, sz + 3),
                height: Math.min(16, sz + 3),
                backgroundColor: color,
              }}
            />
          </button>
        ))}
      </div>

      {/* Undo / Redo / Clear Ink */}
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => undo()}
          title="Undo (Ctrl+Z)"
          className="p-2 rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/8 cursor-pointer"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => redo()}
          title="Redo (Ctrl+Y)"
          className="p-2 rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/8 cursor-pointer"
        >
          <Redo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            clearInkLayer();
            showToast('Cleared handwritten ink (kept base slide text)');
          }}
          title="Clear Ink Only — keeps slide titles & PDFs (Ctrl+Shift+Backspace)"
          className="p-2 rounded-xl text-zinc-400 hover:text-red-300 hover:bg-red-500/12 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
