import React, { useEffect, useRef, useState } from 'react';
import { Check, Layers, List, Type, Trash2 } from 'lucide-react';
import {
  CHALK_PALETTE,
  TextElement,
  TextLine,
  TextSpan,
} from '../types/document';
import { Camera, stageToScreen } from '../engine/camera';

interface TextEditorOverlayProps {
  element: TextElement;
  camera: Camera;
  onSave: (updated: TextElement) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

/**
 * Serializes rich multi-color TextLines into an intuitive editable syntax:
 *   {gold:Dynamic }Programming
 *   * {cyan:overlapping subproblems}
 * Users can type normally OR click color buttons to wrap selected text in a chalk color!
 */
function linesToMarkup(lines: TextLine[]): string {
  const colorKey = (hex: string): string | null => {
    const upper = hex.toUpperCase();
    if (upper === '#F5B942' || upper === '#D97706') return 'gold';
    if (upper === '#45C4E8' || upper === '#0284C7') return 'cyan';
    if (upper === '#F26D6D' || upper === '#DC2626') return 'coral';
    if (upper === '#5CE0A0' || upper === '#059669') return 'mint';
    return null;
  };

  return lines
    .map((line) => {
      const prefix = line.bullet ? '• ' : '';
      const body = line.spans
        .map((span) => {
          const key = colorKey(span.color);
          const content = span.bold ? `**${span.text}**` : span.text;
          return key ? `{${key}:${content}}` : content;
        })
        .join('');
      return prefix + body;
    })
    .join('\n');
}

const TOKEN_COLOR_MAP: Record<string, string> = {
  white: '#F5F7FA',
  gold: '#F5B942',
  amber: '#F5B942',
  cyan: '#45C4E8',
  blue: '#45C4E8',
  coral: '#F26D6D',
  red: '#F26D6D',
  mint: '#5CE0A0',
  green: '#5CE0A0',
};

function parseBoldSpans(text: string, color: string, mono: boolean): TextSpan[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((part) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return { text: part.slice(2, -2), color, bold: true, mono };
    }
    return { text: part, color, mono };
  });
}

export function markupToLines(
  raw: string,
  defaultColor: string,
  isMono: boolean
): TextLine[] {
  const rawLines = raw.split('\n');
  return rawLines.map((rawLine) => {
    let text = rawLine;
    let bullet = false;
    let indent = 0;

    if (/^\s*([-*•])\s+/.test(text)) {
      bullet = true;
      indent = 1;
      text = text.replace(/^\s*([-*•])\s+/, '');
    }

    const spans: TextSpan[] = [];
    const regex = /\{(white|gold|amber|cyan|blue|coral|red|mint|green):([^}]+)\}/gi;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        spans.push(...parseBoldSpans(text.slice(lastIndex, match.index), defaultColor, isMono));
      }
      const tokenColor = TOKEN_COLOR_MAP[match[1].toLowerCase()] ?? defaultColor;
      spans.push(...parseBoldSpans(match[2], tokenColor, isMono));
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      spans.push(...parseBoldSpans(text.slice(lastIndex), defaultColor, isMono));
    }

    if (spans.length === 0) {
      spans.push({ text: '', color: defaultColor, mono: isMono });
    }

    return { bullet, indent, spans };
  });
}

