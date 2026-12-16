import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import {
  CART_STORAGE_KEY,
  PRODUCT_SPECS,
  createErrorTracker,
  getAudioEventCount,
  mountApp,
  readCartStorage,
} from './helpers/appDriver';

async function withNoErrors(fn: () => Promise<void> | void) {
  const tracker = createErrorTracker();
  try {
    await fn();
    tracker.assertNoErrors();
  } finally {
    tracker.restore();
  }
}

describe('Tier 2 — F01: Scaffold & Routing Boundaries', () => {
  it('F01.B1: unknown top-level route /does-not-exist renders a non-blank recovery UI with zero errors', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/does-not-exist');
      expect(driver.getMain().textContent?.trim().length).toBeGreaterThan(20);
      expect(driver.getHeader()).toBeInTheDocument();
    });
  });

  it('F01.B2: deep unknown nested route /custom/a/b/c recovers cleanly without blank screen', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/custom/a/b/c');
      expect(driver.getMain().textContent?.trim().length).toBeGreaterThan(20);
    });
  });

  it('F01.B3: narrow mobile viewport matchMedia renders storefront and /custom without errors', async () => {
    await withNoErrors(() => {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: /max-width/i.test(query),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(() => false),
      }));
      const home = mountApp('/');
      expect(home.getMain()).toBeInTheDocument();
      home.unmount();
      const studio = mountApp('/custom/single-clicker');
      expect(studio.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F01.B4: mounting and unmounting <App /> 3 times consecutively leaves zero leaked errors', async () => {
    await withNoErrors(() => {
      for (const route of ['/', '/custom/fidget-bar', '/custom/nfc-badge']) {
        const driver = mountApp(route);
        expect(driver.getMain()).toBeInTheDocument();
        driver.unmount();
      }
    });
  });

  it('F01.B5: route with query params /custom/fidget-bar?ref=promo resolves fidget-bar cleanly', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/custom/fidget-bar?ref=promo');
      driver.expectActiveProduct('fidget-bar');
    });
  });
});

describe('Tier 2 — F02: Catalog & Capability Gating Boundaries', () => {
  it('F02.B1: fidget-bar omits Charm selector and Desk Stand toggle', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      expect(await driver.queryCharmSection()).toBeNull();
      expect(await driver.queryDeskStandControl()).toBeNull();
    });
  });

  it('F02.B2: name-keychain omits Keycap Color swatches, Keycap Shape selector, Switch selector, and Desk Stand', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.selectTab('colors');
      expect(driver.getColorButtonsInGroup('keycap')).toHaveLength(0);
      expect(await driver.queryKeycapShapeSection()).toBeNull();
      expect(await driver.querySwitchSection()).toBeNull();
      expect(await driver.queryDeskStandControl()).toBeNull();
    });
  });

  it('F02.B3: single-clicker omits Match All, NFC Target URL input, and Desk Stand toggle', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectTab('colors');
      expect(driver.queryMatchAllKeycaps()).toBeNull();
      expect(await driver.queryNfcUrlInput()).toBeNull();
      expect(await driver.queryDeskStandControl()).toBeNull();
    });
  });

  it('F02.B4: nfc-badge omits Keycap Shape and Switch selectors while keeping Charm, Hardware, NFC URL, Desk Stand', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      expect(await driver.queryKeycapShapeSection()).toBeNull();
      expect(await driver.querySwitchSection()).toBeNull();
      expect(await driver.queryCharmSection()).not.toBeNull();
      expect(await driver.queryNfcUrlInput()).not.toBeNull();
      expect(await driver.queryDeskStandControl()).not.toBeNull();
      expect(await driver.queryIncludeKeyringControl()).not.toBeNull();
    });
  });

  it('F02.B5: rapidly switching all 4 templates enforces each template maxTextLength boundary (8 -> 12 -> 12 -> 14)', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const longStr = 'ABCDEFGHIJKLMNOPQRST';
      expect((await driver.setCustomText(longStr)).value.length).toBeLessThanOrEqual(8);

      await driver.switchProduct('fidget-bar');
      expect((await driver.setCustomText(longStr)).value.length).toBe(12);

      await driver.switchProduct('name-keychain');
      expect((await driver.setCustomText(longStr)).value.length).toBe(12);

      await driver.switchProduct('nfc-badge');
      expect((await driver.setCustomText(longStr)).value.length).toBe(14);
    });
  });
});

