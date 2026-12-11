import React, { useRef } from 'react';
import { Sparkles, Upload, X } from 'lucide-react';
import { useDeckStore } from '../store/useDeckStore';
import { CHALK_PALETTE, createId } from '../types/document';

export const BrandSettingsModal: React.FC = () => {
  const show = useDeckStore((s) => s.showBrandModal);
  const setShow = useDeckStore((s) => s.setShowBrandModal);
  const brand = useDeckStore((s) => s.doc.brand);
  const updateBrand = useDeckStore((s) => s.updateBrand);
  const registerAsset = useDeckStore((s) => s.registerAsset);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!show) return null;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const id = createId('logo');
        registerAsset({
          id,
          mimeType: file.type || 'image/png',
          dataUrl,
          width: img.naturalWidth,
          height: img.naturalHeight,
          name: file.name,
        });
        updateBrand({ logoAssetId: id });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setShow(false);
      }}
    >
      <div className="studio-glass rounded-2xl w-full max-w-lg p-6 text-zinc-100 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold tracking-tight">Brand Header Settings</h2>
          </div>
          <button
            type="button"
            onClick={() => setShow(false)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Brand Name */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-zinc-300">Show Brand Badge on Slides</label>
            <input
              type="checkbox"
              checked={brand.visible}
              onChange={(e) => updateBrand({ visible: e.target.checked })}
              className="w-4 h-4 accent-amber-400 cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="text-xs text-zinc-400 block mb-1">Brand Name</label>
              <input
                type="text"
                value={brand.name}
                onChange={(e) => updateBrand({ name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm focus:outline-none focus:border-amber-400"
                placeholder="Hustle Craft"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-400 block mb-1">Accent Words</label>
              <input
                type="number"
                min={0}
                max={4}
                value={brand.accentWordCount}
                onChange={(e) => updateBrand({ accentWordCount: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400 block mb-1">Corner Position</label>
              <select
                value={brand.position}
                onChange={(e) =>
                  updateBrand({ position: e.target.value as typeof brand.position })
                }
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm focus:outline-none focus:border-amber-400"
              >
                <option value="top-left">Top-Left (Default)</option>
                <option value="top-right">Top-Right</option>
                <option value="bottom-left">Bottom-Left</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-zinc-400 block mb-1">Accent Color</label>
              <div className="flex items-center gap-2 pt-1.5">
                {CHALK_PALETTE.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => updateBrand({ accentColor: c.hex })}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer transition ${
                      brand.accentColor === c.hex ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c.hex }}
                    title={c.name}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Custom Logo Upload */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Custom Logo
              </button>
              {brand.logoAssetId && (
                <button
                  type="button"
                  onClick={() => updateBrand({ logoAssetId: undefined })}
                  className="text-xs text-red-400 hover:underline cursor-pointer"
                >
                  Reset to Default Icon
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/svg+xml,image/jpeg,image/webp"
                className="hidden"
                onChange={handleLogoUpload}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={brand.showSlideNumber}
                onChange={(e) => updateBrand({ showSlideNumber: e.target.checked })}
                className="accent-amber-400"
              />
              Show Slide Counter
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
