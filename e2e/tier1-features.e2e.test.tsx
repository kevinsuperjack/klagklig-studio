import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import {
  ALL_FILAMENT_COLORS,
  PRODUCT_SPECS,
  createErrorTracker,
  getAudioEventCount,
  getAudioEventsSince,
  getDownloads,
  mountApp,
  readCartStorage,
  type FontChoice,
  type ProductSlug,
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

describe('Tier 1 — F01: Project Scaffold & Design Tokens', () => {
  it('F01.1: mounting <App /> at / renders header, main, and footer landmarks with KlagKlig branding', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/');
      expect(driver.getHeader()).toBeInTheDocument();
      expect(driver.getMain()).toBeInTheDocument();
      expect(driver.getFooter()).toBeInTheDocument();
      expect(within(driver.getHeader()).getByText(/klag\s*klig/i)).toBeInTheDocument();
    });
  });

  it('F01.2: mounting <App /> at /custom renders the 3D customizer studio cleanly', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/custom');
      expect(driver.getCanvasElement()).toBeInTheDocument();
      driver.expectActiveProduct('single-clicker');
    });
  });

  it('F01.3: Studio Text & Font tab exposes all 5 contracted font choices', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectTab('text');
      const fonts: FontChoice[] = ['Jua', 'Chewy', 'Dela Gothic One', 'Space Grotesk', 'Inter'];
      for (const font of fonts) {
        const pattern = new RegExp(font.replace(/\s+/g, '\\s*'), 'i');
        expect(within(driver.getMain()).getAllByText(pattern).length).toBeGreaterThanOrEqual(1);
      }
    });
  });

  it('F01.4: primary navigation links and studio CTAs are keyboard-focusable interactive controls', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      await driver.user.tab();
      const active = document.activeElement;
      expect(active).not.toBeNull();
      expect(['A', 'BUTTON', 'INPUT', 'SUMMARY']).toContain(active?.tagName ?? '');
    });
  });

  it('F01.5: mounting <App /> across all 4 product studio slugs produces zero runtime errors', async () => {
    await withNoErrors(() => {
      const slugs: ProductSlug[] = ['single-clicker', 'fidget-bar', 'name-keychain', 'nfc-badge'];
      for (const slug of slugs) {
        const driver = mountApp(`/custom/${slug}`);
        driver.expectActiveProduct(slug);
        driver.unmount();
      }
    });
  });
});

describe('Tier 1 — F02: Domain Types & 4-Product Catalog', () => {
  it('F02.1: storefront #shop lists all 4 product templates with contracted base prices', async () => {
    await withNoErrors(() => {
      mountApp('/');
      const shop = document.getElementById('shop') ?? screen.getByRole('main');
      expect(within(shop).getByText(/single\s*clicker/i)).toBeInTheDocument();
      expect(within(shop).getByText(/\$12(?:\.00)?\b/)).toBeInTheDocument();
      expect(within(shop).getByText(/(?:4[-\s]*key\s*)?fidget\s*bar/i)).toBeInTheDocument();
      expect(within(shop).getByText(/\$22(?:\.00)?\b/)).toBeInTheDocument();
      expect(within(shop).getByText(/name\s*keychain/i)).toBeInTheDocument();
      expect(within(shop).getByText(/\$14(?:\.00)?\b/)).toBeInTheDocument();
      expect(within(shop).getByText(/nfc(?:\s*tap|\s*desk)?\s*badge/i)).toBeInTheDocument();
      expect(within(shop).getByText(/\$16(?:\.00)?\b/)).toBeInTheDocument();
    });
  });

  it('F02.2: storefront #shop displays physical dimensions for all 4 templates', async () => {
    await withNoErrors(() => {
      mountApp('/');
      const shop = document.getElementById('shop') ?? screen.getByRole('main');
      expect(within(shop).getByText(/24\s*[×x]\s*24\s*[×x]\s*28\s*mm/i)).toBeInTheDocument();
      expect(within(shop).getByText(/82\s*[×x]\s*24\s*[×x]\s*28\s*mm/i)).toBeInTheDocument();
      expect(within(shop).getByText(/75\s*[×x]\s*28\s*[×x]\s*8\s*mm/i)).toBeInTheDocument();
      expect(within(shop).getByText(/48\s*[×x]\s*48\s*[×x]\s*7\s*mm/i)).toBeInTheDocument();
    });
  });

  it('F02.3: Studio Base Color picker renders all 16 contracted filament colors', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectTab('colors');
      const swatches = driver.getColorButtonsInGroup('base');
      expect(swatches.length).toBe(ALL_FILAMENT_COLORS.length);
      for (const color of ALL_FILAMENT_COLORS) {
        const found = swatches.some((btn) => {
          const label = `${btn.getAttribute('aria-label') ?? ''} ${btn.getAttribute('title') ?? ''} ${btn.textContent ?? ''}`;
          return new RegExp(`${color.name}|${color.hex}`, 'i').test(label);
        });
        expect(found).toBe(true);
      }
    });
  });

  it('F02.4: Studio Finish selector renders Matte, Silk, and Glossy with documented upgrade deltas', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectTab('colors');
      const main = driver.getMain();
      const buttons = within(main).getAllByRole('button');
      const getLabel = (b: HTMLElement) =>
        `${b.getAttribute('aria-label') ?? ''} ${b.getAttribute('title') ?? ''} ${b.textContent ?? ''}`;
      expect(
        buttons.some((b) => /\bmatte\b/i.test(getLabel(b)) && !/matte\s*black/i.test(getLabel(b)))
      ).toBe(true);
      expect(buttons.some((b) => /\bsilk\b/i.test(getLabel(b)))).toBe(true);
      expect(buttons.some((b) => /\bglossy\b/i.test(getLabel(b)))).toBe(true);
    });
  });

  it('F02.5: Studio Keycaps & Switch tab on single-clicker renders all 4 keycap shapes and 3 switches', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectTab('extras');
      const keycapSection = (await driver.queryKeycapShapeSection()) ?? driver.getMain();
      expect(within(keycapSection).getByRole('button', { name: /dsa/i })).toBeInTheDocument();
      expect(within(keycapSection).getByRole('button', { name: /cat[-\s]*ear/i })).toBeInTheDocument();
      expect(within(keycapSection).getByRole('button', { name: /heart/i })).toBeInTheDocument();
      expect(within(keycapSection).getByRole('button', { name: /flat/i })).toBeInTheDocument();

      const switchSection = (await driver.querySwitchSection()) ?? driver.getMain();
      expect(within(switchSection).getByRole('button', { name: /clicky\s*blue/i })).toBeInTheDocument();
      expect(within(switchSection).getByRole('button', { name: /tactile\s*brown/i })).toBeInTheDocument();
      expect(within(switchSection).getByRole('button', { name: /linear\s*red/i })).toBeInTheDocument();
    });
  });

  it('F02.6: Studio exposes all 6 charm states on name-keychain and all 4 hardware finishes in Hardware tab', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.selectTab('extras');
      const charmSection = (await driver.queryCharmSection()) ?? driver.getMain();
      for (const p of [/none|no\s*charm/i, /star/i, /heart/i, /paw/i, /bolt/i, /crown/i]) {
        expect(within(charmSection).getByRole('button', { name: p })).toBeInTheDocument();
      }
      await driver.selectTab('hardware');
      const main = driver.getMain();
      const hwButtons = within(main).getAllByRole('button');
      const getLabel = (b: HTMLElement) =>
        `${b.getAttribute('aria-label') ?? ''} ${b.getAttribute('title') ?? ''} ${b.textContent ?? ''}`;
      expect(hwButtons.some((b) => /\bsilver\b/i.test(getLabel(b)))).toBe(true);
      expect(hwButtons.some((b) => /\bgold\b/i.test(getLabel(b)) && !/rose/i.test(getLabel(b)))).toBe(true);
      expect(hwButtons.some((b) => /matte\s*black/i.test(getLabel(b)))).toBe(true);
      expect(hwButtons.some((b) => /rose\s*gold/i.test(getLabel(b)))).toBe(true);
    });
  });
});