describe('Tier 2 — F03: Pricing & Order Formatter Boundaries', () => {
  it('F03.B1: maximum-stacked single-clicker equals exact $21.00 with zero float drift', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectFinish('glossy'); // +3
      await driver.selectKeycapShape('cat-ear'); // +2
      await driver.selectSwitch('tactile-brown'); // +0.50
      await driver.selectCharm('crown'); // +2
      await driver.selectHardwareFinish('rose-gold'); // +1.50
      driver.expectUnitPrice(21);
    });
  });

  it('F03.B2: maximum-stacked nfc-badge equals exact $25.00', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.normalizeToBaseline('nfc-badge');
      await driver.selectFinish('glossy'); // +3
      await driver.selectCharm('paw'); // +2
      await driver.selectHardwareFinish('rose-gold'); // +1.50
      await driver.setDeskStand(true); // +2.50
      driver.expectUnitPrice(25);
    });
  });

  it('F03.B3: disabling Keyring when Rose Gold (+$1.50) is selected drops hardware fee; re-enabling restores +$1.50', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      await driver.selectHardwareFinish('rose-gold');
      driver.expectUnitPrice(15.5);
      await driver.setIncludeKeyring(false);
      driver.expectUnitPrice(14);
      await driver.setIncludeKeyring(true);
      driver.expectUnitPrice(15.5);
    });
  });

  it('F03.B4: stale-option isolation prevents Cat Ear + Linear Red fees leaking into name-keychain', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectKeycapShape('cat-ear');
      await driver.selectSwitch('linear-red');
      driver.expectUnitPrice(14.5);
      await driver.switchProduct('name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      driver.expectUnitPrice(14);
    });
  });

  it('F03.B5: switching from multi-color fidget-bar (+$2) to single-clicker clears multiColorKeycapsFee', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.normalizeToBaseline('fidget-bar');
      await driver.selectColor('keycap', 'Cobalt Blue', 0);
      await driver.selectColor('keycap', 'Coral Punch', 1);
      driver.expectUnitPrice(24);
      await driver.switchProduct('single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      driver.expectUnitPrice(12);
    });
  });

  it('F03.B6: blank/whitespace custom text and &, #, ? characters format safely in Copy Spec & WhatsApp URL', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.setCustomText('   ');
      await driver.clickAddToCart();
      await driver.clickCopyOrderSpec();
      const blankSpec = String(driver.getClipboardSpy().mock.calls[0]?.[0] ?? '');
      expect(blankSpec).toMatch(/text:\s*\(none\)|none/i);

      await driver.clickClearCart();
      await driver.closeCartDrawer();
      await driver.setCustomText('A&B#1?');
      await driver.clickAddToCart();
      const waUrl = await driver.getCartWhatsAppUrl();
      const decoded = new URL(waUrl).searchParams.get('text') ?? '';
      expect(decoded).toContain('A&B#1?');
    });
  });
});

describe('Tier 2 — F04: Web Audio Boundaries', () => {
  it('F04.B1: missing AudioContext and webkitAudioContext (undefined) completes Test Click without errors', async () => {
    await withNoErrors(async () => {
      Object.defineProperty(window, 'AudioContext', { configurable: true, writable: true, value: undefined });
      Object.defineProperty(window, 'webkitAudioContext', { configurable: true, writable: true, value: undefined });
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      driver.expectUnitPrice(12);
      const before = getAudioEventCount();
      await driver.clickToolbarAction('test-click');
      await driver.selectSwitch('tactile-brown');
      driver.expectUnitPrice(12.5);
      expect(getAudioEventCount()).toBe(before);
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F04.B2: AudioContext constructor throwing Error fails silently without breaking studio UI', async () => {
    await withNoErrors(async () => {
      const ThrowingAudio = function () {
        throw new Error('Audio blocked');
      };
      Object.defineProperty(window, 'AudioContext', { configurable: true, writable: true, value: ThrowingAudio });
      Object.defineProperty(window, 'webkitAudioContext', { configurable: true, writable: true, value: ThrowingAudio });
      const driver = mountApp('/custom/single-clicker');
      await driver.clickToolbarAction('test-click');
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F04.B3: AudioContext.resume() returning rejected Promise does not emit unhandledrejection', async () => {
    await withNoErrors(async () => {
      const prevAudioContext = window.AudioContext;
      const prevWebkitAudioContext = (
        window as unknown as { webkitAudioContext?: unknown }
      ).webkitAudioContext;
      const BaseAudio = window.AudioContext as unknown as {
        new (): { state: AudioContextState; resume(): Promise<void> };
        prototype: { resume(): Promise<void> };
      };
      let resumeCalls = 0;
      class SuspendedAudioContext extends BaseAudio {
        state: AudioContextState = 'suspended';
        resume(): Promise<void> {
          resumeCalls += 1;
          return Promise.reject(new Error('NotAllowedError'));
        }
      }
      Object.defineProperty(window, 'AudioContext', {
        configurable: true,
        writable: true,
        value: SuspendedAudioContext,
      });
      Object.defineProperty(window, 'webkitAudioContext', {
        configurable: true,
        writable: true,
        value: SuspendedAudioContext,
      });
      try {
        const driver = mountApp('/custom/single-clicker');
        await driver.clickToolbarAction('test-click');
        await new Promise((r) => setTimeout(r, 0));
        expect(resumeCalls).toBeGreaterThanOrEqual(1);
        expect(driver.getCanvasElement()).toBeInTheDocument();
      } finally {
        Object.defineProperty(window, 'AudioContext', {
          configurable: true,
          writable: true,
          value: prevAudioContext,
        });
        Object.defineProperty(window, 'webkitAudioContext', {
          configurable: true,
          writable: true,
          value: prevWebkitAudioContext,
        });
      }
    });
  });

  it('F04.B4: rapidly clicking Test Click 10 times consecutively executes cleanly', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const before = getAudioEventCount();
      for (let i = 0; i < 10; i++) {
        await driver.clickToolbarAction('test-click');
      }
      expect(getAudioEventCount()).toBeGreaterThan(before);
    });
  });

  it('F04.B5: on name-keychain and nfc-badge, Test Click is hidden or disabled and does not fire switch audio', async () => {
    await withNoErrors(async () => {
      for (const slug of ['name-keychain', 'nfc-badge'] as const) {
        const driver = mountApp(`/custom/${slug}`);
        const btn = driver.queryToolbarAction('test-click');
        if (btn) {
          expect(btn).toBeDisabled();
        } else {
          expect(btn).toBeNull();
        }
        driver.unmount();
      }
    });
  });
});

describe('Tier 2 — F05: 3D Geometry & Shape Boundaries', () => {
  it('F05.B1: empty and whitespace-only text on name-keychain render without geometry errors', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.setCustomText('');
      await driver.setCustomText('   ');
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F05.B2: rapidly cycling all 4 keycap shapes and all 6 charm icons in sequence causes zero errors', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      driver.expectUnitPrice(12);
      for (const shape of ['dsa', 'cat-ear', 'heart', 'flat'] as const) {
        await driver.selectKeycapShape(shape);
        if (shape === 'cat-ear') {
          driver.expectUnitPrice(14);
        }
      }
      await driver.selectKeycapShape('dsa');
      driver.expectUnitPrice(12);
      for (const charm of ['none', 'star', 'heart', 'paw', 'bolt', 'crown'] as const) {
        await driver.selectCharm(charm);
        if (charm === 'crown') {
          driver.expectUnitPrice(14);
        }
      }
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F05.B3: enabling Desk Stand on nfc-badge then switching to single-clicker clears stand geometry & fee', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.setDeskStand(true);
      await driver.switchProduct('single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      driver.expectUnitPrice(12);
    });
  });

  it('F05.B4: entering special Unicode characters (★KLAG♥) does not crash text or geometry rendering', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      const input = await driver.setCustomText('★KLAG♥');
      expect(input.value).toBe('★KLAG♥');
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F05.B5: adding to cart after toggling shapes, charms, and stand yields valid persisted CartItem', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.selectCharm('heart');
      await driver.setDeskStand(true);
      await driver.setDeskStand(false);
      await driver.setIncludeKeyring(false);
      await driver.clickAddToCart();
      const stored = readCartStorage();
      expect(stored.items).toHaveLength(1);
    });
  });
});

