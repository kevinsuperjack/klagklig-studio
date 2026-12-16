import { useEffect, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';

import {
  FILAMENT_COLORS,
  MULTI_COLOR_KEYCAPS_FEE,
  formatColorWithLabel,
} from '../../data/catalog';
import type { CustomConfig, ProductTemplate } from '../../types/customizer';

export interface ColorSwatchGridProps {
  config: CustomConfig;
  template: ProductTemplate;
  onChange: (updater: (prev: CustomConfig) => CustomConfig) => void;
}

function isHexEqual(a: string, b: string): boolean {
  return a.trim().toUpperCase() === b.trim().toUpperCase();
}

function isDarkHex(hex: string): boolean {
  const normalized = hex.trim().toUpperCase();
  return normalized === '#1E293B' || normalized === '#7209B7';
}

export function ColorSwatchGrid({ config, template, onChange }: ColorSwatchGridProps) {
  const [activeKeycapSlot, setActiveKeycapSlot] = useState<number>(0);

  useEffect(() => {
    setActiveKeycapSlot(0);
  }, [template.id]);

  const safeSlot =
    template.keycapCount > 0
      ? Math.min(activeKeycapSlot, Math.max(0, template.keycapCount - 1))
      : 0;

  const resolvedKeycaps = template.supportsKeycaps
    ? Array.from({ length: template.keycapCount }, (_, index) => {
        return (
          config.keycapColors[index] ??
          config.keycapColors[0] ??
          template.defaultConfig.keycapColors[index] ??
          '#FFE66D'
        );
      })
    : [];

  const uniqueKeycapCount = new Set(
    resolvedKeycaps.map((hex) => hex.trim().toUpperCase()).filter((hex) => hex.length > 0),
  ).size;
  const isMultiColor = template.id === 'fidget-bar' && uniqueKeycapCount > 1;

  return (
    <div className="space-y-5">
      {/* Base Color */}
      <section aria-labelledby="base-color-heading">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 id="base-color-heading" className="font-heading text-sm font-bold text-[#1E293B]">
            Base Color
          </h3>
          <span className="text-xs font-semibold text-slate-600">
            {formatColorWithLabel(config.baseColor)}
          </span>
        </div>
        <div role="group" aria-label="Base color" className="grid grid-cols-8 gap-2">
          {FILAMENT_COLORS.map((color) => {
            const isSelected = isHexEqual(config.baseColor, color.hex);
            return (
              <button
                key={color.id}
                type="button"
                title={color.name}
                aria-label={`Base color: ${color.name}`}
                aria-pressed={isSelected}
                onClick={() => onChange((prev) => ({ ...prev, baseColor: color.hex }))}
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

      {/* Rim / Accent Color */}
      <section aria-labelledby="rim-color-heading">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 id="rim-color-heading" className="font-heading text-sm font-bold text-[#1E293B]">
            Rim / Accent Color
          </h3>
          <span className="text-xs font-semibold text-slate-600">
            {formatColorWithLabel(config.rimColor)}
          </span>
        </div>
        <div role="group" aria-label="Rim color" className="grid grid-cols-8 gap-2">
          {FILAMENT_COLORS.map((color) => {
            const isSelected = isHexEqual(config.rimColor, color.hex);
            return (
              <button
                key={color.id}
                type="button"
                title={color.name}
                aria-label={`Rim color: ${color.name}`}
                aria-pressed={isSelected}
                onClick={() => onChange((prev) => ({ ...prev, rimColor: color.hex }))}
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

      {/* Keycap Color(s) - capability gated */}
      {template.supportsKeycaps && template.keycapCount === 1 && (
        <section aria-labelledby="keycap-color-heading">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 id="keycap-color-heading" className="font-heading text-sm font-bold text-[#1E293B]">
              Keycap Color
            </h3>
            <span className="text-xs font-semibold text-slate-600">
              {formatColorWithLabel(resolvedKeycaps[0] ?? '#FFE66D')}
            </span>
          </div>
          <div role="group" aria-label="Keycap color" className="grid grid-cols-8 gap-2">
            {FILAMENT_COLORS.map((color) => {
              const isSelected = isHexEqual(resolvedKeycaps[0] ?? '', color.hex);
              return (
                <button
                  key={color.id}
                  type="button"
                  title={color.name}
                  aria-label={`Keycap color: ${color.name}`}
                  aria-pressed={isSelected}
                  onClick={() => onChange((prev) => ({ ...prev, keycapColors: [color.hex] }))}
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
      )}

      {template.supportsKeycaps && template.keycapCount > 1 && (
        <section aria-labelledby="keycap-colors-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="keycap-colors-heading" className="font-heading text-sm font-bold text-[#1E293B]">
              Keycap Colors ({template.keycapCount} Keys)
            </h3>
            <span
              className={`rounded-full border border-[#1E293B] px-2.5 py-0.5 text-[11px] font-bold text-[#1E293B] ${
                isMultiColor ? 'bg-[#FF8FAB]' : 'bg-[#9CE5C9]'
              }`}
            >
              {isMultiColor
                ? `+$${MULTI_COLOR_KEYCAPS_FEE.toFixed(2)} Multi-Color`
                : 'Monochrome Included'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Select keycap slot" className="flex flex-wrap gap-1.5">
              {resolvedKeycaps.map((hex, index) => {
                const isSlotActive = safeSlot === index;
                return (
                  <button
                    key={index}
                    type="button"
                    aria-pressed={isSlotActive}
                    onClick={() => setActiveKeycapSlot(index)}
                    className={`tactile-btn inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#1E293B] ${
                      isSlotActive ? 'bg-[#FFE66D]' : 'bg-white hover:bg-[#FFF8E7]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-3.5 w-3.5 rounded-full border border-[#1E293B]"
                      style={{ backgroundColor: hex }}
                    />
                    <span>Keycap {index + 1}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                const targetHex = resolvedKeycaps[safeSlot] ?? '#FFE66D';
                onChange((prev) => ({
                  ...prev,
                  keycapColors: Array.from({ length: template.keycapCount }, () => targetHex),
                }));
              }}
              className="tactile-btn inline-flex items-center gap-1.5 rounded-xl bg-[#9CE5C9] px-3 py-1.5 text-xs font-bold text-[#1E293B]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Match All</span>
            </button>
          </div>

          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Editing Keycap {safeSlot + 1}</span>
            <span>{formatColorWithLabel(resolvedKeycaps[safeSlot] ?? '#FFE66D')}</span>
          </div>

          <div
            role="group"
            aria-label={`Keycap ${safeSlot + 1} color`}
            className="grid grid-cols-8 gap-2"
          >
            {FILAMENT_COLORS.map((color) => {
              const isSelected = isHexEqual(resolvedKeycaps[safeSlot] ?? '', color.hex);
              return (
                <button
                  key={color.id}
                  type="button"
                  title={color.name}
                  aria-label={`Keycap ${safeSlot + 1} color: ${color.name}`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    onChange((prev) => {
                      const next = Array.from({ length: template.keycapCount }, (_, index) => {
                        return (
                          prev.keycapColors[index] ??
                          prev.keycapColors[0] ??
                          template.defaultConfig.keycapColors[index] ??
                          '#FFE66D'
                        );
                      });
                      next[safeSlot] = color.hex;
                      return { ...prev, keycapColors: next };
                    });
                  }}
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
      )}
    </div>
  );
}
