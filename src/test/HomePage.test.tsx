import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import type { CustomizerCanvasProps } from '../components/canvas/CustomizerCanvas';
import { Layout } from '../components/layout/Layout';
import { FILAMENT_COLORS, PRODUCT_TEMPLATES, PRODUCT_TEMPLATE_MAP } from '../data/catalog';
import { CART_STORAGE_KEY, CartProvider } from '../context/CartContext';
import { HomePage } from '../pages/HomePage';
import { calculatePricingBreakdown } from '../utils/pricing';

const { mockPlaySwitchSound } = vi.hoisted(() => ({
  mockPlaySwitchSound: vi.fn(),
}));

vi.mock('../utils/sound', () => ({
  playSwitchSound: mockPlaySwitchSound,
}));

vi.mock('../components/canvas/CustomizerCanvas', () => ({
  CustomizerCanvas: ({
    config,
    compact,
    initialAutoRotate,
    className,
  }: CustomizerCanvasProps) => (
    <div
      data-testid="mock-customizer-canvas"
      data-product-id={config.productId}
      data-compact={String(Boolean(compact))}
      data-auto-rotate={String(Boolean(initialAutoRotate))}
      className={className}
    >
      {config.productId}
    </div>
  ),
}));

function StudioRouteEcho() {
  const location = useLocation();
  return <div data-testid="studio-route-echo">{location.pathname}</div>;
}

function renderStorefront(initialEntries: string[] = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <CartProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/custom" element={<StudioRouteEcho />} />
            <Route path="/custom/:slug" element={<StudioRouteEcho />} />
          </Route>
        </Routes>
      </CartProvider>
    </MemoryRouter>,
  );
}

