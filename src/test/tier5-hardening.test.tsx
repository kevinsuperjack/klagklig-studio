import { useState, type ReactNode } from 'react';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockCaptureSnapshot } = vi.hoisted(() => ({
  mockCaptureSnapshot: vi.fn(() => 'data:image/png;base64,MOCK_PNG'),
}));

vi.mock('../components/canvas/CustomizerCanvas', async () => {
  const { forwardRef, useImperativeHandle } = await import('react');
  const CustomizerCanvas = forwardRef<
    import('../types/customizer').CustomizerCanvasHandle,
    import('../components/canvas/CustomizerCanvas').CustomizerCanvasProps
  >(function MockCustomizerCanvas({ config }, ref) {
    useImperativeHandle(
      ref,
      () => ({
        captureSnapshot: mockCaptureSnapshot,
        resetCamera: () => {},
        triggerTestClick: () => {},
        downloadSnapshot: () => {},
      }),
      [],
    );
    return <div data-testid="mock-customizer-canvas" data-product-id={config.productId} />;
  });
  return { CustomizerCanvas };
});

import {
  adaptConfigForProduct,
  formatColorWithLabel,
  getColorNameByHex,
  getOwnMapValue,
  hasOwnKey,
  PRODUCT_TEMPLATE_MAP,
  sanitizeLoneSurrogates,
} from '../data/catalog';
import {
  buildWhatsAppOrderUrl,
  calculatePricingBreakdown,
  formatOrderSummary,
  roundCurrency,
} from '../utils/pricing';
import { playSwitchSound, resetAudioContext } from '../utils/sound';
import {
  createBoltShape,
  createCrownShape,
  createHeartShape,
  createPawShapes,
  createPillShape,
  createRoundedRectShape,
  createStandWedgeShape,
  createStarShape,
} from '../utils/geometry';
import { CART_STORAGE_KEY, CartProvider, useCart } from '../context/CartContext';
import { CartDrawer } from '../components/cart/CartDrawer';
import { CartItemRow } from '../components/cart/CartItemRow';
import { CheckoutModal } from '../components/cart/CheckoutModal';
import { ColorSwatchGrid } from '../components/customizer/ColorSwatchGrid';
import { CustomizerTabs } from '../components/customizer/CustomizerTabs';
import { HardwareControls } from '../components/customizer/HardwareControls';
import { TextFontControls } from '../components/customizer/TextFontControls';
import { Layout } from '../components/layout/Layout';
import { App } from '../App';
import { CustomizerPage } from '../pages/CustomizerPage';
import { HomePage } from '../pages/HomePage';
import type {
  CartItem,
  CustomConfig,
  CustomizerTabId,
  ProductTemplate,
} from '../types/customizer';

function makeCartItem(config: CustomConfig, quantity = 1, id = 'item-1'): CartItem {
  const pricing = calculatePricingBreakdown(config);
  return {
    id,
    config,
    quantity,
    unitPrice: pricing.unitPrice,
    pricing,
    thumbnailDataUrl: '',
    createdAt: '2026-12-04T00:00:00.000Z',
  };
}

function cartWrapper({ children }: { children: ReactNode }) {
  return <CartProvider>{children}</CartProvider>;
}

function LocationEcho() {
  const loc = useLocation();
  return <div data-testid="loc">{`${loc.pathname}${loc.hash}`}</div>;
}

function InvalidSlugTrigger() {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      data-testid="go-invalid-slug"
      onClick={() => navigate('/custom/unknown-template-xyz')}
    >
      Go Invalid Slug
    </button>
  );
}

function StudioRouteTrigger() {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      data-testid="go-studio-base"
      onClick={() => navigate('/custom')}
    >
      Go Studio Base
    </button>
  );
}

function renderWithRouter(initialEntries: string[] = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <CartProvider>
        <LocationEcho />
        <InvalidSlugTrigger />
        <StudioRouteTrigger />
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/custom" element={<CustomizerPage />} />
            <Route path="/custom/:slug" element={<CustomizerPage />} />
          </Route>
        </Routes>
      </CartProvider>
    </MemoryRouter>,
  );
}

