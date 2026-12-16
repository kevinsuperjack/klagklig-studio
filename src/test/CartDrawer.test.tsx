import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { CartDrawer } from '../components/cart/CartDrawer';
import { PRODUCT_TEMPLATE_MAP } from '../data/catalog';
import { CART_STORAGE_KEY, CartProvider, useCart } from '../context/CartContext';
import { buildWhatsAppOrderUrl, formatOrderSummary } from '../utils/pricing';
import type { CustomConfig } from '../types/customizer';

function LocationEcho() {
  const location = useLocation();
  return <div data-testid="current-route">{location.pathname}</div>;
}

function CartTestHarness({
  customConfig,
  thumbnail = 'data:image/png;base64,iVBORw0KGgo=',
  initialQuantity = 1,
}: {
  customConfig?: CustomConfig;
  thumbnail?: string;
  initialQuantity?: number;
}) {
  const { openDrawer, addItem, items, totalQuantity } = useCart();

  return (
    <div>
      <button type="button" onClick={openDrawer}>
        Open Cart Harness
      </button>
      <button
        type="button"
        onClick={() =>
          addItem(
            customConfig ?? PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
            thumbnail,
            initialQuantity,
          )
        }
      >
        Add Harness Item
      </button>
      <span data-testid="harness-count">{items.length}</span>
      <span data-testid="harness-qty">{totalQuantity}</span>
    </div>
  );
}

function renderCartDrawer({
  customConfig,
  thumbnail,
  initialQuantity,
  openInitially = false,
}: {
  customConfig?: CustomConfig;
  thumbnail?: string;
  initialQuantity?: number;
  openInitially?: boolean;
} = {}) {
  function AutoOpener() {
    const { openDrawer } = useCart();
    return (
      <button type="button" data-testid="auto-open-btn" onClick={openDrawer}>
        Auto Open
      </button>
    );
  }

  const view = render(
    <MemoryRouter initialEntries={['/']}>
      <CartProvider>
        <CartTestHarness
          customConfig={customConfig}
          thumbnail={thumbnail}
          initialQuantity={initialQuantity}
        />
        <AutoOpener />
        <CartDrawer />
        <Routes>
          <Route path="*" element={<LocationEcho />} />
        </Routes>
      </CartProvider>
    </MemoryRouter>,
  );

  if (openInitially) {
    fireEvent.click(screen.getByTestId('auto-open-btn'));
  }

  return view;
}