describe('Storefront Layout & HomePage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    mockPlaySwitchSound.mockReset();
  });

  it('renders Navbar links, Footer disclaimer, and live totalQuantity cart badge', async () => {
    const user = userEvent.setup();
    const defaultConfig = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    const pricing = calculatePricingBreakdown(defaultConfig);

    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'seed-1',
          config: defaultConfig,
          quantity: 2,
          unitPrice: pricing.unitPrice,
          pricing,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
      ]),
    );

    renderStorefront(['/']);

    const header = screen.getByRole('banner');
    expect(within(header).getByText('KLAGKLIG')).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: 'Shop' })).toHaveAttribute('href', '/#shop');
    expect(within(header).getByRole('link', { name: '3D Studio' })).toHaveAttribute(
      'href',
      '/custom',
    );
    expect(within(header).getByRole('link', { name: 'Materials' })).toHaveAttribute(
      'href',
      '/#materials',
    );
    expect(within(header).getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '/#faq');

    expect(screen.getByTestId('cart-badge')).toHaveTextContent('2');

    // Mobile menu is conditionally rendered only when toggled
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    expect(screen.getByRole('navigation', { name: 'Mobile navigation' })).toBeInTheDocument();

    // Cart button opens CartDrawer
    await user.click(screen.getByRole('button', { name: /Open cart, 2 items/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Your Studio Cart')).toBeInTheDocument();

    // Footer renders quick links, WhatsApp inquiry link, and demo disclaimer
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: '3D Studio' })).toHaveAttribute(
      'href',
      '/custom',
    );
    const whatsappLink = within(footer).getByRole('link', { name: /Chat on WhatsApp/i });
    expect(whatsappLink).toHaveAttribute('target', '_blank');
    expect(whatsappLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(within(footer).getByText(/no real payments are processed/i)).toBeInTheDocument();
  });

  it('supports cross-route hash navigation from /custom back to HomePage sections via scrollIntoView', async () => {
    const user = userEvent.setup();
    const scrollIntoViewSpy = vi.fn();
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(scrollIntoViewSpy);

    renderStorefront(['/custom']);
    expect(screen.getByTestId('studio-route-echo')).toHaveTextContent('/custom');

    const header = screen.getByRole('banner');
    await user.click(within(header).getByRole('link', { name: 'Materials' }));

    const materialsSection = document.getElementById('materials');
    expect(materialsSection).not.toBeNull();
    expect(scrollIntoViewSpy).toHaveBeenCalled();

    scrollIntoViewSpy.mockClear();
    await user.click(within(header).getByRole('link', { name: 'Shop' }));
    expect(scrollIntoViewSpy).toHaveBeenCalled();
  });

  it('renders hero CTAs, compact auto-rotating CustomizerCanvas, and 4-template preview switcher', async () => {
    const user = userEvent.setup();
    const scrollIntoViewSpy = vi.fn();
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(scrollIntoViewSpy);

    renderStorefront(['/']);

    expect(screen.getByRole('link', { name: /Launch 3D Studio/i })).toHaveAttribute(
      'href',
      '/custom',
    );

    const browseLink = screen.getByRole('link', { name: /Browse Templates/i });
    expect(browseLink).toHaveAttribute('href', '#shop');
    await user.click(browseLink);
    expect(scrollIntoViewSpy).toHaveBeenCalled();

    const canvas = screen.getByTestId('mock-customizer-canvas');
    expect(canvas).toHaveAttribute('data-product-id', 'single-clicker');
    expect(canvas).toHaveAttribute('data-compact', 'true');
    expect(canvas).toHaveAttribute('data-auto-rotate', 'true');
    expect(canvas.className).toContain('h-[320px]');

    const switcher = screen.getByRole('group', { name: 'Preview 3D product template' });
    await user.click(within(switcher).getByRole('button', { name: '4-Key Fidget Bar' }));
    expect(canvas).toHaveAttribute('data-product-id', 'fidget-bar');
    expect(screen.getByRole('link', { name: /Customize This/i })).toHaveAttribute(
      'href',
      '/custom/fidget-bar',
    );

    await user.click(within(switcher).getByRole('button', { name: 'NFC Tap Badge' }));
    expect(canvas).toHaveAttribute('data-product-id', 'nfc-badge');
    expect(screen.getByRole('link', { name: /Customize This/i })).toHaveAttribute(
      'href',
      '/custom/nfc-badge',
    );
  });

  it('renders all 4 product cards in #shop with dimensions, unique base prices, and /custom/:slug links', () => {
    renderStorefront(['/']);

    const shopSection = document.getElementById('shop');
    expect(shopSection).not.toBeNull();
    const shop = within(shopSection!);

    for (const template of PRODUCT_TEMPLATES) {
      expect(shop.getByRole('heading', { name: template.name })).toBeInTheDocument();
      expect(shop.getByText(template.shortTagline)).toBeInTheDocument();
      expect(shop.getByText(template.dimensionsMm)).toBeInTheDocument();
      expect(shop.getByText(`$${template.basePrice.toFixed(2)}`)).toBeInTheDocument();
    }

    const customizeLinks = shop.getAllByRole('link', { name: /Customize in 3D/i });
    expect(customizeLinks).toHaveLength(4);
    expect(customizeLinks.map((el) => el.getAttribute('href'))).toEqual([
      '/custom/single-clicker',
      '/custom/fidget-bar',
      '/custom/name-keychain',
      '/custom/nfc-badge',
    ]);
  });

  it('renders filament finishes, 16 filament colors, and triggers playSwitchSound for each switch type', async () => {
    const user = userEvent.setup();
    renderStorefront(['/']);

    const materialsSection = document.getElementById('materials');
    expect(materialsSection).not.toBeNull();
    const materials = within(materialsSection!);

    expect(materials.getByText('Matte PLA')).toBeInTheDocument();
    expect(materials.getByText('Silk PLA')).toBeInTheDocument();
    expect(materials.getByText('Glossy PETG')).toBeInTheDocument();

    for (const color of FILAMENT_COLORS) {
      expect(materials.getByText(color.name)).toBeInTheDocument();
    }

    expect(materials.getByText('Clicky Blue')).toBeInTheDocument();
    expect(materials.getByText('60g')).toBeInTheDocument();
    expect(materials.getByText('Tactile Brown')).toBeInTheDocument();
    expect(materials.getByText('55g')).toBeInTheDocument();
    expect(materials.getByText('Linear Red')).toBeInTheDocument();
    expect(materials.getByText('45g')).toBeInTheDocument();

    await user.click(materials.getByRole('button', { name: 'Test Clicky Blue sound' }));
    await user.click(materials.getByRole('button', { name: 'Test Tactile Brown sound' }));
    await user.click(materials.getByRole('button', { name: 'Test Linear Red sound' }));

    expect(mockPlaySwitchSound).toHaveBeenCalledTimes(3);
    expect(mockPlaySwitchSound).toHaveBeenNthCalledWith(1, 'clicky-blue');
    expect(mockPlaySwitchSound).toHaveBeenNthCalledWith(2, 'tactile-brown');
    expect(mockPlaySwitchSound).toHaveBeenNthCalledWith(3, 'linear-red');
  });

  it('renders 4-step workflow and accessible FAQ accordion covering NFC, durability, lead time, and bulk orders', async () => {
    const user = userEvent.setup();
    renderStorefront(['/']);

    const faqSection = document.getElementById('faq');
    expect(faqSection).not.toBeNull();
    const faq = within(faqSection!);

    expect(faq.getByText('1. Design in 3D')).toBeInTheDocument();
    expect(faq.getByText('2. Multi-Color Print')).toBeInTheDocument();
    expect(faq.getByText('3. Hand-Assembled Switches')).toBeInTheDocument();
    expect(faq.getByText('4. Shipped')).toBeInTheDocument();

    const nfcButton = faq.getByRole('button', { name: /NFC Tap Badges compatible/i });
    const durabilityButton = faq.getByRole('button', { name: /How durable/i });
    const leadTimeButton = faq.getByRole('button', { name: /lead time/i });
    const bulkButton = faq.getByRole('button', { name: /bulk, team, or event/i });

    expect(nfcButton).toHaveAttribute('aria-expanded', 'false');
    expect(durabilityButton).toHaveAttribute('aria-expanded', 'false');
    expect(leadTimeButton).toHaveAttribute('aria-expanded', 'false');
    expect(bulkButton).toHaveAttribute('aria-expanded', 'false');

    await user.click(nfcButton);
    expect(nfcButton).toHaveAttribute('aria-expanded', 'true');
    const panelId = nfcButton.getAttribute('aria-controls');
    expect(panelId).toBeTruthy();
    const region = faq.getByRole('region');
    expect(region).toHaveAttribute('id', panelId!);
    expect(region).toHaveTextContent(/NTAG215/i);

    await user.click(nfcButton);
    expect(nfcButton).toHaveAttribute('aria-expanded', 'false');
    expect(faq.queryByRole('region')).not.toBeInTheDocument();
  });
});
