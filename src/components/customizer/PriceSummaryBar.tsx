import { useMemo } from 'react';
import { MessageCircle, RotateCcw, ShoppingBag } from 'lucide-react';

import {
  buildWhatsAppOrderUrl,
  calculatePricingBreakdown,
  roundCurrency,
} from '../../utils/pricing';
import type { CartItem, CustomConfig } from '../../types/customizer';

export interface PriceSummaryBarProps {
  config: CustomConfig;
  onReset: () => void;
  onAddToCart: () => void;
}

export function PriceSummaryBar({ config, onReset, onAddToCart }: PriceSummaryBarProps) {
  const breakdown = useMemo(() => calculatePricingBreakdown(config), [config]);

  const whatsappUrl = useMemo(() => {
    const previewItem: CartItem = {
      id: 'studio-preview',
      config,
      quantity: 1,
      unitPrice: breakdown.unitPrice,
      pricing: breakdown,
      thumbnailDataUrl: '',
      createdAt: '',
    };
    return buildWhatsAppOrderUrl([previewItem]);
  }, [config, breakdown]);

  return (
    <section
      aria-labelledby="price-summary-heading"
      className="tactile-card bg-[#FFF8E7] p-4 sm:p-5"
    >
      <div className="flex items-baseline justify-between gap-3 border-b-2 border-[#1E293B]/15 pb-3">
        <div>
          <h2 id="price-summary-heading" className="font-heading text-base font-bold text-[#1E293B]">
            Live Studio Price
          </h2>
          <p className="text-xs text-slate-600">Printed &amp; hand-assembled to order</p>
        </div>
        <span
          data-testid="studio-unit-price"
          className="font-heading text-2xl font-bold text-[#1E293B]"
        >
          ${roundCurrency(breakdown.unitPrice).toFixed(2)}
        </span>
      </div>

      <ul aria-label="Price breakdown" className="mt-3 space-y-1.5">
        {breakdown.lineItems.map((item) => (
          <li
            key={item.label}
            className="flex items-center justify-between text-xs font-medium text-slate-700"
          >
            <span>{item.label}</span>
            <span className="font-bold text-[#1E293B]">
              ${roundCurrency(item.amount).toFixed(2)}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-4 space-y-2.5">
        <button
          type="button"
          onClick={onAddToCart}
          className="tactile-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFE66D] px-4 py-3 font-heading text-base font-bold text-[#1E293B]"
        >
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          <span>Add to Cart</span>
        </button>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={onReset}
            className="tactile-btn flex items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-sm font-bold text-[#1E293B] hover:bg-[#FFFDF7]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset to Default</span>
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="tactile-btn flex items-center justify-center gap-1.5 rounded-xl bg-[#9CE5C9] px-3.5 py-2.5 text-sm font-bold text-[#1E293B]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Order via WhatsApp</span>
          </a>
        </div>
      </div>
    </section>
  );
}
