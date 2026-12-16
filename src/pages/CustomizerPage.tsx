import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Move3d, Ruler, X } from 'lucide-react';

import { CustomizerCanvas } from '../components/canvas/CustomizerCanvas';
import { CustomizerTabs } from '../components/customizer/CustomizerTabs';
import { PriceSummaryBar } from '../components/customizer/PriceSummaryBar';
import { ProductSwitcher } from '../components/customizer/ProductSwitcher';
import { useCart } from '../context/CartContext';
import { getProductTemplate, isValidProductId } from '../data/catalog';
import type {
  CustomConfig,
  CustomizerCanvasHandle,
  CustomizerTabId,
  ProductTemplate,
  ProductTemplateId,
} from '../types/customizer';

function cloneConfig(config: CustomConfig): CustomConfig {
  return {
    ...config,
    keycapColors: [...config.keycapColors],
  };
}

export function CustomizerPage() {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const { addItem, openDrawer } = useCart();

  const hasUnknownSlug = Boolean(slug && !isValidProductId(slug));
  const resolvedTemplate = getProductTemplate(slug);

  const [config, setConfig] = useState<CustomConfig>(() =>
    cloneConfig(resolvedTemplate.defaultConfig),
  );
  const [activeTab, setActiveTab] = useState<CustomizerTabId>('colors');
  const [dismissedSlugNotice, setDismissedSlugNotice] = useState<string | null>(null);

  const canvasRef = useRef<CustomizerCanvasHandle>(null);
  const skipSlugSyncTargetRef = useRef<ProductTemplateId | null>(null);
  const prevSlugRef = useRef<string | undefined>(slug);

  useEffect(() => {
    if (prevSlugRef.current === slug) {
      return;
    }
    prevSlugRef.current = slug;
    setDismissedSlugNotice(null);
    const target = getProductTemplate(slug);
    if (skipSlugSyncTargetRef.current === target.id) {
      skipSlugSyncTargetRef.current = null;
      return;
    }
    setConfig(cloneConfig(target.defaultConfig));
  }, [slug]);

  const currentTemplate = getProductTemplate(config.productId);

  const handleSelectProduct = (nextConfig: CustomConfig, template: ProductTemplate) => {
    skipSlugSyncTargetRef.current = template.id;
    setConfig(nextConfig);
    navigate(`/custom/${template.slug}`);
  };

  const handleAddToCart = () => {
    const thumbnail = canvasRef.current?.captureSnapshot() ?? '';
    addItem(config, thumbnail);
    openDrawer();
  };

  const handleResetToDefault = () => {
    const template = getProductTemplate(config.productId);
    setConfig(cloneConfig(template.defaultConfig));
  };

  const showUnknownSlugBanner = hasUnknownSlug && dismissedSlugNotice !== slug;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {showUnknownSlugBanner && (
        <div
          role="status"
          className="tactile-card mb-5 flex items-center justify-between gap-3 bg-[#FFE66D] px-4 py-3 text-sm font-semibold text-[#1E293B]"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Template &ldquo;{slug}&rdquo; was not found — loaded{' '}
              <strong>{resolvedTemplate.name}</strong> instead.
            </span>
          </div>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setDismissedSlugNotice(slug ?? null)}
            className="rounded-lg border-2 border-[#1E293B] bg-white p-1 text-[#1E293B] hover:bg-[#FFF8E7]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="tactile-pill inline-block bg-[#9CE5C9] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#1E293B]">
            3D Customizer Studio
          </span>
          <h1 className="mt-2 font-heading text-2xl font-bold text-[#1E293B] sm:text-3xl">
            {currentTemplate.name}
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">{currentTemplate.shortTagline}</p>
        </div>

        <div className="flex items-center gap-2 rounded-full border-2 border-[#1E293B] bg-[#FFF8E7] px-3.5 py-1.5 text-xs font-bold text-[#1E293B]">
          <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{currentTemplate.dimensionsMm}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left / Top: Product Switcher + Live 3D Canvas */}
        <div className="space-y-4 lg:sticky lg:top-24 lg:col-span-7">
          <ProductSwitcher config={config} onSelectProduct={handleSelectProduct} />

          <CustomizerCanvas
            ref={canvasRef}
            config={config}
            showToolbar
            showDimensions
            className="h-[380px] w-full sm:h-[460px] lg:h-[540px]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#1E293B] bg-[#FFF8E7] px-4 py-2.5 text-xs font-semibold text-slate-700">
            <span className="inline-flex items-center gap-1.5 text-[#1E293B]">
              <Move3d className="h-4 w-4" aria-hidden="true" />
              <span>Drag to orbit · Scroll to zoom · Click keycap to test</span>
            </span>
            <span className="text-slate-600">{currentTemplate.description}</span>
          </div>
        </div>

        {/* Right: Tabbed Controls + Live Price Summary */}
        <div className="space-y-5 lg:col-span-5">
          <CustomizerTabs
            template={currentTemplate}
            config={config}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onChange={setConfig}
          />

          <PriceSummaryBar
            config={config}
            onReset={handleResetToDefault}
            onAddToCart={handleAddToCart}
          />
        </div>
      </div>
    </div>
  );
}