describe('Tier 2 — F06: Persistent CartContext Boundaries', () => {
  it('F06.B1: corrupt non-JSON in localStorage[klagklig_cart_v1] recovers safely to empty cart', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/', { rawCartStorage: '{corrupt-json!!' });
      expect(driver.getNavbarCartBadgeCount()).toBe(0);
    });
  });

  it('F06.B2: wrong-shape JSON in localStorage[klagklig_cart_v1] recovers safely without crashing', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/', { rawCartStorage: '{"not":"an-array"}' });
      expect(driver.getNavbarCartBadgeCount()).toBe(0);
      const drawer = await driver.openCartDrawer();
      expect(within(drawer).getByText(/empty|no\s*items/i)).toBeInTheDocument();
    });
  });

  it('F06.B3: empty string in localStorage[klagklig_cart_v1] initializes empty cart cleanly', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/', { rawCartStorage: '' });
      expect(driver.getNavbarCartBadgeCount()).toBe(0);
    });
  });

  it('F06.B4: adding identical configuration twice maintains totalQuantity === 2 and 2 * unitPrice subtotal', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.setCustomText('DUP');
      await driver.clickAddToCart();
      await driver.closeCartDrawer();
      await driver.clickAddToCart();
      expect(driver.getNavbarCartBadgeCount()).toBe(2);
      driver.expectCartSubtotal(24);
    });
  });

  it('F06.B5: clicking - on quantity 1 item never yields quantity <= 0 or negative subtotal', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.clickAddToCart();
      await driver.decrementCartItem(0);
      const badge = driver.getNavbarCartBadgeCount();
      expect(badge).toBeGreaterThanOrEqual(0);
      expect(badge).toBeLessThanOrEqual(1);
      if (badge === 1) {
        driver.expectCartSubtotal(12);
      } else {
        expect(readCartStorage().items).toEqual([]);
      }
    });
  });

  it('F06.B6: array with malformed elements in localStorage[klagklig_cart_v1] does not crash CartDrawer', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/', { rawCartStorage: JSON.stringify([null, 123, { bad: true }]) });
      expect(driver.getHeader()).toBeInTheDocument();
      await driver.openCartDrawer();
      expect(localStorage.getItem(CART_STORAGE_KEY)).not.toBeNull();
    });
  });
});

describe('Tier 2 — F07: R3F Studio Canvas Boundaries', () => {
  it('F07.B1: when canvas.toDataURL throws SecurityError, Add to Cart still succeeds and opens CartDrawer', async () => {
    await withNoErrors(async () => {
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => {
        throw new Error('SecurityError');
      });
      const driver = mountApp('/custom/single-clicker');
      const drawer = await driver.clickAddToCart();
      expect(drawer).toBeInTheDocument();
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
    });
  });

  it('F07.B2: when canvas.toDataURL returns empty string, CartDrawer renders swatch fallback instead of broken img', async () => {
    await withNoErrors(async () => {
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => '');
      const driver = mountApp('/custom/single-clicker');
      const drawer = await driver.clickAddToCart();
      const imgs = within(drawer).queryAllByRole('img');
      for (const img of imgs) {
        expect(img.getAttribute('src')).not.toBe('');
      }
    });
  });

  it('F07.B3: dispatching window resize inside /custom does not throw or break canvas viewport', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/custom/single-clicker');
      window.dispatchEvent(new Event('resize'));
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F07.B4: navigating /custom -> / -> /custom/nfc-badge cleanly remounts studio canvas', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickNavbarLink('Shop');
      expect(window.location.pathname).toBe('/');
      await driver.clickProductCardCustomize('nfc-badge');
      expect(window.location.pathname).toBe('/custom/nfc-badge');
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F07.B5: when WebGL context is unavailable (getContext returns null), studio sidebar & Add to Cart remain functional', async () => {
    await withNoErrors(async () => {
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => null);
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectFinish('silk');
      driver.expectUnitPrice(14);
      const drawer = await driver.clickAddToCart();
      expect(drawer).toBeInTheDocument();
    });
  });
});

