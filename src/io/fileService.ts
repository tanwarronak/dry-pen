import { DryPenDocument } from '../types/document';

const AUTOSAVE_STORAGE_KEY = 'drypen_autosave_v1';

export interface DryPenElectronBridge {
  isElectron: boolean;
  saveTextFile: (opts: {
    currentPath: string | null;
    defaultName: string;
    content: string;
    filters?: { name: string; extensions: string[] }[];
  }) => Promise<{ savedPath: string | null; cancelled?: boolean }>;
  openTextFile: (opts: {
    filters?: { name: string; extensions: string[] }[];
  }) => Promise<{ filePath: string; content: string } | null>;
  saveBinaryFile: (opts: {
    defaultName: string;
    bytes: Uint8Array;
    filters?: { name: string; extensions: string[] }[];
  }) => Promise<boolean>;
  writeAutosave: (content: string) => Promise<boolean>;
  readAutosave: () => Promise<string | null>;
  setFullscreen: (fullscreen: boolean) => Promise<boolean>;
  onOpenFile: (cb: (payload: { filePath: string; content: string }) => void) => () => void;
}

declare global {
  interface Window {
    dryPenNative?: DryPenElectronBridge;
  }
}

export function getElectronBridge(): DryPenElectronBridge | null {
  if (typeof window !== 'undefined' && window.dryPenNative?.isElectron) {
    return window.dryPenNative;
  }
  return null;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function serializeDocument(doc: DryPenDocument): string {
  return JSON.stringify(
    {
      ...doc,
      updatedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function parseDocument(raw: string): DryPenDocument {
  const parsed = JSON.parse(raw) as Partial<DryPenDocument>;
  if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.slides) || parsed.slides.length === 0) {
    throw new Error('Invalid or unsupported .drypen file format.');
  }
  return {
    version: 1,
    id: parsed.id ?? `deck_${Date.now()}`,
    title: parsed.title ?? 'Imported Deck',
    createdAt: parsed.createdAt ?? new Date().toISOString(),
    updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    theme: parsed.theme ?? 'chalkboard',
    brand: parsed.brand ?? {
      name: 'Hustle Craft',
      accentWordCount: 1,
      visible: true,
      position: 'top-left',
      accentColor: '#F5B942',
      showSlideNumber: true,
    },
    slides: parsed.slides,
    assets: parsed.assets ?? {},
  };
}

function slugifyFilename(title: string): string {
  return (
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'hustle-craft-board'
  );
}

export function downloadBlobInBrowser(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function saveDocumentFile(
  doc: DryPenDocument,
  currentPath: string | null
): Promise<{ savedPath: string | null; cancelled?: boolean }> {
  const payload = serializeDocument(doc);
  const defaultName = `${slugifyFilename(doc.title)}.drypen`;

  const electron = getElectronBridge();
  if (electron) {
    return electron.saveTextFile({
      currentPath,
      defaultName,
      content: payload,
      filters: [{ name: 'Dry-Pen Deck', extensions: ['drypen'] }],
    });
  }

  if (isTauriRuntime()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { writeTextFile } = await import('@tauri-apps/plugin-fs');
    const targetPath =
      currentPath ??
      (await save({
        defaultPath: defaultName,
        filters: [{ name: 'Dry-Pen Deck', extensions: ['drypen'] }],
      }));
    if (!targetPath) return { savedPath: currentPath, cancelled: true };
    await writeTextFile(targetPath, payload);
    return { savedPath: targetPath };
  }

  downloadBlobInBrowser(new Blob([payload], { type: 'application/json' }), defaultName);
  return { savedPath: defaultName };
}

export async function openDocumentFile(): Promise<{
  doc: DryPenDocument;
  filePath: string | null;
} | null> {
  const electron = getElectronBridge();
  if (electron) {
    const res = await electron.openTextFile({
      filters: [{ name: 'Dry-Pen Deck', extensions: ['drypen', 'json'] }],
    });
    if (!res) return null;
    return { doc: parseDocument(res.content), filePath: res.filePath };
  }

  if (isTauriRuntime()) {
    const { open } = await import('@tauri-apps/plugin-dialog');
    const { readTextFile } = await import('@tauri-apps/plugin-fs');
    const selected = await open({
      multiple: false,
      filters: [{ name: 'Dry-Pen Deck', extensions: ['drypen', 'json'] }],
    });
    if (!selected || typeof selected !== 'string') return null;
    const raw = await readTextFile(selected);
    return { doc: parseDocument(raw), filePath: selected };
  }

  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.drypen,.json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          resolve({ doc: parseDocument(String(reader.result)), filePath: file.name });
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    };
    input.click();
  });
}

export async function saveExportedBytes(
  bytes: Uint8Array,
  defaultName: string,
  mimeType: string,
  extName: string,
  ext: string
): Promise<boolean> {
  const electron = getElectronBridge();
  if (electron) {
    return electron.saveBinaryFile({
      defaultName,
      bytes,
      filters: [{ name: extName, extensions: [ext] }],
    });
  }

  if (isTauriRuntime()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { writeFile } = await import('@tauri-apps/plugin-fs');
    const targetPath = await save({
      defaultPath: defaultName,
      filters: [{ name: extName, extensions: [ext] }],
    });
    if (!targetPath) return false;
    await writeFile(targetPath, bytes);
    return true;
  }

  const copy = new Uint8Array(bytes);
  downloadBlobInBrowser(new Blob([copy.buffer], { type: mimeType }), defaultName);
  return true;
}

export async function writeAutosave(doc: DryPenDocument): Promise<void> {
  const payload = serializeDocument(doc);
  const electron = getElectronBridge();
  if (electron) {
    try {
      await electron.writeAutosave(payload);
      return;
    } catch {
      // fallback
    }
  }
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('write_autosave', { content: payload });
      return;
    } catch {
      // Fallback to localStorage if native invoke unavailable
    }
  }
  try {
    localStorage.setItem(AUTOSAVE_STORAGE_KEY, payload);
  } catch {
    // Quota exceeded for huge embedded PDFs; ignore silently
  }
}

export async function readAutosave(): Promise<DryPenDocument | null> {
  const electron = getElectronBridge();
  if (electron) {
    try {
      const raw = await electron.readAutosave();
      if (raw) return parseDocument(raw);
    } catch {
      // fallback
    }
  }
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const raw = await invoke<string | null>('read_autosave');
      if (raw) return parseDocument(raw);
    } catch {
      // Fallback
    }
  }
  try {
    const raw = localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    if (!raw) return null;
    return parseDocument(raw);
  } catch {
    return null;
  }
}