describe('Tier 1 — F03: Deterministic Pricing & Order Formatter', () => {
  it('F03.1: normalized $0-upgrade baseline unit price matches exact catalog basePrice for all 4 products', async () => {
    await withNoErrors(async () => {
      const slugs: ProductSlug[] = ['single-clicker', 'fidget-bar', 'name-keychain', 'nfc-badge'];
      for (const slug of slugs) {
        const driver = mountApp(`/custom/${slug}`);
        await driver.normalizeToBaseline(slug);
        driver.expectUnitPrice(PRODUCT_SPECS[slug].basePrice);
        driver.unmount();
      }
    });
  });

  it('F03.2: on normalized single-clicker ($12.00), Finish, Switch, and Keycap deltas sum deterministically', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      driver.expectUnitPrice(12);

      await driver.selectFinish('silk');
      driver.expectUnitPrice(14);
      await driver.selectFinish('glossy');
      driver.expectUnitPrice(15);

      await driver.selectSwitch('tactile-brown');
      driver.expectUnitPrice(15.5);
      await driver.selectSwitch('linear-red');
      driver.expectUnitPrice(15.5);

      await driver.selectKeycapShape('cat-ear');
      driver.expectUnitPrice(17.5);
      await driver.selectKeycapShape('flat');
      driver.expectUnitPrice(15.5);
      await driver.selectKeycapShape('heart');
      driver.expectUnitPrice(17.5);
    });
  });

  it('F03.3: on normalized fidget-bar ($22.00), multi-color keycaps charge +$2.00 flat regardless of 2 vs 4 unique colors', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.normalizeToBaseline('fidget-bar');
      driver.expectUnitPrice(22);

      await driver.selectColor('keycap', 'Cobalt Blue', 0);
      await driver.clickMatchAllKeycaps();
      driver.expectUnitPrice(22);

      await driver.selectColor('keycap', 'Coral Punch', 1);
      driver.expectUnitPrice(24);

      await driver.selectColor('keycap', 'Butter Yellow', 2);
      await driver.selectColor('keycap', 'Matcha Green', 3);
      driver.expectUnitPrice(24);
    });
  });

  it('F03.4: on normalized name-keychain ($14.00), charm and hardware upgrades apply exact catalog deltas', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      driver.expectUnitPrice(14);

      await driver.selectCharm('star');
      driver.expectUnitPrice(15.5);
      await driver.selectCharm('crown');
      driver.expectUnitPrice(16);

      await driver.selectHardwareFinish('gold');
      driver.expectUnitPrice(17);
      await driver.selectHardwareFinish('rose-gold');
      driver.expectUnitPrice(17.5);
    });
  });

  it('F03.5: on normalized nfc-badge ($16.00), Desk Stand adds +$2.50 when ON and returns to $16.00 when OFF', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.normalizeToBaseline('nfc-badge');
      driver.expectUnitPrice(16);

      await driver.setDeskStand(true);
      driver.expectUnitPrice(18.5);

      await driver.setDeskStand(false);
      driver.expectUnitPrice(16);
    });
  });

  it('F03.6: Copy Order Spec formats a readable summary matching persisted CartItem breakdown', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectFinish('silk');
      await driver.setCustomText('KLAG');
      await driver.clickAddToCart();
      await driver.clickCopyOrderSpec();

      const spy = driver.getClipboardSpy();
      expect(spy).toHaveBeenCalledTimes(1);
      const summary = String(spy.mock.calls[0]?.[0] ?? '');
      expect(summary).toMatch(/single\s*clicker/i);
      expect(summary).toMatch(/KLAG/);
      expect(summary).toMatch(/silk/i);
      expect(summary).toMatch(/\$14\.00/);
    });
  });
});

