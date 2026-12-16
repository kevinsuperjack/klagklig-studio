import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  CHARM_SPEC_MAP,
  FILAMENT_FINISH_MAP,
  FONT_OPTION_MAP,
  getProductTemplate,
  HARDWARE_FINISH_MAP,
  hasOwnKey,
  isValidProductId,
  KEYCAP_SHAPE_MAP,
  SWITCH_SPEC_MAP,
} from '../data/catalog';
import { calculatePricingBreakdown, roundCurrency } from '../utils/pricing';
import type { CartItem, CustomConfig } from '../types/customizer';

export const CART_STORAGE_KEY = 'klagklig_cart_v1';

interface CartContextValue {
  items: CartItem[];
  totalQuantity: number;
  subtotal: number;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  addItem: (config: CustomConfig, thumbnailDataUrl?: string, quantity?: number) => void;
  updateQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function normalizeHex(hex: string): string {
  return hex.trim().toUpperCase();
}

function serializeConfig(config: CustomConfig): string {
  const template = getProductTemplate(config.productId);
  const keycapColors = template.supportsKeycaps
    ? Array.from({ length: template.keycapCount }, (_, index) =>
        normalizeHex(
          config.keycapColors[index] ??
            config.keycapColors[0] ??
            template.defaultConfig.keycapColors[index] ??
            '#FFE66D',
        ),
      )
    : [];

  return JSON.stringify({
    productId: template.id,
    baseColor: normalizeHex(config.baseColor),
    rimColor: normalizeHex(config.rimColor),
    keycapColors,
    text: config.text.trim(),
    fontId: config.fontId,
    textColor: normalizeHex(config.textColor),
    finish: config.finish,
    switchType: template.supportsSwitch ? config.switchType : null,
    keycapShape: template.supportsKeycaps ? config.keycapShape : null,
    charmIcon: template.supportsCharm ? config.charmIcon : 'none',
    includeKeyring: template.supportsKeyring ? config.includeKeyring : false,
    hardwareFinish:
      template.supportsKeyring && config.includeKeyring ? config.hardwareFinish : null,
    includeDeskStand: template.supportsDeskStand ? config.includeDeskStand : false,
    nfcUrl: template.supportsDeskStand ? (config.nfcUrl ?? '').trim() : '',
  });
}

function areConfigsEqual(a: CustomConfig, b: CustomConfig): boolean {
  return serializeConfig(a) === serializeConfig(b);
}

function cloneConfig(config: CustomConfig): CustomConfig {
  return {
    ...config,
    keycapColors: [...config.keycapColors],
  };
}

function isValidCustomConfig(value: unknown): value is CustomConfig {
  if (!value || typeof value !== 'object') return false;
  const c = value as Record<string, unknown>;

  if (typeof c.productId !== 'string' || !isValidProductId(c.productId)) return false;
  if (typeof c.baseColor !== 'string' || typeof c.rimColor !== 'string') return false;
  if (typeof c.text !== 'string' || typeof c.textColor !== 'string') return false;
  if (
    !Array.isArray(c.keycapColors) ||
    !c.keycapColors.every((color) => typeof color === 'string')
  ) {
    return false;
  }
  if (typeof c.fontId !== 'string' || !hasOwnKey(FONT_OPTION_MAP, c.fontId)) return false;
  if (typeof c.finish !== 'string' || !hasOwnKey(FILAMENT_FINISH_MAP, c.finish)) {
    return false;
  }
  if (typeof c.switchType !== 'string' || !hasOwnKey(SWITCH_SPEC_MAP, c.switchType)) {
    return false;
  }
  if (typeof c.keycapShape !== 'string' || !hasOwnKey(KEYCAP_SHAPE_MAP, c.keycapShape)) {
    return false;
  }
  if (typeof c.charmIcon !== 'string' || !hasOwnKey(CHARM_SPEC_MAP, c.charmIcon)) {
    return false;
  }
  if (
    typeof c.hardwareFinish !== 'string' ||
    !hasOwnKey(HARDWARE_FINISH_MAP, c.hardwareFinish)
  ) {
    return false;
  }
  if (typeof c.includeKeyring !== 'boolean' || typeof c.includeDeskStand !== 'boolean') {
    return false;
  }
  if (c.nfcUrl !== undefined && typeof c.nfcUrl !== 'string') {
    return false;
  }

  return true;
}

function sanitizeThumbnailDataUrl(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) return '';
  return /^data:image\//i.test(trimmed) ? trimmed : '';
}

