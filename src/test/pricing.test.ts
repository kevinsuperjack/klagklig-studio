import { describe, expect, it } from 'vitest';
import { adaptConfigForProduct, PRODUCT_TEMPLATE_MAP } from '../data/catalog';
import {
  buildWhatsAppOrderUrl,
  calculatePricingBreakdown,
  calculateUnitPrice,
  formatOrderSummary,
} from '../utils/pricing';
import type { CartItem, CustomConfig } from '../types/customizer';

function makeZeroUpgradeConfig(
  productId: CustomConfig['productId'],
): CustomConfig {
  return {
    productId,
    baseColor: '#9CE5C9',
    rimColor: '#FF8FAB',
    keycapColors:
      productId === 'fidget-bar'
        ? ['#FFE66D', '#FFE66D', '#FFE66D', '#FFE66D']
        : productId === 'single-clicker'
          ? ['#FFE66D']
          : [],
    text: 'TEST',
    fontId: 'jua',
    textColor: '#1E293B',
    finish: 'matte',
    switchType: 'clicky-blue',
    keycapShape: 'dsa',
    charmIcon: 'none',
    hardwareFinish: 'silver',
    includeKeyring: true,
    includeDeskStand: false,
    nfcUrl: productId === 'nfc-badge' ? 'https://klagklig.studio' : undefined,
  };
}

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