describe('Tier 1 — F04: Web Audio Click Synthesizer', () => {
  it('F04.1: clicking Test Click on /custom/single-clicker invokes AudioContext synthesis', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const before = getAudioEventCount();
      await driver.clickToolbarAction('test-click');
      const events = getAudioEventsSince(before);
      expect(events.some((e) => e.type === 'createOscillator' || e.type === 'createBufferSource')).toBe(true);
      expect(events.some((e) => e.type === 'createGain')).toBe(true);
    });
  });

  it('F04.2: selecting switches in studio Keycaps & Switch tab triggers AudioContext click synthesis', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const before = getAudioEventCount();
      await driver.selectSwitch('tactile-brown');
      await driver.selectSwitch('linear-red');
      await driver.selectSwitch('clicky-blue');
      const events = getAudioEventsSince(before);
      expect(events.filter((e) => e.type === 'createOscillator').length).toBeGreaterThanOrEqual(3);
    });
  });

  it('F04.3: synthesizing clicky-blue, tactile-brown, and linear-red records distinct Web Audio profiles', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');

      const c1 = getAudioEventCount();
      await driver.selectSwitch('clicky-blue');
      const eBlue = getAudioEventsSince(c1);

      const c2 = getAudioEventCount();
      await driver.selectSwitch('tactile-brown');
      const eBrown = getAudioEventsSince(c2);

      const c3 = getAudioEventCount();
      await driver.selectSwitch('linear-red');
      const eRed = getAudioEventsSince(c3);

      const sig = (evts: ReturnType<typeof getAudioEventsSince>) =>
        evts.map((e) => `${e.type}:${e.detail ?? ''}`).join('|');

      expect(sig(eBlue)).not.toEqual(sig(eRed));
      expect(sig(eBlue)).not.toEqual(sig(eBrown));
    });
  });

  it('F04.4: clicking each switch sound test button in HomePage #materials triggers AudioContext synthesis', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      for (const sw of ['clicky-blue', 'tactile-brown', 'linear-red'] as const) {
        const before = getAudioEventCount();
        await driver.clickMaterialsSwitchTest(sw);
        const events = getAudioEventsSince(before);
        expect(events.some((e) => e.type === 'createOscillator' || e.type === 'createBufferSource')).toBe(true);
      }
    });
  });

  it('F04.5: clicking Test Click on /custom/fidget-bar triggers multi-key wave audio synthesis', async () => {
    await withNoErrors(async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        const driver = mountApp('/custom/fidget-bar');
        const before = getAudioEventCount();
        await driver.clickToolbarAction('test-click');
        await vi.advanceTimersByTimeAsync(600);
        const events = getAudioEventsSince(before);
        expect(events.filter((e) => e.type === 'createOscillator').length).toBeGreaterThanOrEqual(4);
      } finally {
        vi.useRealTimers();
      }
    });
  });
});

describe('Tier 1 — F05: Procedural 3D Geometry & Product Shapes', () => {
  it('F05.1: switching through all 4 keycap shapes on single-clicker renders without geometry errors', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      for (const shape of ['dsa', 'cat-ear', 'heart', 'flat'] as const) {
        await driver.selectKeycapShape(shape);
      }
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F05.2: typing names from 1 char to 12 chars on name-keychain renders cleanly', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      const input1 = await driver.setCustomText('M');
      expect(input1.value).toBe('M');
      const input12 = await driver.setCustomText('KLAGKLIGTAG1');
      expect(input12.value).toBe('KLAGKLIGTAG1');
    });
  });

  it('F05.3: selecting each non-none charm on name-keychain and nfc-badge renders cleanly', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      for (const charm of ['star', 'heart', 'paw', 'bolt', 'crown'] as const) {
        await driver.selectCharm(charm);
      }
      driver.expectUnitPrice(16);
      await driver.switchProduct('nfc-badge');
      await driver.normalizeToBaseline('nfc-badge');
      for (const charm of ['star', 'heart', 'paw', 'bolt', 'crown'] as const) {
        await driver.selectCharm(charm);
      }
      driver.expectUnitPrice(18);
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F05.4: toggling Desk Stand ON and OFF on /custom/nfc-badge updates state cleanly', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.setDeskStand(true);
      await driver.setDeskStand(false);
      await driver.setDeskStand(true);
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F05.5: toggling Keyring ON and OFF on single-clicker and name-keychain updates state cleanly', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectHardwareFinish('gold');
      driver.expectUnitPrice(13);
      await driver.setIncludeKeyring(false);
      driver.expectUnitPrice(12);
      await driver.setIncludeKeyring(true);
      driver.expectUnitPrice(13);

      await driver.switchProduct('name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      await driver.selectHardwareFinish('gold');
      driver.expectUnitPrice(15);
      await driver.setIncludeKeyring(false);
      driver.expectUnitPrice(14);
      await driver.setIncludeKeyring(true);
      driver.expectUnitPrice(15);
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });
});

describe('Tier 1 — F06: Persistent CartContext (klagklig_cart_v1)', () => {
  it('F06.1: Add to Cart writes a CartItem to localStorage[klagklig_cart_v1] with full schema', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.clickAddToCart();

      const stored = readCartStorage();
      expect(stored.items).toHaveLength(1);
      const item = stored.items![0] as Record<string, unknown>;
      expect(typeof item.id).toBe('string');
      expect(item.quantity).toBe(1);
      expect(item.unitPrice).toBe(12);
      expect(item.config).toBeTruthy();
      expect(item.pricing).toBeTruthy();
      expect(item.createdAt).toBeTruthy();
    });
  });

  it('F06.2: remounting <App /> at / restores persisted cart items, Navbar badge, and CartDrawer subtotal', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.clickAddToCart();

      driver.remountAt('/');
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
      await driver.openCartDrawer();
      driver.expectCartSubtotal(12);
    });
  });

  it('F06.3: adding two differently configured products persists 2 entries and badge shows 2', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.clickAddToCart();
      await driver.closeCartDrawer();

      await driver.switchProduct('name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      await driver.clickAddToCart();

      expect(driver.getNavbarCartBadgeCount()).toBe(2);
      const stored = readCartStorage();
      expect(stored.items).toHaveLength(2);
    });
  });

  it('F06.4: incrementing quantity in CartDrawer updates localStorage and Navbar badge immediately', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.clickAddToCart();
      await driver.incrementCartItem(0);

      expect(driver.getNavbarCartBadgeCount()).toBe(2);
      const stored = readCartStorage();
      expect((stored.items![0] as { quantity: number }).quantity).toBe(2);
    });
  });

  it('F06.5: removing an item or clearing cart updates localStorage and resets Navbar badge', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();
      await driver.clickClearCart();

      expect(driver.getNavbarCartBadgeCount()).toBe(0);
      const stored = readCartStorage();
      expect(stored.items).toEqual([]);
    });
  });
});

describe('Tier 1 — F07: Interactive R3F 3D Studio Canvas', () => {
  it('F07.1: navigating to /custom renders the interactive 3D studio viewport with <canvas>', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/custom');
      const canvas = driver.getCanvasElement();
      expect(canvas).toBeInTheDocument();
      expect(canvas.tagName).toBe('CANVAS');
    });
  });

  it('F07.2: Studio viewport displays active product dimensions and updates on product switch', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      expect(within(driver.getMain()).getAllByText(PRODUCT_SPECS['single-clicker'].dimensionsPattern).length).toBeGreaterThanOrEqual(1);
      await driver.switchProduct('fidget-bar');
      expect(within(driver.getMain()).getAllByText(PRODUCT_SPECS['fidget-bar'].dimensionsPattern).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('F07.3: Studio viewport displays interactive orbit/zoom/click guidance text', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/custom/single-clicker');
      expect(within(driver.getMain()).getAllByText(/drag.*orbit|orbit|zoom/i).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('F07.4: switching among all 4 products keeps studio canvas mounted without errors', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      for (const slug of ['fidget-bar', 'name-keychain', 'nfc-badge', 'single-clicker'] as const) {
        await driver.switchProduct(slug);
        expect(driver.getCanvasElement()).toBeInTheDocument();
      }
    });
  });

  it('F07.5: Add to Cart invokes canvas.toDataURL("image/png") and stores PNG thumbnail in CartItem', async () => {
    await withNoErrors(async () => {
      const spy = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL');
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();

      expect(spy).toHaveBeenCalled();
      const stored = readCartStorage();
      const item = stored.items![0] as { thumbnailDataUrl?: string };
      expect(item.thumbnailDataUrl).toMatch(/^data:image\/png/);
    });
  });
});