export const TextEditorOverlay: React.FC<TextEditorOverlayProps> = ({
  element,
  camera,
  onSave,
  onDelete,
  onClose,
}) => {
  const [markup, setMarkup] = useState(() => linesToMarkup(element.lines));
  const [fontSize, setFontSize] = useState(element.fontSize);
  const [fontFamily, setFontFamily] = useState<TextElement['fontFamily']>(element.fontFamily);
  const [layer, setLayer] = useState(element.layer);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
    textareaRef.current?.select();
  }, []);

  const pos = stageToScreen(element.x, element.y, camera);
  const screenWidth = Math.max(360, element.width * camera.zoom);

  const applyColorTag = (colorName: string) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = markup.slice(start, end) || 'highlight';
    const tagged = `{${colorName}:${selected}}`;
    const next = markup.slice(0, start) + tagged + markup.slice(end);
    setMarkup(next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + colorName.length + 2, start + colorName.length + 2 + selected.length);
    });
  };

  const applyPreset = (preset: 'heading' | 'subtitle' | 'body' | 'code') => {
    if (preset === 'heading') {
      setFontSize(64);
      setFontFamily('display');
    } else if (preset === 'subtitle') {
      setFontSize(40);
      setFontFamily('sans');
    } else if (preset === 'body') {
      setFontSize(34);
      setFontFamily('sans');
    } else {
      setFontSize(30);
      setFontFamily('mono');
    }
  };

  const handleCommit = () => {
    const trimmed = markup.trim();
    if (!trimmed) {
      onDelete(element.id);
      onClose();
      return;
    }
    const defaultColor = '#F5F7FA';
    const lines = markupToLines(markup, defaultColor, fontFamily === 'mono');
    onSave({
      ...element,
      fontSize,
      fontFamily,
      layer,
      lines,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleCommit();
      }}
    >
      <div
        className="absolute flex flex-col gap-2"
        style={{
          left: Math.max(16, Math.min(window.innerWidth - 460, pos.x - 10)),
          top: Math.max(58, Math.min(window.innerHeight - 280, pos.y - 54)),
          width: Math.min(window.innerWidth - 40, Math.max(460, screenWidth)),
        }}
      >
        {/* Formatting Micro-Bar */}
        <div className="studio-glass rounded-xl px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 text-xs">
          <div className="flex items-center gap-1 pr-2 border-r border-white/10">
            <Type className="w-3.5 h-3.5 text-amber-400" />
            <button
              type="button"
              onClick={() => applyPreset('heading')}
              className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                fontSize >= 54 ? 'bg-amber-400/20 text-amber-300' : 'text-zinc-300 hover:bg-white/10'
              }`}
            >
              Title
            </button>
            <button
              type="button"
              onClick={() => applyPreset('body')}
              className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                fontSize < 54 && fontFamily !== 'mono'
                  ? 'bg-amber-400/20 text-amber-300'
                  : 'text-zinc-300 hover:bg-white/10'
              }`}
            >
              Body
            </button>
            <button
              type="button"
              onClick={() => applyPreset('code')}
              className={`px-2 py-0.5 rounded-md font-mono cursor-pointer transition ${
                fontFamily === 'mono'
                  ? 'bg-cyan-400/20 text-cyan-300'
                  : 'text-zinc-300 hover:bg-white/10'
              }`}
            >
              Mono
            </button>
          </div>

          {/* Wrap selected text in chalk color */}
          <div className="flex items-center gap-1 pr-2 border-r border-white/10" title="Select text and click a color to highlight inline">
            {(['white', 'gold', 'cyan', 'coral', 'mint'] as const).map((key, idx) => (
              <button
                key={key}
                type="button"
                onClick={() => applyColorTag(key)}
                className="w-5 h-5 rounded-full border border-white/25 hover:scale-110 transition cursor-pointer"
                style={{ backgroundColor: CHALK_PALETTE[idx].hex }}
                title={`Color selection ${CHALK_PALETTE[idx].name}`}
              />
            ))}
          </div>

          {/* Bullet helper */}
          <button
            type="button"
            onClick={() => setMarkup((m) => (m ? `${m}\n• ` : '• '))}
            className="p-1 rounded-md text-zinc-300 hover:bg-white/10 cursor-pointer"
            title="Insert bullet line"
          >
            <List className="w-3.5 h-3.5" />
          </button>

          {/* Base vs Ink Layer toggle */}
          <button
            type="button"
            onClick={() => setLayer((l) => (l === 'base' ? 'ink' : 'base'))}
            className={`px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer transition ${
              layer === 'base'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                : 'bg-white/5 text-zinc-300'
            }`}
            title="Base Layer text stays safe when you click Clear Ink Only"
          >
            <Layers className="w-3 h-3" />
            {layer === 'base' ? 'Base Slide' : 'Ink Layer'}
          </button>

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onDelete(element.id);
                onClose();
              }}
              className="p-1 rounded-md text-red-400 hover:bg-red-500/15 cursor-pointer"
              title="Delete text block"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleCommit}
              className="px-2.5 py-0.5 rounded-md bg-amber-400 text-zinc-950 font-semibold flex items-center gap-1 hover:bg-amber-300 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Done
            </button>
          </div>
        </div>

        {/* Text Editor Surface */}
        <textarea
          ref={textareaRef}
          value={markup}
          onChange={(e) => setMarkup(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              handleCommit();
            } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              handleCommit();
            }
          }}
          rows={4}
          placeholder="Type slide text... Tip: {gold:**Dynamic** }Programming or start lines with •"
          className="w-full rounded-xl bg-[#14171d]/95 border border-cyan-400/50 text-zinc-100 p-3.5 shadow-2xl focus:outline-none focus:border-amber-400 resize-y"
          style={{
            fontSize: `${Math.max(15, Math.min(34, fontSize * camera.zoom * 0.85))}px`,
            fontFamily:
              fontFamily === 'mono'
                ? '"JetBrains Mono", monospace'
                : fontFamily === 'display'
                ? '"Plus Jakarta Sans", sans-serif'
                : '"Inter", sans-serif',
          }}
        />
        <div className="text-[11px] text-zinc-400 px-1 flex justify-between">
          <span>
            Tip: Select words &amp; click a color swatch, use <code className="text-amber-300">**bold**</code>, or start a line with <code className="text-cyan-300">• </code>
          </span>
          <span>Ctrl+Enter / Esc to commit</span>
        </div>
      </div>
    </div>
  );
};
