import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FilePlus,
  FileUp,
  FolderOpen,
  ImagePlus,
  Keyboard,
  Maximize2,
  Palette,
  PanelLeft,
  Save,
  Sparkles,
} from 'lucide-react';
import { BoardTheme } from '../types/document';
import { useDeckStore } from '../store/useDeckStore';

interface TopMenuBarProps {
  onNewDeck: () => void;
  onOpenDeck: () => void;
  onSaveDeck: () => void;
  onImportPdf: () => void;
  onImportImage: () => void;
}

const THEMES: { id: BoardTheme; label: string }[] = [
  { id: 'chalkboard', label: 'Chalkboard' },
  { id: 'obsidian', label: 'Clean Dark' },
  { id: 'dot-dark', label: 'Dot Grid' },
  { id: 'whiteboard', label: 'Whiteboard' },
];

export const TopMenuBar: React.FC<TopMenuBarProps> = ({
  onNewDeck,
  onOpenDeck,
  onSaveDeck,
  onImportPdf,
  onImportImage,
}) => {
  const doc = useDeckStore((s) => s.doc);
  const dirty = useDeckStore((s) => s.dirty);
  const activeSlideIndex = useDeckStore((s) => s.activeSlideIndex);
  const zenMode = useDeckStore((s) => s.zenMode);
  const showSlidePanel = useDeckStore((s) => s.showSlidePanel);

  const setDocTitle = useDeckStore((s) => s.setDocTitle);
  const setTheme = useDeckStore((s) => s.setTheme);
  const toggleSlidePanel = useDeckStore((s) => s.toggleSlidePanel);
  const toggleZenMode = useDeckStore((s) => s.toggleZenMode);
  const setShowShortcutsModal = useDeckStore((s) => s.setShowShortcutsModal);
  const setShowExportModal = useDeckStore((s) => s.setShowExportModal);
  const setShowBrandModal = useDeckStore((s) => s.setShowBrandModal);
  const prevSlide = useDeckStore((s) => s.prevSlide);
  const nextSlide = useDeckStore((s) => s.nextSlide);

  if (zenMode) return null;

  return (
    <header className="h-12 shrink-0 bg-[#111318] border-b border-white/8 px-3 flex items-center justify-between gap-3 z-20">
      {/* Left: Panel Toggle, App Identity & Deck Title */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={toggleSlidePanel}
          title="Toggle Slide Strip"
          className={`p-1.5 rounded-lg transition cursor-pointer ${
            showSlidePanel ? 'bg-white/10 text-white' : 'text-zinc-400 hover:bg-white/8'
          }`}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5 pr-2 border-r border-white/10 shrink-0">
          <div className="w-6 h-6 rounded-md bg-amber-400 text-zinc-950 font-extrabold text-xs flex items-center justify-center shrink-0">
            DP
          </div>
          <span className="text-xs font-bold tracking-tight text-zinc-200 whitespace-nowrap hidden sm:inline">
            Dry-Pen
          </span>
        </div>

        <input
          type="text"
          value={doc.title}
          onChange={(e) => setDocTitle(e.target.value)}
          aria-label="Deck Title"
          className="bg-transparent text-sm font-medium text-zinc-100 px-2 py-1 rounded-md hover:bg-white/5 focus:bg-white/8 focus:outline-none min-w-[90px] max-w-[220px] flex-1 truncate"
        />
        {dirty && (
          <span
            className="w-2 h-2 rounded-full bg-amber-400 shrink-0"
            title="Unsaved changes (auto-saved locally)"
          />
        )}
      </div>

      {/* Center: Slide Navigation & File/Import Controls */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onNewDeck}
          title="New Deck"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/8 cursor-pointer"
        >
          <FilePlus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onOpenDeck}
          title="Open .drypen Deck (Ctrl+O)"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/8 cursor-pointer"
        >
          <FolderOpen className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onSaveDeck}
          title="Save .drypen Deck (Ctrl+S)"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-white/8 cursor-pointer"
        >
          <Save className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-white/10 mx-1" />

        <button
          type="button"
          onClick={onImportPdf}
          title="Import PDF as Slides"
          className="px-2 py-1 rounded-lg text-xs text-zinc-300 hover:text-cyan-300 hover:bg-white/8 flex items-center gap-1 cursor-pointer"
        >
          <FileUp className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">PDF</span>
        </button>
        <button
          type="button"
          onClick={onImportImage}
          title="Insert Image onto Slide"
          className="px-2 py-1 rounded-lg text-xs text-zinc-300 hover:text-cyan-300 hover:bg-white/8 flex items-center gap-1 cursor-pointer"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Image</span>
        </button>

        <div className="h-4 w-px bg-white/10 mx-1" />

        <div className="flex items-center gap-0.5 bg-white/5 rounded-lg px-1 py-0.5">
          <button
            type="button"
            disabled={activeSlideIndex === 0}
            onClick={prevSlide}
            title="Previous Slide (Left Arrow)"
            className="p-1 rounded text-zinc-300 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono text-zinc-300 px-1.5">
            {activeSlideIndex + 1}/{doc.slides.length}
          </span>
          <button
            type="button"
            disabled={activeSlideIndex >= doc.slides.length - 1}
            onClick={nextSlide}
            title="Next Slide (Right Arrow)"
            className="p-1 rounded text-zinc-300 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Right: Theme, Brand, Safe-Zone, Zen Mode, Export */}
      <div className="flex items-center gap-1.5">
        <div className="hidden md:flex items-center gap-1 bg-white/5 rounded-lg px-1.5 py-1">
          <Palette className="w-3.5 h-3.5 text-zinc-400" />
          <select
            value={doc.theme}
            onChange={(e) => setTheme(e.target.value as BoardTheme)}
            aria-label="Board Theme"
            className="bg-transparent text-xs text-zinc-200 focus:outline-none cursor-pointer"
          >
            {THEMES.map((t) => (
              <option key={t.id} value={t.id} className="bg-[#14171d]">
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowBrandModal(true)}
          title="Brand Header Settings"
          className="px-2 py-1.5 rounded-lg text-xs text-amber-300 bg-amber-400/10 hover:bg-amber-400/20 flex items-center gap-1 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{doc.brand.name}</span>
        </button>

        <button
          type="button"
          onClick={() => toggleZenMode(true)}
          title="Zen Recording Mode — Hide UI Chrome (Tab)"
          className="p-1.5 rounded-lg text-zinc-300 hover:text-amber-300 hover:bg-white/8 cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setShowShortcutsModal(true)}
          title="Keyboard Shortcuts (?)"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/8 cursor-pointer"
        >
          <Keyboard className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setShowExportModal(true)}
          className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export
        </button>
      </div>
    </header>
  );
};
