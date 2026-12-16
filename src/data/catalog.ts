import juaWoff from '@fontsource/jua/files/jua-latin-400-normal.woff?url';
import chewyWoff from '@fontsource/chewy/files/chewy-latin-400-normal.woff?url';
import delaWoff from '@fontsource/dela-gothic-one/files/dela-gothic-one-latin-400-normal.woff?url';
import spaceGroteskWoff from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff?url';
import interWoff from '@fontsource/inter/files/inter-latin-700-normal.woff?url';

import type {
  CharmIcon,
  CharmSpec,
  CustomConfig,
  FilamentColor,
  FilamentFinish,
  FilamentFinishSpec,
  FontId,
  FontOption,
  HardwareFinish,
  HardwareFinishSpec,
  KeycapShape,
  KeycapShapeSpec,
  ProductTemplate,
  ProductTemplateId,
  SwitchSpec,
  SwitchType,
} from '../types/customizer';

export const MULTI_COLOR_KEYCAPS_FEE = 2;
export const DESK_STAND_FEE = 2.5;

export const FILAMENT_COLORS: FilamentColor[] = [
  { id: 'pastel-mint', name: 'Pastel Mint', hex: '#9CE5C9', category: 'pastel' },
  { id: 'bubblegum-pink', name: 'Bubblegum Pink', hex: '#FF8FAB', category: 'pastel' },
  { id: 'butter-yellow', name: 'Butter Yellow', hex: '#FFE66D', category: 'pastel' },
  { id: 'soft-lilac', name: 'Soft Lilac', hex: '#C8B6FF', category: 'pastel' },
  { id: 'cobalt-blue', name: 'Cobalt Blue', hex: '#3A86FF', category: 'vibrant' },
  { id: 'charcoal', name: 'Charcoal', hex: '#1E293B', category: 'neutral' },
  { id: 'matcha-green', name: 'Matcha Green', hex: '#A7C957', category: 'pastel' },
  { id: 'coral-punch', name: 'Coral Punch', hex: '#FF6B6B', category: 'vibrant' },
  { id: 'warm-cream', name: 'Warm Cream', hex: '#FFF8E7', category: 'neutral' },
  { id: 'snow-white', name: 'Snow White', hex: '#FFFFFF', category: 'neutral' },
  { id: 'sky-aqua', name: 'Sky Aqua', hex: '#72EFDD', category: 'vibrant' },
  { id: 'tangerine', name: 'Tangerine', hex: '#FF9F1C', category: 'vibrant' },
  { id: 'lavender-mist', name: 'Lavender Mist', hex: '#E0AAFF', category: 'pastel' },
  { id: 'peach-fuzz', name: 'Peach Fuzz', hex: '#FFCAD4', category: 'pastel' },
  { id: 'berry-plum', name: 'Berry Plum', hex: '#7209B7', category: 'vibrant' },
  { id: 'sage-olive', name: 'Sage Olive', hex: '#6B9080', category: 'neutral' },
];

export const FILAMENT_FINISHES: FilamentFinishSpec[] = [
  {
    id: 'matte',
    label: 'Matte PLA',
    description: 'Velvety, low-glare studio finish with crisp layer lines.',
    priceDelta: 0,
    roughness: 0.85,
    metalness: 0.05,
    clearcoat: 0.0,
    clearcoatRoughness: 0.0,
  },
  {
    id: 'silk',
    label: 'Silk PLA',
    description: 'Lustrous satin-pearl sheen that catches ambient light.',
    priceDelta: 2,
    roughness: 0.25,
    metalness: 0.35,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
  },
  {
    id: 'glossy',
    label: 'Glossy PETG',
    description: 'High-gloss candy coat with extra impact durability.',
    priceDelta: 3,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
  },
];

export const FILAMENT_FINISH_MAP: Record<FilamentFinish, FilamentFinishSpec> = {
  matte: FILAMENT_FINISHES[0],
  silk: FILAMENT_FINISHES[1],
  glossy: FILAMENT_FINISHES[2],
};

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'jua',
    label: 'Jua',
    vibe: 'Playful Rounded',
    cssFamily: "'Jua', sans-serif",
    fontUrl: juaWoff,
    sampleText: 'KLAG',
  },
  {
    id: 'chewy',
    label: 'Chewy',
    vibe: 'Bubbly & Fun',
    cssFamily: "'Chewy', cursive",
    fontUrl: chewyWoff,
    sampleText: 'MIA',
  },
  {
    id: 'dela-gothic-one',
    label: 'Dela Gothic One',
    vibe: 'Chunky Statement',
    cssFamily: "'Dela Gothic One', sans-serif",
    fontUrl: delaWoff,
    sampleText: '@STUDIO',
  },
  {
    id: 'space-grotesk',
    label: 'Space Grotesk',
    vibe: 'Tech Studio',
    cssFamily: "'Space Grotesk', sans-serif",
    fontUrl: spaceGroteskWoff,
    sampleText: 'CLICK',
  },
  {
    id: 'inter',
    label: 'Inter',
    vibe: 'Clean Minimal',
    cssFamily: "'Inter', sans-serif",
    fontUrl: interWoff,
    sampleText: 'CLEAN',
  },
];

