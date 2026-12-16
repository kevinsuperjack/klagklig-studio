import { useEffect, useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';

import {
  CHARM_SPEC_MAP,
  FILAMENT_FINISH_MAP,
  FONT_OPTION_MAP,
  formatColorWithLabel,
  getOwnMapValue,
  getProductTemplate,
  HARDWARE_FINISH_MAP,
  KEYCAP_SHAPE_MAP,
  SWITCH_SPEC_MAP,
} from '../../data/catalog';
import { roundCurrency } from '../../utils/pricing';
import type { CartItem } from '../../types/customizer';

export interface CartItemRowProps {
  item: CartItem;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
}

export function CartItemRow({ item, onUpdateQuantity, onRemove }: CartItemRowProps) {
  const { config } = item;
  const template = getProductTemplate(config.productId);
  const finishSpec = getOwnMapValue(
    FILAMENT_FINISH_MAP,
    config.finish,
    FILAMENT_FINISH_MAP.matte,
  );
  const fontOption = getOwnMapValue(FONT_OPTION_MAP, config.fontId, FONT_OPTION_MAP.jua);
  const switchSpec = getOwnMapValue(
    SWITCH_SPEC_MAP,
    config.switchType,
    SWITCH_SPEC_MAP['clicky-blue'],
  );
  const keycapSpec = getOwnMapValue(
    KEYCAP_SHAPE_MAP,
    config.keycapShape,
    KEYCAP_SHAPE_MAP.dsa,
  );
  const charmSpec = getOwnMapValue(CHARM_SPEC_MAP, config.charmIcon, CHARM_SPEC_MAP.none);
  const hardwareSpec = getOwnMapValue(
    HARDWARE_FINISH_MAP,
    config.hardwareFinish,
    HARDWARE_FINISH_MAP.silver,
  );

  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [item.thumbnailDataUrl]);

  const trimmedThumbnail = item.thumbnailDataUrl.trim();
  const hasThumbnail = /^data:image\//i.test(trimmedThumbnail) && !imgFailed;
  const unitPrice = roundCurrency(item.unitPrice);
  const lineTotal = roundCurrency(item.unitPrice * item.quantity);
  const trimmedText = config.text.trim();
  const trimmedNfcUrl = config.nfcUrl?.trim() ?? '';

  const resolvedKeycapColors = template.supportsKeycaps
    ? Array.from({ length: template.keycapCount }, (_, index) => {
        return (
          config.keycapColors[index] ??
          config.keycapColors[0] ??
          template.defaultConfig.keycapColors[index] ??
          '#FFE66D'
        );
      })
    : [];

  return (
    <li className="tactile-card p-4">
      <div className="flex gap-3.5">
        {hasThumbnail ? (
          <img
            src={trimmedThumbnail}
            alt={`${template.name} 3D preview`}
            onError={() => setImgFailed(true)}
            className="h-20 w-20 shrink-0 rounded-xl border-2 border-[#1E293B] bg-[#FFF8E7] object-cover"
          />
        ) : (
          <div
            data-testid="cart-item-swatch-fallback"
            className="studio-grid-bg flex h-20 w-20 shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-[#1E293B] p-1.5"
          >
            <div className="flex flex-wrap items-center justify-center gap-1">
              <span
                title={`Base: ${formatColorWithLabel(config.baseColor)}`}
                className="h-4 w-4 rounded-full border border-[#1E293B]"
                style={{ backgroundColor: config.baseColor }}
              />
              <span
                title={`Rim: ${formatColorWithLabel(config.rimColor)}`}
                className="h-4 w-4 rounded-full border border-[#1E293B]"
                style={{ backgroundColor: config.rimColor }}
              />
              {resolvedKeycapColors.map((hex, index) => (
                <span
                  key={`${hex}-${index}`}
                  title={`Keycap ${index + 1}: ${formatColorWithLabel(hex)}`}
                  className="h-3.5 w-3.5 rounded-sm border border-[#1E293B]"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            <span className="text-[10px] font-bold tracking-wide text-[#1E293B]/75 uppercase">
              3D Preview
            </span>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-heading text-base font-bold text-[#1E293B]">
                {template.name}
              </h3>
              <p className="text-xs font-medium text-slate-500">{template.dimensionsMm}</p>
            </div>
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              aria-label={`Remove ${template.name}`}
              className="rounded-lg border border-transparent p-1.5 text-slate-500 transition-colors hover:border-[#1E293B] hover:bg-[#FF8FAB]/30 hover:text-[#1E293B]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#1E293B]/25 bg-[#FFF8E7] px-2 py-0.5 font-medium text-[#1E293B]">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full border border-[#1E293B]"
                style={{ backgroundColor: config.baseColor }}
              />
              Base: {formatColorWithLabel(config.baseColor)}
            </span>

            <span className="inline-flex items-center gap-1 rounded-full border border-[#1E293B]/25 bg-[#FFF8E7] px-2 py-0.5 font-medium text-[#1E293B]">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full border border-[#1E293B]"
                style={{ backgroundColor: config.rimColor }}
              />
              Rim: {formatColorWithLabel(config.rimColor)}
            </span>

            <span className="rounded-full border border-[#1E293B]/25 bg-white px-2 py-0.5 font-medium text-[#1E293B]">
              Finish: {finishSpec.label}
            </span>

            <span className="rounded-full border border-[#1E293B]/25 bg-white px-2 py-0.5 font-medium text-[#1E293B]">
              {trimmedText
                ? `Text: "${trimmedText}" · ${fontOption.label} · ${formatColorWithLabel(config.textColor)}`
                : 'Text: (none)'}
            </span>

            {template.supportsKeycaps && (
              <>
                {template.id === 'fidget-bar' ? (
                  <span className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[#1E293B]/25 bg-white px-2 py-0.5 font-medium text-[#1E293B]">
                    <span>Keycaps:</span>
                    {resolvedKeycapColors.map((hex, index) => (
                      <span key={`${hex}-${index}`} className="inline-flex items-center gap-1">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-sm border border-[#1E293B]"
                          style={{ backgroundColor: hex }}
                        />
                        <span>{formatColorWithLabel(hex)}</span>
                        {index < resolvedKeycapColors.length - 1 ? ',' : ''}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#1E293B]/25 bg-white px-2 py-0.5 font-medium text-[#1E293B]">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-sm border border-[#1E293B]"
                      style={{ backgroundColor: resolvedKeycapColors[0] }}
                    />
                    Keycap: {formatColorWithLabel(resolvedKeycapColors[0])}
                  </span>
                )}
                <span className="rounded-full border border-[#1E293B]/25 bg-white px-2 py-0.5 font-medium text-[#1E293B]">
                  Shape: {keycapSpec.label}
                </span>
              </>
            )}

            {template.supportsSwitch && (
              <span className="rounded-full border border-[#1E293B]/25 bg-[#9CE5C9]/35 px-2 py-0.5 font-medium text-[#1E293B]">
                Switch: {switchSpec.label}
              </span>
            )}

            {template.supportsCharm && charmSpec.id !== 'none' && (
              <span className="rounded-full border border-[#1E293B]/25 bg-[#FF8FAB]/25 px-2 py-0.5 font-medium text-[#1E293B]">
                Charm: {charmSpec.label}
              </span>
            )}

            {template.supportsKeyring && (
              <span className="rounded-full border border-[#1E293B]/25 bg-white px-2 py-0.5 font-medium text-[#1E293B]">
                Hardware: {config.includeKeyring ? hardwareSpec.label : 'No keyring'}
              </span>
            )}

            {template.supportsDeskStand && (
              <span className="rounded-full border border-[#1E293B]/25 bg-[#C8B6FF]/35 px-2 py-0.5 font-medium text-[#1E293B]">
                Desk Stand: {config.includeDeskStand ? 'Yes' : 'No'}
              </span>
            )}

            {template.supportsDeskStand && trimmedNfcUrl.length > 0 && (
              <span className="max-w-full truncate rounded-full border border-[#1E293B]/25 bg-white px-2 py-0.5 font-medium text-[#1E293B]">
                NFC Link: {trimmedNfcUrl}
              </span>
            )}
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5">
            <div className="inline-flex items-center gap-1 rounded-full border-2 border-[#1E293B] bg-[#FFF8E7] p-0.5">
              <button
                type="button"
                onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                aria-label={`Decrease quantity of ${template.name}`}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#1E293B] transition-colors hover:bg-[#FFE66D]"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="min-w-6 text-center text-sm font-bold text-[#1E293B]">
                {item.quantity}
              </span>
              <button
                type="button"
                onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                aria-label={`Increase quantity of ${template.name}`}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#1E293B] transition-colors hover:bg-[#FFE66D]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="text-right">
              <p className="font-heading text-base font-bold text-[#1E293B]">
                ${lineTotal.toFixed(2)}
              </p>
              <p className="text-xs font-medium text-slate-500">${unitPrice.toFixed(2)} ea</p>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}
