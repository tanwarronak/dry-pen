import { create } from 'zustand';
import { current, isDraft, produce } from 'immer';
import {
  BoardTheme,
  BrandConfig,
  CanvasElement,
  CHALK_PALETTE,
  createBlankSlide,
  createId,
  createStarterDocument,
  DryPenDocument,
  ElementLayer,
  EmbeddedAsset,
  Slide,
  ToolType,
} from '../types/document';

interface HistoryBucket {
  past: CanvasElement[][];
  future: CanvasElement[][];
}

const MAX_HISTORY = 80;

export interface DeckState {
  doc: DryPenDocument;
  activeSlideIndex: number;
  currentFilePath: string | null;
  dirty: boolean;
  lastSavedAt: string | null;

  // Tool state
  tool: ToolType;
  color: string;
  strokeSize: number;
  activeLayer: ElementLayer;
  selectedElementId: string | null;
  editingTextId: string | null;

  // UI chrome state
  zenMode: boolean;
  showSlidePanel: boolean;
  showShortcutsModal: boolean;
  showExportModal: boolean;
  showBrandModal: boolean;
  toastMessage: string | null;

  // History per slide id
  history: Record<string, HistoryBucket>;

  // Actions
  setTool: (tool: ToolType) => void;
  setColor: (hex: string) => void;
  selectColorIndex: (idx: number) => void;
  setStrokeSize: (size: number) => void;
  adjustStrokeSize: (delta: number) => void;
  setActiveLayer: (layer: ElementLayer) => void;
  setSelectedElementId: (id: string | null) => void;
  setEditingTextId: (id: string | null) => void;

  // UI toggles
  toggleZenMode: (force?: boolean) => void;
  toggleSlidePanel: () => void;
  setShowShortcutsModal: (v: boolean) => void;
  setShowExportModal: (v: boolean) => void;
  setShowBrandModal: (v: boolean) => void;
  showToast: (msg: string) => void;

  // Document & Brand settings
  setDocTitle: (title: string) => void;
  setTheme: (theme: BoardTheme) => void;
  updateBrand: (patch: Partial<BrandConfig>) => void;

  // Slide management
  setActiveSlide: (index: number) => void;
  nextSlide: () => void;
  prevSlide: () => void;
  addSlide: (afterIndex?: number) => void;
  duplicateSlide: (index: number) => void;
  deleteSlide: (index: number) => void;
  moveSlide: (fromIndex: number, toIndex: number) => void;
  toggleSlideInvertBg: (index: number) => void;
  appendImportedSlides: (slides: Slide[], assets: Record<string, EmbeddedAsset>) => void;

  // Element mutations (history-tracked)
  addElement: (el: CanvasElement) => void;
  updateElement: (id: string, updater: (el: CanvasElement) => CanvasElement, recordHistory?: boolean) => void;
  removeElements: (ids: string[]) => void;
  clearInkLayer: () => void;
  clearAllElements: () => void;
  registerAsset: (asset: EmbeddedAsset) => void;
  pushHistorySnapshot: () => void;
  undo: () => void;
  redo: () => void;

  // Persistence
  loadDocument: (doc: DryPenDocument, filePath?: string | null) => void;
  resetNewDocument: () => void;
  markSaved: (filePath?: string | null) => void;
}

function clonePlain<T>(value: T): T {
  return structuredClone(isDraft(value) ? current(value) : value);
}

