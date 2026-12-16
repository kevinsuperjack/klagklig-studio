import { useEffect, useRef, useState } from 'react';
import { Crown, Heart, Monitor, PawPrint, Sparkles, Star, Volume2, Zap } from 'lucide-react';

import {
  CHARM_SPECS,
  DESK_STAND_FEE,
  KEYCAP_SHAPES,
  SWITCH_SPECS,
} from '../../data/catalog';
import { playSwitchSound } from '../../utils/sound';
import type { CharmIcon, CustomConfig, ProductTemplate } from '../../types/customizer';

export interface KeycapSwitchControlsProps {
  config: CustomConfig;
  template: ProductTemplate;
  onChange: (updater: (prev: CustomConfig) => CustomConfig) => void;
}

function formatDelta(delta: number): string {
  return delta === 0 ? 'Included' : `+$${delta.toFixed(2)}`;
}

function renderCharmIcon(icon: CharmIcon) {
  switch (icon) {
    case 'star':
      return <Star className="h-4 w-4" aria-hidden="true" />;
    case 'heart':
      return <Heart className="h-4 w-4" aria-hidden="true" />;
    case 'paw':
      return <PawPrint className="h-4 w-4" aria-hidden="true" />;
    case 'bolt':
      return <Zap className="h-4 w-4" aria-hidden="true" />;
    case 'crown':
      return <Crown className="h-4 w-4" aria-hidden="true" />;
    default:
      return <Sparkles className="h-4 w-4 opacity-50" aria-hidden="true" />;
  }
}