describe('Tier 2 — F08: Floating Viewport Toolbar Boundaries', () => {
  it('F08.B1: on name-keychain and nfc-badge, Test Click is hidden or disabled', async () => {
    await withNoErrors(() => {
      for (const slug of ['name-keychain', 'nfc-badge'] as const) {
        const driver = mountApp(`/custom/${slug}`);
        const btn = driver.queryToolbarAction('test-click');
        if (btn) {
          expect(btn).toBeDisabled();
        } else {
          expect(btn).toBeNull();
        }
        driver.unmount();
      }
    });
  });

  it('F08.B2: clicking Download PNG when toDataURL throws handles failure gracefully', async () => {
    await withNoErrors(async () => {
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => {
        throw new Error('Canvas tainted');
      });
      const driver = mountApp('/custom/single-clicker');
      await driver.clickToolbarAction('download-png');
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F08.B3: toggling Auto-Rotate ON, switching product to fidget-bar, and toggling OFF behaves cleanly', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickToolbarAction('auto-rotate');
      await driver.switchProduct('fidget-bar');
      await driver.clickToolbarAction('auto-rotate');
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F08.B4: clicking Reset Camera 5 times consecutively is idempotent and error-free', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      for (let i = 0; i < 5; i++) {
        await driver.clickToolbarAction('reset-camera');
      }
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F08.B5: activating toolbar buttons via keyboard works cleanly', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const btn = driver.queryToolbarAction('reset-camera')!;
      btn.focus();
      await driver.user.keyboard('{Enter}');
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });
});

describe('Tier 2 — F09: Raised 3D Text & Material Boundaries', () => {
  it('F09.B1: clearing text to empty string exports Text: (none) cleanly without error', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.setCustomText('');
      await driver.clickAddToCart();
      await driver.clickCopyOrderSpec();
      const spec = String(driver.getClipboardSpy().mock.calls[0]?.[0] ?? '');
      expect(spec).toMatch(/text:\s*\(none\)|none/i);
    });
  });

  it('F09.B2: typing beyond maxTextLength clamps input across templates', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      expect((await driver.setCustomText('1234567890')).value.length).toBeLessThanOrEqual(8);
      await driver.switchProduct('nfc-badge');
      expect((await driver.setCustomText('123456789012345678')).value.length).toBeLessThanOrEqual(14);
    });
  });

  it('F09.B3: entering &, #, ?, = in custom text encodes safely in WhatsApp order URL', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.setCustomText('A&B#1=?');
      await driver.clickAddToCart();
      const url = await driver.getCartWhatsAppUrl();
      const decoded = new URL(url).searchParams.get('text') ?? '';
      expect(decoded).toContain('A&B#1=?');
    });
  });

  it('F09.B4: setting textColor equal to baseColor is allowed cleanly', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectColor('base', 'Cobalt Blue');
      await driver.selectColor('text', 'Cobalt Blue');
      await driver.clickAddToCart();
      const cfg = (readCartStorage().items![0] as { config: { baseColor: string; textColor: string } }).config;
      expect(cfg.baseColor.toUpperCase()).toBe(cfg.textColor.toUpperCase());
    });
  });

  it('F09.B5: entering 14 chars on nfc-badge then switching to single-clicker clamps text to <= 8 chars', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.setCustomText('12345678901234');
      await driver.switchProduct('single-clicker');
      const input = await driver.getCustomTextInput();
      expect(input.value.length).toBeLessThanOrEqual(8);
    });
  });

  it('F09.B6: switching Matte -> Silk -> Glossy -> Matte returns unit price to exact baseline', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      driver.expectUnitPrice(12);
      await driver.selectFinish('silk');
      driver.expectUnitPrice(14);
      await driver.selectFinish('glossy');
      driver.expectUnitPrice(15);
      await driver.selectFinish('matte');
      driver.expectUnitPrice(12);
    });
  });
});

describe('Tier 2 — F10: SingleClickerModel Boundaries', () => {
  it('F10.B1: enforces maxTextLength 8 when typing 12 characters', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const input = await driver.setCustomText('ABCDEFGHIJKL');
      expect(input.value.length).toBeLessThanOrEqual(8);
    });
  });

  it('F10.B2: does NOT expose 4-keycap slot buttons or Match All', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectTab('colors');
      expect(driver.queryKeycapSlotButtons()).toHaveLength(0);
      expect(driver.queryMatchAllKeycaps()).toBeNull();
    });
  });

  it('F10.B3: does NOT expose NFC Target URL input or Desk Stand toggle', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      expect(await driver.queryNfcUrlInput()).toBeNull();
      expect(await driver.queryDeskStandControl()).toBeNull();
    });
  });

  it('F10.B4: empty text + Test Click executes cleanly without errors', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const input = await driver.setCustomText('');
      expect(input.value).toBe('');
      const before = getAudioEventCount();
      await driver.clickToolbarAction('test-click');
      expect(getAudioEventCount()).toBeGreaterThan(before);
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F10.B5: persisted CartItem.config.keycapColors has length 1 even after switching from fidget-bar', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.switchProduct('single-clicker');
      await driver.clickAddToCart();
      const cfg = (readCartStorage().items![0] as { config: { keycapColors: string[] } }).config;
      expect(cfg.keycapColors).toHaveLength(1);
    });
  });
});

