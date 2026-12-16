import { act, render, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { CART_STORAGE_KEY, CartProvider, useCart } from '../context/CartContext';
import { PRODUCT_TEMPLATE_MAP } from '../data/catalog';

function wrapper({ children }: { children: ReactNode }) {
  return <CartProvider>{children}</CartProvider>;
}

describe('CartContext', () => {
  it('throws when useCart is called outside CartProvider', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<ConsumerOutside />)).toThrow(
      'useCart must be used within a CartProvider',
    );
    errorSpy.mockRestore();
  });

  it('starts empty and manages addItem, merging, quantity updates, removeItem, clearCart, and drawer state', () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    expect(result.current.items).toEqual([]);
    expect(result.current.totalQuantity).toBe(0);
    expect(result.current.subtotal).toBe(0);
    expect(result.current.isDrawerOpen).toBe(false);

    act(() => {
      result.current.openDrawer();
    });
    expect(result.current.isDrawerOpen).toBe(true);

    act(() => {
      result.current.closeDrawer();
    });
    expect(result.current.isDrawerOpen).toBe(false);

    act(() => {
      result.current.toggleDrawer();
    });
    expect(result.current.isDrawerOpen).toBe(true);

    const singleConfig = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    act(() => {
      result.current.addItem(singleConfig, 'data:image/png;base64,AAA', 1);
    });
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].unitPrice).toBe(12);
    expect(result.current.totalQuantity).toBe(1);
    expect(result.current.subtotal).toBe(12);

    // Adding an identical config (even with lowercase hex / whitespace text) merges quantity
    act(() => {
      result.current.addItem(
        {
          ...singleConfig,
          baseColor: singleConfig.baseColor.toLowerCase(),
          text: ` ${singleConfig.text} `,
        },
        'data:image/png;base64,BBB',
        2,
      );
    });
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].quantity).toBe(3);
    expect(result.current.items[0].thumbnailDataUrl).toBe('data:image/png;base64,BBB');
    expect(result.current.totalQuantity).toBe(3);
    expect(result.current.subtotal).toBe(36);

    // Name keychain ignores unused switchType / keycapShape / includeDeskStand when merging
    const keychainA = PRODUCT_TEMPLATE_MAP['name-keychain'].defaultConfig;
    const keychainB = {
      ...keychainA,
      switchType: 'linear-red' as const,
      keycapShape: 'cat-ear' as const,
      includeDeskStand: true,
    };
    act(() => {
      result.current.addItem(keychainA, '', 1);
      result.current.addItem(keychainB, '', 1);
    });
    expect(result.current.items).toHaveLength(2);
    expect(result.current.items[1].quantity).toBe(2);
    expect(result.current.items[1].unitPrice).toBe(18.5);
    expect(result.current.totalQuantity).toBe(5);
    expect(result.current.subtotal).toBe(73);

    // Persisted in localStorage
    const persisted = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]');
    expect(persisted).toHaveLength(2);

    // updateQuantity > 0
    const firstId = result.current.items[0].id;
    const secondId = result.current.items[1].id;
    act(() => {
      result.current.updateQuantity(firstId, 2);
    });
    expect(result.current.totalQuantity).toBe(4);
    expect(result.current.subtotal).toBe(61);

    // updateQuantity <= 0 removes item
    act(() => {
      result.current.updateQuantity(firstId, 0);
    });
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].id).toBe(secondId);

    // removeItem
    act(() => {
      result.current.removeItem(secondId);
    });
    expect(result.current.items).toEqual([]);

    // Re-add and clearCart
    act(() => {
      result.current.addItem(singleConfig, '', 2);
      result.current.clearCart();
    });
    expect(result.current.items).toEqual([]);
    expect(localStorage.getItem(CART_STORAGE_KEY)).toBe('[]');
  });

  it('hydrates valid cart items from localStorage and recovers safely from corrupt payloads', () => {
    const validItem = {
      id: 'saved-1',
      config: PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig,
      quantity: 2,
      unitPrice: 999, // intentionally stale to confirm recomputation on hydration
      pricing: { unitPrice: 999 },
      thumbnailDataUrl: '',
      createdAt: '2026-12-04T00:00:00.000Z',
    };
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([validItem, { id: '', quantity: 0 }, { bad: true }]),
    );

    const { result, unmount } = renderHook(() => useCart(), { wrapper });
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].unitPrice).toBe(24);
    expect(result.current.subtotal).toBe(48);
    unmount();

    // Corrupt JSON string
    localStorage.setItem(CART_STORAGE_KEY, '{bad json');
    const corruptHook = renderHook(() => useCart(), { wrapper });
    expect(corruptHook.result.current.items).toEqual([]);
    corruptHook.unmount();

    // Non-array JSON
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ a: 1 }));
    const nonArrayHook = renderHook(() => useCart(), { wrapper });
    expect(nonArrayHook.result.current.items).toEqual([]);
    nonArrayHook.unmount();
  });

  it('strips thumbnailDataUrl on localStorage QuotaExceededError fallback', () => {
    const originalSetItem = Storage.prototype.setItem;
    let firstWrite = true;
    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(function (this: Storage, key: string, value: string) {
        if (key === CART_STORAGE_KEY && firstWrite && value.includes('LARGE_PNG')) {
          firstWrite = false;
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        }
        return originalSetItem.call(this, key, value);
      });

    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addItem(
        PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
        'data:image/png;base64,LARGE_PNG',
        1,
      );
    });

    const saved = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]');
    expect(saved).toHaveLength(1);
    expect(saved[0].thumbnailDataUrl).toBe('');
    setItemSpy.mockRestore();
  });

  it('rejects persisted configs containing Object.prototype property names', () => {
    const poisonedItem = {
      id: 'poisoned-1',
      config: {
        ...PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
        finish: 'toString',
        fontId: 'constructor',
        switchType: 'valueOf',
        keycapShape: 'hasOwnProperty',
        charmIcon: 'toString',
        hardwareFinish: 'toLocaleString',
      },
      quantity: 1,
      unitPrice: 12,
      pricing: { unitPrice: 12 },
      thumbnailDataUrl: '',
      createdAt: '2026-12-04T00:00:00.000Z',
    };
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify([poisonedItem]));

    const { result, unmount } = renderHook(() => useCart(), { wrapper });
    expect(result.current.items).toEqual([]);
    expect(result.current.totalQuantity).toBe(0);
    expect(result.current.subtotal).toBe(0);
    unmount();
  });

  it('degrades gracefully when window.localStorage getter throws SecurityError', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Access denied', 'SecurityError');
      },
    });

    try {
      const { result, unmount } = renderHook(() => useCart(), { wrapper });
      expect(result.current.items).toEqual([]);
      expect(result.current.totalQuantity).toBe(0);
      expect(result.current.subtotal).toBe(0);

      act(() => {
        result.current.addItem(
          PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
          'data:image/png;base64,SAFE',
          1,
        );
      });

      expect(result.current.items).toHaveLength(1);
      expect(result.current.totalQuantity).toBe(1);
      expect(result.current.subtotal).toBe(12);
      unmount();
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(window, 'localStorage', originalDescriptor);
      }
    }
  });
});

function ConsumerOutside() {
  useCart();
  return null;
}