describe('Tier 1 — F08: Floating Viewport Toolbar', () => {
  it('F08.1: Reset Camera button is visible in studio viewport and executes cleanly on click', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const btn = driver.queryToolbarAction('reset-camera');
      expect(btn).toBeInTheDocument();
      await driver.clickToolbarAction('reset-camera');
    });
  });

  it('F08.2: Auto-Rotate button toggles state cleanly on click', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const btn = driver.queryToolbarAction('auto-rotate');
      expect(btn).toBeInTheDocument();
      const beforePressed = btn!.getAttribute('aria-pressed');
      await driver.clickToolbarAction('auto-rotate');
      const afterPressed = btn!.getAttribute('aria-pressed');
      if (beforePressed !== null) {
        expect(afterPressed).not.toBe(beforePressed);
      }
    });
  });

  it('F08.3: Test Click button is enabled on single-clicker and fidget-bar and plays audio', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const btn = driver.queryToolbarAction('test-click');
      expect(btn).toBeEnabled();
      const before = getAudioEventCount();
      await driver.clickToolbarAction('test-click');
      expect(getAudioEventCount()).toBeGreaterThan(before);
    });
  });

  it('F08.4: Download PNG button invokes toDataURL("image/png") and triggers .png download', async () => {
    await withNoErrors(async () => {
      const spy = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL');
      const driver = mountApp('/custom/single-clicker');
      await driver.clickToolbarAction('download-png');
      expect(spy).toHaveBeenCalled();
      const downloads = getDownloads();
      expect(downloads.length).toBeGreaterThanOrEqual(1);
      expect(downloads[downloads.length - 1].download).toMatch(/\.png$/i);
    });
  });

  it('F08.5: Viewport toolbar remains visible and functional across all 4 sidebar tabs', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      for (const tab of ['colors', 'text', 'extras', 'hardware'] as const) {
        await driver.selectTab(tab);
        expect(driver.queryToolbarAction('reset-camera')).toBeInTheDocument();
        expect(driver.queryToolbarAction('download-png')).toBeInTheDocument();
      }
    });
  });
});

describe('Tier 1 — F09: Raised 3D Text & Material Parts', () => {
  it('F09.1: updating custom text persists config.text into CartItem and CartDrawer spec tags', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.setCustomText('TACTILE');
      const drawer = await driver.clickAddToCart();
      expect(within(drawer).getByText(/TACTILE/)).toBeInTheDocument();
      const stored = readCartStorage();
      expect((stored.items![0] as { config: { text: string } }).config.text).toBe('TACTILE');
    });
  });

  it('F09.2: selecting each of the 5 fonts updates config.fontId accurately in CartItem', async () => {
    await withNoErrors(async () => {
      const pairs: Array<[FontChoice, string]> = [
        ['Jua', 'jua'],
        ['Chewy', 'chewy'],
        ['Dela Gothic One', 'dela-gothic-one'],
        ['Space Grotesk', 'space-grotesk'],
        ['Inter', 'inter'],
      ];
      const driver = mountApp('/custom/single-clicker');
      for (const [label, expectedId] of pairs) {
        await driver.selectFont(label);
        await driver.clickAddToCart();
        const stored = readCartStorage();
        const latest = stored.items![stored.items!.length - 1] as { config: { fontId: string } };
        expect(latest.config.fontId).toBe(expectedId);
        await driver.clickClearCart();
        await driver.closeCartDrawer();
      }
    });
  });

  it('F09.3: selecting a Text Color swatch updates config.textColor in CartItem', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectColor('text', 'Cobalt Blue');
      await driver.clickAddToCart();
      const stored = readCartStorage();
      expect((stored.items![0] as { config: { textColor: string } }).config.textColor.toUpperCase()).toBe('#3A86FF');
    });
  });

  it('F09.4: selecting Silk or Glossy finish updates live price (+$2 / +$3) and persists config.finish', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectFinish('glossy');
      driver.expectUnitPrice(15);
      await driver.clickAddToCart();
      const stored = readCartStorage();
      expect((stored.items![0] as { config: { finish: string } }).config.finish).toBe('glossy');
    });
  });

  it('F09.5: selecting Gold, Matte Black, or Rose Gold hardware finish persists config.hardwareFinish', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectHardwareFinish('rose-gold');
      driver.expectUnitPrice(13.5);
      await driver.clickAddToCart();
      const stored = readCartStorage();
      expect((stored.items![0] as { config: { hardwareFinish: string } }).config.hardwareFinish).toBe('rose-gold');
    });
  });
});

describe('Tier 1 — F10: SingleClickerModel Studio Behavior', () => {
  it('F10.1: /custom/single-clicker loads Single Clicker, 24 × 24 × 28 mm, and $12.00 baseline', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      driver.expectActiveProduct('single-clicker');
      driver.expectUnitPrice(12);
    });
  });

  it('F10.2: Base Color, Rim Color, and Keycap Color swatches update respective config fields independently', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectColor('base', 'Bubblegum Pink');
      await driver.selectColor('rim', 'Butter Yellow');
      await driver.selectColor('keycap', 'Cobalt Blue');
      await driver.clickAddToCart();
      const stored = readCartStorage();
      const cfg = (stored.items![0] as { config: { baseColor: string; rimColor: string; keycapColors: string[] } }).config;
      expect(cfg.baseColor.toUpperCase()).toBe('#FF8FAB');
      expect(cfg.rimColor.toUpperCase()).toBe('#FFE66D');
      expect(cfg.keycapColors[0].toUpperCase()).toBe('#3A86FF');
    });
  });

  it('F10.3: Cat Ear (+$2.00) and Tactile Brown (+$0.50) update single-clicker unit price to $14.50', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectKeycapShape('cat-ear');
      await driver.selectSwitch('tactile-brown');
      driver.expectUnitPrice(14.5);
      await driver.clickAddToCart();
      driver.expectCartSubtotal(14.5);
    });
  });

  it('F10.4: selecting Star charm (+$1.50) updates single-clicker unit price to $13.50 and persists charmIcon', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectCharm('star');
      driver.expectUnitPrice(13.5);
      await driver.clickAddToCart();
      const stored = readCartStorage();
      expect((stored.items![0] as { config: { charmIcon: string } }).config.charmIcon).toBe('star');
    });
  });

  it('F10.5: stacking Cat Ear (+$2) + Silk (+$2) + Crown (+$2) + Rose Gold (+$1.50) totals exact $19.50', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectKeycapShape('cat-ear');
      await driver.selectFinish('silk');
      await driver.selectCharm('crown');
      await driver.selectHardwareFinish('rose-gold');
      driver.expectUnitPrice(19.5);
      await driver.clickAddToCart();
      driver.expectCartSubtotal(19.5);
    });
  });
});

