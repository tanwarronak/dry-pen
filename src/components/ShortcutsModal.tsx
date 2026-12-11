import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { useDeckStore } from '../store/useDeckStore';

const GROUPS = [
  {
    title: 'Ink & Teaching Tools',
    items: [
      ['P / C / H', 'Dry-Pen / Soft Chalk / Highlighter'],
      ['E', 'Stroke Eraser (or Stylus Barrel Button)'],
      ['L', 'Fading Laser Pointer'],
      ['A / S', 'Curved Arrow / Straight Arrow'],
      ['R / O / N', 'Rectangle / Ellipse / Straight Line'],
      ['G', 'Insert 1D/2D Array or DP Table'],
      ['T', 'Add / Edit Two-Tone Slide Text'],
      ['V', 'Select & Move Elements'],
    ],
  },
  {
    title: 'Colors & Brush Controls',
    items: [
      ['1', 'Chalk White'],
      ['2', 'Hustle Gold / Amber'],
      ['3', 'Electric Cyan'],
      ['4', 'Warm Coral'],
      ['5', 'Fresh Mint'],
      ['[ / ]', 'Decrease / Increase Stroke Size'],
    ],
  },
  {
    title: 'Presentation & Deck Control',
    items: [
      ['Tab', 'Toggle Zen Recording Mode (Hide UI)'],
      ['← / →', 'Previous / Next Slide'],
      ['Space + Drag', 'Pan Stage · Wheel to Zoom'],
      ['Ctrl + 0', 'Reset Stage to 16:9 Fit'],
      ['Ctrl + Z / Y', 'Undo / Redo'],
      ['Ctrl + Shift + Backspace', 'Clear Ink Only (Keep Base Slide Text)'],
      ['Ctrl + S / O', 'Save / Open .drypen Deck'],
    ],
  },
];

export const ShortcutsModal: React.FC = () => {
  const show = useDeckStore((s) => s.showShortcutsModal);
  const setShow = useDeckStore((s) => s.setShowShortcutsModal);

  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setShow(false);
      }}
    >
      <div className="studio-glass rounded-2xl w-full max-w-2xl p-6 text-zinc-100">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Keyboard className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold">Keyboard Shortcuts</h2>
          </div>
          <button
            type="button"
            onClick={() => setShow(false)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {GROUPS.map((g) => (
            <div key={g.title} className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300/90">
                {g.title}
              </h3>
              <div className="space-y-1.5">
                {g.items.map(([key, desc]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 text-xs py-1 border-b border-white/5"
                  >
                    <span className="text-zinc-300">{desc}</span>
                    <kbd className="px-2 py-0.5 rounded bg-white/10 font-mono text-[11px] text-amber-200 shrink-0">
                      {key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