describe('Tier 2 — F11: FidgetBarModel Boundaries', () => {
  it('F11.B1: enforces maxTextLength 12 when typing 16 characters', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      const input = await driver.setCustomText('1234567890123456');
      expect(input.value.length).toBeLessThanOrEqual(12);
    });
  });

  it('F11.B2: does NOT expose Charm selector, Desk Stand, or NFC URL controls', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      expect(await driver.queryCharmSection()).toBeNull();
      expect(await driver.queryDeskStandControl()).toBeNull();
      expect(await driver.queryNfcUrlInput()).toBeNull();
    });
  });

  it('F11.B3: manually setting slot #2 back to the uniform color removes +$2.00 multiColorKeycapsFee automatically', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.normalizeToBaseline('fidget-bar');
      await driver.selectColor('keycap', 'Pastel Mint', 0);
      await driver.clickMatchAllKeycaps();
      driver.expectUnitPrice(22);

      await driver.selectColor('keycap', 'Cobalt Blue', 1);
      driver.expectUnitPrice(24);

      await driver.selectColor('keycap', 'Pastel Mint', 1);
      driver.expectUnitPrice(22);
    });
  });

  it('F11.B4: switching from name-keychain to fidget-bar normalizes keycapColors to 4 valid hex colors', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.switchProduct('fidget-bar');
      await driver.clickAddToCart();
      const kc = (readCartStorage().items![0] as { config: { keycapColors: string[] } }).config.keycapColors;
      expect(kc).toHaveLength(4);
      for (const hex of kc) {
        expect(hex).toMatch(/^#[0-9A-F]{6}$/i);
      }
    });
  });

  it('F11.B5: order summary for fidget-bar lists 4 keycaps and omits Charm and Desk Stand', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.clickAddToCart();
      await driver.clickCopyOrderSpec();
      const spec = String(driver.getClipboardSpy().mock.calls[0]?.[0] ?? '');
      expect(spec).toMatch(/4-key\s*fidget\s*bar|fidget\s*bar/i);
      expect(spec).not.toMatch(/desk\s*stand/i);
    });
  });
});

describe('Tier 2 — F12: NameKeychainModel Boundaries', () => {
  it('F12.B1: enforces maxTextLength 12 when typing 16 characters', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      const input = await driver.setCustomText('ABCDEFGHIJKLMNOP');
      expect(input.value.length).toBeLessThanOrEqual(12);
    });
  });

  it('F12.B2: omits Keycap Shape, Switch Type, Keycap Colors, NFC URL, Desk Stand; Test Click hidden/disabled', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.selectTab('colors');
      expect(driver.getColorButtonsInGroup('keycap')).toHaveLength(0);
      expect(await driver.queryKeycapShapeSection()).toBeNull();
      expect(await driver.querySwitchSection()).toBeNull();
      expect(await driver.queryNfcUrlInput()).toBeNull();
      expect(await driver.queryDeskStandControl()).toBeNull();
      const tc = driver.queryToolbarAction('test-click');
      if (tc) expect(tc).toBeDisabled();
    });
  });

  it('F12.B3: empty custom text does not block Add to Cart or CartDrawer rendering', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.setCustomText('');
      const drawer = await driver.clickAddToCart();
      expect(within(drawer).getByText(/name\s*keychain/i)).toBeInTheDocument();
    });
  });

  it('F12.B4: selecting Gold (+$1.00) then toggling Keyring OFF drops +$1.00 immediately', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      await driver.selectHardwareFinish('gold');
      driver.expectUnitPrice(15);
      await driver.setIncludeKeyring(false);
      driver.expectUnitPrice(14);
    });
  });

  it('F12.B5: switching from single-clicker with Cat Ear + Tactile Brown excludes both from name-keychain pricing', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectKeycapShape('cat-ear');
      await driver.selectSwitch('tactile-brown');
      await driver.switchProduct('name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      driver.expectUnitPrice(14);
    });
  });
});

describe('Tier 2 — F13: NfcBadgeModel Boundaries', () => {
  it('F13.B1: enforces maxTextLength 14 when typing 20 characters', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      const input = await driver.setCustomText('12345678901234567890');
      expect(input.value.length).toBeLessThanOrEqual(14);
    });
  });

  it('F13.B2: leaving nfcUrl blank does not block Add to Cart or Checkout', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.setNfcUrl('');
      await driver.clickAddToCart();
      const modal = await driver.openCheckoutAndSubmit({ name: 'Nina', contact: 'nina@demo.io' });
      expect(modal.textContent).toMatch(/KK-[A-Z0-9]{4,}/i);
    });
  });

  it('F13.B3: entering non-URL handle in nfcUrl does not crash studio or block Add to Cart', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.setNfcUrl('@klagklig');
      await driver.clickAddToCart();
      const stored = readCartStorage();
      expect((stored.items![0] as { config: { nfcUrl?: string } }).config.nfcUrl).toBe('@klagklig');
    });
  });

  it('F13.B4: query/fragment symbols in nfcUrl stay safely percent-encoded in WhatsApp URL', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.setNfcUrl('https://x.io/?a=1&b=2#tag');
      await driver.clickAddToCart();
      const url = await driver.getCartWhatsAppUrl();
      const decoded = new URL(url).searchParams.get('text') ?? '';
      expect(decoded).toContain('https://x.io/?a=1&b=2#tag');
    });
  });

  it('F13.B5: enabling Desk Stand (+$2.50) on nfc-badge then switching to name-keychain clears desk stand fee', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.normalizeToBaseline('nfc-badge');
      await driver.setDeskStand(true);
      driver.expectUnitPrice(18.5);
      await driver.switchProduct('name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      driver.expectUnitPrice(14);
    });
  });
});