function snapshotElements(elements: CanvasElement[]): CanvasElement[] {
  return clonePlain(elements);
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useDeckStore = create<DeckState>((set, get) => ({
  doc: createStarterDocument(),
  activeSlideIndex: 0,
  currentFilePath: null,
  dirty: false,
  lastSavedAt: null,

  tool: 'pen',
  color: CHALK_PALETTE[1].hex, // Hustle Gold default for immediate impact on Slide 1
  strokeSize: 5,
  activeLayer: 'ink',
  selectedElementId: null,
  editingTextId: null,

  zenMode: false,
  showSlidePanel: true,
  showShortcutsModal: false,
  showExportModal: false,
  showBrandModal: false,
  toastMessage: null,

  history: {},

  setTool: (tool) =>
    set({
      tool,
      selectedElementId: tool === 'select' ? get().selectedElementId : null,
      editingTextId: null,
    }),

  setColor: (hex) => set({ color: hex }),

  selectColorIndex: (idx) => {
    const swatch = CHALK_PALETTE[idx];
    if (!swatch) return;
    const isLight = get().doc.theme === 'whiteboard';
    set({ color: isLight ? swatch.lightThemeHex : swatch.hex });
  },

  setStrokeSize: (size) => set({ strokeSize: Math.max(2, Math.min(28, size)) }),

  adjustStrokeSize: (delta) =>
    set((s) => ({ strokeSize: Math.max(2, Math.min(28, s.strokeSize + delta)) })),

  setActiveLayer: (layer) => set({ activeLayer: layer }),
  setSelectedElementId: (id) => set({ selectedElementId: id }),
  setEditingTextId: (id) => set({ editingTextId: id }),

  toggleZenMode: (force) =>
    set((s) => ({
      zenMode: typeof force === 'boolean' ? force : !s.zenMode,
      selectedElementId: null,
      editingTextId: null,
    })),

  toggleSlidePanel: () => set((s) => ({ showSlidePanel: !s.showSlidePanel })),
  setShowShortcutsModal: (v) => set({ showShortcutsModal: v }),
  setShowExportModal: (v) => set({ showExportModal: v }),
  setShowBrandModal: (v) => set({ showBrandModal: v }),

  showToast: (msg) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toastMessage: msg });
    toastTimer = setTimeout(() => {
      set({ toastMessage: null });
    }, 2400);
  },

  setDocTitle: (title) =>
    set(
      produce<DeckState>((draft) => {
        draft.doc.title = title;
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
      })
    ),

  setTheme: (theme) =>
    set(
      produce<DeckState>((draft) => {
        const prevLight = draft.doc.theme === 'whiteboard';
        const nextLight = theme === 'whiteboard';
        draft.doc.theme = theme;
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
        // Automatically adapt active chalk white <-> charcoal black on theme switch
        if (!prevLight && nextLight && draft.color === CHALK_PALETTE[0].hex) {
          draft.color = CHALK_PALETTE[0].lightThemeHex;
        } else if (prevLight && !nextLight && draft.color === CHALK_PALETTE[0].lightThemeHex) {
          draft.color = CHALK_PALETTE[0].hex;
        }
      })
    ),

  updateBrand: (patch) =>
    set(
      produce<DeckState>((draft) => {
        Object.assign(draft.doc.brand, patch);
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
      })
    ),

  setActiveSlide: (index) =>
    set((s) => ({
      activeSlideIndex: Math.max(0, Math.min(s.doc.slides.length - 1, index)),
      selectedElementId: null,
      editingTextId: null,
    })),

  nextSlide: () => {
    const s = get();
    if (s.activeSlideIndex < s.doc.slides.length - 1) {
      set({
        activeSlideIndex: s.activeSlideIndex + 1,
        selectedElementId: null,
        editingTextId: null,
      });
    }
  },

  prevSlide: () => {
    const s = get();
    if (s.activeSlideIndex > 0) {
      set({
        activeSlideIndex: s.activeSlideIndex - 1,
        selectedElementId: null,
        editingTextId: null,
      });
    }
  },

  addSlide: (afterIndex) =>
    set(
      produce<DeckState>((draft) => {
        const idx = typeof afterIndex === 'number' ? afterIndex : draft.activeSlideIndex;
        const slide = createBlankSlide(`Slide ${draft.doc.slides.length + 1}`);
        draft.doc.slides.splice(idx + 1, 0, slide);
        draft.activeSlideIndex = idx + 1;
        draft.selectedElementId = null;
        draft.editingTextId = null;
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
      })
    ),

  duplicateSlide: (index) =>
    set(
      produce<DeckState>((draft) => {
        const source = draft.doc.slides[index];
        if (!source) return;
        const copy: Slide = clonePlain(source);
        copy.id = createId('slide');
        copy.title = `${source.title} (Copy)`;
        copy.elements = copy.elements.map((e) => ({ ...e, id: createId(e.type) }));
        draft.doc.slides.splice(index + 1, 0, copy);
        draft.activeSlideIndex = index + 1;
        draft.selectedElementId = null;
        draft.editingTextId = null;
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
      })
    ),

  deleteSlide: (index) =>
    set(
      produce<DeckState>((draft) => {
        if (draft.doc.slides.length <= 1) {
          // Reset single remaining slide instead of emptying deck
          draft.doc.slides[0] = createBlankSlide('Slide 1');
          draft.activeSlideIndex = 0;
        } else {
          draft.doc.slides.splice(index, 1);
          draft.activeSlideIndex = Math.min(draft.activeSlideIndex, draft.doc.slides.length - 1);
        }
        draft.selectedElementId = null;
        draft.editingTextId = null;
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
      })
    ),

  moveSlide: (fromIndex, toIndex) =>
    set(
      produce<DeckState>((draft) => {
        const slides = draft.doc.slides;
        if (
          fromIndex === toIndex ||
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= slides.length ||
          toIndex >= slides.length
        ) {
          return;
        }
        const [moved] = slides.splice(fromIndex, 1);
        slides.splice(toIndex, 0, moved);
        draft.activeSlideIndex = toIndex;
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
      })
    ),

  toggleSlideInvertBg: (index) =>
    set(
      produce<DeckState>((draft) => {
        const slide = draft.doc.slides[index];
        if (!slide) return;
        slide.invertBackground = !slide.invertBackground;
        draft.dirty = true;
      })
    ),

  appendImportedSlides: (slides, assets) =>
    set(
      produce<DeckState>((draft) => {
        Object.assign(draft.doc.assets, assets);
        const startIdx = draft.doc.slides.length;
        draft.doc.slides.push(...slides);
        draft.activeSlideIndex = startIdx;
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
      })
    ),

  pushHistorySnapshot: () =>
    set(
      produce<DeckState>((draft) => {
        const slide = draft.doc.slides[draft.activeSlideIndex];
        if (!slide) return;
        const bucket = (draft.history[slide.id] ??= { past: [], future: [] });
        bucket.past.push(snapshotElements(slide.elements));
        if (bucket.past.length > MAX_HISTORY) bucket.past.shift();
        bucket.future = [];
      })
    ),

  addElement: (el) =>
    set(
      produce<DeckState>((draft) => {
        const slide = draft.doc.slides[draft.activeSlideIndex];
        if (!slide) return;
        const bucket = (draft.history[slide.id] ??= { past: [], future: [] });
        bucket.past.push(snapshotElements(slide.elements));
        if (bucket.past.length > MAX_HISTORY) bucket.past.shift();
        bucket.future = [];

        slide.elements.push(el);
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
      })
    ),

  updateElement: (id, updater, recordHistory = false) =>
    set(
      produce<DeckState>((draft) => {
        const slide = draft.doc.slides[draft.activeSlideIndex];
        if (!slide) return;
        const idx = slide.elements.findIndex((e) => e.id === id);
        if (idx === -1) return;
        if (recordHistory) {
          const bucket = (draft.history[slide.id] ??= { past: [], future: [] });
          bucket.past.push(snapshotElements(slide.elements));
          if (bucket.past.length > MAX_HISTORY) bucket.past.shift();
          bucket.future = [];
        }
        slide.elements[idx] = updater(slide.elements[idx]);
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
      })
    ),

  removeElements: (ids) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    set(
      produce<DeckState>((draft) => {
        const slide = draft.doc.slides[draft.activeSlideIndex];
        if (!slide) return;
        const prevLen = slide.elements.length;
        const next = slide.elements.filter((e) => !idSet.has(e.id));
        if (next.length === prevLen) return;

        const bucket = (draft.history[slide.id] ??= { past: [], future: [] });
        bucket.past.push(snapshotElements(slide.elements));
        if (bucket.past.length > MAX_HISTORY) bucket.past.shift();
        bucket.future = [];

        slide.elements = next;
        if (draft.selectedElementId && idSet.has(draft.selectedElementId)) {
          draft.selectedElementId = null;
        }
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
      })
    );
  },

  clearInkLayer: () =>
    set(
      produce<DeckState>((draft) => {
        const slide = draft.doc.slides[draft.activeSlideIndex];
        if (!slide) return;
        const hasInk = slide.elements.some((e) => e.layer === 'ink');
        if (!hasInk) return;

        const bucket = (draft.history[slide.id] ??= { past: [], future: [] });
        bucket.past.push(snapshotElements(slide.elements));
        if (bucket.past.length > MAX_HISTORY) bucket.past.shift();
        bucket.future = [];

        slide.elements = slide.elements.filter((e) => e.layer !== 'ink');
        draft.selectedElementId = null;
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
      })
    ),

  clearAllElements: () =>
    set(
      produce<DeckState>((draft) => {
        const slide = draft.doc.slides[draft.activeSlideIndex];
        if (!slide || slide.elements.length === 0) return;

        const bucket = (draft.history[slide.id] ??= { past: [], future: [] });
        bucket.past.push(snapshotElements(slide.elements));
        if (bucket.past.length > MAX_HISTORY) bucket.past.shift();
        bucket.future = [];

        slide.elements = [];
        draft.selectedElementId = null;
        draft.doc.updatedAt = new Date().toISOString();
        draft.dirty = true;
      })
    ),

  registerAsset: (asset) =>
    set(
      produce<DeckState>((draft) => {
        draft.doc.assets[asset.id] = asset;
        draft.dirty = true;
      })
    ),

  undo: () =>
    set(
      produce<DeckState>((draft) => {
        const slide = draft.doc.slides[draft.activeSlideIndex];
        if (!slide) return;
        const bucket = draft.history[slide.id];
        if (!bucket || bucket.past.length === 0) return;
        const previous = bucket.past.pop()!;
        bucket.future.push(snapshotElements(slide.elements));
        slide.elements = previous;
        draft.selectedElementId = null;
        draft.dirty = true;
      })
    ),

  redo: () =>
    set(
      produce<DeckState>((draft) => {
        const slide = draft.doc.slides[draft.activeSlideIndex];
        if (!slide) return;
        const bucket = draft.history[slide.id];
        if (!bucket || bucket.future.length === 0) return;
        const next = bucket.future.pop()!;
        bucket.past.push(snapshotElements(slide.elements));
        slide.elements = next;
        draft.selectedElementId = null;
        draft.dirty = true;
      })
    ),

  loadDocument: (doc, filePath = null) =>
    set({
      doc,
      activeSlideIndex: 0,
      currentFilePath: filePath,
      dirty: false,
      lastSavedAt: new Date().toISOString(),
      selectedElementId: null,
      editingTextId: null,
      history: {},
    }),

  resetNewDocument: () =>
    set({
      doc: createStarterDocument(),
      activeSlideIndex: 0,
      currentFilePath: null,
      dirty: false,
      lastSavedAt: null,
      selectedElementId: null,
      editingTextId: null,
      history: {},
    }),

  markSaved: (filePath) =>
    set((s) => ({
      dirty: false,
      currentFilePath: filePath !== undefined ? filePath : s.currentFilePath,
      lastSavedAt: new Date().toISOString(),
    })),
}));