function loadCartFromStorage(): CartItem[] {
  try {
    if (typeof window === 'undefined') {
      return [];
    }
    const storage = window.localStorage;
    if (!storage || typeof storage.getItem !== 'function') {
      return [];
    }

    const raw = storage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const hydrated: CartItem[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      if (typeof item.id !== 'string' || item.id.trim().length === 0) continue;
      if (
        typeof item.quantity !== 'number' ||
        !Number.isFinite(item.quantity) ||
        item.quantity < 1
      ) {
        continue;
      }
      if (typeof item.thumbnailDataUrl !== 'string') continue;
      if (typeof item.createdAt !== 'string') continue;
      if (!isValidCustomConfig(item.config)) continue;

      const config = cloneConfig(item.config);
      const pricing = calculatePricingBreakdown(config);
      hydrated.push({
        id: item.id,
        config,
        quantity: Math.floor(item.quantity),
        unitPrice: pricing.unitPrice,
        pricing,
        thumbnailDataUrl: sanitizeThumbnailDataUrl(item.thumbnailDataUrl),
        createdAt: item.createdAt,
      });
    }

    return hydrated;
  } catch {
    return [];
  }
}

function saveCartToStorage(items: CartItem[]): void {
  let storage: Storage | undefined;
  try {
    if (typeof window === 'undefined') {
      return;
    }
    storage = window.localStorage;
    if (!storage || typeof storage.setItem !== 'function') {
      return;
    }
    storage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    try {
      if (!storage || typeof storage.setItem !== 'function') {
        return;
      }
      const compactItems = items.map((item) => ({
        ...item,
        thumbnailDataUrl: '',
      }));
      storage.setItem(CART_STORAGE_KEY, JSON.stringify(compactItems));
    } catch {
      // Ignore storage quota/security failures gracefully
    }
  }
}

function createCartItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `kk_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => loadCartFromStorage());
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    saveCartToStorage(items);
  }, [items]);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);
  const toggleDrawer = useCallback(() => setIsDrawerOpen((prev) => !prev), []);

  const addItem = useCallback(
    (config: CustomConfig, thumbnailDataUrl = '', quantity = 1) => {
      if (!Number.isFinite(quantity) || quantity <= 0) return;
      const safeQuantity = Math.max(1, Math.floor(quantity));
      const safeThumbnail = sanitizeThumbnailDataUrl(thumbnailDataUrl);
      const clonedConfig = cloneConfig(config);
      const pricing = calculatePricingBreakdown(clonedConfig);

      setItems((prev) => {
        const existingIndex = prev.findIndex((item) =>
          areConfigsEqual(item.config, clonedConfig),
        );

        if (existingIndex >= 0) {
          return prev.map((item, idx) =>
            idx === existingIndex
              ? {
                  ...item,
                  quantity: item.quantity + safeQuantity,
                  unitPrice: pricing.unitPrice,
                  pricing,
                  thumbnailDataUrl: safeThumbnail || item.thumbnailDataUrl,
                }
              : item,
          );
        }

        const newItem: CartItem = {
          id: createCartItemId(),
          config: clonedConfig,
          quantity: safeQuantity,
          unitPrice: pricing.unitPrice,
          pricing,
          thumbnailDataUrl: safeThumbnail,
          createdAt: new Date().toISOString(),
        };
        return [...prev, newItem];
      });
    },
    [],
  );

  const updateQuantity = useCallback((id: string, quantity: number) => {
    if (!Number.isFinite(quantity)) return;
    if (quantity <= 0) {
      setItems((prev) => prev.filter((item) => item.id !== id));
      return;
    }
    const safeQuantity = Math.max(1, Math.floor(quantity));
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantity: safeQuantity } : item)),
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalQuantity = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const subtotal = useMemo(
    () =>
      roundCurrency(
        items.reduce((sum, item) => sum + roundCurrency(item.unitPrice * item.quantity), 0),
      ),
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalQuantity,
      subtotal,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [
      items,
      totalQuantity,
      subtotal,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
