import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, Sparkles, X } from 'lucide-react';

import { getProductTemplate } from '../../data/catalog';
import { roundCurrency } from '../../utils/pricing';
import type { CartItem } from '../../types/customizer';

export interface CheckoutModalProps {
  isOpen: boolean;
  items: CartItem[];
  subtotal: number;
  onClose: () => void;
  onClearCart: () => void;
  onDone: () => void;
}

interface ConfirmedOrder {
  orderId: string;
  customerName: string;
  contact: string;
  notes: string;
  items: CartItem[];
  subtotal: number;
  totalQuantity: number;
}

interface FormErrors {
  customerName?: string;
  contact?: string;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.closest('[hidden]') && el.getAttribute('aria-hidden') !== 'true',
  );
}

function generateOrderId(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `KK-${digits}`;
}

export function CheckoutModal({
  isOpen,
  items,
  subtotal,
  onClose,
  onClearCart,
  onDone,
}: CheckoutModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [contact, setContact] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const doneButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setCustomerName('');
      setContact('');
      setNotes('');
      setErrors((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      setConfirmedOrder(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (confirmedOrder) {
      (doneButtonRef.current ?? closeButtonRef.current ?? dialogRef.current)?.focus();
    } else {
      (nameInputRef.current ?? closeButtonRef.current ?? dialogRef.current)?.focus();
    }
  }, [isOpen, confirmedOrder]);

  const handleDismiss = () => {
    if (confirmedOrder) {
      onDone();
    } else {
      onClose();
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (confirmedOrder) {
          onDone();
        } else {
          onClose();
        }
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = getFocusableElements(dialogRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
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
  }, [isOpen, confirmedOrder, onClose, onDone]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (items.length === 0) {
      return;
    }
    const trimmedName = customerName.trim();
    const trimmedContact = contact.trim();
    const trimmedNotes = notes.trim();

    const nextErrors: FormErrors = {};
    if (!trimmedName) {
      nextErrors.customerName = 'Please enter your name.';
    }
    if (!trimmedContact) {
      nextErrors.contact = 'Please enter an email address or WhatsApp handle.';
    }

    if (nextErrors.customerName || nextErrors.contact) {
      setErrors(nextErrors);
      return;
    }

    const snapshotItems = items.map((item) => ({
      ...item,
      config: {
        ...item.config,
        keycapColors: [...item.config.keycapColors],
      },
    }));
    const snapshotTotalQty = snapshotItems.reduce((sum, item) => sum + item.quantity, 0);
    const snapshotSubtotal = roundCurrency(subtotal);

    setErrors({});
    setConfirmedOrder({
      orderId: generateOrderId(),
      customerName: trimmedName,
      contact: trimmedContact,
      notes: trimmedNotes,
      items: snapshotItems,
      subtotal: snapshotSubtotal,
      totalQuantity: snapshotTotalQty,
    });
    onClearCart();
  };

  return (
    <div
      data-testid="checkout-modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          handleDismiss();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-modal-title"
        className="tactile-card relative max-h-[90vh] w-full max-w-lg overflow-y-auto bg-[#FFFDF7] p-6 focus:outline-none"
      >
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#1E293B]/15 pb-4">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#1E293B] bg-[#FFE66D] px-2.5 py-0.5 text-xs font-bold text-[#1E293B]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Demo Checkout
            </span>
            <h2
              id="checkout-modal-title"
              className="mt-2 font-heading text-2xl font-bold text-[#1E293B]"
            >
              {confirmedOrder ? 'Order Confirmed!' : 'Complete Your Studio Order'}
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={handleDismiss}
            aria-label="Close checkout"
            className="tactile-btn rounded-xl bg-white p-2 text-[#1E293B]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border-2 border-[#1E293B] bg-[#9CE5C9]/45 p-4">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-6 w-6 shrink-0 text-[#1E293B]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold tracking-wider text-[#1E293B]/75 uppercase">
                    Demo Order ID
                  </p>
                  <p className="font-heading text-xl font-bold text-[#1E293B]">
                    {confirmedOrder.orderId}
                  </p>
                </div>
              </div>
              <p className="mt-2 text-sm text-[#1E293B]">
                Thanks, <span className="font-bold">{confirmedOrder.customerName}</span>! Your
                custom print spec has been logged for{' '}
                <span className="font-semibold">{confirmedOrder.contact}</span>.
              </p>
              {confirmedOrder.notes && (
                <p className="mt-1.5 text-xs text-slate-700">
                  <span className="font-bold">Notes:</span> {confirmedOrder.notes}
                </p>
              )}
            </div>

            <div className="rounded-2xl border-2 border-[#1E293B] bg-white p-4">
              <h3 className="font-heading text-sm font-bold tracking-wider text-[#1E293B] uppercase">
                Order Summary ({confirmedOrder.totalQuantity}{' '}
                {confirmedOrder.totalQuantity === 1 ? 'item' : 'items'})
              </h3>
              <ul className="mt-3 divide-y divide-slate-200 text-sm">
                {confirmedOrder.items.map((item) => {
                  const template = getProductTemplate(item.config.productId);
                  const lineTotal = roundCurrency(item.unitPrice * item.quantity);
                  return (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                      <div>
                        <p className="font-bold text-[#1E293B]">
                          {template.name} &times; {item.quantity}
                        </p>
                        {item.config.text.trim() && (
                          <p className="text-xs text-slate-500">
                            Text: &ldquo;{item.config.text.trim()}&rdquo;
                          </p>
                        )}
                      </div>
                      <span className="font-bold text-[#1E293B]">${lineTotal.toFixed(2)}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 flex items-center justify-between border-t-2 border-[#1E293B]/15 pt-3 font-heading text-lg font-bold text-[#1E293B]">
                <span>Total</span>
                <span>${confirmedOrder.subtotal.toFixed(2)}</span>
              </div>
            </div>

            <p className="text-xs text-slate-600">
              This is a simulated studio confirmation. No real payment was charged.
            </p>

            <button
              ref={doneButtonRef}
              type="button"
              onClick={onDone}
              className="tactile-btn w-full rounded-xl bg-[#FFE66D] px-5 py-3 font-heading text-base font-bold text-[#1E293B]"
            >
              Done
            </button>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="rounded-xl border-2 border-[#1E293B]/20 bg-[#FFF8E7] px-4 py-3 text-sm">
              <div className="flex items-center justify-between font-bold text-[#1E293B]">
                <span>
                  Items ({items.reduce((sum, item) => sum + item.quantity, 0)})
                </span>
                <span>Subtotal: ${roundCurrency(subtotal).toFixed(2)}</span>
              </div>
            </div>

            <div>
              <label
                htmlFor="checkout-customer-name"
                className="block text-sm font-bold text-[#1E293B]"
              >
                Customer Name <span className="text-[#FF6B6B]">*</span>
              </label>
              <input
                ref={nameInputRef}
                id="checkout-customer-name"
                name="customerName"
                type="text"
                required
                value={customerName}
                onChange={(event) => {
                  setCustomerName(event.target.value);
                  if (errors.customerName) {
                    setErrors((prev) => ({ ...prev, customerName: undefined }));
                  }
                }}
                placeholder="e.g. Mia Chen"
                aria-invalid={Boolean(errors.customerName)}
                aria-describedby={errors.customerName ? 'checkout-name-error' : undefined}
                className="mt-1.5 w-full rounded-xl border-2 border-[#1E293B] bg-white px-3.5 py-2.5 text-sm text-[#1E293B] focus:ring-2 focus:ring-[#3A86FF] focus:outline-none"
              />
              {errors.customerName && (
                <p
                  id="checkout-name-error"
                  role="alert"
                  className="mt-1 text-xs font-semibold text-[#D93838]"
                >
                  {errors.customerName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="checkout-contact"
                className="block text-sm font-bold text-[#1E293B]"
              >
                Email or WhatsApp Handle <span className="text-[#FF6B6B]">*</span>
              </label>
              <input
                id="checkout-contact"
                name="contact"
                type="text"
                required
                value={contact}
                onChange={(event) => {
                  setContact(event.target.value);
                  if (errors.contact) {
                    setErrors((prev) => ({ ...prev, contact: undefined }));
                  }
                }}
                placeholder="e.g. mia@studio.co or @miaclicks"
                aria-invalid={Boolean(errors.contact)}
                aria-describedby={errors.contact ? 'checkout-contact-error' : undefined}
                className="mt-1.5 w-full rounded-xl border-2 border-[#1E293B] bg-white px-3.5 py-2.5 text-sm text-[#1E293B] focus:ring-2 focus:ring-[#3A86FF] focus:outline-none"
              />
              {errors.contact && (
                <p
                  id="checkout-contact-error"
                  role="alert"
                  className="mt-1 text-xs font-semibold text-[#D93838]"
                >
                  {errors.contact}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="checkout-notes"
                className="block text-sm font-bold text-[#1E293B]"
              >
                Order Notes <span className="text-xs font-medium text-slate-500">(Optional)</span>
              </label>
              <textarea
                id="checkout-notes"
                name="notes"
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Gift packaging, rush request, or color notes..."
                className="mt-1.5 w-full rounded-xl border-2 border-[#1E293B] bg-white px-3.5 py-2.5 text-sm text-[#1E293B] focus:ring-2 focus:ring-[#3A86FF] focus:outline-none"
              />
            </div>

            <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="tactile-btn rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#1E293B]"
              >
                Back to Cart
              </button>
              <button
                type="submit"
                disabled={items.length === 0}
                className="tactile-btn rounded-xl bg-[#9CE5C9] px-5 py-2.5 text-sm font-bold text-[#1E293B] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Place Demo Order
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
