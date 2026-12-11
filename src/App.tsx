import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createId, ImageElement, STAGE_HEIGHT, STAGE_WIDTH } from './types/document';
import { useDeckStore } from './store/useDeckStore';
import { TopMenuBar } from './components/TopMenuBar';
import { SlideNavigator } from './components/SlideNavigator';
import { StageViewport } from './components/StageViewport';
import { FloatingToolbar } from './components/FloatingToolbar';
import { ShortcutsModal } from './components/ShortcutsModal';
import { ExportModal } from './components/ExportModal';
import { BrandSettingsModal } from './components/BrandSettingsModal';
import {
  getElectronBridge,
  isTauriRuntime,
  openDocumentFile,
  parseDocument,
  readAutosave,
  saveDocumentFile,
  writeAutosave,
} from './io/fileService';
import { importPdfToSlides } from './io/pdfImport';

export const App: React.FC = () => {
  const doc = useDeckStore((s) => s.doc);
  const dirty = useDeckStore((s) => s.dirty);
  const currentFilePath = useDeckStore((s) => s.currentFilePath);
  const selectedElementId = useDeckStore((s) => s.selectedElementId);
  const editingTextId = useDeckStore((s) => s.editingTextId);
  const toastMessage = useDeckStore((s) => s.toastMessage);

  const setTool = useDeckStore((s) => s.setTool);
  const selectColorIndex = useDeckStore((s) => s.selectColorIndex);
  const adjustStrokeSize = useDeckStore((s) => s.adjustStrokeSize);
  const undo = useDeckStore((s) => s.undo);
  const redo = useDeckStore((s) => s.redo);
  const clearInkLayer = useDeckStore((s) => s.clearInkLayer);
  const removeElements = useDeckStore((s) => s.removeElements);
  const toggleZenMode = useDeckStore((s) => s.toggleZenMode);
  const nextSlide = useDeckStore((s) => s.nextSlide);
  const prevSlide = useDeckStore((s) => s.prevSlide);
  const setShowShortcutsModal = useDeckStore((s) => s.setShowShortcutsModal);
  const loadDocument = useDeckStore((s) => s.loadDocument);
  const resetNewDocument = useDeckStore((s) => s.resetNewDocument);
  const markSaved = useDeckStore((s) => s.markSaved);
  const appendImportedSlides = useDeckStore((s) => s.appendImportedSlides);
  const registerAsset = useDeckStore((s) => s.registerAsset);
  const addElement = useDeckStore((s) => s.addElement);
  const showToast = useDeckStore((s) => s.showToast);

  const [resetCameraSignal, setResetCameraSignal] = useState(0);
  const [recoveryDocAvailable, setRecoveryDocAvailable] = useState<Awaited<
    ReturnType<typeof readAutosave>
  >>(null);

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);

  // Check crash-recovery autosave & Electron .drypen file-open events on mount
  useEffect(() => {
    readAutosave().then((saved) => {
      if (saved && saved.slides.length > 0) {
        setRecoveryDocAvailable(saved);
      }
    });

    const electron = getElectronBridge();
    if (!electron) return;
    return electron.onOpenFile(({ filePath, content }) => {
      try {
        const opened = parseDocument(content);
        loadDocument(opened, filePath);
        setRecoveryDocAvailable(null);
        showToast(`Opened ${opened.title}`);
      } catch (err) {
        showToast(`Could not open file: ${(err as Error).message}`);
      }
    });
  }, [loadDocument, showToast]);

  // Debounced 3-second local auto-save whenever document changes
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => {
      writeAutosave(doc);
    }, 3000);
    return () => clearTimeout(t);
  }, [doc, dirty]);

  const handleSaveDeck = useCallback(async () => {
    try {
      const res = await saveDocumentFile(doc, currentFilePath);
      if (!res.cancelled) {
        markSaved(res.savedPath);
        showToast(`Saved ${res.savedPath ?? 'deck.drypen'}`);
      }
    } catch (err) {
      showToast(`Save failed: ${(err as Error).message}`);
    }
  }, [doc, currentFilePath, markSaved, showToast]);

  const handleOpenDeck = useCallback(async () => {
    try {
      const result = await openDocumentFile();
      if (result) {
        loadDocument(result.doc, result.filePath);
        showToast(`Opened ${result.doc.title}`);
      }
    } catch (err) {
      showToast(`Failed to open file: ${(err as Error).message}`);
    }
  }, [loadDocument, showToast]);

  const handleImportPdfFile = useCallback(
    async (file: File) => {
      showToast(`Importing PDF: ${file.name}...`);
      try {
        const res = await importPdfToSlides(file, doc.theme !== 'whiteboard');
        appendImportedSlides(res.slides, res.assets);
        showToast(`Imported ${res.slides.length} PDF slides`);
      } catch (err) {
        showToast(`PDF import failed: ${(err as Error).message}`);
      }
    },
    [appendImportedSlides, doc.theme, showToast]
  );

  const handleImportImageFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        const img = new Image();
        img.onload = () => {
          const assetId = createId('img');
          registerAsset({
            id: assetId,
            mimeType: file.type || 'image/png',
            dataUrl,
            width: img.naturalWidth,
            height: img.naturalHeight,
            name: file.name,
          });
          const scale = Math.min(1, 960 / img.naturalWidth, 640 / img.naturalHeight);
          const w = img.naturalWidth * scale;
          const h = img.naturalHeight * scale;
          const el: ImageElement = {
            id: createId('imgel'),
            type: 'image',
            layer: 'base',
            assetId,
            x: (STAGE_WIDTH - w) / 2,
            y: (STAGE_HEIGHT - h) / 2,
            width: w,
            height: h,
          };
          addElement(el);
          showToast(`Inserted image: ${file.name}`);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    },
    [addElement, registerAsset, showToast]
  );

  // Global keyboard-first teaching shortcuts
  useEffect(() => {
    const onKeyDown = async (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || editingTextId) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveDeck();
        return;
      }
      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        handleOpenDeck();
        return;
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        setResetCameraSignal((n) => n + 1);
        return;
      }
      if (mod && e.shiftKey && e.key === 'Backspace') {
        e.preventDefault();
        clearInkLayer();
        showToast('Cleared handwritten ink (kept base slide text)');
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        toggleZenMode();
        return;
      }

      if (e.key === 'F11') {
        e.preventDefault();
        const nextZen = !useDeckStore.getState().zenMode;
        toggleZenMode(nextZen);
        const electron = getElectronBridge();
        if (electron) {
          await electron.setFullscreen(nextZen);
        } else if (isTauriRuntime()) {
          try {
            const { invoke } = await import('@tauri-apps/api/core');
            await invoke('set_window_fullscreen', { fullscreen: nextZen });
          } catch {
            // ignore
          }
        } else if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else {
          document.documentElement.requestFullscreen().catch(() => {});
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedElementId) {
          e.preventDefault();
          removeElements([selectedElementId]);
        }
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        nextSlide();
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        prevSlide();
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShowShortcutsModal(true);
        return;
      }

      if (mod || e.altKey) return;

      const k = e.key.toLowerCase();
      if (k >= '1' && k <= '5') {
        selectColorIndex(Number(k) - 1);
        return;
      }
      if (k === '[') {
        adjustStrokeSize(-2);
        return;
      }
      if (k === ']') {
        adjustStrokeSize(2);
        return;
      }

      const toolMap: Record<string, Parameters<typeof setTool>[0]> = {
        v: 'select',
        p: 'pen',
        c: 'chalk',
        h: 'highlighter',
        e: 'eraser',
        l: 'laser',
        a: 'curved-arrow',
        s: 'arrow',
        r: 'rect',
        o: 'ellipse',
        n: 'line',
        g: 'array',
        t: 'text',
      };
      if (toolMap[k]) {
        setTool(toolMap[k]);
        return;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    adjustStrokeSize,
    clearInkLayer,
    editingTextId,
    handleOpenDeck,
    handleSaveDeck,
    nextSlide,
    prevSlide,
    redo,
    removeElements,
    selectColorIndex,
    selectedElementId,
    setShowShortcutsModal,
    setTool,
    showToast,
    toggleZenMode,
    undo,
  ]);

  return (
    <div className="w-screen h-screen flex flex-col bg-[#0e1013] text-[#f5f7fa] overflow-hidden">
      <TopMenuBar
        onNewDeck={() => {
          resetNewDocument();
          showToast('Started fresh Hustle Craft chalkboard deck');
        }}
        onOpenDeck={handleOpenDeck}
        onSaveDeck={handleSaveDeck}
        onImportPdf={() => pdfInputRef.current?.click()}
        onImportImage={() => imgInputRef.current?.click()}
      />

      {/* Crash-Recovery Banner when a previous auto-saved session exists */}
      {recoveryDocAvailable && (
        <div className="bg-amber-400/12 border-b border-amber-400/30 px-4 py-1.5 flex items-center justify-between text-xs z-20">
          <span className="text-amber-200">
            Auto-saved session found:{' '}
            <strong className="font-semibold">{recoveryDocAvailable.title}</strong> (
            {recoveryDocAvailable.slides.length} slides)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                loadDocument(recoveryDocAvailable);
                setRecoveryDocAvailable(null);
                showToast('Restored auto-saved deck');
              }}
              className="px-2.5 py-0.5 rounded bg-amber-400 text-zinc-950 font-semibold hover:bg-amber-300 cursor-pointer"
            >
              Restore
            </button>
            <button
              type="button"
              onClick={() => setRecoveryDocAvailable(null)}
              className="px-2 py-0.5 rounded text-zinc-300 hover:bg-white/10 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex min-h-0 relative">
        <SlideNavigator onTriggerPdfImport={() => pdfInputRef.current?.click()} />
        <div className="relative flex-1 h-full min-w-0 flex">
          <StageViewport
            onImportPdfFile={handleImportPdfFile}
            resetCameraSignal={resetCameraSignal}
          />
          <FloatingToolbar />
        </div>
      </div>

      {/* Hidden File Inputs for PDF & Image Import */}
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportPdfFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={imgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportImageFile(f);
          e.target.value = '';
        }}
      />

      {/* Modals */}
      <ShortcutsModal />
      <ExportModal />
      <BrandSettingsModal />

      {/* Subtle Toast Notification */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 studio-glass rounded-full px-4 py-1.5 text-xs font-medium text-amber-200 pointer-events-none">
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default App;