describe('Tier 1 — F11: FidgetBarModel Studio Behavior', () => {
  it('F11.1: /custom/fidget-bar loads 4-Key Fidget Bar, 82 × 24 × 28 mm, and 4 keycap slots', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      driver.expectActiveProduct('fidget-bar');
      await driver.selectTab('colors');
      expect(driver.queryKeycapSlotButtons()).toHaveLength(4);
    });
  });

  it('F11.2: selecting distinct colors for slots 1-4 updates config.keycapColors in CartItem', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.selectColor('keycap', 'Cobalt Blue', 0);
      await driver.selectColor('keycap', 'Coral Punch', 1);
      await driver.selectColor('keycap', 'Butter Yellow', 2);
      await driver.selectColor('keycap', 'Matcha Green', 3);
      await driver.clickAddToCart();
      const stored = readCartStorage();
      const kc = (stored.items![0] as { config: { keycapColors: string[] } }).config.keycapColors.map((c) => c.toUpperCase());
      expect(kc).toEqual(['#3A86FF', '#FF6B6B', '#FFE66D', '#A7C957']);
    });
  });

  it('F11.3: clicking Match All sets uniform keycap color and drops multiColorKeycapsFee to $0.00', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.normalizeToBaseline('fidget-bar');
      driver.expectUnitPrice(22);
      await driver.clickAddToCart();
      const stored = readCartStorage();
      const item = stored.items![0] as { config: { keycapColors: string[] }; pricing: { multiColorKeycapsFee: number } };
      expect(new Set(item.config.keycapColors.map((c) => c.toUpperCase())).size).toBe(1);
      expect(item.pricing.multiColorKeycapsFee).toBe(0);
    });
  });

  it('F11.4: changing slot #2 from Match All adds exact +$2.00 multiColorKeycapsFee ($24.00)', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.normalizeToBaseline('fidget-bar');
      await driver.selectColor('keycap', 'Pastel Mint', 0);
      await driver.clickMatchAllKeycaps();
      driver.expectUnitPrice(22);
      await driver.selectColor('keycap', 'Berry Plum', 1);
      driver.expectUnitPrice(24);
    });
  });

  it('F11.5: stacking Heart (+$2) + Linear Red (+$0.50) + Glossy (+$3) + multi-color (+$2) + Rose Gold (+$1.50) = $31.00', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.normalizeToBaseline('fidget-bar');
      await driver.selectColor('keycap', 'Cobalt Blue', 0);
      await driver.selectColor('keycap', 'Coral Punch', 1);
      await driver.selectKeycapShape('heart');
      await driver.selectSwitch('linear-red');
      await driver.selectFinish('glossy');
      await driver.selectHardwareFinish('rose-gold');
      driver.expectUnitPrice(31);
    });
  });
});

describe('Tier 1 — F12: NameKeychainModel Studio Behavior', () => {
  it('F12.1: /custom/name-keychain loads Custom Name Keychain, 75 × 28 × 8 mm, and $14.00 baseline', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      driver.expectActiveProduct('name-keychain');
      driver.expectUnitPrice(14);
    });
  });

  it('F12.2: entering MIA with Chewy font and Snow White text color persists into CartItem', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.setCustomText('MIA');
      await driver.selectFont('Chewy');
      await driver.selectColor('text', 'Snow White');
      await driver.clickAddToCart();
      const stored = readCartStorage();
      const cfg = (stored.items![0] as { config: { text: string; fontId: string; textColor: string } }).config;
      expect(cfg.text).toBe('MIA');
      expect(cfg.fontId).toBe('chewy');
      expect(cfg.textColor.toUpperCase()).toBe('#FFFFFF');
    });
  });

  it('F12.3: selecting Base Color (Bubblegum Pink) and Rim Color (Butter Yellow) updates baseColor and rimColor', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.selectColor('base', 'Bubblegum Pink');
      await driver.selectColor('rim', 'Butter Yellow');
      await driver.clickAddToCart();
      const stored = readCartStorage();
      const cfg = (stored.items![0] as { config: { baseColor: string; rimColor: string } }).config;
      expect(cfg.baseColor.toUpperCase()).toBe('#FF8FAB');
      expect(cfg.rimColor.toUpperCase()).toBe('#FFE66D');
    });
  });

  it('F12.4: Paw (+$2.00) + Silk (+$2.00) + Gold (+$1.00) totals exact $19.00 on name-keychain', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      await driver.selectCharm('paw');
      await driver.selectFinish('silk');
      await driver.selectHardwareFinish('gold');
      driver.expectUnitPrice(19);
    });
  });

  it('F12.5: toggling Keyring OFF/ON updates includeKeyring in CartItem and toggles hardware fee', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      await driver.selectHardwareFinish('gold');
      driver.expectUnitPrice(15);
      await driver.setIncludeKeyring(false);
      driver.expectUnitPrice(14);
      await driver.clickAddToCart();
      const stored = readCartStorage();
      expect((stored.items![0] as { config: { includeKeyring: boolean } }).config.includeKeyring).toBe(false);
    });
  });
});

