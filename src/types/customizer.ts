export type ProductTemplateId =
  | 'single-clicker'
  | 'fidget-bar'
  | 'name-keychain'
  | 'nfc-badge';

export type FilamentFinish = 'matte' | 'silk' | 'glossy';

export type SwitchType = 'clicky-blue' | 'tactile-brown' | 'linear-red';

export type KeycapShape = 'dsa' | 'cat-ear' | 'heart' | 'flat';

export type CharmIcon = 'none' | 'star' | 'heart' | 'paw' | 'bolt' | 'crown';

export type HardwareFinish = 'silver' | 'gold' | 'matte-black' | 'rose-gold';

export type FontId =
  | 'jua'
  | 'chewy'
  | 'dela-gothic-one'
  | 'space-grotesk'
  | 'inter';

export type CustomizerTabId = 'colors' | 'text' | 'keycaps' | 'hardware';

export interface CustomConfig {
  productId: ProductTemplateId;
  baseColor: string;
  rimColor: string;
  keycapColors: string[];
  text: string;
  fontId: FontId;
  textColor: string;
  finish: FilamentFinish;
  switchType: SwitchType;
  keycapShape: KeycapShape;
  charmIcon: CharmIcon;
  hardwareFinish: HardwareFinish;
  includeKeyring: boolean;
  includeDeskStand: boolean;
  nfcUrl?: string;
}

export interface CustomizerCanvasHandle {
  captureSnapshot: () => string;
  resetCamera: () => void;
  triggerTestClick: () => void;
  downloadSnapshot: (filename?: string) => void;
}

export interface PricingLineItem {
  label: string;
  amount: number;
}

export interface PricingBreakdown {
  basePrice: number;
  finishUpgrade: number;
  keycapShapeUpgrade: number;
  switchUpgrade: number;
  multiColorKeycapsFee: number;
  charmFee: number;
  deskStandFee: number;
  hardwareUpgrade: number;
  unitPrice: number;
  lineItems: PricingLineItem[];
}

export interface CartItem {
  id: string;
  config: CustomConfig;
  quantity: number;
  unitPrice: number;
  pricing: PricingBreakdown;
  thumbnailDataUrl: string;
  createdAt: string;
}

export interface FilamentColor {
  id: string;
  name: string;
  hex: string;
  category: 'pastel' | 'vibrant' | 'neutral';
}

export interface FilamentFinishSpec {
  id: FilamentFinish;
  label: string;
  description: string;
  priceDelta: number;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
}

export interface FontOption {
  id: FontId;
  label: string;
  vibe: string;
  cssFamily: string;
  fontUrl: string;
  sampleText: string;
}

export interface SwitchSpec {
  id: SwitchType;
  label: string;
  feel: string;
  actuationForce: string;
  stemColor: string;
  description: string;
  priceDelta: number;
}

export interface KeycapShapeSpec {
  id: KeycapShape;
  label: string;
  description: string;
  priceDelta: number;
}

export interface CharmSpec {
  id: CharmIcon;
  label: string;
  description: string;
  priceDelta: number;
}

export interface HardwareFinishSpec {
  id: HardwareFinish;
  label: string;
  hex: string;
  metalness: number;
  roughness: number;
  priceDelta: number;
}

export interface ProductTemplate {
  id: ProductTemplateId;
  slug: string;
  name: string;
  shortTagline: string;
  description: string;
  badge?: string;
  basePrice: number;
  dimensionsMm: string;
  keycapCount: number;
  maxTextLength: number;
  availableTabs: CustomizerTabId[];
  supportsKeycaps: boolean;
  supportsSwitch: boolean;
  supportsCharm: boolean;
  supportsKeyring: boolean;
  supportsDeskStand: boolean;
  defaultConfig: CustomConfig;
}