describe('Tier 5 Hardening: Catalog, Pricing, Sound, Geometry', () => {
  const origAudio = (window as unknown as { AudioContext?: unknown }).AudioContext;
  const origWebkitAudio = (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext;

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    resetAudioContext();
    if (origAudio === undefined) {
      delete (window as unknown as { AudioContext?: unknown }).AudioContext;
    } else {
      (window as unknown as { AudioContext?: unknown }).AudioContext = origAudio;
    }
    if (origWebkitAudio === undefined) {
      delete (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext;
    } else {
      (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext = origWebkitAudio;
    }
  });

  it('catalog: hasOwnKey/getOwnMapValue reject non-strings and prototype keys; sanitizeLoneSurrogates handles high+high+low', () => {
    const sampleMap: Record<string, number> = { a: 1 };
    expect(hasOwnKey(sampleMap, 'a')).toBe(true);
    expect(hasOwnKey(sampleMap, 'toString')).toBe(false);
    expect(hasOwnKey(sampleMap, null)).toBe(false);
    expect(hasOwnKey(sampleMap, 123)).toBe(false);
    expect(getOwnMapValue(sampleMap, '__proto__', 99 as number)).toBe(99);

    expect(sanitizeLoneSurrogates('\uD83D\uD83D\uDD25\uDC00')).toBe('\uFFFD🔥\uFFFD');
    expect(getColorNameByHex('#FFF')).toBeNull();
    expect(formatColorWithLabel(' #fff ')).toBe('#FFF');

    const sparseFidget: CustomConfig = {
      ...PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig,
      keycapColors: ['#111111'],
    };
    const adaptedFidget = adaptConfigForProduct(sparseFidget, 'fidget-bar');
    expect(adaptedFidget.keycapColors).toEqual(['#111111', '#111111', '#111111', '#111111']);

    const emptyNfc: CustomConfig = {
      ...PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig,
      nfcUrl: '',
    };
    expect(adaptConfigForProduct(emptyNfc, 'nfc-badge').nfcUrl).toBe('');
  });

  it('pricing: handles empty/whitespace keycapColors, Desk Stand No, No keyring, and non-digit phoneNumber', () => {
    const fidgetWhitespace: CustomConfig = {
      ...PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig,
      keycapColors: ['  ', '#FFE66D', '', '#ffe66d'],
    };
    expect(calculatePricingBreakdown(fidgetWhitespace).multiColorKeycapsFee).toBe(0);

    const nfcNoStandNoRing = makeCartItem({
      ...PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig,
      includeDeskStand: false,
      includeKeyring: false,
      nfcUrl: '   ',
    });
    const summary = formatOrderSummary([nfcNoStandNoRing]);
    expect(summary).toContain('Desk Stand: No');
    expect(summary).toContain('Hardware: No keyring');
    expect(summary).not.toContain('NFC Link:');

    const sparseSingle = makeCartItem({
      ...PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
      keycapColors: [],
    });
    expect(formatOrderSummary([sparseSingle])).toContain('Keycap: Butter Yellow (#FFE66D)');

    const noDigitPhoneUrl = buildWhatsAppOrderUrl([sparseSingle], '+++abc---');
    expect(noDigitPhoneUrl.startsWith('https://api.whatsapp.com/send?text=')).toBe(true);
    expect(roundCurrency(1.005)).toBe(1.01);
  });

  it('G01 regression: poisoned/unknown charmIcon must NOT output "Charm: None" in formatOrderSummary or CartItemRow', () => {
    const poisonedConfig = {
      ...PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
      charmIcon: 'toString',
    } as unknown as CustomConfig;
    const item = makeCartItem(poisonedConfig);
    expect(formatOrderSummary([item])).not.toContain('Charm: None');

    render(
      <ul>
        <CartItemRow item={item} onUpdateQuantity={vi.fn()} onRemove={vi.fn()} />
      </ul>,
    );
    expect(screen.queryByText(/Charm:\s*None/i)).not.toBeInTheDocument();
  });

  it('sound: recreates closed AudioContext, detects swapped ctor, catches createOscillator throw, handles sampleRate<=0', () => {
    const createMock = (state: AudioContextState = 'running', sampleRate = 44100) => ({
      state,
      currentTime: 0,
      sampleRate,
      destination: {},
      resume: vi.fn(),
      createOscillator: vi.fn(() => ({
        type: 'sine' as OscillatorType,
        frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      })),
      createGain: vi.fn(() => ({
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
      })),
      createBiquadFilter: vi.fn(() => ({
        type: 'lowpass' as BiquadFilterType,
        frequency: { setValueAtTime: vi.fn() },
        Q: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
      })),
      createBuffer: vi.fn((_c: number, len: number) => ({
        getChannelData: () => new Float32Array(len),
      })),
      createBufferSource: vi.fn(() => ({
        buffer: null as unknown,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      })),
    });

    const ctx1 = createMock('running', 0);
    const ctor1 = vi.fn(function () {
      return ctx1;
    });
    (window as unknown as { AudioContext: unknown }).AudioContext = ctor1;
    playSwitchSound('clicky-blue');
    expect(ctx1.createBuffer).toHaveBeenCalledWith(1, Math.floor(44100 * 0.015), 44100);

    ctx1.state = 'closed';
    playSwitchSound('linear-red');
    expect(ctor1).toHaveBeenCalledTimes(2);

    const ctx2 = createMock('running', 48000);
    ctx2.createOscillator = vi.fn(() => {
      throw new Error('Node limit reached');
    });
    const ctor2 = vi.fn(function () {
      return ctx2;
    });
    (window as unknown as { AudioContext: unknown }).AudioContext = ctor2;
    expect(() => playSwitchSound('tactile-brown')).not.toThrow();
    expect(ctor2).toHaveBeenCalledTimes(1);
  });

  it('G02 regression: NaN and Infinity currentTime fall back to 0 instead of passing non-finite times to AudioParam scheduling', () => {
    for (const badTime of [Number.NaN, Number.POSITIVE_INFINITY]) {
      resetAudioContext();
      const setValueAtTime = vi.fn();
      const ctx = {
        state: 'running',
        currentTime: badTime,
        sampleRate: 44100,
        destination: {},
        createOscillator: vi.fn(() => ({
          type: 'sine' as OscillatorType,
          frequency: { setValueAtTime, exponentialRampToValueAtTime: vi.fn() },
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        })),
        createGain: vi.fn(() => ({
          gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
          connect: vi.fn(),
        })),
      };
      (window as unknown as { AudioContext: unknown }).AudioContext = vi.fn(function () {
        return ctx;
      });
      playSwitchSound('linear-red');
      expect(setValueAtTime).toHaveBeenCalled();
      expect(Number.isFinite(setValueAtTime.mock.calls[0][1])).toBe(true);
      expect(setValueAtTime.mock.calls[0][1]).toBe(0);
    }
  });

  it('geometry: minimum clamped sizes & non-finite args never produce NaN or zero-area ExtrudeGeometry', () => {
    const shapes: THREE.Shape[] = [
      createRoundedRectShape(0.001, 0.001, Number.NaN),
      createPillShape(0, 0, -5),
      createHeartShape(-1),
      createStarShape(Number.NaN, Number.NaN, 1),
      createBoltShape(0),
      createCrownShape(Infinity),
      createStandWedgeShape(0.05, 0.05, 0.9),
      ...(() => {
        const paw = createPawShapes(-2);
        return [paw.pad, ...paw.toes];
      })(),
    ];

    for (const shape of shapes) {
      const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
      const pos = geom.getAttribute('position');
      expect(pos.count).toBeGreaterThan(0);
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
      geom.dispose();
    }
  });
});

describe('Tier 5 Hardening: CartContext, CartDrawer, CartItemRow, CheckoutModal & UI Controls', () => {
  const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    mockCaptureSnapshot.mockReset();
    mockCaptureSnapshot.mockReturnValue('data:image/png;base64,MOCK_PNG');
    window.localStorage.clear();
    if (originalClipboardDescriptor) {
      Object.defineProperty(navigator, 'clipboard', originalClipboardDescriptor);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  it('CartContext: guards invalid quantities, preserves thumbnail on empty merge, isolates nfcUrl, merges disabled keyring hardware, and survives double QuotaExceededError', () => {
    const { result } = renderHook(() => useCart(), { wrapper: cartWrapper });
    const single = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;

    act(() => {
      result.current.addItem(single, 'data:image/png;base64,AAA', 0);
      result.current.addItem(single, 'data:image/png;base64,AAA', -2);
      result.current.addItem(single, 'data:image/png;base64,AAA', Number.NaN);
      result.current.addItem(single, 'data:image/png;base64,AAA', Infinity);
    });
    expect(result.current.items).toHaveLength(0);

    act(() => {
      result.current.addItem(single, 'data:image/png;base64,KEEP_ME', 1);
      result.current.addItem(single, '', 1);
    });
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].quantity).toBe(2);
    expect(result.current.items[0].thumbnailDataUrl).toBe('data:image/png;base64,KEEP_ME');

    act(() => {
      result.current.addItem({ ...single, includeKeyring: false, hardwareFinish: 'silver' }, '', 1);
      result.current.addItem({ ...single, includeKeyring: false, hardwareFinish: 'rose-gold' }, '', 1);
    });
    expect(result.current.items).toHaveLength(2);
    expect(result.current.items[1].quantity).toBe(2);

    const nfc = PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig;
    act(() => {
      result.current.addItem({ ...nfc, nfcUrl: 'https://a.dev' }, '', 1);
      result.current.addItem({ ...nfc, nfcUrl: 'https://b.dev' }, '', 1);
    });
    expect(result.current.items).toHaveLength(4);

    const firstId = result.current.items[0].id;
    const secondId = result.current.items[1].id;
    act(() => {
      result.current.updateQuantity(firstId, Number.NaN);
      result.current.updateQuantity(firstId, Infinity);
    });
    expect(result.current.items[0].quantity).toBe(2);

    act(() => {
      result.current.updateQuantity(firstId, 3.8);
      result.current.updateQuantity(secondId, -1);
    });
    expect(result.current.items.find((i) => i.id === firstId)?.quantity).toBe(3);
    expect(result.current.items.find((i) => i.id === secondId)).toBeUndefined();

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    expect(() => {
      act(() => {
        result.current.clearCart();
      });
    }).not.toThrow();
    expect(result.current.items).toEqual([]);
  });

  it('CartContext: rejects malformed persisted item schemas and falls back when crypto.randomUUID is absent', () => {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'bad-qty',
          config: PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
          quantity: Number.NaN,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
        {
          id: 'bad-keycap-elem',
          config: { ...PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig, keycapColors: [123] },
          quantity: 1,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
        {
          id: 'bad-nfc-url',
          config: { ...PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig, nfcUrl: 42 },
          quantity: 1,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
      ]),
    );

    const cryptoSpy = vi.spyOn(globalThis, 'crypto', 'get').mockReturnValue({} as Crypto);
    const { result } = renderHook(() => useCart(), { wrapper: cartWrapper });
    expect(result.current.items).toEqual([]);

    act(() => {
      result.current.addItem(PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig, '', 1);
    });
    expect(result.current.items[0].id).toMatch(/^kk_/);
    cryptoSpy.mockRestore();
  });

  it('CartDrawer & CartItemRow: resets Copied! after 2500ms, recovers fallback->copied, resets on close/mutation, selects fallback textarea, ignores backdrop during CheckoutModal, and resets imgFailed on new thumbnail', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const writeText = vi
      .fn()
      .mockRejectedValueOnce(new Error('Denied'))
      .mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    function Driver() {
      const { addItem, openDrawer } = useCart();
      return (
        <div>
          <button
            type="button"
            onClick={() => {
              addItem(PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig, 'data:image/png;base64,BAD');
              openDrawer();
            }}
          >
            Add Bad Thumb
          </button>
          <button
            type="button"
            onClick={() => {
              addItem(PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig, 'data:image/png;base64,GOOD');
            }}
          >
            Add Good Thumb
          </button>
          <button type="button" onClick={openDrawer}>
            Reopen Drawer
          </button>
        </div>
      );
    }

    render(
      <MemoryRouter>
        <CartProvider>
          <Driver />
          <CartDrawer />
        </CartProvider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add Bad Thumb' }));
    const badImg = screen.getByAltText('Single Clicker 3D preview');
    fireEvent.error(badImg);
    expect(screen.getByTestId('cart-item-swatch-fallback')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Add Good Thumb' }));
    expect(screen.getByAltText('Single Clicker 3D preview')).toHaveAttribute(
      'src',
      'data:image/png;base64,GOOD',
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy Order Spec' }));
      await Promise.resolve();
    });
    const fallbackTextarea = screen.getByLabelText('Order summary text') as HTMLTextAreaElement;
    const selectSpy = vi.spyOn(fallbackTextarea, 'select');
    fireEvent.focus(fallbackTextarea);
    expect(selectSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy Order Spec' }));
      await Promise.resolve();
    });
    expect(screen.queryByLabelText('Order summary text')).not.toBeInTheDocument();
    expect(screen.getByText('Copied!')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(screen.queryByText('Copied!')).not.toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy Order Spec' }));
      await Promise.resolve();
    });
    expect(screen.getByText('Copied!')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close cart' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reopen Drawer' }));
    expect(screen.queryByText('Copied!')).not.toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy Order Spec' }));
      await Promise.resolve();
    });
    expect(screen.getByText('Copied!')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity of Single Clicker' }));
    expect(screen.queryByText('Copied!')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Demo Checkout' }));
    fireEvent.click(screen.getByTestId('cart-drawer-backdrop'));
    expect(screen.getByRole('heading', { name: 'Complete Your Studio Order' })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('checkout-modal-backdrop'));
    expect(screen.getByRole('heading', { name: 'Your Studio Cart' })).toBeInTheDocument();
  });

  it('CheckoutModal: clears inline errors & aria attributes on typing, resets form on Back to Cart reopen, and dismisses via Escape/backdrop/X after confirmation', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onClearCart = vi.fn();
    const onDone = vi.fn();
    const items = [makeCartItem(PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig, 1)];

    const { rerender } = render(
      <CheckoutModal
        isOpen={true}
        items={items}
        subtotal={12}
        onClose={onClose}
        onClearCart={onClearCart}
        onDone={onDone}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Place Demo Order' }));
    const nameInput = screen.getByLabelText(/Customer Name/i);
    const contactInput = screen.getByLabelText(/Email or WhatsApp Handle/i);
    expect(screen.getByText('Please enter your name.')).toBeInTheDocument();
    expect(screen.getByText('Please enter an email address or WhatsApp handle.')).toBeInTheDocument();
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(nameInput).toHaveAttribute('aria-describedby', 'checkout-name-error');
    expect(contactInput).toHaveAttribute('aria-invalid', 'true');
    expect(contactInput).toHaveAttribute('aria-describedby', 'checkout-contact-error');

    await user.type(nameInput, 'Mia');
    expect(screen.queryByText('Please enter your name.')).not.toBeInTheDocument();
    expect(nameInput).toHaveAttribute('aria-invalid', 'false');
    expect(nameInput).not.toHaveAttribute('aria-describedby');

    await user.click(screen.getByRole('button', { name: 'Back to Cart' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <CheckoutModal
        isOpen={false}
        items={items}
        subtotal={12}
        onClose={onClose}
        onClearCart={onClearCart}
        onDone={onDone}
      />,
    );
    rerender(
      <CheckoutModal
        isOpen={true}
        items={items}
        subtotal={12}
        onClose={onClose}
        onClearCart={onClearCart}
        onDone={onDone}
      />,
    );
    expect(screen.getByLabelText(/Customer Name/i)).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/Customer Name/i), 'Mia');
    await user.type(screen.getByLabelText(/Email or WhatsApp Handle/i), '@mia');
    await user.click(screen.getByRole('button', { name: 'Place Demo Order' }));
    expect(screen.getByText('Order Confirmed!')).toBeInTheDocument();

    // Clicking inside modal body does not trigger backdrop dismiss
    await user.click(screen.getByText('Order Confirmed!'));
    expect(onDone).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(onDone).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTestId('checkout-modal-backdrop'));
    expect(onDone).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('button', { name: 'Close checkout' }));
    expect(onDone).toHaveBeenCalledTimes(3);
  });

  it('HomePage: switch sound test sets data-playing="true", resets timer on rapid re-click, expires after 240ms, and cleans up on unmount', () => {
    vi.useFakeTimers();
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
    const view = renderWithRouter(['/']);

    const blueBtn = screen.getByRole('button', { name: 'Test Clicky Blue sound' });
    const brownBtn = screen.getByRole('button', { name: 'Test Tactile Brown sound' });

    expect(blueBtn).toHaveAttribute('data-playing', 'false');
    fireEvent.click(blueBtn);
    expect(blueBtn).toHaveAttribute('data-playing', 'true');
    expect(brownBtn).toHaveAttribute('data-playing', 'false');

    act(() => {
      vi.advanceTimersByTime(100);
    });
    fireEvent.click(brownBtn);
    expect(clearTimeoutSpy).toHaveBeenCalled();
    expect(blueBtn).toHaveAttribute('data-playing', 'false');
    expect(brownBtn).toHaveAttribute('data-playing', 'true');

    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(brownBtn).toHaveAttribute('data-playing', 'true');

    act(() => {
      vi.advanceTimersByTime(90);
    });
    expect(brownBtn).toHaveAttribute('data-playing', 'false');

    clearTimeoutSpy.mockClear();
    fireEvent.click(blueBtn);
    expect(blueBtn).toHaveAttribute('data-playing', 'true');
    view.unmount();
    expect(clearTimeoutSpy).toHaveBeenCalled();
  });

  it('HomePage: hero preview hint toggles switch-vs-relief copy and FAQ accordion closes prior open panel when opening another', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/']);

    const switcher = screen.getByRole('group', { name: 'Preview 3D product template' });
    expect(screen.getByText(/Click keycap to test sound/i)).toBeInTheDocument();

    await user.click(within(switcher).getByRole('button', { name: 'Custom Name Keychain' }));
    expect(screen.getByText(/Drag to orbit & inspect 3D relief/i)).toBeInTheDocument();

    const faq1 = screen.getByRole('button', { name: /NFC Tap Badges compatible/i });
    const faq2 = screen.getByRole('button', { name: /How durable/i });
    await user.click(faq1);
    expect(faq1).toHaveAttribute('aria-expanded', 'true');
    expect(faq2).toHaveAttribute('aria-expanded', 'false');

    await user.click(faq2);
    expect(faq1).toHaveAttribute('aria-expanded', 'false');
    expect(faq2).toHaveAttribute('aria-expanded', 'true');
    expect(within(document.getElementById('faq')!).getAllByRole('region')).toHaveLength(1);
  });

  it('Navbar: cancels pending rAF hash scroll on unmount, scrolls to top via window.scrollTo on Brand click, and closes mobile menu on link click', async () => {
    const user = userEvent.setup();
    const cancelRafSpy = vi.spyOn(window, 'cancelAnimationFrame');
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 4242);

    const view = renderWithRouter(['/#nonexistent-section']);
    view.unmount();
    expect(cancelRafSpy).toHaveBeenCalledWith(4242);

    vi.restoreAllMocks();
    const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    renderWithRouter(['/']);

    await user.click(screen.getByRole('link', { name: 'KlagKlig Studio Home' }));
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const mobileNav = screen.getByRole('navigation', { name: 'Mobile navigation' });
    await user.click(within(mobileNav).getByRole('link', { name: '3D Studio' }));
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument();
    expect(screen.getByTestId('loc')).toHaveTextContent('/custom');
  });

  it('CustomizerTabs, ColorSwatchGrid, KeycapSwitchControls, HardwareControls, TextFontControls & CustomizerPage edge behaviors', async () => {
    const user = userEvent.setup();
    const baseTemplate = PRODUCT_TEMPLATE_MAP['single-clicker'];
    const emptyTabsTemplate: ProductTemplate = {
      ...baseTemplate,
      availableTabs: [],
    };

    function ControlledTabs() {
      const [tab, setTab] = useState<CustomizerTabId>('nonexistent' as CustomizerTabId);
      const [config, setConfig] = useState<CustomConfig>(baseTemplate.defaultConfig);
      return (
        <CustomizerTabs
          template={emptyTabsTemplate}
          config={config}
          activeTab={tab}
          onTabChange={setTab}
          onChange={setConfig}
        />
      );
    }

    const { unmount: unmountTabs } = render(<ControlledTabs />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(4);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');

    tabs[0].focus();
    await user.keyboard('{ArrowLeft}');
    expect(tabs[3]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[3]).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{ArrowUp}');
    expect(tabs[3]).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    unmountTabs();

    // ColorSwatchGrid: dark hex check contrast, keycap slot reset on product change, empty keycapColors fallback
    const fidgetTemplate = PRODUCT_TEMPLATE_MAP['fidget-bar'];
    let swatchConfig: CustomConfig = {
      ...fidgetTemplate.defaultConfig,
      baseColor: '#1E293B',
      keycapColors: [],
    };
    const onSwatchChange = vi.fn((updater: (prev: CustomConfig) => CustomConfig) => {
      swatchConfig = updater(swatchConfig);
    });
    const { rerender: rerenderSwatch, unmount: unmountSwatch } = render(
      <ColorSwatchGrid config={swatchConfig} template={fidgetTemplate} onChange={onSwatchChange} />,
    );
    const charcoalBtn = screen.getByRole('button', { name: 'Base color: Charcoal' });
    expect(charcoalBtn.querySelector('svg')?.getAttribute('class')).toContain('text-white');
    await user.click(screen.getByRole('button', { name: /Keycap 4/i }));
    expect(screen.getByText('Editing Keycap 4')).toBeInTheDocument();
    rerenderSwatch(
      <ColorSwatchGrid config={baseTemplate.defaultConfig} template={baseTemplate} onChange={onSwatchChange} />,
    );
    rerenderSwatch(
      <ColorSwatchGrid config={swatchConfig} template={fidgetTemplate} onChange={onSwatchChange} />,
    );
    expect(screen.getByText('Editing Keycap 1')).toBeInTheDocument();
    unmountSwatch();

    // HardwareControls fallback & disabled keyring notice
    const unsupportedTemplate: ProductTemplate = {
      ...baseTemplate,
      supportsKeyring: false,
    };
    const { rerender: rerenderHw, unmount: unmountHw } = render(
      <HardwareControls config={unsupportedTemplate.defaultConfig} template={unsupportedTemplate} onChange={vi.fn()} />,
    );
    expect(
      screen.getByText(/This template does not support split keyring hardware\./i),
    ).toBeInTheDocument();
    rerenderHw(
      <HardwareControls
        config={{ ...baseTemplate.defaultConfig, includeKeyring: false }}
        template={baseTemplate}
        onChange={vi.fn()}
      />,
    );
    expect(
      screen.getByText(/Keyring disabled — hardware finish upgrade \(\$0\.00\) will not be applied\./i),
    ).toBeInTheDocument();
    unmountHw();

    // TextFontControls sampleText fallback on whitespace
    const { unmount: unmountText } = render(
      <TextFontControls
        config={{ ...baseTemplate.defaultConfig, text: '   ' }}
        template={baseTemplate}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByText('@STUDIO')).toBeInTheDocument();
    unmountText();

    // TextFontControls lone surrogate sanitization + CustomizerPage unknown-slug banner re-appearing
    const { unmount: unmountBadSlug } = render(
      <MemoryRouter initialEntries={['/custom/bad-a']}>
        <CartProvider>
          <Link to="/custom/bad-b">Go Bad B</Link>
          <Routes>
            <Route path="/custom/:slug" element={<CustomizerPage />} />
          </Routes>
        </CartProvider>
      </MemoryRouter>,
    );
    expect(within(screen.getByRole('status')).getByText(/bad-a/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Dismiss notice' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Go Bad B' }));
    expect(within(screen.getByRole('status')).getByText(/bad-b/)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Text & Font' }));
    const textInput = screen.getByLabelText(/Raised 3D Text/i) as HTMLInputElement;
    fireEvent.change(textInput, { target: { value: 'AB\uD83DCD' } });
    expect(textInput.value).toBe('AB\uFFFDCD');
    expect(screen.getByTestId('text-char-counter')).toHaveTextContent('5/8');
    unmountBadSlug();
  });

  it('KeycapSwitchControls: Hear Switch timer toggles bg-[#9CE5C9], reverts after 350ms, and cleans up on unmount', () => {
    vi.useFakeTimers();
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
    const view = renderWithRouter(['/custom/single-clicker']);

    fireEvent.click(screen.getByRole('tab', { name: 'Keycaps & Switch' }));
    const hearBtn = screen.getByRole('button', { name: /Hear Switch/i });
    expect(hearBtn.className).toContain('bg-[#FFE66D]');

    fireEvent.click(hearBtn);
    expect(hearBtn.className).toContain('bg-[#9CE5C9]');

    act(() => {
      vi.advanceTimersByTime(200);
    });
    fireEvent.click(hearBtn);
    expect(clearTimeoutSpy).toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(349);
    });
    expect(hearBtn.className).toContain('bg-[#9CE5C9]');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(hearBtn.className).toContain('bg-[#FFE66D]');

    clearTimeoutSpy.mockClear();
    fireEvent.click(hearBtn);
    view.unmount();
    expect(clearTimeoutSpy).toHaveBeenCalled();
  });
});