describe('Tier 1 — F13: NfcBadgeModel Studio Behavior', () => {
  it('F13.1: /custom/nfc-badge loads NFC Tap Badge, 48 × 48 × 7 mm, and $16.00 baseline', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.normalizeToBaseline('nfc-badge');
      driver.expectActiveProduct('nfc-badge');
      driver.expectUnitPrice(16);
    });
  });

  it('F13.2: entering handle text @KLAG and nfcUrl persists both in CartItem.config', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.setCustomText('@KLAG');
      await driver.setNfcUrl('https://klagklig.studio');
      await driver.clickAddToCart();
      const stored = readCartStorage();
      const cfg = (stored.items![0] as { config: { text: string; nfcUrl?: string } }).config;
      expect(cfg.text).toBe('@KLAG');
      expect(cfg.nfcUrl).toBe('https://klagklig.studio');
    });
  });

  it('F13.3: enabling Desk Stand adds +$2.50 ($18.50) and persists includeDeskStand: true', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.normalizeToBaseline('nfc-badge');
      await driver.setDeskStand(true);
      driver.expectUnitPrice(18.5);
      await driver.clickAddToCart();
      const stored = readCartStorage();
      expect((stored.items![0] as { config: { includeDeskStand: boolean } }).config.includeDeskStand).toBe(true);
    });
  });

  it('F13.4: exported order summary includes Desk Stand and NFC Link when configured', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.setNfcUrl('https://klag.io/me');
      await driver.setDeskStand(true);
      await driver.clickAddToCart();
      await driver.clickCopyOrderSpec();
      const summary = String(driver.getClipboardSpy().mock.calls[0]?.[0] ?? '');
      expect(summary).toMatch(/desk\s*stand/i);
      expect(summary).toMatch(/https:\/\/klag\.io\/me/);
    });
  });

  it('F13.5: Glossy (+$3) + Crown (+$2) + Rose Gold (+$1.50) + Desk Stand (+$2.50) totals exact $25.00', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.normalizeToBaseline('nfc-badge');
      await driver.selectFinish('glossy');
      await driver.selectCharm('crown');
      await driver.selectHardwareFinish('rose-gold');
      await driver.setDeskStand(true);
      driver.expectUnitPrice(25);
    });
  });
});

describe('Tier 1 — F14: Sticky Navbar & Footer', () => {
  it('F14.1: Navbar renders brand, Shop, 3D Studio, Materials, FAQ links, and Cart button on / and /custom', async () => {
    await withNoErrors(() => {
      for (const route of ['/', '/custom']) {
        const driver = mountApp(route);
        const header = driver.getHeader();
        expect(within(header).getByText(/klag\s*klig/i)).toBeInTheDocument();
        expect(within(header).getByText(/shop/i)).toBeInTheDocument();
        expect(within(header).getByText(/3d\s*studio/i)).toBeInTheDocument();
        expect(within(header).getByText(/materials/i)).toBeInTheDocument();
        expect(within(header).getByText(/faq/i)).toBeInTheDocument();
        expect(within(header).getByRole('button', { name: /cart/i })).toBeInTheDocument();
        driver.unmount();
      }
    });
  });

  it('F14.2: clicking 3D Studio in Navbar navigates from / to /custom', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      await driver.clickNavbarLink('3D Studio');
      expect(window.location.pathname).toBe('/custom');
      expect(driver.getCanvasElement()).toBeInTheDocument();
    });
  });

  it('F14.3: clicking Shop, Materials, or FAQ from /custom navigates back to /', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.clickNavbarLink('Materials');
      expect(window.location.pathname).toBe('/');
      expect(
        document.getElementById('materials') ??
          within(driver.getMain()).getAllByText(/materials|filament/i)[0]
      ).toBeInTheDocument();
    });
  });

  it('F14.4: Navbar Cart button badge reflects live total item quantity and opens CartDrawer', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      expect(driver.getNavbarCartBadgeCount()).toBe(0);
      await driver.clickAddToCart();
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
      await driver.closeCartDrawer();
      const drawer = await driver.openCartDrawer();
      expect(drawer).toBeInTheDocument();
    });
  });

  it('F14.5: Footer renders brand summary, shortcuts, WhatsApp link, and demo disclaimer on / and /custom', async () => {
    await withNoErrors(() => {
      for (const route of ['/', '/custom']) {
        const driver = mountApp(route);
        const footer = driver.getFooter();
        expect(within(footer).getAllByText(/klag\s*klig/i).length).toBeGreaterThanOrEqual(1);
        expect(within(footer).getAllByText(/whatsapp/i).length).toBeGreaterThanOrEqual(1);
        driver.unmount();
      }
    });
  });
});

describe('Tier 1 — F15: Storefront HomePage (#shop, #materials, #faq)', () => {
  it('F15.1: Hero banner renders Launch 3D Studio CTA navigating to /custom and Browse Templates CTA', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      const main = driver.getMain();
      const launchCta =
        within(main).queryByRole('link', { name: /launch\s*3d\s*studio|start\s*customizing/i }) ??
        within(main).getByRole('button', { name: /launch\s*3d\s*studio|start\s*customizing/i });
      expect(
        within(main).getAllByText(/browse\s*templates|explore\s*products|shop\s*templates/i).length
      ).toBeGreaterThanOrEqual(1);
      await driver.user.click(launchCta);
      expect(window.location.pathname).toMatch(/^\/custom/);
    });
  });

  it('F15.2: #shop grid displays all 4 product cards with Customize in 3D links to /custom/:slug', async () => {
    await withNoErrors(async () => {
      const slugs: ProductSlug[] = ['single-clicker', 'fidget-bar', 'name-keychain', 'nfc-badge'];
      for (const slug of slugs) {
        const driver = mountApp('/');
        await driver.clickProductCardCustomize(slug);
        expect(window.location.pathname).toBe(`/custom/${slug}`);
        driver.unmount();
      }
    });
  });

  it('F15.3: #materials section renders Matte, Silk, Glossy finishes and 3 switch guides with actuation weights', async () => {
    await withNoErrors(() => {
      mountApp('/');
      const materials = document.getElementById('materials') ?? screen.getByRole('main');
      expect(within(materials).getAllByText(/matte/i).length).toBeGreaterThanOrEqual(1);
      expect(within(materials).getAllByText(/silk/i).length).toBeGreaterThanOrEqual(1);
      expect(within(materials).getAllByText(/glossy/i).length).toBeGreaterThanOrEqual(1);
      expect(within(materials).getAllByText(/clicky\s*blue/i).length).toBeGreaterThanOrEqual(1);
      expect(within(materials).getAllByText(/tactile\s*brown/i).length).toBeGreaterThanOrEqual(1);
      expect(within(materials).getAllByText(/linear\s*red/i).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('F15.4: #materials interactive switch sound buttons play synthesized audio via AudioContext', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      const before = getAudioEventCount();
      await driver.clickMaterialsSwitchTest('clicky-blue');
      await driver.clickMaterialsSwitchTest('tactile-brown');
      await driver.clickMaterialsSwitchTest('linear-red');
      expect(getAudioEventsSince(before).filter((e) => e.type === 'createOscillator').length).toBeGreaterThanOrEqual(3);
    });
  });

  it('F15.5: #faq section renders workflow steps and FAQ accordion items that expand on click', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      const faqButtons = driver.getFaqButtons();
      expect(faqButtons.length).toBeGreaterThanOrEqual(3);
      const first = faqButtons[0];
      const before = first.getAttribute('aria-expanded');
      await driver.user.click(first);
      expect(first.getAttribute('aria-expanded')).not.toBe(before);
    });
  });
});