export const FONT_OPTION_MAP: Record<FontId, FontOption> = {
  jua: FONT_OPTIONS[0],
  chewy: FONT_OPTIONS[1],
  'dela-gothic-one': FONT_OPTIONS[2],
  'space-grotesk': FONT_OPTIONS[3],
  inter: FONT_OPTIONS[4],
};

export const SWITCH_SPECS: SwitchSpec[] = [
  {
    id: 'clicky-blue',
    label: 'Clicky Blue',
    feel: 'Crisp Audible Click',
    actuationForce: '60g',
    stemColor: '#3A86FF',
    description: 'Bright double-snap acoustic click jacket for maximum fidget feedback.',
    priceDelta: 0,
  },
  {
    id: 'tactile-brown',
    label: 'Tactile Brown',
    feel: 'Quiet Tactile Bump',
    actuationForce: '55g',
    stemColor: '#8B5E3C',
    description: 'Satisfying mid-stroke tactile bump without loud desk noise.',
    priceDelta: 0.5,
  },
  {
    id: 'linear-red',
    label: 'Linear Red',
    feel: 'Smooth Quiet Press',
    actuationForce: '45g',
    stemColor: '#FF6B6B',
    description: 'Silky smooth travel with a muted, office-friendly bottom-out thock.',
    priceDelta: 0.5,
  },
];

export const SWITCH_SPEC_MAP: Record<SwitchType, SwitchSpec> = {
  'clicky-blue': SWITCH_SPECS[0],
  'tactile-brown': SWITCH_SPECS[1],
  'linear-red': SWITCH_SPECS[2],
};

export const KEYCAP_SHAPES: KeycapShapeSpec[] = [
  {
    id: 'dsa',
    label: 'Classic DSA',
    description: 'Sculpted spherical dish top for effortless fingertip centering.',
    priceDelta: 0,
  },
  {
    id: 'flat',
    label: 'Low-Profile Flat',
    description: 'Sleek uniform chamfered cap with crisp geometric edges.',
    priceDelta: 0,
  },
  {
    id: 'cat-ear',
    label: 'Cat Ear',
    description: 'Playful twin kitty-ear silhouette sculpted onto the cap.',
    priceDelta: 2,
  },
  {
    id: 'heart',
    label: 'Heart Cap',
    description: 'Extruded 3D heart profile with smooth beveled edges.',
    priceDelta: 2,
  },
];

export const KEYCAP_SHAPE_MAP: Record<KeycapShape, KeycapShapeSpec> = {
  dsa: KEYCAP_SHAPES[0],
  flat: KEYCAP_SHAPES[1],
  'cat-ear': KEYCAP_SHAPES[2],
  heart: KEYCAP_SHAPES[3],
};

export const CHARM_SPECS: CharmSpec[] = [
  {
    id: 'none',
    label: 'None',
    description: 'Clean silhouette with no side charm accent.',
    priceDelta: 0,
  },
  {
    id: 'star',
    label: 'Star',
    description: '5-point raised 3D star charm.',
    priceDelta: 1.5,
  },
  {
    id: 'heart',
    label: 'Heart',
    description: 'Puffy beveled 3D heart charm.',
    priceDelta: 1.5,
  },
  {
    id: 'bolt',
    label: 'Bolt',
    description: 'High-voltage lightning bolt accent.',
    priceDelta: 1.5,
  },
  {
    id: 'paw',
    label: 'Cat Paw',
    description: 'Multi-part 3D paw pad with 4 toe beans.',
    priceDelta: 2,
  },
  {
    id: 'crown',
    label: 'Crown',
    description: 'Regal 3-peak mini crown accent.',
    priceDelta: 2,
  },
];

export const CHARM_SPEC_MAP: Record<CharmIcon, CharmSpec> = {
  none: CHARM_SPECS[0],
  star: CHARM_SPECS[1],
  heart: CHARM_SPECS[2],
  bolt: CHARM_SPECS[3],
  paw: CHARM_SPECS[4],
  crown: CHARM_SPECS[5],
};

