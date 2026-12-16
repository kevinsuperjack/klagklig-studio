import { Link2 } from 'lucide-react';

import { HARDWARE_FINISHES } from '../../data/catalog';
import type { CustomConfig, ProductTemplate } from '../../types/customizer';

export interface HardwareControlsProps {
  config: CustomConfig;
  template: ProductTemplate;
  onChange: (updater: (prev: CustomConfig) => CustomConfig) => void;
}

function formatDelta(delta: number): string {
  return delta === 0 ? 'Included' : `+$${delta.toFixed(2)}`;
}

export function HardwareControls({ config, template, onChange }: HardwareControlsProps) {
  if (!template.supportsKeyring) {
    return (
      <div className="rounded-2xl border-2 border-[#1E293B] bg-[#FFF8E7] p-4 text-sm text-slate-700">
        This template does not support split keyring hardware.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Split Keyring Toggle */}
      <section aria-labelledby="keyring-toggle-heading">
        <h3 id="keyring-toggle-heading" className="mb-2 font-heading text-sm font-bold text-[#1E293B]">
          Keyring Attachment
        </h3>

        <button
          type="button"
          role="switch"
          aria-checked={config.includeKeyring}
          aria-label="Include Split Keyring"
          onClick={() => onChange((prev) => ({ ...prev, includeKeyring: !prev.includeKeyring }))}
          className={`tactile-btn flex w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left ${
            config.includeKeyring
              ? 'bg-[#9CE5C9] text-[#1E293B]'
              : 'bg-white text-[#1E293B] hover:bg-[#FFF8E7]'
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#1E293B] bg-[#FFFDF7]">
              <Link2 className="h-4 w-4 text-[#1E293B]" aria-hidden="true" />
            </span>
            <div>
              <span className="block font-heading text-sm font-bold text-[#1E293B]">
                Include Split Keyring
              </span>
              <span className="block text-xs text-slate-700">
                Heavy-duty 25mm split ring + swivel jump link
              </span>
            </div>
          </div>

          <span className="shrink-0 rounded-full border-2 border-[#1E293B] bg-white px-2.5 py-1 text-xs font-bold text-[#1E293B]">
            {config.includeKeyring ? 'On' : 'No keyring'}
          </span>
        </button>
      </section>

      {/* 4 Metallic Hardware Finishes */}
      <section aria-labelledby="hardware-finish-heading">
        <div className="mb-2 flex items-center justify-between">
          <h3 id="hardware-finish-heading" className="font-heading text-sm font-bold text-[#1E293B]">
            Keyring Hardware Finish
          </h3>
          <span className="text-xs font-semibold text-slate-600">Plated metal ring</span>
        </div>

        <div
          role="group"
          aria-label="Keyring hardware finish"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        >
          {HARDWARE_FINISHES.map((hw) => {
            const isSelected = config.hardwareFinish === hw.id;
            return (
              <button
                key={hw.id}
                type="button"
                disabled={!config.includeKeyring}
                aria-label={`${hw.label} (${formatDelta(hw.priceDelta)})`}
                aria-pressed={isSelected}
                onClick={() => onChange((prev) => ({ ...prev, hardwareFinish: hw.id }))}
                className={`tactile-btn flex items-center gap-3 rounded-2xl p-3 text-left disabled:cursor-not-allowed disabled:opacity-45 ${
                  isSelected
                    ? 'bg-[#FFE66D] text-[#1E293B]'
                    : 'bg-white text-[#1E293B] hover:bg-[#FFF8E7]'
                }`}
              >
                <span
                  aria-hidden="true"
                  style={{
                    background: `linear-gradient(135deg, rgba(255,255,255,0.55) 0%, ${hw.hex} 48%, rgba(15,23,42,0.22) 100%)`,
                  }}
                  className="h-8 w-8 shrink-0 rounded-full border-2 border-[#1E293B]"
                />
                <div className="min-w-0 flex-1">
                  <span className="block font-heading text-sm font-bold text-[#1E293B]">
                    {hw.label}
                  </span>
                  <span className="mt-0.5 inline-block rounded-full border border-[#1E293B] bg-[#FFFDF7] px-2 py-0.5 text-[10px] font-bold text-[#1E293B]">
                    {formatDelta(hw.priceDelta)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {!config.includeKeyring && (
          <p className="mt-2.5 rounded-xl border border-[#1E293B]/30 bg-[#FFF8E7] px-3 py-2 text-xs font-medium text-slate-700">
            Keyring disabled — hardware finish upgrade ($0.00) will not be applied.
          </p>
        )}
      </section>
    </div>
  );
}