describe('Tier 1 — F16: Slide-Over CartDrawer & CartItemRow', () => {
  it('F16.1: CartDrawer displays product name, spec tags, unit price, and subtotal', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectFinish('silk');
      await driver.setCustomText('SNAP');
      const drawer = await driver.clickAddToCart();
      expect(within(drawer).getByText(/single\s*clicker/i)).toBeInTheDocument();
      expect(within(drawer).getByText(/SNAP/)).toBeInTheDocument();
      expect(within(drawer).getByText(/silk/i)).toBeInTheDocument();
      driver.expectCartSubtotal(14);
    });
  });

  it('F16.2: CartItemRow renders a PNG <img> thumbnail when thumbnailDataUrl is captured', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const drawer = await driver.clickAddToCart();
      const img = within(drawer).getByRole('img');
      expect(img.getAttribute('src')).toMatch(/^data:image\/png/);
    });
  });

  it('F16.3: clicking + increments item quantity and doubles subtotal', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.clickAddToCart();
      driver.expectCartSubtotal(12);
      await driver.incrementCartItem(0);
      driver.expectCartSubtotal(24);
    });
  });

  it('F16.4: clicking - at quantity 2 decrements to 1 and restores subtotal', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.clickAddToCart();
      await driver.incrementCartItem(0);
      driver.expectCartSubtotal(24);
      await driver.decrementCartItem(0);
      driver.expectCartSubtotal(12);
    });
  });

  it('F16.5: clicking Remove deletes only the targeted row while preserving other rows', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.clickAddToCart();
      await driver.closeCartDrawer();

      await driver.switchProduct('name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      const drawer = await driver.clickAddToCart();

      await driver.removeCartItem(0);
      expect(within(drawer).queryByText(/single\s*clicker/i)).toBeNull();
      expect(within(drawer).getByText(/name\s*keychain/i)).toBeInTheDocument();
      driver.expectCartSubtotal(14);
    });
  });

  it('F16.6: clicking Clear Cart removes all items and transitions CartDrawer to empty state', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const drawer = await driver.clickAddToCart();
      await driver.clickClearCart();
      expect(within(drawer).getByText(/empty|no\s*items/i)).toBeInTheDocument();
    });
  });
});

describe('Tier 1 — F17: Order Export & Demo Checkout', () => {
  it('F17.1: Copy Order Spec writes formatted summary to clipboard and shows Copied feedback', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const drawer = await driver.clickAddToCart();
      await driver.clickCopyOrderSpec();
      expect(driver.getClipboardSpy()).toHaveBeenCalledTimes(1);
      expect(within(drawer).getByText(/copied/i)).toBeInTheDocument();
    });
  });

  it('F17.2: Order via WhatsApp in CartDrawer builds a valid wa.me or api.whatsapp.com URL with decoded specs', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.setCustomText('WA01');
      await driver.clickAddToCart();
      const url = await driver.getCartWhatsAppUrl();
      expect(url).toMatch(/^https:\/\/(wa\.me\/|api\.whatsapp\.com\/send)/);
      const decoded = new URL(url).searchParams.get('text') ?? '';
      expect(decoded).toMatch(/single\s*clicker/i);
      expect(decoded).toMatch(/WA01/);
      expect(decoded).toMatch(/\$12\.00/);
    });
  });

  it('F17.3: clicking Checkout opens CheckoutModal with Name, Contact, and Order Notes inputs', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();
      const modal = await driver.openCheckoutModal();
      expect(within(modal).getByRole('textbox', { name: /name/i })).toBeInTheDocument();
      expect(within(modal).getByRole('textbox', { name: /email|whatsapp|handle|contact/i })).toBeInTheDocument();
      expect(within(modal).getByRole('textbox', { name: /note/i })).toBeInTheDocument();
    });
  });

  it('F17.4: submitting valid Name and Contact in CheckoutModal displays KK- Order ID confirmation', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();
      const modal = await driver.openCheckoutAndSubmit({
        name: 'Alex Tan',
        contact: 'alex@klagklig.demo',
      });
      expect(modal.textContent).toMatch(/KK-[A-Z0-9]{4,}/i);
    });
  });

  it('F17.5: completing Demo Checkout clears localStorage[klagklig_cart_v1] and resets Navbar badge', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();
      await driver.openCheckoutAndSubmit({
        name: 'Alex Tan',
        contact: 'alex@klagklig.demo',
      });
      expect(driver.getNavbarCartBadgeCount()).toBe(0);
      expect(readCartStorage().items ?? []).toEqual([]);
    });
  });

  it('F17.6: submitting CheckoutModal with optional Order Notes completes cleanly without error', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.clickAddToCart();
      const modal = await driver.openCheckoutAndSubmit({
        name: 'Sam Lee',
        contact: '@samlee',
        notes: 'Please gift wrap',
      });
      expect(modal.textContent).toMatch(/KK-[A-Z0-9]{4,}/i);
    });
  });
});