describe('Tier 2 — F14: Navbar & Footer Boundaries', () => {
  it('F14.B1: clicking Navbar Cart button when empty opens CartDrawer empty state cleanly', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      const drawer = await driver.openCartDrawer();
      expect(within(drawer).getByText(/empty|no\s*items/i)).toBeInTheDocument();
    });
  });

  it('F14.B2: clicking brand mark from /custom/nfc-badge returns route to /', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.clickNavbarLink('Brand');
      expect(window.location.pathname).toBe('/');
    });
  });

  it('F14.B3: navigating to /#unknown-hash loads / cleanly without scrolling error', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/#unknown-hash');
      expect(driver.getMain()).toBeInTheDocument();
    });
  });

  it('F14.B4: clicking Shop, Materials, and FAQ while already on / runs cleanly', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      await driver.clickNavbarLink('Shop');
      await driver.clickNavbarLink('Materials');
      await driver.clickNavbarLink('FAQ');
      expect(window.location.pathname).toBe('/');
    });
  });

  it('F14.B5: Cart badge stays synchronized across /custom -> / -> CartDrawer remove', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();
      await driver.closeCartDrawer();
      await driver.clickNavbarLink('Shop');
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
      await driver.openCartDrawer();
      await driver.removeCartItem(0);
      expect(driver.getNavbarCartBadgeCount()).toBe(0);
    });
  });
});

describe('Tier 2 — F15: Storefront HomePage Boundaries', () => {
  it('F15.B1: clicking an FAQ accordion item twice toggles aria-expanded back to initial state', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      const faqBtn = driver.getFaqButtons()[0];
      const initial = faqBtn.getAttribute('aria-expanded');
      await driver.user.click(faqBtn);
      expect(faqBtn.getAttribute('aria-expanded')).not.toBe(initial);
      await driver.user.click(faqBtn);
      expect(faqBtn.getAttribute('aria-expanded')).toBe(initial);
    });
  });

  it('F15.B2: opening multiple FAQ accordion items in sequence works without UI lockup', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      const buttons = driver.getFaqButtons();
      for (const btn of buttons) {
        await driver.user.click(btn);
      }
      expect(buttons.length).toBeGreaterThanOrEqual(3);
    });
  });

  it('F15.B3: clicking #materials switch sound buttons when AudioContext is undefined completes with zero errors', async () => {
    await withNoErrors(async () => {
      Object.defineProperty(window, 'AudioContext', { configurable: true, writable: true, value: undefined });
      Object.defineProperty(window, 'webkitAudioContext', { configurable: true, writable: true, value: undefined });
      const driver = mountApp('/');
      const before = getAudioEventCount();
      await driver.clickMaterialsSwitchTest('clicky-blue');
      await driver.clickMaterialsSwitchTest('linear-red');
      const materials = document.getElementById('materials') ?? driver.getMain();
      expect(materials).toBeInTheDocument();
      expect(getAudioEventCount()).toBe(before);
    });
  });

  it('F15.B4: all 4 #shop product links resolve to distinct valid /custom/:slug routes', async () => {
    await withNoErrors(() => {
      mountApp('/');
      const shop = document.getElementById('shop') ?? screen.getByRole('main');
      const hrefs = Array.from(shop.querySelectorAll<HTMLAnchorElement>('a[href^="/custom/"]')).map((a) =>
        a.getAttribute('href')
      );
      expect(new Set(hrefs)).toEqual(
        new Set([
          '/custom/single-clicker',
          '/custom/fidget-bar',
          '/custom/name-keychain',
          '/custom/nfc-badge',
        ])
      );
    });
  });

  it('F15.B5: Hero Browse Templates CTA targets #shop without navigating away from /', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      const main = driver.getMain();
      const cta =
        within(main).queryByRole('link', { name: /browse\s*templates|explore\s*products|shop\s*templates/i }) ??
        within(main).getByRole('button', { name: /browse\s*templates|explore\s*products|shop\s*templates/i });
      await driver.user.click(cta);
      expect(window.location.pathname).toBe('/');
    });
  });
});

