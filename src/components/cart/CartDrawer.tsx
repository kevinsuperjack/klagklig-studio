import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

import { useCart } from '../../context/CartContext';
import { buildWhatsAppOrderUrl, formatOrderSummary, roundCurrency } from '../../utils/pricing';
import { CartItemRow } from './CartItemRow';
import { CheckoutModal } from './CheckoutModal';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.closest('[hidden]') && el.getAttribute('aria-hidden') !== 'true',
  );
}

export function CartDrawer() {
  const {
    items,
    totalQuantity,
    subtotal,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const [copyFallbackText, setCopyFallbackText] = useState('');
  const copyTimerRef = useRef<number | null>(null);
  const copySeqRef = useRef(0);
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const checkoutButtonRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const prevDrawerOpenRef = useRef(false);
  const prevCheckoutOpenRef = useRef(false);
  const prevItemsLengthRef = useRef(items.length);

  useEffect(() => {
    if (!isDrawerOpen) {
      copySeqRef.current += 1;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
      setIsCheckoutOpen(false);
      setCopyStatus('idle');
      setCopyFallbackText('');
    }
  }, [isDrawerOpen]);

  useEffect(() => {
    copySeqRef.current += 1;
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setCopyStatus('idle');
    setCopyFallbackText('');
  }, [items]);

  useEffect(() => {
    return () => {
      copySeqRef.current += 1;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const wasDrawerOpen = prevDrawerOpenRef.current;
    const wasCheckoutOpen = prevCheckoutOpenRef.current;
    prevDrawerOpenRef.current = isDrawerOpen;
    prevCheckoutOpenRef.current = isCheckoutOpen;

    if (!wasDrawerOpen && isDrawerOpen) {
      returnFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      closeButtonRef.current?.focus();
      return;
    }

    if (wasDrawerOpen && !isDrawerOpen) {
      const target = returnFocusRef.current;
      returnFocusRef.current = null;
      if (target && target.isConnected && typeof target.focus === 'function') {
        target.focus();
      }
      return;
    }

    if (isDrawerOpen && wasCheckoutOpen && !isCheckoutOpen) {
      if (checkoutButtonRef.current && !checkoutButtonRef.current.disabled) {
        checkoutButtonRef.current.focus();
      } else {
        closeButtonRef.current?.focus();
      }
    }
  }, [isDrawerOpen, isCheckoutOpen]);

  useEffect(() => {
    const prevLength = prevItemsLengthRef.current;
    prevItemsLengthRef.current = items.length;

    if (
      isDrawerOpen &&
      !isCheckoutOpen &&
      items.length < prevLength &&
      drawerRef.current &&
      !drawerRef.current.contains(document.activeElement)
    ) {
      const listEl = drawerRef.current.querySelector('ul');
      const nextItemControl = listEl ? getFocusableElements(listEl)[0] : undefined;
      const fallbackTarget =
        nextItemControl ??
        closeButtonRef.current ??
        getFocusableElements(drawerRef.current)[0] ??
        drawerRef.current;
      fallbackTarget?.focus();
    }
  }, [items.length, isDrawerOpen, isCheckoutOpen]);

  useEffect(() => {
    if (!isDrawerOpen || isCheckoutOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDrawer();
        return;
      }

      if (event.key === 'Tab' && drawerRef.current) {
        const focusables = getFocusableElements(drawerRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          drawerRef.current.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        const activeIndex = active instanceof HTMLElement ? focusables.indexOf(active) : -1;
        if (event.shiftKey) {
          if (activeIndex <= 0) {
            event.preventDefault();
            last.focus();
          }
        } else if (activeIndex === -1 || activeIndex === focusables.length - 1) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDrawerOpen, isCheckoutOpen, closeDrawer]);

  if (!isDrawerOpen) {
    return null;
  }

  const isEmpty = items.length === 0;
  const formattedSubtotal = roundCurrency(subtotal).toFixed(2);
  const whatsappUrl = buildWhatsAppOrderUrl(items);

  const handleCopySpec = async () => {
    if (isEmpty) return;
    const seq = ++copySeqRef.current;
    const summary = formatOrderSummary(items);

    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }

    try {
      const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
      if (!clipboard || typeof clipboard.writeText !== 'function') {
        throw new Error('Clipboard API unavailable');
      }
      await clipboard.writeText(summary);
      if (copySeqRef.current !== seq) return;
      setCopyFallbackText('');
      setCopyStatus('copied');
      copyTimerRef.current = window.setTimeout(() => {
        if (copySeqRef.current !== seq) return;
        setCopyStatus('idle');
        copyTimerRef.current = null;
      }, 2500);
    } catch {
      if (copySeqRef.current !== seq) return;
      setCopyFallbackText(summary);
      setCopyStatus('fallback');
    }
  };

  return (
    <div className="fixed inset-0 z-50">
      <div
        data-testid="cart-drawer-backdrop"
        onClick={() => {
          if (!isCheckoutOpen) {
            closeDrawer();
          }
        }}
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
      />

      <aside
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        aria-hidden={isCheckoutOpen ? true : undefined}
        hidden={isCheckoutOpen}
        className={
          isCheckoutOpen
            ? 'hidden'
            : 'fixed top-0 right-0 flex h-full w-full max-w-md flex-col border-l-2 border-[#1E293B] bg-[#FFFDF7] shadow-2xl focus:outline-none'
        }
      >
        <div className="flex items-center justify-between border-b-2 border-[#1E293B] bg-[#FFF8E7] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#1E293B] bg-[#FFE66D]">
              <ShoppingBag className="h-4 w-4 text-[#1E293B]" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="cart-drawer-title"
                className="font-heading text-lg font-bold text-[#1E293B]"
              >
                Your Studio Cart
              </h2>
              <p className="text-xs font-medium text-slate-600">
                {totalQuantity} {totalQuantity === 1 ? 'custom item' : 'custom items'}
              </p>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeDrawer}
            aria-label="Close cart"
            className="tactile-btn rounded-xl bg-white p-2 text-[#1E293B]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {isEmpty ? (
            <div className="tactile-card studio-grid-bg mt-4 flex flex-col items-center p-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#1E293B] bg-[#9CE5C9]">
                <Sparkles className="h-6 w-6 text-[#1E293B]" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-heading text-lg font-bold text-[#1E293B]">
                Your cart is empty
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Customize a clicker, 4-key fidget bar, name keychain, or NFC badge in 3D first.
              </p>
              <Link
                to="/custom"
                onClick={closeDrawer}
                className="tactile-btn mt-5 inline-flex items-center gap-2 rounded-full bg-[#FFE66D] px-5 py-2.5 text-sm font-bold text-[#1E293B]"
              >
                Open 3D Studio
              </Link>
            </div>
          ) : (
            <ul className="space-y-3.5">
              {items.map((item) => (
                <CartItemRow
                  key={item.id}
                  item={item}
                  onUpdateQuantity={updateQuantity}
                  onRemove={removeItem}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="border-t-2 border-[#1E293B] bg-[#FFF8E7] px-5 py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold tracking-wider text-slate-600 uppercase">
                Subtotal
              </p>
              <p className="font-heading text-2xl font-bold text-[#1E293B]">
                ${formattedSubtotal}
              </p>
            </div>

            <button
              type="button"
              disabled={isEmpty}
              onClick={() => {
                clearCart();
                closeButtonRef.current?.focus();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#1E293B] bg-white px-3 py-1.5 text-xs font-bold text-[#1E293B] transition-colors hover:bg-[#FF8FAB]/30 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Cart</span>
            </button>
          </div>

          {copyStatus === 'fallback' && (
            <div className="mt-3 rounded-xl border-2 border-[#1E293B] bg-white p-2.5">
              <p className="text-xs font-bold text-[#1E293B]">
                Clipboard unavailable — copy your order spec below:
              </p>
              <textarea
                readOnly
                aria-label="Order summary text"
                value={copyFallbackText}
                rows={4}
                onFocus={(event) => event.currentTarget.select()}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-[#FFFDF7] p-2 font-mono text-xs text-[#1E293B]"
              />
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={isEmpty}
              onClick={handleCopySpec}
              className="tactile-btn inline-flex items-center justify-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-sm font-bold text-[#1E293B] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {copyStatus === 'copied' ? (
                <>
                  <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy Order Spec</span>
                </>
              )}
            </button>

            {isEmpty ? (
              <button
                type="button"
                disabled
                className="tactile-btn inline-flex items-center justify-center gap-2 rounded-xl bg-[#9CE5C9] px-3.5 py-2.5 text-sm font-bold text-[#1E293B] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Order via WhatsApp</span>
              </button>
            ) : (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tactile-btn inline-flex items-center justify-center gap-2 rounded-xl bg-[#9CE5C9] px-3.5 py-2.5 text-sm font-bold text-[#1E293B]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Order via WhatsApp</span>
              </a>
            )}
          </div>

          <button
            ref={checkoutButtonRef}
            type="button"
            disabled={isEmpty}
            onClick={() => setIsCheckoutOpen(true)}
            className="tactile-btn mt-2.5 w-full rounded-xl bg-[#FFE66D] px-4 py-3 font-heading text-base font-bold text-[#1E293B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Demo Checkout
          </button>
        </div>
      </aside>

      <CheckoutModal
        isOpen={isCheckoutOpen}
        items={items}
        subtotal={subtotal}
        onClose={() => setIsCheckoutOpen(false)}
        onClearCart={clearCart}
        onDone={() => {
          setIsCheckoutOpen(false);
          closeDrawer();
        }}
      />
    </div>
  );
}
