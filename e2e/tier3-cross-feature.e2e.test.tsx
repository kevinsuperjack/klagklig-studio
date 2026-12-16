import { describe, it, expect, vi } from 'vitest';
import { waitFor, within } from '@testing-library/react';
import {
  PRODUCT_SPECS,
  createErrorTracker,
  getAudioEventCount,
  getDownloads,
  mountApp,
  readCartStorage,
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

describe('Tier 3 — Cross-Feature Pairwise Interactions', () => {
  it('T3-01: HomePage #shop Cards × Studio Routing (/custom/:slug)', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      const slugs: ProductSlug[] = ['single-clicker', 'fidget-bar', 'name-keychain', 'nfc-badge'];
      for (const slug of slugs) {
        await driver.clickProductCardCustomize(slug);
        expect(window.location.pathname).toBe(`/custom/${slug}`);
        driver.expectActiveProduct(slug);
        await driver.clickNavbarLink('Shop');
        expect(window.location.pathname).toBe('/');
      }
    });
  });

  it('T3-02: Navbar Cross-Route Hash Navigation × Studio Route', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.clickNavbarLink('Materials');
      expect(window.location.pathname).toBe('/');
      expect(
        document.getElementById('materials') ??
          within(driver.getMain()).getAllByText(/clicky\s*blue/i)[0]
      ).toBeInTheDocument();

      await driver.clickNavbarLink('3D Studio');
      expect(window.location.pathname).toBe('/custom');
      driver.expectActiveProduct('single-clicker');
    });
  });

  it('T3-03: ProductSwitcher × Capability-Gated Tabs & Controls', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      expect(await driver.queryKeycapShapeSection()).not.toBeNull();
      expect(await driver.querySwitchSection()).not.toBeNull();

      await driver.switchProduct('name-keychain');
      expect(await driver.queryKeycapShapeSection()).toBeNull();
      expect(await driver.querySwitchSection()).toBeNull();
      expect(await driver.queryCharmSection()).not.toBeNull();

      await driver.switchProduct('nfc-badge');
      expect(await driver.queryNfcUrlInput()).not.toBeNull();
      expect(await driver.queryDeskStandControl()).not.toBeNull();

      await driver.switchProduct('fidget-bar');
      await driver.selectTab('colors');
      expect(driver.queryKeycapSlotButtons()).toHaveLength(4);
      expect(await driver.queryCharmSection()).toBeNull();
      expect(await driver.queryDeskStandControl()).toBeNull();
    });
  });

  it('T3-04: ProductSwitcher × Pricing Isolation (No Option Leakage)', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectFinish('silk'); // +2
      await driver.selectKeycapShape('cat-ear'); // +2
      await driver.selectSwitch('tactile-brown'); // +0.50
      await driver.selectCharm('paw'); // +2
      await driver.selectHardwareFinish('gold'); // +1
      driver.expectUnitPrice(19.5);

      await driver.switchProduct('name-keychain');
      // On name-keychain: Base $14 + Silk $2 + Paw $2 + Gold $1 = $19.00 (no Cat Ear / Tactile Brown leakage)
      driver.expectUnitPrice(19);
    });
  });

  it('T3-05: ProductSwitcher × Text Max-Length Clamping', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      const barInput = await driver.setCustomText('KLAGKLIGPRO!');
      expect(barInput.value).toBe('KLAGKLIGPRO!');
      expect(within(driver.getMain()).getByText(/12\s*\/\s*12/)).toBeInTheDocument();

      await driver.switchProduct('single-clicker');
      const clickerInput = await driver.getCustomTextInput();
      expect(clickerInput.value).toBe('KLAGKLIG');
      expect(within(driver.getMain()).getByText(/8\s*\/\s*8/)).toBeInTheDocument();
    });
  });

  it('T3-06: fidget-bar Keycap Slots × Match All × Multi-Color Fee', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.normalizeToBaseline('fidget-bar');
      await driver.selectColor('keycap', 'Pastel Mint', 0);
      await driver.clickMatchAllKeycaps();
      driver.expectUnitPrice(22);

      await driver.selectColor('keycap', 'Cobalt Blue', 1);
      driver.expectUnitPrice(24);
      expect(driver.getPriceSummaryRegion().textContent).toMatch(/multi[-\s]*color/i);

      await driver.clickMatchAllKeycaps();
      driver.expectUnitPrice(22);
    });
  });

  it('T3-07: Multi-Color Keycap State × ProductSwitcher Normalization', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.normalizeToBaseline('fidget-bar');
      await driver.selectColor('keycap', 'Cobalt Blue', 0);
      await driver.selectColor('keycap', 'Coral Punch', 1);
      await driver.selectColor('keycap', 'Butter Yellow', 2);
      await driver.selectColor('keycap', 'Matcha Green', 3);
      driver.expectUnitPrice(24);

      await driver.switchProduct('single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      driver.expectUnitPrice(12);
      await driver.selectTab('colors');
      expect(driver.queryKeycapSlotButtons()).toHaveLength(0);
    });
  });

  it('T3-08: Finish × Keycap Shape × Itemized Breakdown (single-clicker)', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      driver.expectUnitPrice(12);
      await driver.selectFinish('glossy'); // +3
      await driver.selectKeycapShape('heart'); // +2
      driver.expectUnitPrice(17);
      const breakdownText = driver.getPriceSummaryRegion().textContent ?? '';
      expect(breakdownText).toMatch(/glossy/i);
      expect(breakdownText).toMatch(/heart/i);
    });
  });

  it('T3-09: Switch Selection × Web Audio Synthesis × Pricing', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      const beforeBrown = getAudioEventCount();
      await driver.selectSwitch('tactile-brown');
      await driver.clickStudioSwitchSoundPreview();
      expect(getAudioEventCount()).toBeGreaterThan(beforeBrown);
      driver.expectUnitPrice(12.5);

      const beforeRed = getAudioEventCount();
      await driver.selectSwitch('linear-red');
      await driver.clickStudioSwitchSoundPreview();
      expect(getAudioEventCount()).toBeGreaterThan(beforeRed);
      driver.expectUnitPrice(12.5);
    });
  });

  it('T3-10: Canvas Test Click × Active Switch Type × Web Audio', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.selectSwitch('linear-red');
      const before = getAudioEventCount();
      await driver.clickToolbarAction('test-click');
      await waitFor(() => {
        expect(getAudioEventCount()).toBeGreaterThan(before);
      });

      await driver.switchProduct('name-keychain');
      const testClickBtn = driver.queryToolbarAction('test-click');
      if (testClickBtn) {
        expect(testClickBtn).toBeDisabled();
      } else {
        expect(testClickBtn).toBeNull();
      }
    });
  });

  it('T3-11: Keyring Toggle × Hardware Finish × Pricing (name-keychain)', async () => {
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

  it('T3-12: Desk Stand × Charm × Pricing (nfc-badge)', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.normalizeToBaseline('nfc-badge');
      driver.expectUnitPrice(16);
      await driver.setDeskStand(true); // +2.50
      await driver.selectCharm('crown'); // +2.00
      driver.expectUnitPrice(20.5);
    });
  });

  it('T3-13: Custom Text & Font × CartDrawer Spec Tags', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      await driver.setCustomText('ALEX');
      await driver.selectFont('Dela Gothic One');
      await driver.selectColor('text', 'Cobalt Blue');
      const drawer = await driver.clickAddToCart();
      expect(within(drawer).getByText(/custom\s*name\s*keychain/i)).toBeInTheDocument();
      expect(within(drawer).getByText(/ALEX/)).toBeInTheDocument();
      expect(within(drawer).getByText(/dela\s*gothic\s*one/i)).toBeInTheDocument();
    });
  });

  it('T3-14: Canvas PNG Snapshot × CartDrawer Thumbnail', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const drawer = await driver.clickAddToCart();
      const img = within(drawer).getByRole('img');
      expect(img.getAttribute('src')).toMatch(/^data:image\/png/);
      const item = readCartStorage().items![0] as { thumbnailDataUrl?: string };
      expect(item.thumbnailDataUrl).toMatch(/^data:image\/png/);
    });
  });

  it('T3-15: Snapshot Unavailability Fallback × CartDrawer', async () => {
    await withNoErrors(async () => {
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => '');
      const driver = mountApp('/custom/single-clicker');
      const drawer = await driver.clickAddToCart();
      expect(within(drawer).getByText(/single\s*clicker/i)).toBeInTheDocument();
      const imgs = within(drawer).queryAllByRole('img');
      for (const img of imgs) {
        expect(img.getAttribute('src')).not.toBe('');
      }
    });
  });

  it('T3-16: Canvas Download PNG × Active Template Filename', async () => {
    await withNoErrors(async () => {
      const spy = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL');
      const driver = mountApp('/custom/nfc-badge');
      await driver.clickToolbarAction('download-png');
      expect(spy).toHaveBeenCalledWith('image/png');
      const downloads = getDownloads();
      expect(downloads.length).toBeGreaterThanOrEqual(1);
      expect(downloads[downloads.length - 1].download).toMatch(/\.png$/i);
    });
  });

  it('T3-17: Add to Cart Identical vs Distinct Configs × Navbar Badge', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.setCustomText('KLAG');
      await driver.clickAddToCart();
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
      await driver.closeCartDrawer();

      await driver.clickAddToCart();
      expect(driver.getNavbarCartBadgeCount()).toBe(2);
      await driver.closeCartDrawer();

      await driver.setCustomText('BOB');
      await driver.clickAddToCart();
      expect(driver.getNavbarCartBadgeCount()).toBe(3);
      driver.expectCartSubtotal(36);
    });
  });

  it('T3-18: CartDrawer Steppers & Remove × Navbar Badge × Subtotal', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker'); // $12
      await driver.clickAddToCart();
      await driver.closeCartDrawer();

      await driver.switchProduct('name-keychain');
      await driver.normalizeToBaseline('name-keychain'); // $14
      await driver.clickAddToCart();
      driver.expectCartSubtotal(26);
      expect(driver.getNavbarCartBadgeCount()).toBe(2);

      await driver.incrementCartItem(0);
      await driver.incrementCartItem(0);
      driver.expectCartSubtotal(50);
      expect(driver.getNavbarCartBadgeCount()).toBe(4);

      await driver.removeCartItem(1);
      driver.expectCartSubtotal(36);
      expect(driver.getNavbarCartBadgeCount()).toBe(3);
    });
  });

  it('T3-19: Reset to Default × Multi-Tab Customizations', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectFinish('silk');
      await driver.setCustomText('TEST');
      await driver.selectFont('Chewy');
      await driver.selectKeycapShape('cat-ear');
      await driver.selectSwitch('tactile-brown');
      await driver.selectCharm('paw');
      await driver.selectHardwareFinish('gold');
      driver.expectUnitPrice(19.5);

      await driver.clickResetToDefault();
      driver.expectUnitPrice(12);
      expect((await driver.getCustomTextInput()).value).not.toBe('TEST');
    });
  });

  it('T3-20: Special Chars (@, &, #) × WhatsApp URL Encoding', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      await driver.setCustomText('A&B #1');
      await driver.setNfcUrl('https://ex.io/?a=1&b=2#top');
      await driver.clickAddToCart();
      const url = await driver.getCartWhatsAppUrl();
      expect(url).toMatch(/^https:\/\/(wa\.me\/|api\.whatsapp\.com\/send)/);
      const decoded = new URL(url).searchParams.get('text') ?? '';
      expect(decoded).toContain('A&B #1');
      expect(decoded).toContain('https://ex.io/?a=1&b=2#top');
    });
  });

  it('T3-21: Studio Quick Order via WhatsApp × Unsaved Config', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/fidget-bar');
      await driver.normalizeToBaseline('fidget-bar');
      await driver.setCustomText('RUSH');
      await driver.selectFinish('silk'); // $24.00
      const url = await driver.getStudioWhatsAppUrl();
      const decoded = new URL(url).searchParams.get('text') ?? '';
      expect(decoded).toMatch(/fidget\s*bar/i);
      expect(decoded).toContain('RUSH');
      expect(decoded).toMatch(/silk/i);
      expect(decoded).toMatch(/\$24\.00/);
    });
  });

  it('T3-22: Copy Order Spec × Clipboard Success & Rejection Fallback', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      const drawer = await driver.clickAddToCart();
      await driver.clickCopyOrderSpec();
      expect(driver.getClipboardSpy()).toHaveBeenCalledTimes(1);
      expect(within(drawer).getByText(/copied/i)).toBeInTheDocument();

      driver.mockClipboardFailure('Denied');
      await driver.clickCopyOrderSpec();
      expect(drawer.textContent?.length).toBeGreaterThan(20);
    });
  });

  it('T3-23: localStorage (klagklig_cart_v1) Persistence × Route Reload', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker'); // $12
      await driver.clickAddToCart();
      await driver.closeCartDrawer();

      await driver.switchProduct('name-keychain');
      await driver.normalizeToBaseline('name-keychain'); // $14
      await driver.clickAddToCart();

      expect(readCartStorage().items).toHaveLength(2);
      driver.remountAt('/');

      expect(driver.getNavbarCartBadgeCount()).toBe(2);
      const drawer = await driver.openCartDrawer();
      expect(within(drawer).getByText(/single\s*clicker/i)).toBeInTheDocument();
      expect(within(drawer).getByText(/name\s*keychain/i)).toBeInTheDocument();
      driver.expectCartSubtotal(26);
    });
  });

  it('T3-24: Corrupt localStorage Recovery × Unknown /custom/:slug Fallback', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/does-not-exist', { rawCartStorage: '{bad_json' });
      driver.expectActiveProduct('single-clicker');
      expect(driver.getNavbarCartBadgeCount()).toBe(0);
      const drawer = await driver.openCartDrawer();
      expect(within(drawer).getByText(/empty|no\s*items/i)).toBeInTheDocument();
    });
  });
});
