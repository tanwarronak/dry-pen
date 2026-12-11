import React, { useState } from 'react';
import { Check, Grid3x3, Trash2, X } from 'lucide-react';
import { ArrayGridElement } from '../types/document';

interface ArrayEditorModalProps {
  element: ArrayGridElement;
  onSave: (updated: ArrayGridElement) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const ArrayEditorModal: React.FC<ArrayEditorModalProps> = ({
  element,
  onSave,
  onDelete,
  onClose,
}) => {
  const [rows, setRows] = useState(element.rows);
  const [cols, setCols] = useState(element.cols);
  const [label, setLabel] = useState(element.label ?? '');
  const [showIndices, setShowIndices] = useState(element.showIndices);
  const [valuesText, setValuesText] = useState(element.values.join(', '));

  const handleSave = () => {
    const parsed = valuesText.split(',').map((v) => v.trim());
    const total = rows * cols;
    const values = Array.from({ length: total }, (_, i) => parsed[i] ?? '');
    onSave({
      ...element,
      rows,
      cols,
      label: label.trim() || undefined,
      showIndices,
      values,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="studio-glass rounded-2xl w-full max-w-md p-5 text-zinc-100 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Grid3x3 className="w-4 h-4 text-amber-400" />
            <h3 className="font-bold text-base">Edit Array / DP Table</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-xs text-zinc-400 block mb-1">Rows</label>
            <input
              type="number"
              min={1}
              max={8}
              value={rows}
              onChange={(e) => setRows(Math.max(1, Math.min(8, Number(e.target.value))))}
              className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">Columns</label>
            <input
              type="number"
              min={1}
              max={14}
              value={cols}
              onChange={(e) => setCols(Math.max(1, Math.min(14, Number(e.target.value))))}
              className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">Label</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="dp / f"
              className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-zinc-400 block mb-1">
            Cell Values (comma-separated, leave blank for empty cell)
          </label>
          <input
            type="text"
            value={valuesText}
            onChange={(e) => setValuesText(e.target.value)}
            placeholder="-1, -1, 1, 2, , -1"
            className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm font-mono focus:outline-none focus:border-amber-400"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={showIndices}
            onChange={(e) => setShowIndices(e.target.checked)}
            className="accent-amber-400"
          />
          Show 0-based indices under cells
        </label>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => {
              onDelete(element.id);
              onClose();
            }}
            className="px-3 py-1.5 rounded-lg text-red-400 hover:bg-red-500/15 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Table
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-1.5 rounded-lg bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center gap-1.5 hover:bg-amber-300 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Apply
          </button>
        </div>
      </div>
    </div>
  );
};