describe('Tier 5 Real Bug Regression Suite (BUG-01..BUG-07)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('BUG-01a: CartDrawer moves focus inside dialog when opened, traps Tab/Shift+Tab, and restores focus on Escape', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/']);

    const cartBtn = screen.getByRole('button', { name: /Open cart/i });
    cartBtn.focus();
    await user.click(cartBtn);

    const dialog = screen.getByRole('dialog', { name: /Your Studio Cart/i });
    expect(dialog.contains(document.activeElement)).toBe(true);

    // Tab and Shift+Tab remain trapped inside CartDrawer
    for (let i = 0; i < 6; i += 1) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    await user.tab({ shift: true });
    expect(dialog.contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(cartBtn);
  });

  it('BUG-01b: CheckoutModal moves focus inside modal, traps Tab, and restores focus to Demo Checkout on Back to Cart', async () => {
    const user = userEvent.setup();
    const cfg = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    const pricing = calculatePricingBreakdown(cfg);
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'item-1',
          config: cfg,
          quantity: 1,
          unitPrice: pricing.unitPrice,
          pricing,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
      ]),
    );

    renderWithRouter(['/']);
    await user.click(screen.getByRole('button', { name: /Open cart/i }));

    const checkoutBtn = screen.getByRole('button', { name: 'Demo Checkout' });
    await user.click(checkoutBtn);

    const modal = screen.getByRole('dialog', { name: /Complete Your Studio Order/i });
    expect(document.activeElement).not.toBe(document.body);
    expect(modal.contains(document.activeElement)).toBe(true);

    // Tab and Shift+Tab stay trapped inside CheckoutModal
    for (let i = 0; i < 8; i += 1) {
      await user.tab();
      expect(modal.contains(document.activeElement)).toBe(true);
    }
    await user.tab({ shift: true });
    expect(modal.contains(document.activeElement)).toBe(true);

    await user.click(within(modal).getByRole('button', { name: 'Back to Cart' }));
    expect(document.activeElement).toBe(checkoutBtn);
  });

  it('BUG-02: Footer same-hash link (#shop) scrolls #shop into view when already at /#shop', async () => {
    const user = userEvent.setup();
    const scrollIntoViewSpy = vi.fn();
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(scrollIntoViewSpy);

    renderWithRouter(['/#shop']);
    scrollIntoViewSpy.mockClear();

    const footer = screen.getByRole('contentinfo');
    await user.click(within(footer).getByRole('link', { name: 'Shop' }));

    expect(scrollIntoViewSpy).toHaveBeenCalled();
  });

  it('BUG-03: Mobile navigation menu closes when pressing Escape and restores focus to toggle button', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/']);

    const toggleBtn = screen.getByRole('button', { name: 'Open menu' });
    await user.click(toggleBtn);
    expect(screen.getByRole('navigation', { name: 'Mobile navigation' })).toBeInTheDocument();
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument();
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(toggleBtn);
  });

  it('BUG-04: Navigating from customized /custom/single-clicker to /custom/unknown-slug or /custom resets to Single Clicker defaults', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/custom/single-clicker']);

    await user.click(screen.getByRole('button', { name: /Silk PLA/i }));
    await user.click(screen.getByRole('tab', { name: 'Text & Font' }));
    const textInput = screen.getByLabelText(/Raised 3D Text/i);
    await user.clear(textInput);
    await user.type(textInput, 'MODIFIED');
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$14.00');

    await user.click(screen.getByTestId('go-invalid-slug'));
    expect(screen.getByRole('status')).toHaveTextContent(/Single Clicker/i);
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$12.00');
    expect(screen.getByLabelText(/Raised 3D Text/i)).toHaveValue('KLAG');

    // Also verify /custom/single-clicker -> /custom resets stale customization
    await user.click(screen.getByRole('tab', { name: 'Colors & Finish' }));
    await user.click(screen.getByRole('button', { name: /Silk PLA/i }));
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$14.00');
    await user.click(screen.getByTestId('go-studio-base'));
    expect(screen.getByTestId('studio-unit-price')).toHaveTextContent('$12.00');
  });

  it('BUG-05: Clicking Brand link while on / calls window.scrollTo top instead of only sticky header scrollIntoView', async () => {
    const user = userEvent.setup();
    const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    renderWithRouter(['/']);

    await user.click(screen.getByRole('link', { name: 'KlagKlig Studio Home' }));
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('BUG-06: CartContext & CartItemRow reject untrusted external/non-data-image thumbnailDataUrl values', async () => {
    const user = userEvent.setup();
    const cfg = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    const pricing = calculatePricingBreakdown(cfg);
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'evil-thumb-1',
          config: cfg,
          quantity: 1,
          unitPrice: pricing.unitPrice,
          pricing,
          thumbnailDataUrl: 'https://tracker.evil.example/pixel.png',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
      ]),
    );

    renderWithRouter(['/']);
    await user.click(screen.getByRole('button', { name: /Open cart/i }));
    const drawer = screen.getByRole('dialog', { name: /Your Studio Cart/i });
    const imgs = within(drawer).queryAllByRole('img');
    for (const img of imgs) {
      expect(img.getAttribute('src')).toMatch(/^data:image\//i);
    }
    expect(within(drawer).getByTestId('cart-item-swatch-fallback')).toBeInTheDocument();

    // Direct CartItemRow guard against non-data:image/ URL
    const directItem = makeCartItem(cfg, 1, 'direct-evil');
    directItem.thumbnailDataUrl = 'javascript:alert(1)';
    render(
      <ul>
        <CartItemRow item={directItem} onUpdateQuantity={vi.fn()} onRemove={vi.fn()} />
      </ul>,
    );
    expect(screen.getAllByTestId('cart-item-swatch-fallback')).toHaveLength(2);
  });

  it('BUG-07: CheckoutModal blocks order confirmation when items array is empty (both click and direct submit)', async () => {
    const user = userEvent.setup();
    const onClearCart = vi.fn();
    const { container } = render(
      <CheckoutModal
        isOpen
        items={[]}
        subtotal={0}
        onClose={vi.fn()}
        onClearCart={onClearCart}
        onDone={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText(/Customer Name/i), 'Mia');
    await user.type(screen.getByLabelText(/Email or WhatsApp Handle/i), '@mia');
    await user.click(screen.getByRole('button', { name: 'Place Demo Order' }));
    const form = container.querySelector('form');
    if (form) {
      fireEvent.submit(form);
    }

    expect(screen.queryByText('Order Confirmed!')).not.toBeInTheDocument();
    expect(onClearCart).not.toHaveBeenCalled();
  });
});

