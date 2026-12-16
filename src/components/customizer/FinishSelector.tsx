import { FILAMENT_FINISHES } from '../../data/catalog';
import type { FilamentFinish } from '../../types/customizer';

export interface FinishSelectorProps {
  finish: FilamentFinish;
  onSelectFinish: (finish: FilamentFinish) => void;
}

function getFinishOrbClass(finishId: FilamentFinish): string {
  switch (finishId) {
    case 'silk':
      return 'bg-gradient-to-br from-[#FFCAD4] via-[#FF8FAB] to-[#C8B6FF] shadow-inner';
    case 'glossy':
      return 'bg-gradient-to-br from-[#FFFFFF] via-[#3A86FF] to-[#1E293B] shadow-inner';
    default:
      return 'bg-[#9CE5C9]';
  }
}

function formatDelta(delta: number): string {
  return delta === 0 ? 'Included' : `+$${delta.toFixed(2)}`;
}

export function FinishSelector({ finish, onSelectFinish }: FinishSelectorProps) {
  return (
    <section aria-labelledby="filament-finish-heading">
      <div className="mb-2.5 flex items-center justify-between">
        <h3 id="filament-finish-heading" className="font-heading text-sm font-bold text-[#1E293B]">
          Filament Finish
        </h3>
        <span className="text-xs font-semibold text-slate-600">Surface sheen &amp; feel</span>
      </div>

      <div role="group" aria-label="Filament finish" className="grid grid-cols-1 gap-2.5">
        {FILAMENT_FINISHES.map((spec) => {
          const isSelected = finish === spec.id;
          return (
            <button
              key={spec.id}
              type="button"
              aria-label={`${spec.label} (${formatDelta(spec.priceDelta)})`}
              aria-pressed={isSelected}
              onClick={() => onSelectFinish(spec.id)}
              className={`tactile-btn flex items-start gap-3 rounded-2xl p-3 text-left ${
                isSelected
                  ? 'bg-[#FFE66D] text-[#1E293B]'
                  : 'bg-white text-[#1E293B] hover:bg-[#FFF8E7]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 h-9 w-9 shrink-0 rounded-xl border-2 border-[#1E293B] ${getFinishOrbClass(
                  spec.id,
                )}`}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-heading text-sm font-bold text-[#1E293B]">
                    {spec.label}
                  </span>
                  <span className="shrink-0 rounded-full border border-[#1E293B] bg-[#FFFDF7] px-2 py-0.5 text-[11px] font-bold text-[#1E293B]">
                    {formatDelta(spec.priceDelta)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-snug text-slate-600">{spec.description}</p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
