import { describe, it, expect, vi } from 'vitest';
import { within } from '@testing-library/react';
import {
  PRODUCT_SPECS,
  createErrorTracker,
  getAudioEventCount,
  getDownloads,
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

describe('Tier 4 — Real-World Buyer Workflows', () => {
  it('Scenario 1: First-time gift buyer browses #shop -> Single Clicker -> Cat-Ear + Silk + text + Test Click -> Cart -> Demo Checkout', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      await driver.clickProductCardCustomize('single-clicker');
      expect(window.location.pathname).toBe('/custom/single-clicker');

      await driver.normalizeToBaseline('single-clicker');
      await driver.selectColor('base', 'Bubblegum Pink');
      await driver.selectFinish('silk'); // +2.00
      await driver.setCustomText('GIFT4U');
      await driver.selectFont('Chewy');
      await driver.selectKeycapShape('cat-ear'); // +2.00
      await driver.selectSwitch('clicky-blue'); // +0.00
      await driver.selectCharm('none'); // +0.00
      await driver.selectHardwareFinish('silver'); // +0.00
      driver.expectUnitPrice(16);

      const audioBefore = getAudioEventCount();
      await driver.clickToolbarAction('test-click');
      expect(getAudioEventCount()).toBeGreaterThan(audioBefore);

      const drawer = await driver.clickAddToCart();
      expect(within(drawer).getByRole('img').getAttribute('src')).toMatch(/^data:image\/png/);
      driver.expectCartSubtotal(16);

      const modal = await driver.openCheckoutAndSubmit({
        name: 'Jordan Lee',
        contact: 'jordan@example.com',
      });
      expect(modal.textContent).toMatch(/KK-[A-Z0-9]{4,}/i);
      expect(driver.getNavbarCartBadgeCount()).toBe(0);
      expect(readCartStorage().items ?? []).toEqual([]);
    });
  });

  it('Scenario 2: Desk-fidget enthusiast builds 4-key multi-color Fidget Bar, toggles Match All, plays wave click, exports WhatsApp URL', async () => {
    await withNoErrors(async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        const driver = mountApp('/custom/fidget-bar');
        expect(within(driver.getMain()).getAllByText(PRODUCT_SPECS['fidget-bar'].dimensionsPattern).length).toBeGreaterThanOrEqual(1);

        await driver.normalizeToBaseline('fidget-bar');
        await driver.clickMatchAllKeycaps();
        driver.expectUnitPrice(22);

        await driver.selectColor('keycap', 'Cobalt Blue', 0);
        await driver.selectColor('keycap', 'Coral Punch', 1);
        await driver.selectColor('keycap', 'Butter Yellow', 2);
        await driver.selectColor('keycap', 'Matcha Green', 3);
        driver.expectUnitPrice(24);

        await driver.selectSwitch('tactile-brown'); // +0.50
        driver.expectUnitPrice(24.5);

        const audioBefore = getAudioEventCount();
        await driver.clickToolbarAction('test-click');
        await vi.advanceTimersByTimeAsync(600);
        expect(getAudioEventCount()).toBeGreaterThan(audioBefore);

        await driver.clickAddToCart();
        const waUrl = await driver.getCartWhatsAppUrl();
        const decoded = new URL(waUrl).searchParams.get('text') ?? '';
        expect(decoded).toMatch(/4-key\s*fidget\s*bar|fidget\s*bar/i);
        expect(decoded).toMatch(/tactile\s*brown/i);
        expect(decoded).toMatch(/\$24\.50/);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('Scenario 3: Backpack name-tag shopper configures Name Keychain (clamped max text + Chewy + Crown + Gold) and copies order spec', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/name-keychain');
      expect(within(driver.getMain()).getAllByText(PRODUCT_SPECS['name-keychain'].dimensionsPattern).length).toBeGreaterThanOrEqual(1);

      await driver.normalizeToBaseline('name-keychain');
      const input = await driver.setCustomText('KLAGKLIGSTAR999');
      expect(input.value).toBe('KLAGKLIGSTAR');
      expect(within(driver.getMain()).getByText(/12\s*\/\s*12/)).toBeInTheDocument();

      await driver.selectFont('Chewy');
      await driver.selectCharm('crown'); // +2.00
      await driver.setIncludeKeyring(true);
      await driver.selectHardwareFinish('gold'); // +1.00
      driver.expectUnitPrice(17);

      const drawer = await driver.clickAddToCart();
      await driver.clickCopyOrderSpec();

      expect(driver.getClipboardSpy()).toHaveBeenCalledTimes(1);
      const spec = String(driver.getClipboardSpy().mock.calls[0]?.[0] ?? '');
      expect(spec).toContain('KLAGKLIGSTAR');
      expect(spec).toMatch(/crown/i);
      expect(spec).toMatch(/gold/i);
      expect(spec).toMatch(/\$17\.00/);
      expect(within(drawer).getByText(/copied/i)).toBeInTheDocument();
    });
  });

  it('Scenario 4: Creator configures NFC Tap Badge (handle + nfcUrl + Glossy + Bolt + Matte Black + Desk Stand) and completes Demo Checkout', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/nfc-badge');
      expect(within(driver.getMain()).getAllByText(PRODUCT_SPECS['nfc-badge'].dimensionsPattern).length).toBeGreaterThanOrEqual(1);

      await driver.normalizeToBaseline('nfc-badge');
      await driver.selectFinish('glossy'); // +3.00
      await driver.setCustomText('@CREATOR');
      await driver.setNfcUrl('https://creator.bio/me');
      await driver.selectFont('Dela Gothic One');
      await driver.selectCharm('bolt'); // +1.50
      await driver.setDeskStand(true); // +2.50
      await driver.setIncludeKeyring(true);
      await driver.selectHardwareFinish('matte-black'); // +1.00
      driver.expectUnitPrice(24);

      await driver.clickAddToCart();
      const modal = await driver.openCheckoutAndSubmit({
        name: 'Creator Sam',
        contact: '@sam_creator',
        notes: 'Rush please',
      });
      expect(modal.textContent).toMatch(/KK-[A-Z0-9]{4,}/i);
      expect(driver.getNavbarCartBadgeCount()).toBe(0);
    });
  });

  it('Scenario 5: Multi-item mixed cart across 3 products + CartDrawer adjustments + localStorage reload persistence', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker'); // $12.00
      await driver.clickAddToCart();
      await driver.closeCartDrawer();

      await driver.switchProduct('name-keychain');
      await driver.normalizeToBaseline('name-keychain');
      await driver.selectCharm('star'); // +1.50 => $15.50
      await driver.setCustomText('TAG1');
      await driver.clickAddToCart();
      await driver.closeCartDrawer();

      await driver.switchProduct('nfc-badge');
      await driver.normalizeToBaseline('nfc-badge'); // $16.00
      await driver.setCustomText('NFC1');
      await driver.clickAddToCart();

      await driver.incrementCartItem(0); // single-clicker qty 2 ($24)
      await driver.removeCartItem(1); // remove name-keychain
      driver.expectCartSubtotal(40);
      expect(driver.getNavbarCartBadgeCount()).toBe(3);

      driver.remountAt('/');
      expect(driver.getNavbarCartBadgeCount()).toBe(3);
      const drawer = await driver.openCartDrawer();
      expect(within(drawer).getByText(/single\s*clicker/i)).toBeInTheDocument();
      expect(within(drawer).getByText(/nfc(?:\s*tap|\s*desk)?\s*badge/i)).toBeInTheDocument();
      expect(within(drawer).queryByText(/name\s*keychain/i)).toBeNull();
      driver.expectCartSubtotal(40);
    });
  });

  it('Scenario 6: Cross-route discovery (#materials sound test -> #faq accordion -> 3D Studio -> build badge -> Shop return)', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      const before = getAudioEventCount();
      await driver.clickMaterialsSwitchTest('clicky-blue');
      await driver.clickMaterialsSwitchTest('tactile-brown');
      await driver.clickMaterialsSwitchTest('linear-red');
      expect(getAudioEventCount()).toBeGreaterThan(before);

      const faqBtn = driver.getFaqButtons()[0];
      const beforeExpanded = faqBtn.getAttribute('aria-expanded');
      await driver.user.click(faqBtn);
      expect(faqBtn.getAttribute('aria-expanded')).not.toBe(beforeExpanded);

      await driver.clickNavbarLink('3D Studio');
      expect(window.location.pathname).toBe('/custom');
      await driver.switchProduct('nfc-badge');
      await driver.setCustomText('HELLO');
      await driver.clickAddToCart();
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
      await driver.closeCartDrawer();

      await driver.clickNavbarLink('Shop');
      expect(window.location.pathname).toBe('/');
      expect(driver.getNavbarCartBadgeCount()).toBe(1);
    });
  });

  it('Scenario 7: Resilient recovery workflow from unknown /custom/does-not-exist + corrupt localStorage -> customize -> WhatsApp order', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/does-not-exist', { rawCartStorage: '{corrupt: [123' });
      driver.expectActiveProduct('single-clicker');
      expect(driver.getNavbarCartBadgeCount()).toBe(0);

      await driver.normalizeToBaseline('single-clicker');
      await driver.selectFinish('silk'); // +2
      await driver.selectKeycapShape('heart'); // +2
      await driver.setCustomText('OKAY');
      driver.expectUnitPrice(16);

      await driver.clickAddToCart();
      expect(readCartStorage().items).toHaveLength(1);
      const waUrl = await driver.getCartWhatsAppUrl();
      const decoded = new URL(waUrl).searchParams.get('text') ?? '';
      expect(decoded).toContain('OKAY');
      expect(decoded).toMatch(/\$16\.00/);
    });
  });

  it('Scenario 8: Rapid studio iteration & reset -> re-customize -> Download PNG -> Add to Cart', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker');
      await driver.selectFinish('glossy'); // +3
      await driver.setCustomText('NOPE');
      await driver.selectSwitch('linear-red'); // +0.50
      await driver.selectKeycapShape('cat-ear'); // +2
      await driver.selectCharm('paw'); // +2
      await driver.selectHardwareFinish('rose-gold'); // +1.50
      driver.expectUnitPrice(21);

      await driver.clickResetToDefault();
      driver.expectUnitPrice(12);

      await driver.selectFinish('silk'); // +2
      await driver.setCustomText('YES');
      driver.expectUnitPrice(14);

      await driver.clickToolbarAction('download-png');
      const downloads = getDownloads();
      expect(downloads[downloads.length - 1].download).toMatch(/\.png$/i);

      const drawer = await driver.clickAddToCart();
      expect(within(drawer).getByText(/YES/)).toBeInTheDocument();
      driver.expectCartSubtotal(14);
    });
  });

  it('Scenario 9: Bulk team order -> increment quantity to 5 -> empty checkout validation -> valid submit clears cart', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/custom/single-clicker');
      await driver.normalizeToBaseline('single-clicker'); // $12
      await driver.setCustomText('TEAM');
      await driver.clickAddToCart();

      for (let i = 0; i < 4; i++) {
        await driver.incrementCartItem(0);
      }
      expect(driver.getNavbarCartBadgeCount()).toBe(5);
      driver.expectCartSubtotal(60);

      const invalidModal = await driver.openCheckoutAndSubmit({ name: '', contact: '' });
      expect(invalidModal.textContent).not.toMatch(/KK-[A-Z0-9]{4,}/i);
      expect(driver.getNavbarCartBadgeCount()).toBe(5);

      const validModal = await driver.submitCheckoutForm({
        name: 'Ops Team',
        contact: 'ops@klagklig.demo',
      });
      expect(validModal.textContent).toMatch(/KK-[A-Z0-9]{4,}/i);
      expect(driver.getNavbarCartBadgeCount()).toBe(0);
      expect(readCartStorage().items ?? []).toEqual([]);
    });
  });

  it('Scenario 10: Full storefront-to-customizer-to-export loop with special characters (@, &, #) + clipboard fallback', async () => {
    await withNoErrors(async () => {
      const driver = mountApp('/');
      await driver.clickProductCardCustomize('nfc-badge');
      await driver.setCustomText('@dev & #1');
      await driver.setNfcUrl('https://site.io/?x=1&y=2#bio');
      const drawer = await driver.clickAddToCart();

      const waUrl = await driver.getCartWhatsAppUrl();
      const decoded = new URL(waUrl).searchParams.get('text') ?? '';
      expect(decoded).toContain('@dev & #1');
      expect(decoded).toContain('https://site.io/?x=1&y=2#bio');

      driver.mockClipboardFailure('Clipboard blocked');
      await driver.clickCopyOrderSpec();
      expect(drawer.textContent?.length).toBeGreaterThan(20);
    });
  });
});