describe('Tier 5 Iteration 2 Regression Suite (GAP-1..GAP-5)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('GAP-1: CartDrawer & CheckoutModal trap Shift+Tab when tabIndex=-1 dialog container has focus', async () => {
    const user = userEvent.setup();
    const cfg = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    const pricing = calculatePricingBreakdown(cfg);
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'item-1',
          config: cfg,
          quantity: 1,
          unitPrice: pricing.unitPrice,
          pricing,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
      ]),
    );

    renderWithRouter(['/']);

    await user.click(screen.getByRole('button', { name: /Open cart/i }));
    const drawer = screen.getByRole('dialog', { name: /Your Studio Cart/i });
    drawer.focus();
    expect(document.activeElement).toBe(drawer);
    await user.tab({ shift: true });
    expect(drawer.contains(document.activeElement)).toBe(true);

    await user.click(within(drawer).getByRole('button', { name: 'Demo Checkout' }));
    const modal = screen.getByRole('dialog', { name: /Complete Your Studio Order/i });
    modal.focus();
    expect(document.activeElement).toBe(modal);
    await user.tab({ shift: true });
    expect(modal.contains(document.activeElement)).toBe(true);
  });

  it('GAP-2: CartDrawer traps Tab when Clear Cart becomes disabled while focused', async () => {
    const user = userEvent.setup();
    const cfg = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    const pricing = calculatePricingBreakdown(cfg);
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'item-1',
          config: cfg,
          quantity: 1,
          unitPrice: pricing.unitPrice,
          pricing,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
      ]),
    );

    renderWithRouter(['/']);

    await user.click(screen.getByRole('button', { name: /Open cart/i }));
    const drawer = screen.getByRole('dialog', { name: /Your Studio Cart/i });
    const clearBtn = within(drawer).getByRole('button', { name: 'Clear Cart' });
    clearBtn.focus();
    expect(document.activeElement).toBe(clearBtn);
    fireEvent.click(clearBtn);
    expect(clearBtn).toBeDisabled();

    await user.tab();
    expect(drawer.contains(document.activeElement)).toBe(true);
  });

  it('GAP-3: Pressing Escape inside CheckoutModal or CartDrawer does not close #mobile-nav behind the modal', async () => {
    const user = userEvent.setup();
    const cfg = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    const pricing = calculatePricingBreakdown(cfg);
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'item-1',
          config: cfg,
          quantity: 1,
          unitPrice: pricing.unitPrice,
          pricing,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
      ]),
    );

    renderWithRouter(['/']);

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    expect(screen.getByRole('navigation', { name: 'Mobile navigation' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Open cart/i }));
    await user.click(screen.getByRole('button', { name: 'Demo Checkout' }));
    expect(screen.getByRole('dialog', { name: /Complete Your Studio Order/i })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('dialog', { name: /Complete Your Studio Order/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /Your Studio Cart/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Mobile navigation' })).toBeInTheDocument();
  });

  it('GAP-4: CheckoutModal keeps focus inside dialog after Place Demo Order unmounts the form', async () => {
    const user = userEvent.setup();
    const cfg = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    const pricing = calculatePricingBreakdown(cfg);
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'item-1',
          config: cfg,
          quantity: 1,
          unitPrice: pricing.unitPrice,
          pricing,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
      ]),
    );

    renderWithRouter(['/']);

    await user.click(screen.getByRole('button', { name: /Open cart/i }));
    await user.click(screen.getByRole('button', { name: 'Demo Checkout' }));

    await user.type(screen.getByLabelText(/Customer Name/i), 'Mia');
    await user.type(screen.getByLabelText(/Email or WhatsApp Handle/i), '@mia');
    await user.click(screen.getByRole('button', { name: 'Place Demo Order' }));

    const confirmModal = screen.getByRole('dialog', { name: /Order Confirmed!/i });
    expect(document.activeElement).not.toBe(document.body);
    expect(confirmModal.contains(document.activeElement)).toBe(true);
  });

  it('GAP-5: Navbar does not mark 3D Studio link active on 404 routes sharing /custom prefix (e.g. /custom-typo)', () => {
    window.history.pushState({}, '', '/custom-typo');
    try {
      render(<App />);
      expect(screen.getByRole('heading', { name: /That print bed is empty/i })).toBeInTheDocument();
      const header = screen.getByRole('banner');
      const studioLink = within(header).getByRole('link', { name: '3D Studio' });
      expect(studioLink.className).not.toContain('bg-[#FFE66D]');
    } finally {
      window.history.replaceState({}, '', '/');
    }
  });
});

