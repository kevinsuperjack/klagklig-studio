import { PRODUCT_TEMPLATES, adaptConfigForProduct } from '../../data/catalog';
import type { CustomConfig, ProductTemplate } from '../../types/customizer';

export interface ProductSwitcherProps {
  config: CustomConfig;
  onSelectProduct: (nextConfig: CustomConfig, template: ProductTemplate) => void;
}

export function ProductSwitcher({ config, onSelectProduct }: ProductSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Product templates"
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
    >
      {PRODUCT_TEMPLATES.map((template) => {
        const isActive = template.id === config.productId;
        return (
          <button
            key={template.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => {
              if (template.id === config.productId) {
                return;
              }
              const nextConfig = adaptConfigForProduct(config, template.id);
              onSelectProduct(nextConfig, template);
            }}
            className={`tactile-btn flex flex-col items-start justify-between rounded-2xl px-3.5 py-2.5 text-left ${
              isActive
                ? 'bg-[#FFE66D] text-[#1E293B]'
                : 'bg-white text-[#1E293B] hover:bg-[#FFF8E7]'
            }`}
          >
            <div className="flex w-full items-center justify-between gap-1.5">
              <span className="font-heading text-sm font-bold leading-tight">
                {template.name}
              </span>
              {template.badge && (
                <span className="shrink-0 rounded-full border border-[#1E293B] bg-[#9CE5C9] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#1E293B]">
                  {template.badge}
                </span>
              )}
            </div>
            <span className="mt-1 text-xs font-semibold text-slate-700">
              ${template.basePrice.toFixed(2)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
