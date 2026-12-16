import { describe, expect, it } from 'vitest';
import {
  adaptConfigForProduct,
  CHARM_SPECS,
  CHARM_SPEC_MAP,
  DESK_STAND_FEE,
  FILAMENT_COLORS,
  FILAMENT_FINISHES,
  FILAMENT_FINISH_MAP,
  FONT_OPTIONS,
  FONT_OPTION_MAP,
  formatColorWithLabel,
  getColorNameByHex,
  getProductTemplate,
  HARDWARE_FINISHES,
  HARDWARE_FINISH_MAP,
  isValidProductId,
  KEYCAP_SHAPES,
  KEYCAP_SHAPE_MAP,
  MULTI_COLOR_KEYCAPS_FEE,
  PRODUCT_TEMPLATES,
  PRODUCT_TEMPLATE_MAP,
  SWITCH_SPECS,
  SWITCH_SPEC_MAP,
} from '../data/catalog';
import type { ProductTemplateId } from '../types/customizer';

const HEX_REGEX = /^#[0-9A-F]{6}$/i;

describe('catalog', () => {
  it('defines all 4 authoritative product templates with exact specs and capabilities', () => {
    expect(PRODUCT_TEMPLATES).toHaveLength(4);
    expect(PRODUCT_TEMPLATES.map((p) => p.id)).toEqual([
      'single-clicker',
      'fidget-bar',
      'name-keychain',
      'nfc-badge',
    ]);

    expect(PRODUCT_TEMPLATE_MAP['single-clicker']).toMatchObject({
      basePrice: 12,
      dimensionsMm: '24 × 24 × 28 mm',
      keycapCount: 1,
      maxTextLength: 8,
      supportsKeycaps: true,
      supportsSwitch: true,
      supportsCharm: true,
      supportsKeyring: true,
      supportsDeskStand: false,
    });

    expect(PRODUCT_TEMPLATE_MAP['fidget-bar']).toMatchObject({
      basePrice: 22,
      dimensionsMm: '82 × 24 × 28 mm',
      keycapCount: 4,
      maxTextLength: 12,
      supportsKeycaps: true,
      supportsSwitch: true,
      supportsCharm: false,
      supportsKeyring: true,
      supportsDeskStand: false,
    });

    expect(PRODUCT_TEMPLATE_MAP['name-keychain']).toMatchObject({
      basePrice: 14,
      dimensionsMm: '75 × 28 × 8 mm',
      keycapCount: 0,
      maxTextLength: 12,
      supportsKeycaps: false,
      supportsSwitch: false,
      supportsCharm: true,
      supportsKeyring: true,
      supportsDeskStand: false,
    });

    expect(PRODUCT_TEMPLATE_MAP['nfc-badge']).toMatchObject({
      basePrice: 16,
      dimensionsMm: '48 × 48 × 7 mm',
      keycapCount: 0,
      maxTextLength: 14,
      supportsKeycaps: false,
      supportsSwitch: false,
      supportsCharm: true,
      supportsKeyring: true,
      supportsDeskStand: true,
    });
  });

  it('has valid defaultConfig on every template matching keycapCount, text length, and catalog maps', () => {
    for (const template of PRODUCT_TEMPLATES) {
      const cfg = template.defaultConfig;
      expect(cfg.productId).toBe(template.id);
      expect(cfg.keycapColors).toHaveLength(template.keycapCount);
      expect(cfg.text.length).toBeLessThanOrEqual(template.maxTextLength);
      expect(cfg.baseColor).toMatch(HEX_REGEX);
      expect(cfg.rimColor).toMatch(HEX_REGEX);
      expect(cfg.textColor).toMatch(HEX_REGEX);
      for (const capColor of cfg.keycapColors) {
        expect(capColor).toMatch(HEX_REGEX);
      }
      expect(cfg.fontId in FONT_OPTION_MAP).toBe(true);
      expect(cfg.finish in FILAMENT_FINISH_MAP).toBe(true);
      expect(cfg.switchType in SWITCH_SPEC_MAP).toBe(true);
      expect(cfg.keycapShape in KEYCAP_SHAPE_MAP).toBe(true);
      expect(cfg.charmIcon in CHARM_SPEC_MAP).toBe(true);
      expect(cfg.hardwareFinish in HARDWARE_FINISH_MAP).toBe(true);
    }
  });

  it('defines 16 unique filament colors with valid hex codes', () => {
    expect(FILAMENT_COLORS).toHaveLength(16);
    const ids = new Set(FILAMENT_COLORS.map((c) => c.id));
    const hexes = new Set(FILAMENT_COLORS.map((c) => c.hex.toUpperCase()));
    expect(ids.size).toBe(16);
    expect(hexes.size).toBe(16);
    for (const color of FILAMENT_COLORS) {
      expect(color.hex).toMatch(HEX_REGEX);
    }
  });

  it('defines 3 filament finishes with exact PBR properties and deltas', () => {
    expect(FILAMENT_FINISHES.map((f) => f.id)).toEqual(['matte', 'silk', 'glossy']);
    expect(FILAMENT_FINISH_MAP.matte).toMatchObject({
      priceDelta: 0,
      roughness: 0.85,
      metalness: 0.05,
      clearcoat: 0,
    });
    expect(FILAMENT_FINISH_MAP.silk).toMatchObject({
      priceDelta: 2,
      roughness: 0.25,
      metalness: 0.35,
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
    });
    expect(FILAMENT_FINISH_MAP.glossy).toMatchObject({
      priceDelta: 3,
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
    });
  });

  it('defines 5 fonts, 3 switches, 4 keycap shapes, 6 charms, 4 hardware finishes, and fixed fees', () => {
    expect(FONT_OPTIONS).toHaveLength(5);
    for (const font of FONT_OPTIONS) {
      expect(font.fontUrl).toContain('.woff');
    }

    expect(SWITCH_SPECS).toHaveLength(3);
    expect(SWITCH_SPEC_MAP['clicky-blue'].priceDelta).toBe(0);
    expect(SWITCH_SPEC_MAP['tactile-brown'].priceDelta).toBe(0.5);
    expect(SWITCH_SPEC_MAP['linear-red'].priceDelta).toBe(0.5);

    expect(KEYCAP_SHAPES).toHaveLength(4);
    expect(KEYCAP_SHAPE_MAP.dsa.priceDelta).toBe(0);
    expect(KEYCAP_SHAPE_MAP.flat.priceDelta).toBe(0);
    expect(KEYCAP_SHAPE_MAP['cat-ear'].priceDelta).toBe(2);
    expect(KEYCAP_SHAPE_MAP.heart.priceDelta).toBe(2);

    expect(CHARM_SPECS).toHaveLength(6);
    expect(CHARM_SPEC_MAP.none.priceDelta).toBe(0);
    expect(CHARM_SPEC_MAP.star.priceDelta).toBe(1.5);
    expect(CHARM_SPEC_MAP.heart.priceDelta).toBe(1.5);
    expect(CHARM_SPEC_MAP.bolt.priceDelta).toBe(1.5);
    expect(CHARM_SPEC_MAP.paw.priceDelta).toBe(2);
    expect(CHARM_SPEC_MAP.crown.priceDelta).toBe(2);

    expect(HARDWARE_FINISHES).toHaveLength(4);
    expect(HARDWARE_FINISH_MAP.silver.priceDelta).toBe(0);
    expect(HARDWARE_FINISH_MAP.gold.priceDelta).toBe(1);
    expect(HARDWARE_FINISH_MAP['matte-black'].priceDelta).toBe(1);
    expect(HARDWARE_FINISH_MAP['rose-gold'].priceDelta).toBe(1.5);

    expect(MULTI_COLOR_KEYCAPS_FEE).toBe(2);
    expect(DESK_STAND_FEE).toBe(2.5);
  });

  it('resolves templates and filament color names with safe fallbacks', () => {
    expect(isValidProductId('fidget-bar')).toBe(true);
    expect(isValidProductId('unknown-product')).toBe(false);
    expect(getProductTemplate('nfc-badge').id).toBe('nfc-badge');
    expect(getProductTemplate('non-existent').id).toBe('single-clicker');
    expect(getProductTemplate(undefined).id).toBe('single-clicker');

    expect(getColorNameByHex('#9ce5c9')).toBe('Pastel Mint');
    expect(getColorNameByHex(' #FF8FAB ')).toBe('Bubblegum Pink');
    expect(getColorNameByHex('#123456')).toBeNull();

    expect(formatColorWithLabel('#9ce5c9')).toBe('Pastel Mint (#9CE5C9)');
    expect(formatColorWithLabel('#abcdef')).toBe('#ABCDEF');
  });

  it('adapts configs cleanly across product templates', () => {
    const nfcDefault = PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig;
    const toSingle = adaptConfigForProduct(
      { ...nfcDefault, text: 'VERYLONGHANDLE' },
      'single-clicker',
    );
    expect(toSingle.productId).toBe('single-clicker');
    expect(toSingle.text).toBe('VERYLONG');
    expect(toSingle.text.length).toBe(8);
    expect(toSingle.keycapColors).toHaveLength(1);
    expect(toSingle.includeDeskStand).toBe(false);
    expect(toSingle.nfcUrl).toBeUndefined();
    expect(toSingle.charmIcon).toBe('bolt');

    const toFidget = adaptConfigForProduct(toSingle, 'fidget-bar');
    expect(toFidget.keycapColors).toHaveLength(4);
    expect(toFidget.charmIcon).toBe('none');

    const backToNfc = adaptConfigForProduct(toFidget, 'nfc-badge');
    expect(backToNfc.keycapColors).toHaveLength(0);
    expect(backToNfc.nfcUrl).toBe('https://klagklig.studio');

    const ids: ProductTemplateId[] = [
      'single-clicker',
      'fidget-bar',
      'name-keychain',
      'nfc-badge',
    ];
    for (const id of ids) {
      const adapted = adaptConfigForProduct(nfcDefault, id);
      expect(adapted.keycapColors).toHaveLength(PRODUCT_TEMPLATE_MAP[id].keycapCount);
    }
  });

  it('clamps text by Unicode code points without splitting surrogate pairs or leaving lone surrogates', () => {
    const nfcDefault = PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig;

    // 8 code points (9 UTF-16 code units): fits within single-clicker maxTextLength (8) intact
    const exactFit = adaptConfigForProduct(
      { ...nfcDefault, text: '1234567🔥' },
      'single-clicker',
    );
    expect(exactFit.text).toBe('1234567🔥');
    expect(() => encodeURIComponent(exactFit.text)).not.toThrow();

    // 9 code points: emoji at slot 9 is cleanly excluded instead of leaving a lone high surrogate
    const overflowEmoji = adaptConfigForProduct(
      { ...nfcDefault, text: '12345678🔥' },
      'single-clicker',
    );
    expect(overflowEmoji.text).toBe('12345678');
    expect(() => encodeURIComponent(overflowEmoji.text)).not.toThrow();

    // Pre-existing lone surrogates are sanitized to replacement character
    const loneSurrogate = adaptConfigForProduct(
      { ...nfcDefault, text: 'AB\uD83DCD\uDC00' },
      'single-clicker',
    );
    expect(loneSurrogate.text).toBe('AB\uFFFDCD\uFFFD');
    expect(() => encodeURIComponent(loneSurrogate.text)).not.toThrow();
  });

  it('guards getProductTemplate against Object.prototype keys', () => {
    expect(getProductTemplate('toString').id).toBe('single-clicker');
    expect(getProductTemplate('constructor').id).toBe('single-clicker');
    expect(getProductTemplate('valueOf').id).toBe('single-clicker');
    expect(getProductTemplate('hasOwnProperty').id).toBe('single-clicker');
  });
});