describe('Tier 5 Iteration 3 Regression Suite (GAP-6..GAP-7)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('GAP-6a: CartDrawer retains focus inside dialog when removing the last item via Remove button', async () => {
    const user = userEvent.setup();
    const cfg = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    const pricing = calculatePricingBreakdown(cfg);
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'item-1',
          config: cfg,
          quantity: 1,
          unitPrice: pricing.unitPrice,
          pricing,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
      ]),
    );

    renderWithRouter(['/']);
    await user.click(screen.getByRole('button', { name: /Open cart/i }));

    const drawer = screen.getByRole('dialog', { name: /Your Studio Cart/i });
    const removeBtn = within(drawer).getByRole('button', { name: 'Remove Single Clicker' });
    removeBtn.focus();
    expect(document.activeElement).toBe(removeBtn);

    await user.click(removeBtn);

    expect(within(drawer).getByText('Your cart is empty')).toBeInTheDocument();
    expect(document.activeElement).not.toBe(document.body);
    expect(drawer.contains(document.activeElement)).toBe(true);
  });

  it('GAP-6b: CartDrawer retains focus inside dialog when decrementing the last item from 1 to 0', async () => {
    const user = userEvent.setup();
    const cfg = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    const pricing = calculatePricingBreakdown(cfg);
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'item-1',
          config: cfg,
          quantity: 1,
          unitPrice: pricing.unitPrice,
          pricing,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
      ]),
    );

    renderWithRouter(['/']);
    await user.click(screen.getByRole('button', { name: /Open cart/i }));

    const drawer = screen.getByRole('dialog', { name: /Your Studio Cart/i });
    const decreaseBtn = within(drawer).getByRole('button', {
      name: 'Decrease quantity of Single Clicker',
    });
    decreaseBtn.focus();
    expect(document.activeElement).toBe(decreaseBtn);

    await user.click(decreaseBtn);

    expect(within(drawer).getByText('Your cart is empty')).toBeInTheDocument();
    expect(document.activeElement).not.toBe(document.body);
    expect(drawer.contains(document.activeElement)).toBe(true);
  });

  it('GAP-6c: CartDrawer retains focus inside dialog when removing one item from a multi-item cart', async () => {
    const user = userEvent.setup();
    const singleCfg = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    const singlePricing = calculatePricingBreakdown(singleCfg);
    const fidgetCfg = PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig;
    const fidgetPricing = calculatePricingBreakdown(fidgetCfg);
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'item-1',
          config: singleCfg,
          quantity: 1,
          unitPrice: singlePricing.unitPrice,
          pricing: singlePricing,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
        {
          id: 'item-2',
          config: fidgetCfg,
          quantity: 1,
          unitPrice: fidgetPricing.unitPrice,
          pricing: fidgetPricing,
          thumbnailDataUrl: '',
          createdAt: '2026-12-04T00:01:00.000Z',
        },
      ]),
    );

    renderWithRouter(['/']);
    await user.click(screen.getByRole('button', { name: /Open cart/i }));

    const drawer = screen.getByRole('dialog', { name: /Your Studio Cart/i });
    const removeBtn = within(drawer).getByRole('button', { name: 'Remove Single Clicker' });
    removeBtn.focus();
    expect(document.activeElement).toBe(removeBtn);

    await user.click(removeBtn);

    expect(within(drawer).queryByText('Single Clicker')).not.toBeInTheDocument();
    expect(within(drawer).getByText('4-Key Fidget Bar')).toBeInTheDocument();
    expect(document.activeElement).not.toBe(document.body);
    expect(drawer.contains(document.activeElement)).toBe(true);
  });

  it('GAP-7: CheckoutModal resets state on close and focuses Customer Name input on standalone reopen after confirmation', async () => {
    const user = userEvent.setup();
    const items = [makeCartItem(PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig, 1)];
    const onClose = vi.fn();
    const onClearCart = vi.fn();
    const onDone = vi.fn();

    const { rerender } = render(
      <CheckoutModal
        isOpen={true}
        items={items}
        subtotal={12}
        onClose={onClose}
        onClearCart={onClearCart}
        onDone={onDone}
      />,
    );

    const initialNameInput = screen.getByLabelText(/Customer Name/i);
    expect(document.activeElement).toBe(initialNameInput);

    await user.type(initialNameInput, 'Mia Chen');
    await user.type(screen.getByLabelText(/Email or WhatsApp Handle/i), '@miaclicks');
    await user.click(screen.getByRole('button', { name: 'Place Demo Order' }));
    expect(screen.getByText('Order Confirmed!')).toBeInTheDocument();

    rerender(
      <CheckoutModal
        isOpen={false}
        items={items}
        subtotal={12}
        onClose={onClose}
        onClearCart={onClearCart}
        onDone={onDone}
      />,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <CheckoutModal
        isOpen={true}
        items={items}
        subtotal={12}
        onClose={onClose}
        onClearCart={onClearCart}
        onDone={onDone}
      />,
    );

    const modal = screen.getByRole('dialog', { name: /Complete Your Studio Order/i });
    const reopenedNameInput = screen.getByLabelText(/Customer Name/i);
    expect(reopenedNameInput).toHaveValue('');
    expect(document.activeElement).toBe(reopenedNameInput);
    expect(modal.contains(document.activeElement)).toBe(true);
  });
});