export const HARDWARE_FINISHES: HardwareFinishSpec[] = [
  {
    id: 'silver',
    label: 'Brushed Silver',
    hex: '#CBD5E1',
    metalness: 0.85,
    roughness: 0.25,
    priceDelta: 0,
  },
  {
    id: 'gold',
    label: 'Champagne Gold',
    hex: '#FBBF24',
    metalness: 0.9,
    roughness: 0.22,
    priceDelta: 1,
  },
  {
    id: 'matte-black',
    label: 'Matte Black',
    hex: '#1E293B',
    metalness: 0.45,
    roughness: 0.55,
    priceDelta: 1,
  },
  {
    id: 'rose-gold',
    label: 'Rose Gold',
    hex: '#F4A29E',
    metalness: 0.88,
    roughness: 0.22,
    priceDelta: 1.5,
  },
];

export const HARDWARE_FINISH_MAP: Record<HardwareFinish, HardwareFinishSpec> = {
  silver: HARDWARE_FINISHES[0],
  gold: HARDWARE_FINISHES[1],
  'matte-black': HARDWARE_FINISHES[2],
  'rose-gold': HARDWARE_FINISHES[3],
};

export const PRODUCT_TEMPLATES: ProductTemplate[] = [
  {
    id: 'single-clicker',
    slug: 'single-clicker',
    name: 'Single Clicker',
    shortTagline: 'Pocket mechanical switch keychain with raised 3D label.',
    description:
      'A pocket-sized mechanical switch housing custom printed in vibrant PLA/PETG with your choice of tactile switch, sculpted keycap, and raised 3D lettering.',
    badge: 'Bestseller',
    basePrice: 12,
    dimensionsMm: '24 × 24 × 28 mm',
    keycapCount: 1,
    maxTextLength: 8,
    availableTabs: ['colors', 'text', 'keycaps', 'hardware'],
    supportsKeycaps: true,
    supportsSwitch: true,
    supportsCharm: true,
    supportsKeyring: true,
    supportsDeskStand: false,
    defaultConfig: {
      productId: 'single-clicker',
      baseColor: '#9CE5C9',
      rimColor: '#FF8FAB',
      keycapColors: ['#FFE66D'],
      text: 'KLAG',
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
  },
  {
    id: 'fidget-bar',
    slug: 'fidget-bar',
    name: '4-Key Fidget Bar',
    shortTagline: 'Quad-switch desk & pocket bar with mix-and-match caps.',
    description:
      'Four hot-swappable mechanical switches mounted in a chunky two-tone bar. Color each keycap individually or sync them all for a clean monochrome pop.',
    badge: 'Studio Pick',
    basePrice: 22,
    dimensionsMm: '82 × 24 × 28 mm',
    keycapCount: 4,
    maxTextLength: 12,
    availableTabs: ['colors', 'text', 'keycaps', 'hardware'],
    supportsKeycaps: true,
    supportsSwitch: true,
    supportsCharm: false,
    supportsKeyring: true,
    supportsDeskStand: false,
    defaultConfig: {
      productId: 'fidget-bar',
      baseColor: '#C8B6FF',
      rimColor: '#FFF8E7',
      keycapColors: ['#FF8FAB', '#FFE66D', '#9CE5C9', '#72EFDD'],
      text: 'CLICK',
      fontId: 'space-grotesk',
      textColor: '#1E293B',
      finish: 'matte',
      switchType: 'tactile-brown',
      keycapShape: 'dsa',
      charmIcon: 'none',
      hardwareFinish: 'silver',
      includeKeyring: true,
      includeDeskStand: false,
    },
  },
  {
    id: 'name-keychain',
    slug: 'name-keychain',
    name: 'Custom Name Keychain',
    shortTagline: 'Layered pill-shaped bag tag with bold raised 3D lettering.',
    description:
      'Auto-sized layered pill keychain with crisp two-tone contrast, raised 3D typography, optional mini charm, and durable split keyring hardware.',
    basePrice: 14,
    dimensionsMm: '75 × 28 × 8 mm',
    keycapCount: 0,
    maxTextLength: 12,
    availableTabs: ['colors', 'text', 'keycaps', 'hardware'],
    supportsKeycaps: false,
    supportsSwitch: false,
    supportsCharm: true,
    supportsKeyring: true,
    supportsDeskStand: false,
    defaultConfig: {
      productId: 'name-keychain',
      baseColor: '#FF8FAB',
      rimColor: '#FFE66D',
      keycapColors: [],
      text: 'MIA',
      fontId: 'chewy',
      textColor: '#FFFFFF',
      finish: 'silk',
      switchType: 'clicky-blue',
      keycapShape: 'dsa',
      charmIcon: 'star',
      hardwareFinish: 'gold',
      includeKeyring: true,
      includeDeskStand: false,
    },
  },
  {
    id: 'nfc-badge',
    slug: 'nfc-badge',
    name: 'NFC Tap Badge',
    shortTagline: 'Embedded NTAG215 tap badge with optional angled desk stand.',
    description:
      'Tap any smartphone to share your portfolio, IG handle, or menu link. Includes 3D raised NFC wave accents, your handle, and an optional matching desk stand.',
    badge: 'Creator Ready',
    basePrice: 16,
    dimensionsMm: '48 × 48 × 7 mm',
    keycapCount: 0,
    maxTextLength: 14,
    availableTabs: ['colors', 'text', 'keycaps', 'hardware'],
    supportsKeycaps: false,
    supportsSwitch: false,
    supportsCharm: true,
    supportsKeyring: true,
    supportsDeskStand: true,
    defaultConfig: {
      productId: 'nfc-badge',
      baseColor: '#3A86FF',
      rimColor: '#FFE66D',
      keycapColors: [],
      text: '@STUDIO',
      fontId: 'dela-gothic-one',
      textColor: '#FFFFFF',
      finish: 'glossy',
      switchType: 'clicky-blue',
      keycapShape: 'dsa',
      charmIcon: 'bolt',
      hardwareFinish: 'matte-black',
      includeKeyring: true,
      includeDeskStand: true,
      nfcUrl: 'https://klagklig.studio',
    },
  },
];

export const PRODUCT_TEMPLATE_MAP: Record<ProductTemplateId, ProductTemplate> = {
  'single-clicker': PRODUCT_TEMPLATES[0],
  'fidget-bar': PRODUCT_TEMPLATES[1],
  'name-keychain': PRODUCT_TEMPLATES[2],
  'nfc-badge': PRODUCT_TEMPLATES[3],
};

export function hasOwnKey<T extends object>(
  map: T,
  key: unknown,
): key is Extract<keyof T, string> {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(map, key);
}

export function getOwnMapValue<T extends Record<string, V>, V>(
  map: T,
  key: unknown,
  fallback: V,
): V {
  return hasOwnKey(map, key) ? map[key] : fallback;
}

export function sanitizeLoneSurrogates(value: string): string {
  let result = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < value.length ? value.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        result += value[i] + value[i + 1];
        i += 1;
      } else {
        result += '\uFFFD';
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      result += '\uFFFD';
    } else {
      result += value[i];
    }
  }
  return result;
}