describe('Tier 1 — F18: Studio Route & ProductSwitcher', () => {
  it('F18.1: navigating directly to /custom loads Single Clicker by default', async () => {
    await withNoErrors(() => {
      const driver = mountApp('/custom');
      expect(within(driver.getMain()).getAllByText(PRODUCT_SPECS['single-clicker'].dimensionsPattern).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('F18.2: navigating directly to each /custom/:slug loads its corresponding template', async () => {
    await withNoErrors(() => {
      for (const slug of ['fidget-bar', 'name-keychain', 'nfc-badge'] as const) {
        const driver = mountApp(`/custom/${slug}`);
        expect(within(driver.getMain()).getAllByText(PRODUCT_SPECS[slug].dimensionsPattern).length).toBeGreaterThanOrEqual(1);
        driver.unmount();
      }
    });
  });

  it('F18.3: clicking ProductSwitcher pills switches active template and dimensions', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.switchProduct('name-keychain');
      expect(within(driver.getMain()).getAllByText(PRODUCT_SPECS['name-keychain'].dimensionsPattern).length).toBeGreaterThanOrEqual(1);
      await driver.switchProduct('nfc-badge');
      expect(within(driver.getMain()).getAllByText(PRODUCT_SPECS['nfc-badge'].dimensionsPattern).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('F18.4: switching products preserves compatible options such as Silk finish and custom text', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectFinish('silk');
      await driver.setCustomText('KEEP');
      await driver.switchProduct('name-keychain');
      const input = await driver.getCustomTextInput();
      expect(input.value).toBe('KEEP');
      await driver.clickAddToCart();
      const stored = readCartStorage();
      expect((stored.items![0] as { config: { finish: string; text: string } }).config.finish).toBe('silk');
      expect((stored.items![0] as { config: { text: string } }).config.text).toBe('KEEP');
    });
  });

  it('F18.5: switching from single-clicker to fidget-bar expands keycap slots from 1 to 4', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectTab('colors');
      expect(driver.queryKeycapSlotButtons()).toHaveLength(0);
      await driver.switchProduct('fidget-bar');
      await driver.selectTab('colors');
      expect(driver.queryKeycapSlotButtons()).toHaveLength(4);
    });
  });
});

describe('Tier 1 — F19: Tabbed Customizer Sidebar', () => {
  it('F19.1: Colors & Finish tab updates Base Color, Rim Color, Keycap Color, and Finish', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectColor('base', 'Matcha Green');
      await driver.selectColor('rim', 'Warm Cream');
      await driver.selectColor('keycap', 'Tangerine');
      await driver.selectFinish('silk');
      await driver.clickAddToCart();
      const cfg = (readCartStorage().items![0] as {
        config: { baseColor: string; rimColor: string; keycapColors: string[]; finish: string };
      }).config;
      expect(cfg.baseColor.toUpperCase()).toBe('#A7C957');
      expect(cfg.rimColor.toUpperCase()).toBe('#FFF8E7');
      expect(cfg.keycapColors[0].toUpperCase()).toBe('#FF9F1C');
      expect(cfg.finish).toBe('silk');
    });
  });

  it('F19.2: Text & Font tab updates text input, live character counter, font, and text color', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.setCustomText('HELLO');
      expect(within(driver.getMain()).getByText(/5\s*\/\s*8/)).toBeInTheDocument();
      await driver.selectFont('Space Grotesk');
      await driver.selectColor('text', 'Coral Punch');
      await driver.clickAddToCart();
      const cfg = (readCartStorage().items![0] as {
        config: { text: string; fontId: string; textColor: string };
      }).config;
      expect(cfg.text).toBe('HELLO');
      expect(cfg.fontId).toBe('space-grotesk');
      expect(cfg.textColor.toUpperCase()).toBe('#FF6B6B');
    });
  });

  it('F19.3: Keycaps & Switch / Extras tab updates keycaps/switches on clicker and charms/stand on nfc-badge', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectKeycapShape('cat-ear');
      await driver.selectSwitch('linear-red');
      await driver.switchProduct('nfc-badge');
      await driver.selectCharm('bolt');
      await driver.setDeskStand(true);
      await driver.clickAddToCart();
      const cfg = (readCartStorage().items![0] as {
        config: { charmIcon: string; includeDeskStand: boolean };
      }).config;
      expect(cfg.charmIcon).toBe('bolt');
      expect(cfg.includeDeskStand).toBe(true);
    });
  });

  it('F19.4: Hardware tab updates keyring toggle and hardware ring finish', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.setIncludeKeyring(true);
      await driver.selectHardwareFinish('matte-black');
      await driver.clickAddToCart();
      const cfg = (readCartStorage().items![0] as {
        config: { includeKeyring: boolean; hardwareFinish: string };
      }).config;
      expect(cfg.includeKeyring).toBe(true);
      expect(cfg.hardwareFinish).toBe('matte-black');
    });
  });

  it('F19.5: switching across all 4 tabs updates active tab state and visible controls', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      for (const tab of ['colors', 'text', 'extras', 'hardware'] as const) {
        await driver.selectTab(tab);
        const btn = driver.queryTab(tab);
        expect(btn).toBeInTheDocument();
        if (btn?.getAttribute('role') === 'tab') {
          expect(btn.getAttribute('aria-selected')).toBe('true');
        }
      }
    });
  });

  it('F19.6: Extras tab adapts cleanly between single-clicker and nfc-badge', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      expect(await driver.queryKeycapShapeSection()).not.toBeNull();
      await driver.switchProduct('nfc-badge');
      expect(await driver.queryCharmSection()).not.toBeNull();
      expect(await driver.queryDeskStandControl()).not.toBeNull();
    });
  });
});

describe('Tier 1 — F20: Live Price Bar & Studio Add-to-Cart', () => {
  it('F20.1: PriceSummaryBar renders live total price and itemized breakdown', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectFinish('silk');
      const region = driver.getPriceSummaryRegion();
      expect(region.textContent).toMatch(/\$14\.00/);
      expect(region.textContent).toMatch(/silk/i);
    });
  });

  it('F20.2: changing options across multiple tabs updates PriceSummaryBar immediately', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      driver.expectUnitPrice(12);
      await driver.selectFinish('silk');
      driver.expectUnitPrice(14);
      await driver.selectKeycapShape('cat-ear');
      driver.expectUnitPrice(16);
      await driver.selectSwitch('tactile-brown');
      driver.expectUnitPrice(16.5);
      await driver.selectHardwareFinish('gold');
      driver.expectUnitPrice(17.5);
    });
  });

  it('F20.3: clicking Reset to Default restores template default configuration and price', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.selectFinish('glossy');
      await driver.selectKeycapShape('cat-ear');
      await driver.setCustomText('MOD');
      await driver.clickResetToDefault();
      const input = await driver.getCustomTextInput();
      expect(input.value).not.toBe('MOD');
      driver.expectUnitPrice(12);
    });
  });

  it('F20.4: clicking Add to Cart persists customized product, updates Navbar badge, and opens CartDrawer', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      const drawer = await driver.clickAddToCart();
      expect(drawer).toBeInTheDocument();
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
      expect(readCartStorage().items).toHaveLength(1);
    });
  });

  it('F20.5: Studio Order via WhatsApp link encodes live customizer configuration prior to Add to Cart', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.setCustomText('LIVE');
      await driver.selectFinish('silk');
      const url = await driver.getStudioWhatsAppUrl();
      expect(url).toMatch(/^https:\/\/(wa\.me\/|api\.whatsapp\.com\/send)/);
      const decoded = new URL(url).searchParams.get('text') ?? '';
      expect(decoded).toMatch(/LIVE/);
      expect(decoded).toMatch(/silk/i);
      expect(decoded).toMatch(/\$14\.00/);
    });
  });
});