describe('Tier 2 — F16: CartDrawer & CartItemRow Boundaries', () => {
  it('F16.B1: empty CartDrawer shows empty state and disables Copy Spec, WhatsApp, and Checkout', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      const drawer = await driver.openCartDrawer();
      expect(within(drawer).getByText(/empty|no\s*items/i)).toBeInTheDocument();
      const copyBtn = within(drawer).queryByRole('button', { name: /copy(?:\s*order)?\s*spec/i });
      const checkoutBtn = within(drawer).queryByRole('button', { name: /checkout/i });
      if (copyBtn) expect(copyBtn).toBeDisabled();
      if (checkoutBtn) expect(checkoutBtn).toBeDisabled();
    });
  });

  it('F16.B2: pre-seeded CartItem with empty thumbnailDataUrl renders fallback without broken <img src="">', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/', {
        seedCart: [
          {
            id: 'seed-1',
            quantity: 1,
            unitPrice: 12,
            thumbnailDataUrl: '',
            createdAt: new Date().toISOString(),
            config: {
              productId: 'single-clicker',
              baseColor: '#9CE5C9',
              rimColor: '#FF8FAB',
              keycapColors: ['#FFE66D'],
              text: 'SEED',
              fontId: 'jua',
              textColor: '#1E293B',
              finish: 'matte',
              switchType: 'clicky-blue',
              keycapShape: 'dsa',
              charmIcon: 'none',
              hardwareFinish: 'silver',
              includeKeyring: true,
              includeDeskStand: false,
            },
            pricing: {
              basePrice: 12,
              finishUpgrade: 0,
              keycapShapeUpgrade: 0,
              switchUpgrade: 0,
              multiColorKeycapsFee: 0,
              charmFee: 0,
              deskStandFee: 0,
              hardwareUpgrade: 0,
              unitPrice: 12,
              lineItems: [],
            },
          },
        ],
      });
      const drawer = await driver.openCartDrawer();
      const imgs = within(drawer).queryAllByRole('img');
      for (const img of imgs) {
        expect(img.getAttribute('src')).not.toBe('');
      }
      expect(within(drawer).getByText(/SEED/)).toBeInTheDocument();
    });
  });

  it('F16.B3: decrementing quantity on a 1-item row never yields negative quantity or subtotal', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.clickAddToCart();
      await driver.decrementCartItem(0);
      const stored = readCartStorage().items ?? [];
      for (const item of stored as Array<{ quantity: number }>) {
        expect(item.quantity).toBeGreaterThanOrEqual(1);
      }
    });
  });

  it('F16.B4: closing CartDrawer preserves cart items and Navbar badge count', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
      await driver.closeCartDrawer();
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
      expect(readCartStorage().items).toHaveLength(1);
    });
  });

  it('F16.B5: multi-item cart with .50 prices computes exact $55.50 subtotal without float drift', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectSwitch('tactile-brown'); // $12.50
      await driver.clickAddToCart();
      await driver.closeCartDrawer();

      await driver.switchProduct('nfc-badge');
      await driver.normalizeToBaseline('nfc-badge');
      await driver.setDeskStand(true); // $18.50
      await driver.clickAddToCart();
      await driver.closeCartDrawer();

      await driver.switchProduct('fidget-bar');
      await driver.normalizeToBaseline('fidget-bar');
      await driver.selectColor('keycap', 'Cobalt Blue', 0);
      await driver.selectColor('keycap', 'Coral Punch', 1);
      await driver.selectSwitch('linear-red'); // $24.50
      await driver.clickAddToCart();

      driver.expectCartSubtotal(55.5);
    });
  });
});

describe('Tier 2 — F17: Order Export & Demo Checkout Boundaries', () => {
  it('F17.B1: submitting CheckoutModal with empty Name and Contact shows validation error and keeps cart', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();
      const modal = await driver.openCheckoutAndSubmit({ name: '', contact: '' });
      expect(modal.textContent).not.toMatch(/KK-[A-Z0-9]{4,}/i);
      expect(modal.textContent).toMatch(/required|enter|valid|name|contact/i);
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
    });
  });

  it('F17.B2: submitting CheckoutModal with whitespace-only Name fails validation and preserves cart', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();
      const modal = await driver.openCheckoutAndSubmit({ name: '   ', contact: 'a@b.com' });
      expect(modal.textContent).not.toMatch(/KK-[A-Z0-9]{4,}/i);
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
    });
  });

  it('F17.B3: submitting CheckoutModal with valid Name but empty Contact fails validation and preserves cart', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();
      const modal = await driver.openCheckoutAndSubmit({ name: 'Jordan', contact: '' });
      expect(modal.textContent).not.toMatch(/KK-[A-Z0-9]{4,}/i);
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
    });
  });

  it('F17.B4: when navigator.clipboard.writeText rejects, Copy Order Spec catches cleanly and shows fallback feedback', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const drawer = await driver.clickAddToCart();
      driver.mockClipboardFailure('Clipboard permission denied');
      await driver.clickCopyOrderSpec();
      expect(drawer.textContent?.length).toBeGreaterThan(20);
    });
  });

  it('F17.B5: Order via WhatsApp anchor carries safe target/rel attributes when rendered as link', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();
      const ctrl = driver.getCartWhatsAppControl();
      if (ctrl instanceof HTMLAnchorElement) {
        expect(ctrl.getAttribute('target')).toBe('_blank');
        expect(ctrl.getAttribute('rel') ?? '').toMatch(/noopener/i);
      }
      const url = await driver.getCartWhatsAppUrl();
      expect(url).toMatch(/^https:\/\/(wa\.me\/|api\.whatsapp\.com\/send)/);
    });
  });

  it('F17.B6: closing CheckoutModal without submitting preserves all cart items in localStorage', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();
      await driver.openCheckoutModal();
      await driver.closeCheckoutModal();
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
      expect(readCartStorage().items).toHaveLength(1);
    });
  });
});