export function isValidProductId(value?: string): value is ProductTemplateId {
  return (
    value === 'single-clicker' ||
    value === 'fidget-bar' ||
    value === 'name-keychain' ||
    value === 'nfc-badge'
  );
}

export function getProductTemplate(slugOrId?: string): ProductTemplate {
  if (isValidProductId(slugOrId) && hasOwnKey(PRODUCT_TEMPLATE_MAP, slugOrId)) {
    return PRODUCT_TEMPLATE_MAP[slugOrId];
  }
  return PRODUCT_TEMPLATE_MAP['single-clicker'];
}

export function getColorNameByHex(hex: string): string | null {
  const normalized = hex.trim().toUpperCase();
  const match = FILAMENT_COLORS.find((color) => color.hex.toUpperCase() === normalized);
  return match ? match.name : null;
}

export function formatColorWithLabel(hex: string): string {
  const normalized = hex.trim().toUpperCase();
  const name = getColorNameByHex(normalized);
  return name ? `${name} (${normalized})` : normalized;
}

export function adaptConfigForProduct(
  current: CustomConfig,
  targetProductId: ProductTemplateId,
): CustomConfig {
  const target = getProductTemplate(targetProductId);
  const clampedText = Array.from(sanitizeLoneSurrogates(current.text))
    .slice(0, target.maxTextLength)
    .join('');

  let keycapColors: string[] = [];
  if (target.keycapCount > 0) {
    const fallbackPrimary =
      current.keycapColors[0] ?? target.defaultConfig.keycapColors[0] ?? '#FFE66D';
    keycapColors = Array.from({ length: target.keycapCount }, (_, index) => {
      return (
        current.keycapColors[index] ??
        (current.keycapColors.length > 0
          ? fallbackPrimary
          : target.defaultConfig.keycapColors[index] ?? fallbackPrimary)
      );
    });
  }

  return {
    productId: target.id,
    baseColor: current.baseColor,
    rimColor: current.rimColor,
    keycapColors,
    text: clampedText,
    fontId: current.fontId,
    textColor: current.textColor,
    finish: current.finish,
    switchType: target.supportsSwitch
      ? current.switchType
      : target.defaultConfig.switchType,
    keycapShape: target.supportsKeycaps
      ? current.keycapShape
      : target.defaultConfig.keycapShape,
    charmIcon: target.supportsCharm ? current.charmIcon : 'none',
    hardwareFinish: current.hardwareFinish,
    includeKeyring: current.includeKeyring,
    includeDeskStand: target.supportsDeskStand ? current.includeDeskStand : false,
    nfcUrl: target.supportsDeskStand
      ? current.nfcUrl ?? target.defaultConfig.nfcUrl ?? ''
      : undefined,
  };
}