describe('CartDrawer, CartItemRow & CheckoutModal', () => {
  const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalClipboardDescriptor) {
      Object.defineProperty(navigator, 'clipboard', originalClipboardDescriptor);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  it('is closed by default and opens when openDrawer is triggered', async () => {
    const user = userEvent.setup();
    renderCartDrawer();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open Cart Harness' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Your Studio Cart' })).toBeInTheDocument();
  });

  it('renders empty state with disabled actions and /custom CTA that closes drawer', async () => {
    const user = userEvent.setup();
    renderCartDrawer({ openInitially: true });

    expect(screen.getByText('Your cart is empty')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear Cart' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Copy Order Spec' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Order via WhatsApp' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Demo Checkout' })).toBeDisabled();

    const studioLink = screen.getByRole('link', { name: 'Open 3D Studio' });
    expect(studioLink).toHaveAttribute('href', '/custom');

    await user.click(studioLink);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('current-route')).toHaveTextContent('/custom');
  });

  it('renders PNG thumbnail when present and falls back to swatch card on error or empty string', async () => {
    const user = userEvent.setup();
    renderCartDrawer({
      thumbnail: 'data:image/png;base64,VALID',
      openInitially: true,
    });

    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));

    const img = screen.getByAltText('Single Clicker 3D preview');
    expect(img).toHaveAttribute('src', 'data:image/png;base64,VALID');

    fireEvent.error(img);
    expect(screen.queryByAltText('Single Clicker 3D preview')).not.toBeInTheDocument();
    expect(screen.getByTestId('cart-item-swatch-fallback')).toBeInTheDocument();
  });

  it('renders swatch fallback immediately when thumbnailDataUrl is empty', async () => {
    const user = userEvent.setup();
    renderCartDrawer({
      thumbnail: '',
      openInitially: true,
    });

    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));

    expect(screen.queryByAltText('Single Clicker 3D preview')).not.toBeInTheDocument();
    expect(screen.getByTestId('cart-item-swatch-fallback')).toBeInTheDocument();
  });

  it('gates spec tags by product capabilities', async () => {
    const user = userEvent.setup();
    const staleKeychainConfig: CustomConfig = {
      ...PRODUCT_TEMPLATE_MAP['name-keychain'].defaultConfig,
      switchType: 'linear-red',
      keycapShape: 'cat-ear',
      includeDeskStand: true,
      nfcUrl: 'https://should-be-hidden.example',
    };

    renderCartDrawer({
      customConfig: staleKeychainConfig,
      thumbnail: '',
      openInitially: true,
    });

    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));

    expect(screen.getByText('Custom Name Keychain')).toBeInTheDocument();
    expect(screen.queryByText(/Switch:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Shape:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Desk Stand:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/NFC Link:/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Charm: Star/i)).toBeInTheDocument();
    expect(screen.getByText(/Hardware: Champagne Gold/i)).toBeInTheDocument();
  });

  it('shows 4 keycap colors on fidget-bar and hides stale charm', async () => {
    const user = userEvent.setup();
    const fidgetWithStaleCharm: CustomConfig = {
      ...PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig,
      charmIcon: 'crown',
    };

    renderCartDrawer({
      customConfig: fidgetWithStaleCharm,
      thumbnail: '',
      openInitially: true,
    });

    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));

    expect(screen.getByText('4-Key Fidget Bar')).toBeInTheDocument();
    expect(screen.queryByText(/Charm:/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Keycaps:/i)).toBeInTheDocument();
    expect(screen.getByText(/Bubblegum Pink/i)).toBeInTheDocument();
    expect(screen.getByText(/Switch: Tactile Brown/i)).toBeInTheDocument();
  });

  it('shows desk stand and NFC link on nfc-badge', async () => {
    const user = userEvent.setup();
    renderCartDrawer({
      customConfig: PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig,
      thumbnail: '',
      openInitially: true,
    });

    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));

    expect(screen.getByText('NFC Tap Badge')).toBeInTheDocument();
    expect(screen.getByText('Desk Stand: Yes')).toBeInTheDocument();
    expect(screen.getByText('NFC Link: https://klagklig.studio')).toBeInTheDocument();
  });

  it('updates quantity with +/- steppers, removes item at 1 -> 0, and clears cart', async () => {
    const user = userEvent.setup();
    renderCartDrawer({ openInitially: true });

    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));
    expect(screen.getByTestId('harness-qty')).toHaveTextContent('1');

    const drawer = screen.getByRole('dialog');
    expect(within(drawer).getByText('$12.00 ea')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Increase quantity of Single Clicker' }));
    expect(screen.getByTestId('harness-qty')).toHaveTextContent('2');
    expect(within(drawer).getAllByText('$24.00').length).toBeGreaterThanOrEqual(2);

    await user.click(screen.getByRole('button', { name: 'Decrease quantity of Single Clicker' }));
    expect(screen.getByTestId('harness-qty')).toHaveTextContent('1');

    await user.click(screen.getByRole('button', { name: 'Decrease quantity of Single Clicker' }));
    expect(screen.getByTestId('harness-count')).toHaveTextContent('0');
    expect(screen.getByText('Your cart is empty')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));
    expect(screen.getByTestId('harness-count')).toHaveTextContent('1');
    await user.click(screen.getByRole('button', { name: 'Remove Single Clicker' }));
    expect(screen.getByTestId('harness-count')).toHaveTextContent('0');

    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));
    await user.click(screen.getByRole('button', { name: 'Clear Cart' }));
    expect(screen.getByTestId('harness-count')).toHaveTextContent('0');
  });

  it('dismisses via close button, Escape key, and backdrop click', async () => {
    const user = userEvent.setup();
    renderCartDrawer({ openInitially: true });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close cart' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open Cart Harness' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open Cart Harness' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByTestId('cart-drawer-backdrop'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('copies formatted order summary to clipboard and shows Copied! feedback', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    renderCartDrawer({ openInitially: true });
    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));

    const storedItems = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? '[]');
    const expectedSummary = formatOrderSummary(storedItems);

    await user.click(screen.getByRole('button', { name: 'Copy Order Spec' }));

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(expectedSummary);
    expect(screen.getByText('Copied!')).toBeInTheDocument();
  });

  it('renders selectable read-only textarea fallback when clipboard writeText rejects', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error('Permission denied'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    renderCartDrawer({ openInitially: true });
    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));

    const storedItems = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? '[]');
    const expectedSummary = formatOrderSummary(storedItems);

    await user.click(screen.getByRole('button', { name: 'Copy Order Spec' }));

    const fallbackTextarea = screen.getByLabelText('Order summary text') as HTMLTextAreaElement;
    expect(fallbackTextarea).toHaveAttribute('readonly');
    expect(fallbackTextarea.value).toBe(expectedSummary);
  });

  it('ignores stale pending clipboard writeText resolution after a newer click enters fallback', async () => {
    const user = userEvent.setup();
    let resolveFirstCopy!: () => void;
    const firstCopyPromise = new Promise<void>((resolve) => {
      resolveFirstCopy = resolve;
    });
    const writeText = vi
      .fn()
      .mockImplementationOnce(() => firstCopyPromise)
      .mockRejectedValueOnce(new Error('Permission denied'));

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    renderCartDrawer({ openInitially: true });
    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));

    const storedItems = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? '[]');
    const expectedSummary = formatOrderSummary(storedItems);

    await user.click(screen.getByRole('button', { name: 'Copy Order Spec' }));
    await user.click(screen.getByRole('button', { name: 'Copy Order Spec' }));

    const fallbackTextarea = screen.getByLabelText('Order summary text') as HTMLTextAreaElement;
    expect(fallbackTextarea).toBeInTheDocument();
    expect(fallbackTextarea.value).toBe(expectedSummary);

    await act(async () => {
      resolveFirstCopy();
      await Promise.resolve();
    });

    const stillVisibleFallback = screen.getByLabelText('Order summary text') as HTMLTextAreaElement;
    expect(stillVisibleFallback).toBeInTheDocument();
    expect(stillVisibleFallback.value).toBe(expectedSummary);
    expect(screen.queryByText('Copied!')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy Order Spec' })).toBeInTheDocument();
  });

  it('renders selectable read-only textarea fallback when navigator.clipboard is undefined', async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });

    renderCartDrawer({ openInitially: true });
    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));

    const storedItems = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? '[]');
    const expectedSummary = formatOrderSummary(storedItems);

    await user.click(screen.getByRole('button', { name: 'Copy Order Spec' }));

    const fallbackTextarea = screen.getByLabelText('Order summary text') as HTMLTextAreaElement;
    expect(fallbackTextarea).toHaveAttribute('readonly');
    expect(fallbackTextarea.value).toBe(expectedSummary);
  });

  it('renders WhatsApp order link with encoded order summary when cart is non-empty', async () => {
    const user = userEvent.setup();
    renderCartDrawer({ openInitially: true });
    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));

    const storedItems = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? '[]');
    const expectedUrl = buildWhatsAppOrderUrl(storedItems);

    const whatsappLink = screen.getByRole('link', { name: 'Order via WhatsApp' });
    expect(whatsappLink).toHaveAttribute('href', expectedUrl);
    expect(whatsappLink).toHaveAttribute('target', '_blank');
    expect(whatsappLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('validates checkout form without clearing cart, snapshots confirmed order, and clears cart on valid submit', async () => {
    const user = userEvent.setup();
    renderCartDrawer({ initialQuantity: 2, openInitially: true });
    await user.click(screen.getByRole('button', { name: 'Add Harness Item' }));

    await user.click(screen.getByRole('button', { name: 'Demo Checkout' }));

    // Only CheckoutModal dialog should be exposed in the accessibility tree
    const checkoutDialog = screen.getByRole('dialog');
    expect(
      within(checkoutDialog).getByRole('heading', { name: 'Complete Your Studio Order' }),
    ).toBeInTheDocument();

    // Pressing Escape inside CheckoutModal returns to CartDrawer without clearing cart
    await user.keyboard('{Escape}');
    expect(screen.getByRole('heading', { name: 'Your Studio Cart' })).toBeInTheDocument();
    expect(screen.getByTestId('harness-qty')).toHaveTextContent('2');

    // Re-open CheckoutModal and submit empty form
    await user.click(screen.getByRole('button', { name: 'Demo Checkout' }));
    await user.click(screen.getByRole('button', { name: 'Place Demo Order' }));

    expect(screen.getByText('Please enter your name.')).toBeInTheDocument();
    expect(
      screen.getByText('Please enter an email address or WhatsApp handle.'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('harness-qty')).toHaveTextContent('2');

    // Fill valid inputs and submit
    await user.type(screen.getByLabelText(/Customer Name/i), 'Mia Chen');
    await user.type(screen.getByLabelText(/Email or WhatsApp Handle/i), '@miaclicks');
    await user.type(screen.getByLabelText(/Order Notes/i), 'Gift wrap please');

    await user.click(screen.getByRole('button', { name: 'Place Demo Order' }));

    // Cart is cleared immediately, but confirmation preserves snapshot details
    expect(screen.getByTestId('harness-count')).toHaveTextContent('0');
    const confirmDialog = screen.getByRole('dialog');
    expect(within(confirmDialog).getByText('Order Confirmed!')).toBeInTheDocument();
    expect(within(confirmDialog).getByText(/KK-\d{6}/)).toBeInTheDocument();
    expect(within(confirmDialog).getByText('Mia Chen')).toBeInTheDocument();
    expect(within(confirmDialog).getByText('@miaclicks')).toBeInTheDocument();
    expect(within(confirmDialog).getByText(/Gift wrap please/)).toBeInTheDocument();
    expect(within(confirmDialog).getByText(/Single Clicker × 2/)).toBeInTheDocument();
    expect(within(confirmDialog).getAllByText('$24.00').length).toBeGreaterThanOrEqual(2);

    // Clicking Done closes CheckoutModal and CartDrawer
    await user.click(within(confirmDialog).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
