import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import type { CustomizerCanvasProps } from '../components/canvas/CustomizerCanvas';
import { Layout } from '../components/layout/Layout';
import { CART_STORAGE_KEY, CartProvider } from '../context/CartContext';
import { PRODUCT_TEMPLATE_MAP } from '../data/catalog';
import { CustomizerPage } from '../pages/CustomizerPage';
import { App } from '../App';
import type { CustomizerCanvasHandle } from '../types/customizer';
import { buildWhatsAppOrderUrl, calculatePricingBreakdown } from '../utils/pricing';

const {
  mockPlaySwitchSound,
  mockCaptureSnapshot,
  mockResetCamera,
  mockTriggerTestClick,
  mockDownloadSnapshot,
} = vi.hoisted(() => ({
  mockPlaySwitchSound: vi.fn(),
  mockCaptureSnapshot: vi.fn(() => 'data:image/png;base64,MOCK_STUDIO_SNAPSHOT'),
  mockResetCamera: vi.fn(),
  mockTriggerTestClick: vi.fn(),
  mockDownloadSnapshot: vi.fn(),
}));

vi.mock('../utils/sound', () => ({
  playSwitchSound: mockPlaySwitchSound,
  resetAudioContext: vi.fn(),
}));

vi.mock('../components/canvas/CustomizerCanvas', async () => {
  const { forwardRef, useImperativeHandle } = await import('react');

  const CustomizerCanvas = forwardRef<CustomizerCanvasHandle, CustomizerCanvasProps>(
    function MockCustomizerCanvas(
      { config, className, compact, initialAutoRotate, onTestClick },
      ref,
    ) {
      useImperativeHandle(
        ref,
        () => ({
          captureSnapshot: mockCaptureSnapshot,
          resetCamera: mockResetCamera,
          triggerTestClick: () => {
            mockTriggerTestClick();
            onTestClick?.();
          },
          downloadSnapshot: mockDownloadSnapshot,
        }),
        [onTestClick],
      );

      return (
        <div
          data-testid="mock-customizer-canvas"
          data-product-id={config.productId}
          data-base-color={config.baseColor}
          data-rim-color={config.rimColor}
          data-keycap-colors={config.keycapColors.join(',')}
          data-text={config.text}
          data-font-id={config.fontId}
          data-text-color={config.textColor}
          data-finish={config.finish}
          data-switch-type={config.switchType}
          data-keycap-shape={config.keycapShape}
          data-charm-icon={config.charmIcon}
          data-hardware-finish={config.hardwareFinish}
          data-include-keyring={String(config.includeKeyring)}
          data-include-desk-stand={String(config.includeDeskStand)}
          data-nfc-url={config.nfcUrl ?? ''}
          data-compact={String(Boolean(compact))}
          data-auto-rotate={String(Boolean(initialAutoRotate))}
          className={className}
        >
          <span data-testid="mock-canvas-product">{config.productId}</span>
          <span data-testid="mock-canvas-text">{config.text}</span>
          {onTestClick && (
            <button
              type="button"
              data-testid="mock-canvas-test-click"
              onClick={onTestClick}
            >
              Mock Canvas Click
            </button>
          )}
        </div>
      );
    },
  );

  return { CustomizerCanvas };
});

function RouteEcho() {
  const location = useLocation();
  return <span data-testid="route-echo">{location.pathname}</span>;
}

function renderStudio(initialEntries: string[] = ['/custom']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <CartProvider>
        <RouteEcho />
        <Routes>
          <Route element={<Layout />}>
            <Route path="/custom" element={<CustomizerPage />} />
            <Route path="/custom/:slug" element={<CustomizerPage />} />
          </Route>
        </Routes>
      </CartProvider>
    </MemoryRouter>,
  );
}

function renderFullApp(path = '/') {
  window.history.pushState({}, '', path);
  return render(<App />);
}