export function KeycapSwitchControls({
  config,
  template,
  onChange,
}: KeycapSwitchControlsProps) {
  const [isPlayingSound, setIsPlayingSound] = useState(false);
  const soundTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (soundTimerRef.current !== null) {
        window.clearTimeout(soundTimerRef.current);
      }
    };
  }, []);

  const handleHearSwitch = () => {
    playSwitchSound(config.switchType);
    setIsPlayingSound(true);
    if (soundTimerRef.current !== null) {
      window.clearTimeout(soundTimerRef.current);
    }
    soundTimerRef.current = window.setTimeout(() => {
      setIsPlayingSound(false);
      soundTimerRef.current = null;
    }, 350);
  };

  return (
    <div className="space-y-5">
      {/* Keycap Shape (capability-gated) */}
      {template.supportsKeycaps && (
        <section aria-labelledby="keycap-shape-heading">
          <div className="mb-2 flex items-center justify-between">
            <h3 id="keycap-shape-heading" className="font-heading text-sm font-bold text-[#1E293B]">
              Keycap Shape
            </h3>
            <span className="text-xs font-semibold text-slate-600">MX-stem sculpted silhouette</span>
          </div>
          <div role="group" aria-label="Keycap shape" className="grid grid-cols-2 gap-2.5">
            {KEYCAP_SHAPES.map((shape) => {
              const isSelected = config.keycapShape === shape.id;
              return (
                <button
                  key={shape.id}
                  type="button"
                  aria-label={`${shape.label} (${formatDelta(shape.priceDelta)})`}
                  aria-pressed={isSelected}
                  onClick={() => onChange((prev) => ({ ...prev, keycapShape: shape.id }))}
                  className={`tactile-btn flex flex-col items-start justify-between rounded-2xl p-3 text-left ${
                    isSelected
                      ? 'bg-[#FFE66D] text-[#1E293B]'
                      : 'bg-white text-[#1E293B] hover:bg-[#FFF8E7]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1.5">
                    <span className="font-heading text-sm font-bold text-[#1E293B]">
                      {shape.label}
                    </span>
                    <span className="shrink-0 rounded-full border border-[#1E293B] bg-[#FFFDF7] px-2 py-0.5 text-[10px] font-bold text-[#1E293B]">
                      {formatDelta(shape.priceDelta)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-snug text-slate-600">{shape.description}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Mechanical Switch (capability-gated) */}
      {template.supportsSwitch && (
        <section aria-labelledby="mechanical-switch-heading">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3
              id="mechanical-switch-heading"
              className="font-heading text-sm font-bold text-[#1E293B]"
            >
              Mechanical Switch
            </h3>
            <button
              type="button"
              onClick={handleHearSwitch}
              className={`tactile-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-[#1E293B] ${
                isPlayingSound ? 'bg-[#9CE5C9]' : 'bg-[#FFE66D]'
              }`}
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hear Switch</span>
            </button>
          </div>

          <div role="group" aria-label="Mechanical switch" className="grid grid-cols-1 gap-2.5">
            {SWITCH_SPECS.map((sw) => {
              const isSelected = config.switchType === sw.id;
              return (
                <button
                  key={sw.id}
                  type="button"
                  aria-label={`${sw.label} — ${sw.feel}, ${sw.actuationForce} (${formatDelta(sw.priceDelta)})`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    playSwitchSound(sw.id);
                    onChange((prev) => ({ ...prev, switchType: sw.id }));
                  }}
                  className={`tactile-btn flex items-start gap-3 rounded-2xl p-3 text-left ${
                    isSelected
                      ? 'bg-[#FFE66D] text-[#1E293B]'
                      : 'bg-white text-[#1E293B] hover:bg-[#FFF8E7]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#1E293B] bg-white"
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-sm border border-[#1E293B]"
                      style={{ backgroundColor: sw.stemColor }}
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-heading text-sm font-bold text-[#1E293B]">
                          {sw.label}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {sw.feel} · {sw.actuationForce}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#1E293B] bg-[#FFFDF7] px-2 py-0.5 text-[11px] font-bold text-[#1E293B]">
                        {formatDelta(sw.priceDelta)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-snug text-slate-600">{sw.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Side Charm Icon (capability-gated) */}
      {template.supportsCharm && (
        <section aria-labelledby="charm-icon-heading">
          <div className="mb-2 flex items-center justify-between">
            <h3 id="charm-icon-heading" className="font-heading text-sm font-bold text-[#1E293B]">
              Side Charm
            </h3>
            <span className="text-xs font-semibold text-slate-600">3D printed accent charm</span>
          </div>

          <div role="group" aria-label="Side charm" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {CHARM_SPECS.map((charm) => {
              const isSelected = config.charmIcon === charm.id;
              return (
                <button
                  key={charm.id}
                  type="button"
                  aria-label={`${charm.label} (${formatDelta(charm.priceDelta)})`}
                  aria-pressed={isSelected}
                  onClick={() => onChange((prev) => ({ ...prev, charmIcon: charm.id }))}
                  className={`tactile-btn flex flex-col items-start justify-between rounded-2xl p-2.5 text-left ${
                    isSelected
                      ? 'bg-[#FFE66D] text-[#1E293B]'
                      : 'bg-white text-[#1E293B] hover:bg-[#FFF8E7]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#1E293B] bg-[#FFFDF7] text-[#1E293B]">
                      {renderCharmIcon(charm.id)}
                    </span>
                    <span className="rounded-full border border-[#1E293B] bg-[#FFFDF7] px-2 py-0.5 text-[10px] font-bold text-[#1E293B]">
                      {formatDelta(charm.priceDelta)}
                    </span>
                  </div>
                  <span className="mt-2 font-heading text-xs font-bold text-[#1E293B]">
                    {charm.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Matching Desk Stand (nfc-badge only) */}
      {template.supportsDeskStand && (
        <section aria-labelledby="desk-stand-heading">
          <div className="mb-2 flex items-center justify-between">
            <h3 id="desk-stand-heading" className="font-heading text-sm font-bold text-[#1E293B]">
              Desk Display Stand
            </h3>
            <span className="rounded-full border border-[#1E293B] bg-[#C8B6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1E293B]">
              +${DESK_STAND_FEE.toFixed(2)}
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={config.includeDeskStand}
            aria-label="Include Matching Desk Stand"
            onClick={() =>
              onChange((prev) => ({ ...prev, includeDeskStand: !prev.includeDeskStand }))
            }
            className={`tactile-btn flex w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left ${
              config.includeDeskStand
                ? 'bg-[#9CE5C9] text-[#1E293B]'
                : 'bg-white text-[#1E293B] hover:bg-[#FFF8E7]'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#1E293B] bg-[#FFFDF7]">
                <Monitor className="h-4 w-4 text-[#1E293B]" aria-hidden="true" />
              </span>
              <div>
                <span className="block font-heading text-sm font-bold text-[#1E293B]">
                  Matching Desk Stand
                </span>
                <span className="block text-xs text-slate-700">
                  Color-matched angled cradle for countertop or desk tap
                </span>
              </div>
            </div>
            <span className="shrink-0 rounded-full border-2 border-[#1E293B] bg-white px-2.5 py-1 text-xs font-bold text-[#1E293B]">
              {config.includeDeskStand ? 'Included' : 'Off'}
            </span>
          </button>
        </section>
      )}
    </div>
  );
}