describe('pricing & order formatting', () => {
  it('computes exact base prices for all 4 products with zero upgrades', () => {
    expect(calculateUnitPrice(makeZeroUpgradeConfig('single-clicker'))).toBe(12);
    expect(calculateUnitPrice(makeZeroUpgradeConfig('fidget-bar'))).toBe(22);
    expect(calculateUnitPrice(makeZeroUpgradeConfig('name-keychain'))).toBe(14);
    expect(calculateUnitPrice(makeZeroUpgradeConfig('nfc-badge'))).toBe(16);
  });

  it('applies finish, keycap shape, switch, charm, desk stand, and hardware deltas accurately', () => {
    const base = makeZeroUpgradeConfig('single-clicker');
    expect(calculateUnitPrice({ ...base, finish: 'silk' })).toBe(14);
    expect(calculateUnitPrice({ ...base, finish: 'glossy' })).toBe(15);
    expect(calculateUnitPrice({ ...base, keycapShape: 'cat-ear' })).toBe(14);
    expect(calculateUnitPrice({ ...base, keycapShape: 'heart' })).toBe(14);
    expect(calculateUnitPrice({ ...base, keycapShape: 'flat' })).toBe(12);
    expect(calculateUnitPrice({ ...base, switchType: 'tactile-brown' })).toBe(12.5);
    expect(calculateUnitPrice({ ...base, switchType: 'linear-red' })).toBe(12.5);
    expect(calculateUnitPrice({ ...base, charmIcon: 'star' })).toBe(13.5);
    expect(calculateUnitPrice({ ...base, charmIcon: 'paw' })).toBe(14);
    expect(calculateUnitPrice({ ...base, hardwareFinish: 'gold' })).toBe(13);
    expect(calculateUnitPrice({ ...base, hardwareFinish: 'rose-gold' })).toBe(13.5);
  });

  it('gates unsupported upgrades per product capability flags', () => {
    const keychainWithUnsupported: CustomConfig = {
      ...makeZeroUpgradeConfig('name-keychain'),
      keycapShape: 'cat-ear',
      switchType: 'tactile-brown',
      includeDeskStand: true,
      hardwareFinish: 'rose-gold',
      includeKeyring: false,
    };
    const breakdown = calculatePricingBreakdown(keychainWithUnsupported);
    expect(breakdown.keycapShapeUpgrade).toBe(0);
    expect(breakdown.switchUpgrade).toBe(0);
    expect(breakdown.deskStandFee).toBe(0);
    expect(breakdown.hardwareUpgrade).toBe(0);
    expect(breakdown.unitPrice).toBe(14);

    const fidgetWithCharm = {
      ...makeZeroUpgradeConfig('fidget-bar'),
      charmIcon: 'crown' as const,
      includeDeskStand: true,
    };
    const fidgetBreakdown = calculatePricingBreakdown(fidgetWithCharm);
    expect(fidgetBreakdown.charmFee).toBe(0);
    expect(fidgetBreakdown.deskStandFee).toBe(0);
    expect(fidgetBreakdown.unitPrice).toBe(22);

    const nfcWithStand = {
      ...makeZeroUpgradeConfig('nfc-badge'),
      includeDeskStand: true,
      keycapShape: 'heart' as const,
      switchType: 'linear-red' as const,
    };
    const nfcBreakdown = calculatePricingBreakdown(nfcWithStand);
    expect(nfcBreakdown.deskStandFee).toBe(2.5);
    expect(nfcBreakdown.keycapShapeUpgrade).toBe(0);
    expect(nfcBreakdown.switchUpgrade).toBe(0);
    expect(nfcBreakdown.unitPrice).toBe(18.5);
  });

  it('handles multiColorKeycapsFee case-insensitively and slices to first 4 slots on fidget-bar only', () => {
    const fidgetSameCaseInsensitive = {
      ...makeZeroUpgradeConfig('fidget-bar'),
      keycapColors: ['#ff8fab', '#FF8FAB', ' #ff8fab ', '#FF8FAB', '#3A86FF'],
    };
    expect(calculatePricingBreakdown(fidgetSameCaseInsensitive).multiColorKeycapsFee).toBe(0);

    const fidgetMulti = {
      ...makeZeroUpgradeConfig('fidget-bar'),
      keycapColors: ['#FF8FAB', '#FFE66D', '#FF8FAB', '#FF8FAB'],
    };
    expect(calculatePricingBreakdown(fidgetMulti).multiColorKeycapsFee).toBe(2);

    const singleWithTwoColors = {
      ...makeZeroUpgradeConfig('single-clicker'),
      keycapColors: ['#FF8FAB', '#FFE66D'],
    };
    expect(calculatePricingBreakdown(singleWithTwoColors).multiColorKeycapsFee).toBe(0);
  });

  it('ensures lineItems sum equals unitPrice for maxed-out configs and template defaults', () => {
    const maxedSingle: CustomConfig = {
      ...makeZeroUpgradeConfig('single-clicker'),
      finish: 'glossy',
      keycapShape: 'cat-ear',
      switchType: 'linear-red',
      charmIcon: 'crown',
      hardwareFinish: 'rose-gold',
      includeKeyring: true,
    };
    const breakdown = calculatePricingBreakdown(maxedSingle);
    const sum = breakdown.lineItems.reduce((acc, item) => acc + item.amount, 0);
    expect(breakdown.unitPrice).toBe(21);
    expect(sum).toBe(breakdown.unitPrice);

    for (const template of Object.values(PRODUCT_TEMPLATE_MAP)) {
      const b = calculatePricingBreakdown(template.defaultConfig);
      const lineSum = Number(
        b.lineItems.reduce((acc, item) => acc + item.amount, 0).toFixed(2),
      );
      expect(lineSum).toBe(b.unitPrice);
    }

    expect(calculateUnitPrice(PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig)).toBe(24.5);
    expect(calculateUnitPrice(PRODUCT_TEMPLATE_MAP['name-keychain'].defaultConfig)).toBe(18.5);
    expect(calculateUnitPrice(PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig)).toBe(24);
  });

  it('formats order summary cleanly for empty and multi-product carts', () => {
    expect(formatOrderSummary([])).toBe('No items in order.');

    const fidgetItem = makeCartItem(
      {
        ...PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig,
        text: '   ',
      },
      2,
      'i1',
    );
    const nfcItem = makeCartItem(
      {
        ...PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig,
        text: '@ME&YOU#1',
        nfcUrl: 'https://example.com/?a=1&b=2#top',
      },
      1,
      'i2',
    );
    const keychainItem = makeCartItem(
      PRODUCT_TEMPLATE_MAP['name-keychain'].defaultConfig,
      1,
      'i3',
    );

    const summary = formatOrderSummary([fidgetItem, nfcItem, keychainItem]);
    expect(summary).toContain('4-Key Fidget Bar x2');
    expect(summary).toContain('Text: (none)');
    expect(summary).toContain('Keycaps: Bubblegum Pink (#FF8FAB)');
    expect(summary).toContain('NFC Tap Badge x1');
    expect(summary).toContain('Desk Stand: Yes');
    expect(summary).toContain('NFC Link: https://example.com/?a=1&b=2#top');
    expect(summary).toContain('Charm: Star');
    expect(summary).toContain('Items: 4 | Subtotal: $91.50');
  });

  it('builds safely percent-encoded WhatsApp order URLs with or without phone numbers', () => {
    const item = makeCartItem({
      ...PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig,
      text: '@A&B#1',
      nfcUrl: 'https://test.dev?x=1&y=2#hash',
    });

    const defaultUrl = buildWhatsAppOrderUrl([item]);
    expect(defaultUrl.startsWith('https://api.whatsapp.com/send?text=')).toBe(true);
    const decodedDefault = decodeURIComponent(defaultUrl.split('?text=')[1]);
    expect(decodedDefault).toContain('@A&B#1');
    expect(decodedDefault).toContain('https://test.dev?x=1&y=2#hash');

    const phoneUrl = buildWhatsAppOrderUrl([item], '+1 (555) 123-4567');
    expect(phoneUrl.startsWith('https://wa.me/15551234567?text=')).toBe(true);
    expect(phoneUrl).not.toContain('#hash');
    expect(phoneUrl).toContain('%23hash');
  });

  it('handles emoji surrogate pairs and lone surrogates safely in buildWhatsAppOrderUrl', () => {
    const nfcDefault = PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig;
    const adapted = adaptConfigForProduct(
      { ...nfcDefault, text: '1234567🔥' },
      'single-clicker',
    );
    const adaptedItem = makeCartItem(adapted);
    const url = buildWhatsAppOrderUrl([adaptedItem]);
    expect(decodeURIComponent(url.split('?text=')[1])).toContain('1234567🔥');

    // Direct caller-supplied lone surrogates in text and nfcUrl must never throw URIError
    const malformedItem = makeCartItem({
      ...nfcDefault,
      text: 'HI\uD83D',
      nfcUrl: 'https://klagklig.studio/\uDC00',
    });
    const safeUrl = buildWhatsAppOrderUrl([malformedItem]);
    const decodedSafe = decodeURIComponent(safeUrl.split('?text=')[1]);
    expect(decodedSafe).toContain('HI\uFFFD');
    expect(decodedSafe).toContain('https://klagklig.studio/\uFFFD');
  });

  it('guards pricing and summary lookup against Object.prototype key collisions', () => {
    const poisonedConfig = {
      ...makeZeroUpgradeConfig('single-clicker'),
      finish: 'toString',
      fontId: 'constructor',
      switchType: 'valueOf',
      keycapShape: 'hasOwnProperty',
      charmIcon: 'toString',
      hardwareFinish: 'toLocaleString',
    } as unknown as CustomConfig;

    const breakdown = calculatePricingBreakdown(poisonedConfig);
    expect(Number.isFinite(breakdown.unitPrice)).toBe(true);
    expect(breakdown.unitPrice).toBe(12);
    expect(breakdown.finishUpgrade).toBe(0);
    expect(breakdown.keycapShapeUpgrade).toBe(0);
    expect(breakdown.switchUpgrade).toBe(0);
    expect(breakdown.charmFee).toBe(0);
    expect(breakdown.hardwareUpgrade).toBe(0);

    const poisonedItem = makeCartItem(poisonedConfig);
    const summary = formatOrderSummary([poisonedItem]);
    expect(summary).toContain('Matte PLA');
    expect(summary).toContain('Jua');
    expect(summary).toContain('Clicky Blue');
    expect(summary).toContain('Classic DSA');
    expect(summary).toContain('Brushed Silver');
    expect(summary).not.toContain('undefined');
    expect(summary).not.toContain('NaN');
  });
});