describe('CustomizerPage & App Routing Integration', () => {
  beforeEach(() => {
    mockPlaySwitchSound.mockReset();
    mockCaptureSnapshot.mockReset();
    mockCaptureSnapshot.mockReturnValue('data:image/png;base64,MOCK_STUDIO_SNAPSHOT');
    mockResetCamera.mockReset();
    mockTriggerTestClick.mockReset();
    mockDownloadSnapshot.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('1. loads /custom with Single Clicker default configuration and no error notice', () => {
    renderStudio(['/custom']);

    const canvas = screen.getByTestId('mock-customizer-canvas');
    expect(canvas).toHaveAttribute('data-product-id', 'single-clicker');
    expect(canvas).toHaveAttribute('data-base-color', '#9CE5C9');
    expect(canvas).toHaveAttribute('data-text', 'KLAG');
    expect(canvas).toHaveAttribute('data-finish', 'matte');

    const switcher = screen.getByRole('group', { name: 'Product templates' });
    const singleBtn = within(switcher).getByRole('button', { name: /Single Clicker/i });
    expect(singleBtn).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$12.00');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it.each([
    { slug: 'single-clicker', name: 'Single Clicker', price: '$12.00' },
    { slug: 'fidget-bar', name: '4-Key Fidget Bar', price: '$24.50' },
    { slug: 'name-keychain', name: 'Custom Name Keychain', price: '$18.50' },
    { slug: 'nfc-badge', name: 'NFC Tap Badge', price: '$24.00' },
  ])('2. loads /custom/$slug with exact template defaults and price $price', ({
    slug,
    name,
    price,
  }) => {
    renderStudio([`/custom/${slug}`]);
    const template = PRODUCT_TEMPLATE_MAP[slug as keyof typeof PRODUCT_TEMPLATE_MAP];

    const canvas = screen.getByTestId('mock-customizer-canvas');
    expect(canvas).toHaveAttribute('data-product-id', template.id);
    expect(canvas).toHaveAttribute('data-base-color', template.defaultConfig.baseColor);
    expect(canvas).toHaveAttribute('data-text', template.defaultConfig.text);

    const switcher = screen.getByRole('group', { name: 'Product templates' });
    const activePill = within(switcher).getByRole('button', { name: new RegExp(name, 'i') });
    expect(activePill).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText(template.dimensionsMm)).toBeInTheDocument();
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent(price);
  });

  it('3. falls back to single-clicker on unknown :slug with a dismissible non-blocking notice', async () => {
    const user = userEvent.setup();
    renderStudio(['/custom/not-a-real-product']);

    const canvas = screen.getByTestId('mock-customizer-canvas');
    expect(canvas).toHaveAttribute('data-product-id', 'single-clicker');
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$12.00');

    const notice = screen.getByRole('status');
    expect(notice).toHaveTextContent(/not-a-real-product/i);
    expect(notice).toHaveTextContent(/Single Clicker/i);

    // Controls remain interactive even with notice visible
    await user.click(screen.getByRole('button', { name: /Silk PLA/i }));
    expect(canvas).toHaveAttribute('data-finish', 'silk');
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$14.00');

    await user.click(screen.getByRole('button', { name: /Dismiss notice/i }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('4. switches products via ProductSwitcher preserving compatible options and gating capabilities', async () => {
    const user = userEvent.setup();
    renderStudio(['/custom/single-clicker']);

    // Customize base color, finish, and text before switching
    await user.click(screen.getByRole('button', { name: 'Base color: Coral Punch' }));
    await user.click(screen.getByRole('button', { name: /Silk PLA/i }));

    // Switch to 4-Key Fidget Bar
    const switcher = screen.getByRole('group', { name: 'Product templates' });
    await user.click(within(switcher).getByRole('button', { name: /4-Key Fidget Bar/i }));

    expect(screen.getByTestId('route-echo')).toHaveTextContent('/custom/fidget-bar');
    let canvas = screen.getByTestId('mock-customizer-canvas');
    expect(canvas).toHaveAttribute('data-product-id', 'fidget-bar');
    expect(canvas).toHaveAttribute('data-base-color', '#FF6B6B');
    expect(canvas).toHaveAttribute('data-finish', 'silk');

    // Edit Keycap 2 so keycaps are multi-color, triggering +$2.00 fee
    await user.click(screen.getByRole('button', { name: /Keycap 2/i }));
    await user.click(screen.getByRole('button', { name: 'Keycap 2 color: Cobalt Blue' }));
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$26.00');

    // Click Match All -> unifies all 4 keycaps and drops +$2.00 multi-color fee
    await user.click(screen.getByRole('button', { name: /Match All/i }));
    canvas = screen.getByTestId('mock-customizer-canvas');
    expect(canvas).toHaveAttribute(
      'data-keycap-colors',
      '#3A86FF,#3A86FF,#3A86FF,#3A86FF',
    );
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$24.00');

    // Switch to NFC Tap Badge -> Desk Stand & NFC URL enabled, keycap colors hidden
    await user.click(within(switcher).getByRole('button', { name: /NFC Tap Badge/i }));
    expect(screen.getByTestId('route-echo')).toHaveTextContent('/custom/nfc-badge');
    expect(screen.queryByRole('group', { name: 'Select keycap slot' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Text & Font' }));
    const nfcInput = screen.getByLabelText(/NFC Target URL/i);
    expect(nfcInput).toHaveValue('https://klagklig.studio');
    await user.clear(nfcInput);
    await user.type(nfcInput, 'https://example.com/tap');
    expect(screen.getByTestId('mock-customizer-canvas')).toHaveAttribute(
      'data-nfc-url',
      'https://example.com/tap',
    );

    await user.click(screen.getByRole('tab', { name: 'Charms & Extras' }));
    expect(screen.getByRole('switch', { name: /Include Matching Desk Stand/i })).toBeInTheDocument();

    // Switch to Custom Name Keychain -> keycaps, switches, desk stand, NFC URL hidden; charms visible
    await user.click(within(switcher).getByRole('button', { name: /Custom Name Keychain/i }));
    expect(screen.getByTestId('route-echo')).toHaveTextContent('/custom/name-keychain');
    expect(
      screen.queryByRole('switch', { name: /Include Matching Desk Stand/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Keycap shape' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Mechanical switch' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Side charm' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Text & Font' }));
    expect(screen.queryByLabelText(/NFC Target URL/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Colors & Finish' }));
    expect(screen.queryByRole('group', { name: 'Keycap color' })).not.toBeInTheDocument();
  });

  it('5. updates live price accurately across finishes, shapes, switches, charms, hardware, and desk stand', async () => {
    const user = userEvent.setup();
    renderStudio(['/custom/single-clicker']);

    // Base $12.00
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$12.00');

    // Finish: Silk (+$2.00 -> $14.00) -> Glossy (+$3.00 -> $15.00)
    await user.click(screen.getByRole('button', { name: /Silk PLA/i }));
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$14.00');
    await user.click(screen.getByRole('button', { name: /Glossy PETG/i }));
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$15.00');

    // Keycaps & Switch tab: Cat Ear (+$2.00 -> $17.00), Tactile Brown (+$0.50 -> $17.50), Cat Paw (+$2.00 -> $19.50)
    await user.click(screen.getByRole('tab', { name: 'Keycaps & Switch' }));
    await user.click(screen.getByRole('button', { name: /Cat Ear/i }));
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$17.00');

    await user.click(screen.getByRole('button', { name: /Tactile Brown/i }));
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$17.50');

    await user.click(screen.getByRole('button', { name: /Cat Paw/i }));
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$19.50');

    // Hardware tab: Rose Gold (+$1.50 -> $21.00), then toggle keyring off (-$1.50 -> $19.50)
    await user.click(screen.getByRole('tab', { name: 'Hardware' }));
    await user.click(screen.getByRole('button', { name: /Rose Gold/i }));
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$21.00');

    const keyringSwitch = screen.getByRole('switch', { name: /Include Split Keyring/i });
    await user.click(keyringSwitch);
    expect(keyringSwitch).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$19.50');
    expect(screen.getByRole('button', { name: /Rose Gold/i })).toBeDisabled();
    expect(screen.getByTestId('mock-customizer-canvas')).toHaveAttribute(
      'data-hardware-finish',
      'rose-gold',
    );

    // Toggle keyring back on -> Rose Gold fee +$1.50 restores ($21.00)
    await user.click(keyringSwitch);
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$21.00');

    // Verify NFC Badge Desk Stand toggle (+$2.50 / -$2.50)
    const switcher = screen.getByRole('group', { name: 'Product templates' });
    await user.click(within(switcher).getByRole('button', { name: /NFC Tap Badge/i }));
    await user.click(screen.getByRole('tab', { name: 'Charms & Extras' }));
    const standSwitch = screen.getByRole('switch', { name: /Include Matching Desk Stand/i });
    expect(standSwitch).toHaveAttribute('aria-checked', 'false');
    await user.click(standSwitch);
    expect(standSwitch).toHaveAttribute('aria-checked', 'true');
    const expectedAfterStandOn = screen.getByTestId('studio-unit-price').textContent;
    await user.click(standSwitch);
    expect(standSwitch).toHaveAttribute('aria-checked', 'false');
    const expectedAfterStandOff = screen.getByTestId('studio-unit-price').textContent;
    expect(
      Number(expectedAfterStandOn?.replace('$', '')) -
        Number(expectedAfterStandOff?.replace('$', '')),
    ).toBeCloseTo(2.5, 2);
  });

  it('6. enforces Unicode code-point text clamping (ASCII & emoji), updates counter, 5 fonts & text color', async () => {
    const user = userEvent.setup();
    renderStudio(['/custom/single-clicker']);

    await user.click(screen.getByRole('tab', { name: 'Text & Font' }));
    const textInput = screen.getByLabelText(/Raised 3D Text/i) as HTMLInputElement;
    expect(textInput).not.toHaveAttribute('maxlength');
    expect(screen.getByTestId('text-char-counter')).toHaveTextContent('4/8');

    // Clamp 10 ASCII characters to 8
    fireEvent.change(textInput, { target: { value: 'ABCDEFGHIJ' } });
    expect(textInput.value).toBe('ABCDEFGH');
    expect(screen.getByTestId('text-char-counter')).toHaveTextContent('8/8');
    expect(screen.getByTestId('mock-customizer-canvas')).toHaveAttribute('data-text', 'ABCDEFGH');

    // Clamp 9 multi-byte emoji code points (18 UTF-16 units) to 8 code points
    fireEvent.change(textInput, { target: { value: '🔥🎉✨🚀💎🎈🎁🎀🎨' } });
    expect(Array.from(textInput.value)).toHaveLength(8);
    expect(textInput.value).toBe('🔥🎉✨🚀💎🎈🎁🎀');
    expect(screen.getByTestId('text-char-counter')).toHaveTextContent('8/8');

    // Clear button sets empty string cleanly
    await user.click(screen.getByRole('button', { name: /Clear custom text/i }));
    expect(textInput.value).toBe('');
    expect(screen.getByTestId('text-char-counter')).toHaveTextContent('0/8');

    // Test all 5 fonts
    const fontCases: Array<{ label: RegExp; id: string }> = [
      { label: /^Jua\b/i, id: 'jua' },
      { label: /^Chewy\b/i, id: 'chewy' },
      { label: /^Dela Gothic One\b/i, id: 'dela-gothic-one' },
      { label: /^Space Grotesk\b/i, id: 'space-grotesk' },
      { label: /^Inter\b/i, id: 'inter' },
    ];
    for (const fontCase of fontCases) {
      await user.click(screen.getByRole('button', { name: fontCase.label }));
      expect(screen.getByTestId('mock-customizer-canvas')).toHaveAttribute(
        'data-font-id',
        fontCase.id,
      );
    }

    // Text color swatch
    await user.click(screen.getByRole('button', { name: 'Text color: Coral Punch' }));
    expect(screen.getByTestId('mock-customizer-canvas')).toHaveAttribute(
      'data-text-color',
      '#FF6B6B',
    );
  });

  it('7. triggers playSwitchSound via Hear Switch for switch-supporting products only', async () => {
    const user = userEvent.setup();
    renderStudio(['/custom/single-clicker']);

    await user.click(screen.getByRole('tab', { name: 'Keycaps & Switch' }));
    await user.click(screen.getByRole('button', { name: /Hear Switch/i }));
    expect(mockPlaySwitchSound).toHaveBeenCalledTimes(1);
    expect(mockPlaySwitchSound).toHaveBeenCalledWith('clicky-blue');

    await user.click(screen.getByRole('button', { name: /Linear Red/i }));
    await user.click(screen.getByRole('button', { name: /Hear Switch/i }));
    expect(mockPlaySwitchSound).toHaveBeenCalledTimes(3);
    expect(mockPlaySwitchSound).toHaveBeenLastCalledWith('linear-red');

    // Absent on name-keychain & nfc-badge
    const switcher = screen.getByRole('group', { name: 'Product templates' });
    await user.click(within(switcher).getByRole('button', { name: /Custom Name Keychain/i }));
    expect(screen.queryByRole('button', { name: /Hear Switch/i })).not.toBeInTheDocument();

    await user.click(within(switcher).getByRole('button', { name: /NFC Tap Badge/i }));
    expect(screen.queryByRole('button', { name: /Hear Switch/i })).not.toBeInTheDocument();
  });

  it('8. provides accessible tablist, arrow-key navigation, and capability-aware tab labels', async () => {
    const user = userEvent.setup();
    renderStudio(['/custom/single-clicker']);

    const tablist = screen.getByRole('tablist', { name: 'Customizer sections' });
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(4);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[0]).toHaveAttribute('tabindex', '0');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false');
    expect(tabs[1]).toHaveAttribute('tabindex', '-1');

    // ArrowRight moves focus & selection to Text & Font
    tabs[0].focus();
    await user.keyboard('{ArrowRight}');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Text & Font' })).toBeVisible();

    // End moves to Hardware; Home returns to Colors & Finish
    await user.keyboard('{End}');
    expect(tabs[3]).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Home}');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');

    // Tab 3 label changes from Keycaps & Switch -> Charms & Extras on name-keychain
    expect(screen.getByRole('tab', { name: 'Keycaps & Switch' })).toBeInTheDocument();
    const switcher = screen.getByRole('group', { name: 'Product templates' });
    await user.click(within(switcher).getByRole('button', { name: /Custom Name Keychain/i }));
    expect(screen.getByRole('tab', { name: 'Charms & Extras' })).toBeInTheDocument();
  });

  it('9. Add to Cart captures 3D snapshot, opens CartDrawer, persists to localStorage, and handles empty fallback', async () => {
    const user = userEvent.setup();
    renderStudio(['/custom/single-clicker']);

    // Silk (+$2) + Cat Ear (+$2) + Star (+$1.50) => $17.50
    await user.click(screen.getByRole('button', { name: /Silk PLA/i }));
    await user.click(screen.getByRole('tab', { name: 'Keycaps & Switch' }));
    await user.click(screen.getByRole('button', { name: /Cat Ear/i }));
    await user.click(screen.getByRole('button', { name: /Star/i }));

    await user.click(screen.getByRole('button', { name: /Add to Cart/i }));
    expect(mockCaptureSnapshot).toHaveBeenCalledTimes(1);

    const drawer = screen.getByRole('dialog', { name: /Your Studio Cart/i });
    expect(drawer).toBeInTheDocument();
    const previewImg = within(drawer).getByAltText(/Single Clicker 3D preview/i);
    expect(previewImg).toHaveAttribute('src', 'data:image/png;base64,MOCK_STUDIO_SNAPSHOT');
    expect(within(drawer).getAllByText('$17.50').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('cart-badge')).toHaveTextContent('1');

    const stored = window.localStorage.getItem(CART_STORAGE_KEY);
    expect(stored).not.toBeNull();
    expect(stored).toContain('MOCK_STUDIO_SNAPSHOT');

    // Empty snapshot fallback on a different config
    await user.click(within(drawer).getByRole('button', { name: /Close cart/i }));
    mockCaptureSnapshot.mockReturnValueOnce('');
    await user.click(screen.getByRole('button', { name: /Crown/i }));
    await user.click(screen.getByRole('button', { name: /Add to Cart/i }));

    const reopenedDrawer = screen.getByRole('dialog', { name: /Your Studio Cart/i });
    expect(within(reopenedDrawer).getByTestId('cart-item-swatch-fallback')).toBeInTheDocument();
  });

  it('10. Reset to Default restores all customized options, text counter, and unit price', async () => {
    const user = userEvent.setup();
    renderStudio(['/custom/single-clicker']);

    await user.click(screen.getByRole('button', { name: 'Base color: Coral Punch' }));
    await user.click(screen.getByRole('button', { name: /Glossy PETG/i }));
    await user.click(screen.getByRole('tab', { name: 'Text & Font' }));
    const textInput = screen.getByLabelText(/Raised 3D Text/i);
    await user.clear(textInput);
    await user.type(textInput, 'HELLO');

    await user.click(screen.getByRole('tab', { name: 'Keycaps & Switch' }));
    await user.click(screen.getByRole('button', { name: /Linear Red/i }));
    await user.click(screen.getByRole('button', { name: /Crown/i }));

    await user.click(screen.getByRole('tab', { name: 'Hardware' }));
    await user.click(screen.getByRole('button', { name: /Rose Gold/i }));

    expect(screen.getByTestId('studio-unit-price')).not.toHaveTextContent('$12.00');

    await user.click(screen.getByRole('button', { name: /Reset to Default/i }));

    const defaults = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    const canvas = screen.getByTestId('mock-customizer-canvas');
    expect(canvas).toHaveAttribute('data-base-color', defaults.baseColor);
    expect(canvas).toHaveAttribute('data-rim-color', defaults.rimColor);
    expect(canvas).toHaveAttribute('data-keycap-colors', defaults.keycapColors.join(','));
    expect(canvas).toHaveAttribute('data-text', defaults.text);
    expect(canvas).toHaveAttribute('data-finish', defaults.finish);
    expect(canvas).toHaveAttribute('data-switch-type', defaults.switchType);
    expect(canvas).toHaveAttribute('data-charm-icon', defaults.charmIcon);
    expect(canvas).toHaveAttribute('data-hardware-finish', defaults.hardwareFinish);
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$12.00');

    await user.click(screen.getByRole('tab', { name: 'Text & Font' }));
    expect(screen.getByLabelText(/Raised 3D Text/i)).toHaveValue('KLAG');
    expect(screen.getByTestId('text-char-counter')).toHaveTextContent('4/8');
  });

  it('11. generates a valid quick Order via WhatsApp URL in PriceSummaryBar', () => {
    renderStudio(['/custom/nfc-badge']);

    const whatsappLink = screen.getByRole('link', { name: /Order via WhatsApp/i });
    expect(whatsappLink).toHaveAttribute('target', '_blank');
    expect(whatsappLink).toHaveAttribute('rel', 'noopener noreferrer');

    const defaultConfig = PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig;
    const pricing = calculatePricingBreakdown(defaultConfig);
    const expectedUrl = buildWhatsAppOrderUrl([
      {
        id: 'studio-preview',
        config: defaultConfig,
        quantity: 1,
        unitPrice: pricing.unitPrice,
        pricing,
        thumbnailDataUrl: '',
        createdAt: '',
      },
    ]);

    const href = whatsappLink.getAttribute('href') ?? '';
    expect(href).toBe(expectedUrl);

    const decoded = decodeURIComponent(href.split('text=')[1] ?? '');
    expect(decoded).toContain('NFC Tap Badge');
    expect(decoded).toContain(defaultConfig.text);
    expect(decoded).toContain('Glossy PETG');
    expect(decoded).toContain(`$${pricing.unitPrice.toFixed(2)}`);
  });

  it('12. routes /, /custom, /custom/:slug, * fallback in full <App /> and persists cart across routes', async () => {
    const user = userEvent.setup();

    // Route: /
    const homeView = renderFullApp('/');
    expect(
      screen.getByRole('heading', { name: /Click, Snap & Customize in Live 3D\./i }),
    ).toBeInTheDocument();
    homeView.unmount();

    // Route: /custom/fidget-bar
    const fidgetView = renderFullApp('/custom/fidget-bar');
    expect(screen.getByTestId('mock-customizer-canvas')).toHaveAttribute(
      'data-product-id',
      'fidget-bar',
    );
    fidgetView.unmount();

    // Route: * 404 fallback
    const notFoundView = renderFullApp('/does-not-exist');
    expect(screen.getByRole('heading', { name: /That print bed is empty/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to Home/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /Open 3D Studio/i })).toHaveAttribute('href', '/custom');
    notFoundView.unmount();

    // Cross-route Cart persistence: add item on /custom, navigate to /, reopen CartDrawer
    renderFullApp('/custom');
    expect(screen.getByTestId('mock-customizer-canvas')).toHaveAttribute(
      'data-product-id',
      'single-clicker',
    );

    await user.click(screen.getByRole('button', { name: /Add to Cart/i }));
    const drawer = screen.getByRole('dialog', { name: /Your Studio Cart/i });
    await user.click(within(drawer).getByRole('button', { name: /Close cart/i }));

    // Navigate back to Home via brand link in Navbar
    await user.click(screen.getByRole('link', { name: /KlagKlig Studio/i }));
    expect(
      screen.getByRole('heading', { name: /Click, Snap & Customize in Live 3D\./i }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('cart-badge')).toHaveTextContent('1');

    // Open cart on Home and verify persisted item
    await user.click(screen.getByRole('button', { name: /Open cart/i }));
    const homeDrawer = screen.getByRole('dialog', { name: /Your Studio Cart/i });
    expect(within(homeDrawer).getByText(/Single Clicker/i)).toBeInTheDocument();
  });
});
