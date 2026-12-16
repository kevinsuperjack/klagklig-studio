import { Check, Eraser, Link as LinkIcon } from 'lucide-react';

import {
  FILAMENT_COLORS,
  FONT_OPTIONS,
  formatColorWithLabel,
  sanitizeLoneSurrogates,
} from '../../data/catalog';
import type { CustomConfig, ProductTemplate } from '../../types/customizer';

export interface TextFontControlsProps {
  config: CustomConfig;
  template: ProductTemplate;
  onChange: (updater: (prev: CustomConfig) => CustomConfig) => void;
}

function getCodePointLength(value: string): number {
  return Array.from(sanitizeLoneSurrogates(value)).length;
}

function clampCodePoints(value: string, maxLength: number): string {
  return Array.from(sanitizeLoneSurrogates(value)).slice(0, maxLength).join('');
}

function isHexEqual(a: string, b: string): boolean {
  return a.trim().toUpperCase() === b.trim().toUpperCase();
}

function isDarkHex(hex: string): boolean {
  const normalized = hex.trim().toUpperCase();
  return normalized === '#1E293B' || normalized === '#7209B7';
}

export function TextFontControls({ config, template, onChange }: TextFontControlsProps) {
  const charCount = getCodePointLength(config.text);

  return (
    <div className="space-y-5">
      {/* Custom Raised 3D Text Input */}
      <section>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="customizer-text-input"
            className="font-heading text-sm font-bold text-[#1E293B]"
          >
            Raised 3D Text
          </label>
          <span
            data-testid="text-char-counter"
            className="rounded-full border border-[#1E293B] bg-[#FFF8E7] px-2.5 py-0.5 text-xs font-bold text-[#1E293B]"
          >
            {charCount}/{template.maxTextLength}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <input
            id="customizer-text-input"
            type="text"
            value={config.text}
            placeholder="Type your text or leave blank..."
            onChange={(event) => {
              const clamped = clampCodePoints(event.target.value, template.maxTextLength);
              onChange((prev) => ({ ...prev, text: clamped }));
            }}
            className="w-full rounded-xl border-2 border-[#1E293B] bg-white px-3.5 py-2 text-sm font-semibold text-[#1E293B] placeholder:text-slate-400 focus:bg-[#FFFDF7] focus:outline-none focus:ring-2 focus:ring-[#3A86FF]"
          />
          {config.text.length > 0 && (
            <button
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, text: '' }))}
              aria-label="Clear custom text"
              className="tactile-btn inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#1E293B] hover:bg-[#FFF8E7]"
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Printed in 3 raised Z-layers (max {template.maxTextLength} characters, emoji supported).
        </p>
      </section>

      {/* 5-Font Visual Selector */}
      <section aria-labelledby="font-selector-heading">
        <h3 id="font-selector-heading" className="mb-2 font-heading text-sm font-bold text-[#1E293B]">
          3D Lettering Font
        </h3>
        <div role="group" aria-label="3D lettering font" className="grid grid-cols-1 gap-2">
          {FONT_OPTIONS.map((font) => {
            const isSelected = config.fontId === font.id;
            const previewText = config.text.trim() || font.sampleText;
            return (
              <button
                key={font.id}
                type="button"
                aria-label={`${font.label} — ${font.vibe}`}
                aria-pressed={isSelected}
                onClick={() => onChange((prev) => ({ ...prev, fontId: font.id }))}
                className={`tactile-btn flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left ${
                  isSelected
                    ? 'bg-[#FFE66D] text-[#1E293B]'
                    : 'bg-white text-[#1E293B] hover:bg-[#FFF8E7]'
                }`}
              >
                <div>
                  <span className="block font-heading text-sm font-bold text-[#1E293B]">
                    {font.label}
                  </span>
                  <span className="block text-xs text-slate-600">{font.vibe}</span>
                </div>
                <span
                  style={{ fontFamily: font.cssFamily }}
                  className="max-w-[140px] truncate rounded-lg border border-[#1E293B]/30 bg-[#FFFDF7] px-2.5 py-1 text-sm font-bold text-[#1E293B]"
                >
                  {previewText}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 16-Color Text Color Swatch Picker */}
      <section aria-labelledby="text-color-heading">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 id="text-color-heading" className="font-heading text-sm font-bold text-[#1E293B]">
            Text Color
          </h3>
          <span className="text-xs font-semibold text-slate-600">
            {formatColorWithLabel(config.textColor)}
          </span>
        </div>
        <div role="group" aria-label="Text color" className="grid grid-cols-8 gap-2">
          {FILAMENT_COLORS.map((color) => {
            const isSelected = isHexEqual(config.textColor, color.hex);
            return (
              <button
                key={color.id}
                type="button"
                title={color.name}
                aria-label={`Text color: ${color.name}`}
                aria-pressed={isSelected}
                onClick={() => onChange((prev) => ({ ...prev, textColor: color.hex }))}
                style={{ backgroundColor: color.hex }}
                className={`relative flex h-9 w-full items-center justify-center rounded-xl border-2 border-[#1E293B] transition-transform hover:-translate-y-0.5 ${
                  isSelected
                    ? 'ring-2 ring-[#3A86FF] ring-offset-2 ring-offset-[#FFFDF7] shadow-[0_2px_0_#1E293B]'
                    : 'shadow-[0_2px_0_#1E293B]'
                }`}
              >
                {isSelected && (
                  <Check
                    className={`h-4 w-4 stroke-[3] ${
                      isDarkHex(color.hex) ? 'text-white' : 'text-[#1E293B]'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Optional NFC Target URL (only for nfc-badge / supportsDeskStand) */}
      {template.supportsDeskStand && (
        <section>
          <label
            htmlFor="customizer-nfc-url"
            className="mb-1.5 flex items-center gap-1.5 font-heading text-sm font-bold text-[#1E293B]"
          >
            <LinkIcon className="h-4 w-4" aria-hidden="true" />
            <span>NFC Target URL (Optional)</span>
          </label>
          <input
            id="customizer-nfc-url"
            type="url"
            aria-label="NFC Target URL (Optional)"
            value={config.nfcUrl ?? ''}
            placeholder="https://klagklig.studio"
            onChange={(event) => {
              const value = event.target.value;
              onChange((prev) => ({ ...prev, nfcUrl: value }));
            }}
            className="w-full rounded-xl border-2 border-[#1E293B] bg-white px-3.5 py-2 text-sm font-medium text-[#1E293B] placeholder:text-slate-400 focus:bg-[#FFFDF7] focus:outline-none focus:ring-2 focus:ring-[#3A86FF]"
          />
          <p className="mt-1 text-xs text-slate-600">
            Pre-encoded onto the internal NTAG215 chip for iPhone &amp; Android tap sharing.
          </p>
        </section>
      )}
    </div>
  );
}