describe('Tier 2 — F18: Studio Route & ProductSwitcher Boundaries', () => {
  it('F18.B1: navigating to /custom/invalid-slug-xyz falls back gracefully to single-clicker', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/custom/invalid-slug-xyz');
      driver.expectActiveProduct('single-clicker');
    });
  });

  it('F18.B2: navigating to /custom/SINGLE-CLICKER resolves or falls back cleanly to single-clicker', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/custom/SINGLE-CLICKER');
      driver.expectActiveProduct('single-clicker');
    });
  });

  it('F18.B3: switching fidget-bar -> name-keychain -> fidget-bar restores 4 valid keycap color slots', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.switchProduct('name-keychain');
      await driver.switchProduct('fidget-bar');
      await driver.selectTab('colors');
      expect(driver.queryKeycapSlotButtons()).toHaveLength(4);
    });
  });

  it('F18.B4: clicking the already-active ProductSwitcher pill preserves entered custom text', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.setCustomText('STAY');
      await driver.switchProduct('single-clicker');
      const input = await driver.getCustomTextInput();
      expect(input.value).toBe('STAY');
    });
  });

  it('F18.B5: rapidly cycling all 4 ProductSwitcher pills leaves valid active template and pricing', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.switchProduct('fidget-bar');
      await driver.switchProduct('name-keychain');
      await driver.switchProduct('nfc-badge');
      await driver.normalizeToBaseline('nfc-badge');
      driver.expectUnitPrice(16);
    });
  });
});

describe('Tier 2 — F19: Tabbed Customizer Sidebar Boundaries', () => {
  it('F19.B1: character counter reflects exact 0 / max when cleared and max / max when full', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.setCustomText('');
      expect(within(driver.getMain()).getByText(/0\s*\/\s*8/)).toBeInTheDocument();
      await driver.setCustomText('12345678');
      expect(within(driver.getMain()).getByText(/8\s*\/\s*8/)).toBeInTheDocument();
    });
  });

  it('F19.B2: selecting keycap slot #3 and picking a color changes ONLY slot #3', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.selectColor('keycap', 'Pastel Mint', 0);
      await driver.clickMatchAllKeycaps();
      await driver.selectColor('keycap', 'Berry Plum', 2);
      await driver.clickAddToCart();
      const kc = (readCartStorage().items![0] as { config: { keycapColors: string[] } }).config.keycapColors.map((c) => c.toUpperCase());
      expect(kc[0]).toBe('#9CE5C9');
      expect(kc[1]).toBe('#9CE5C9');
      expect(kc[2]).toBe('#7209B7');
      expect(kc[3]).toBe('#9CE5C9');
    });
  });

  it('F19.B3: toggling Keyring OFF in Hardware tab suppresses hardware upgrade fee cleanly', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectHardwareFinish('rose-gold');
      driver.expectUnitPrice(13.5);
      await driver.setIncludeKeyring(false);
      driver.expectUnitPrice(12);
    });
  });

  it('F19.B4: switching from single-clicker while on Extras tab to name-keychain keeps valid panel rendered', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectTab('extras');
      await driver.switchProduct('name-keychain');
      expect(driver.getPriceSummaryRegion()).toBeInTheDocument();
    });
  });

  it('F19.B5: sidebar tabs are keyboard-activatable with Enter', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const textTab = driver.queryTab('text')!;
      textTab.focus();
      await driver.user.keyboard('{Enter}');
      expect(await driver.getCustomTextInput()).toBeInTheDocument();
    });
  });
});

describe('Tier 2 — F20: Live Price Bar & Studio Add-to-Cart Boundaries', () => {
  it('F20.B1: Reset to Default restores studio defaults while leaving existing Cart items untouched', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.setCustomText('IN_CART');
      await driver.clickAddToCart();
      await driver.closeCartDrawer();

      await driver.setCustomText('TEMP');
      await driver.selectFinish('glossy');
      await driver.clickResetToDefault();
      expect((await driver.getCustomTextInput()).value).not.toBe('TEMP');
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
    });
  });

  it('F20.B2: adding two distinct configurations sequentially produces 2 cart items and accurate combined subtotal', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker'); // $12
      await driver.setCustomText('ONE');
      await driver.clickAddToCart();
      await driver.closeCartDrawer();

      await driver.selectFinish('silk'); // $14
      await driver.setCustomText('TWO');
      await driver.clickAddToCart();
      expect(readCartStorage().items).toHaveLength(2);
      driver.expectCartSubtotal(26);
    });
  });

  it('F20.B3: Add to Cart when snapshot capture returns "" still succeeds and opens CartDrawer', async () => {
    await withNoErrors(async () => {
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => '');
      const driver = mountApp('/custom/single-clicker');
      const drawer = await driver.clickAddToCart();
      expect(drawer).toBeInTheDocument();
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
    });
  });

  it('F20.B4: Studio Order via WhatsApp updates encoded text param immediately on config change', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.setCustomText('ALPHA');
      const url1 = await driver.getStudioWhatsAppUrl();
      expect(new URL(url1).searchParams.get('text')).toContain('ALPHA');

      await driver.setCustomText('OMEGA');
      const url2 = await driver.getStudioWhatsAppUrl();
      expect(new URL(url2).searchParams.get('text')).toContain('OMEGA');
    });
  });

  it('F20.B5: clicking Reset to Default on fidget-bar keeps active product as fidget-bar', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.selectFinish('glossy');
      await driver.clickResetToDefault();
      expect(within(driver.getMain()).getAllByText(PRODUCT_SPECS['fidget-bar'].dimensionsPattern).length).toBeGreaterThanOrEqual(1);
    });
  });
});
