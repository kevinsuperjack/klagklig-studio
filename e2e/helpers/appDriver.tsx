import React from 'react';
import {
  render,
  screen,
  within,
  waitFor,
  type RenderResult,
} from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { expect, vi } from 'vitest';
import * as AppModule from '../../src/App';

const ResolvedApp =
  (AppModule as { default?: React.ComponentType; App?: React.ComponentType }).default ??
  (AppModule as { App?: React.ComponentType }).App;

if (!ResolvedApp) {
  throw new Error('Could not resolve App component export from ../../src/App');
}

const App: React.ComponentType = ResolvedApp;

export type ProductSlug = 'single-clicker' | 'fidget-bar' | 'name-keychain' | 'nfc-badge';
export type StudioTabKey = 'colors' | 'text' | 'extras' | 'hardware';
export type ColorTarget = 'base' | 'rim' | 'keycap' | 'text';
export type FinishChoice = 'matte' | 'silk' | 'glossy';
export type FontChoice = 'Jua' | 'Chewy' | 'Dela Gothic One' | 'Space Grotesk' | 'Inter';
export type KeycapChoice = 'dsa' | 'cat-ear' | 'heart' | 'flat';
export type SwitchChoice = 'clicky-blue' | 'tactile-brown' | 'linear-red';
export type CharmChoice = 'none' | 'star' | 'heart' | 'paw' | 'bolt' | 'crown';
export type HardwareChoice = 'silver' | 'gold' | 'matte-black' | 'rose-gold';

export const CART_STORAGE_KEY = 'klagklig_cart_v1';

export const ALL_FILAMENT_COLORS = [
  { name: 'Pastel Mint', hex: '#9CE5C9' },
  { name: 'Bubblegum Pink', hex: '#FF8FAB' },
  { name: 'Butter Yellow', hex: '#FFE66D' },
  { name: 'Soft Lilac', hex: '#C8B6FF' },
  { name: 'Cobalt Blue', hex: '#3A86FF' },
  { name: 'Charcoal', hex: '#1E293B' },
  { name: 'Matcha Green', hex: '#A7C957' },
  { name: 'Coral Punch', hex: '#FF6B6B' },
  { name: 'Warm Cream', hex: '#FFF8E7' },
  { name: 'Snow White', hex: '#FFFFFF' },
  { name: 'Sky Aqua', hex: '#72EFDD' },
  { name: 'Tangerine', hex: '#FF9F1C' },
  { name: 'Lavender Mist', hex: '#E0AAFF' },
  { name: 'Peach Fuzz', hex: '#FFCAD4' },
  { name: 'Berry Plum', hex: '#7209B7' },
  { name: 'Sage Olive', hex: '#6B9080' },
] as const;

export const PRODUCT_SPECS: Record<
  ProductSlug,
  {
    namePattern: RegExp;
    basePrice: number;
    dimensionsPattern: RegExp;
    maxTextLength: number;
    keycapCount: number;
    supportsKeycaps: boolean;
    supportsSwitch: boolean;
    supportsCharm: boolean;
    supportsKeyring: boolean;
    supportsDeskStand: boolean;
  }
> = {
  'single-clicker': {
    namePattern: /single\s*clicker/i,
    basePrice: 12,
    dimensionsPattern: /24\s*[×x]\s*24\s*[×x]\s*28\s*mm/i,
    maxTextLength: 8,
    keycapCount: 1,
    supportsKeycaps: true,
    supportsSwitch: true,
    supportsCharm: true,
    supportsKeyring: true,
    supportsDeskStand: false,
  },
  'fidget-bar': {
    namePattern: /(?:4[-\s]*key\s*)?fidget\s*bar|multi[-\s]*key\s*fidget/i,
    basePrice: 22,
    dimensionsPattern: /82\s*[×x]\s*24\s*[×x]\s*28\s*mm/i,
    maxTextLength: 12,
    keycapCount: 4,
    supportsKeycaps: true,
    supportsSwitch: true,
    supportsCharm: false,
    supportsKeyring: true,
    supportsDeskStand: false,
  },
  'name-keychain': {
    namePattern: /(?:custom\s*)?name\s*keychain/i,
    basePrice: 14,
    dimensionsPattern: /75\s*[×x]\s*28\s*[×x]\s*8\s*mm/i,
    maxTextLength: 12,
    keycapCount: 0,
    supportsKeycaps: false,
    supportsSwitch: false,
    supportsCharm: true,
    supportsKeyring: true,
    supportsDeskStand: false,
  },
  'nfc-badge': {
    namePattern: /nfc(?:\s*tap|\s*desk)?\s*badge/i,
    basePrice: 16,
    dimensionsPattern: /48\s*[×x]\s*48\s*[×x]\s*7\s*mm/i,
    maxTextLength: 14,
    keycapCount: 0,
    supportsKeycaps: false,
    supportsSwitch: false,
    supportsCharm: true,
    supportsKeyring: true,
    supportsDeskStand: true,
  },
};

export interface MountOptions {
  seedCart?: unknown[];
  rawCartStorage?: string;
  clearStorage?: boolean;
}

export function parseUsd(text: string): number {
  const match = text.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
  if (!match) {
    throw new Error(`Could not parse USD amount from text: "${text}"`);
  }
  return Number(match[1]);
}

export function readCartStorage(): { raw: string | null; items: unknown[] | null } {
  const raw = localStorage.getItem(CART_STORAGE_KEY);
  if (raw === null) {
    return { raw: null, items: null };
  }
  try {
    const parsed = JSON.parse(raw);
    return { raw, items: Array.isArray(parsed) ? parsed : null };
  } catch {
    return { raw, items: null };
  }
}

export function getAudioEventCount(): number {
  return (globalThis.__e2eAudioEvents ?? []).length;
}

export function getAudioEventsSince(cursor: number) {
  return (globalThis.__e2eAudioEvents ?? []).slice(cursor);
}

export function getDownloads() {
  return [...(globalThis.__e2eDownloads ?? [])];
}

export function createErrorTracker() {
  const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  const windowErrors: unknown[] = [];
  const unhandledRejections: unknown[] = [];

  const onError = (event: ErrorEvent) => {
    windowErrors.push(event.error ?? event.message);
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    unhandledRejections.push(event.reason);
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  return {
    getConsoleErrorCalls: () => consoleErrorSpy.mock.calls,
    assertNoErrors: () => {
      const relevantErrors = consoleErrorSpy.mock.calls.filter((args) => {
        const joined = args.map((a) => String(a)).join(' ');
        // Ignore benign React 19 unrecognized Three.js intrinsic tag/prop dev warnings if any
        if (/unrecognized in this browser|incorrect casing|does not recognize the .* prop on a DOM element/i.test(joined)) {
          return false;
        }
        return true;
      });
      expect(relevantErrors).toEqual([]);
      expect(windowErrors).toEqual([]);
      expect(unhandledRejections).toEqual([]);
    },
    restore: () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
      consoleErrorSpy.mockRestore();
    },
  };
}

function escapeUserTypeText(value: string): string {
  return value.replace(/\{/g, '{{').replace(/\[/g, '[[');
}

function getAccessibleLabel(el: HTMLElement): string {
  return [
    el.getAttribute('aria-label') ?? '',
    el.getAttribute('title') ?? '',
    el.textContent ?? '',
  ]
    .join(' ')
    .trim();
}

function isInsideDialog(el: HTMLElement): boolean {
  return el.closest('[role="dialog"]') !== null;
}

function attachClipboardSpy(): ReturnType<typeof vi.fn> {
  const writeMock = vi.fn(() => Promise.resolve());
  try {
    if (!navigator.clipboard) {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        writable: true,
        value: { writeText: writeMock, readText: vi.fn(() => Promise.resolve('')) },
      });
      return writeMock;
    }
    const spy = vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(writeMock);
    return spy as unknown as ReturnType<typeof vi.fn>;
  } catch {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      writable: true,
      value: { writeText: writeMock, readText: vi.fn(() => Promise.resolve('')) },
    });
    return writeMock;
  }
}

export function mountApp(route = '/', options: MountOptions = {}) {
  if (options.clearStorage !== false && options.seedCart === undefined && options.rawCartStorage === undefined) {
    localStorage.clear();
    sessionStorage.clear();
  }
  if (options.rawCartStorage !== undefined) {
    localStorage.setItem(CART_STORAGE_KEY, options.rawCartStorage);
  } else if (options.seedCart !== undefined) {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(options.seedCart));
  }

  window.history.replaceState(null, '', route);

  let user: UserEvent = userEvent.setup();
  let clipboardWriteSpy = attachClipboardSpy();
  let windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
  let renderResult: RenderResult = render(React.createElement(App));

  const getMain = (): HTMLElement => {
    return screen.queryByRole('main') ?? document.body;
  };

  const getHeader = (): HTMLElement => {
    return screen.queryByRole('banner') ?? screen.getAllByRole('navigation')[0];
  };

  const getFooter = (): HTMLElement => {
    return screen.getByRole('contentinfo');
  };

  const isFallbackOrderSummaryTextbox = (el: Element): boolean => {
    const tbAriaLabel = el.getAttribute('aria-label') ?? '';
    return (
      el.tagName === 'TEXTAREA' &&
      el.hasAttribute('readonly') &&
      /order\s*summary\s*text/i.test(tbAriaLabel)
    );
  };

  const isCartHeadingLike = (el: HTMLElement): boolean => {
    const headingText = Array.from(el.querySelectorAll('h1,h2,h3,h4'))
      .map((h) => h.textContent ?? '')
      .join(' ');
    const ariaLabel = el.getAttribute('aria-label') ?? '';
    return (
      /your\s*(?:studio\s*)?cart|shopping\s*cart/i.test(headingText) ||
      /your\s*(?:studio\s*)?cart|shopping\s*cart/i.test(ariaLabel)
    );
  };

  const isCheckoutDialogLike = (el: HTMLElement): boolean => {
    if (isCartHeadingLike(el)) return false;
    const headingText = Array.from(el.querySelectorAll('h1,h2,h3,h4'))
      .map((h) => h.textContent ?? '')
      .join(' ');
    const ariaLabel = el.getAttribute('aria-label') ?? '';
    if (
      /checkout|complete\s*(?:your\s*)?order|order\s*confirmed/i.test(headingText) ||
      /checkout|complete\s*(?:your\s*)?order|order\s*confirmed/i.test(ariaLabel)
    ) {
      return true;
    }
    if (/KK-[A-Z0-9]{4,}/i.test(el.textContent ?? '')) {
      return true;
    }
    const checkoutTextboxes = within(el)
      .queryAllByRole('textbox')
      .filter((tb) => !isFallbackOrderSummaryTextbox(tb));
    return checkoutTextboxes.length > 0;
  };

  const findOuterDrawerContainer = (heading: HTMLElement): HTMLElement | null => {
    const aside = heading.closest('aside');
    if (aside && !isCheckoutDialogLike(aside as HTMLElement)) {
      return aside as HTMLElement;
    }
    let current: HTMLElement | null = heading.parentElement;
    let fallback: HTMLElement | null = null;
    while (current && current !== document.body) {
      if (isCheckoutDialogLike(current)) break;
      const text = current.textContent ?? '';
      const hasBodySignals =
        /empty|no\s*items|subtotal|clear\s*cart|copy(?:\s*order)?\s*spec|whatsapp|demo\s*checkout/i.test(
          text
        ) ||
        within(current)
          .queryAllByRole('button')
          .some((b) =>
            /clear|checkout|whatsapp|copy|remove|increment|decrement|^\+$|^[−-]$/i.test(
              getAccessibleLabel(b)
            )
          );
      if (hasBodySignals) {
        return current;
      }
      if (!fallback && current.matches('aside,section,div')) {
        fallback = current;
      }
      current = current.parentElement;
    }
    return fallback;
  };

  const queryCartDrawer = (): HTMLElement | null => {
    const dialogs = screen.queryAllByRole('dialog');
    const cartDialog = dialogs.find(
      (d) =>
        !isCheckoutDialogLike(d) &&
        (isCartHeadingLike(d) || /your\s*cart|shopping\s*cart|cart/i.test(d.textContent ?? ''))
    );
    if (cartDialog) return cartDialog;

    const asides = Array.from(document.querySelectorAll<HTMLElement>('aside'));
    const cartAside = asides.find(
      (a) =>
        !isCheckoutDialogLike(a) &&
        (isCartHeadingLike(a) ||
          /your\s*cart|shopping\s*cart|subtotal|empty|no\s*items/i.test(a.textContent ?? ''))
    );
    if (cartAside) return cartAside;

    const headings = screen.queryAllByRole('heading', {
      name: /your\s*cart|shopping\s*cart|cart/i,
    });
    for (const heading of headings) {
      if (heading.closest('[role="dialog"]') && isCheckoutDialogLike(heading.closest('[role="dialog"]') as HTMLElement)) {
        continue;
      }
      const container = findOuterDrawerContainer(heading);
      if (container) return container;
    }
    return null;
  };

  const getCartDrawer = (): HTMLElement => {
    const drawer = queryCartDrawer();
    if (drawer) return drawer;
    const heading = screen.getByRole('heading', { name: /your\s*cart|shopping\s*cart|cart/i });
    return findOuterDrawerContainer(heading) ?? (heading.closest('aside,section,div') as HTMLElement) ?? document.body;
  };

  const findControlGroup = (
    headingPattern: RegExp,
    expectedOptionPattern?: RegExp
  ): HTMLElement | null => {
    const main = getMain();
    const groupsByRole = within(main)
      .queryAllByRole('group', { name: headingPattern })
      .filter((g) => !isInsideDialog(g) && g.closest('[role="tablist"], [role="tab"]') === null);
    for (const groupByRole of groupsByRole) {
      const controls = Array.from(
        groupByRole.querySelectorAll<HTMLElement>('button, input, [role="radio"], [role="button"]')
      ).filter((c) => c.closest('[role="tablist"]') === null);
      if (controls.length === 0) continue;
      if (
        !expectedOptionPattern ||
        controls.some((c) => expectedOptionPattern.test(getAccessibleLabel(c)))
      ) {
        return groupByRole;
      }
    }

    const semanticTags = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LEGEND', 'LABEL']);
    const candidates = Array.from(
      main.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6,legend,label,p,span,div')
    ).filter((el) => {
      if (isInsideDialog(el)) return false;
      if (el.closest('[role="tablist"], [role="tab"]') !== null) return false;
      const directText = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? '')
        .join(' ')
        .trim();
      const text = directText || (el.children.length === 0 ? el.textContent?.trim() ?? '' : '');
      if (text.length === 0 || text.length >= 80) return false;
      if (el.tagName === 'P' && (text.length > 35 || /[,.;]/.test(text))) return false;
      return headingPattern.test(text);
    });

    const getDomDepth = (el: HTMLElement): number => {
      let d = 0;
      let p: HTMLElement | null = el;
      while (p && p !== main) {
        d++;
        p = p.parentElement;
      }
      return d;
    };

    interface MatchedGroup {
      container: HTMLElement;
      priority: number;
      controlCount: number;
      domDepth: number;
    }

    const matches: MatchedGroup[] = [];
    for (const labelEl of candidates) {
      const priority = semanticTags.has(labelEl.tagName) ? 0 : 1;
      let current: HTMLElement | null = labelEl.parentElement;
      for (let depth = 0; depth < 4 && current && current !== main; depth++) {
        const controls = Array.from(
          current.querySelectorAll<HTMLElement>('button, input, [role="radio"], [role="button"]')
        ).filter((c) => !isInsideDialog(c) && c.closest('[role="tablist"]') === null);
        if (controls.length > 0) {
          const matchesExpected =
            !expectedOptionPattern ||
            controls.some((c) => expectedOptionPattern.test(getAccessibleLabel(c)));
          if (matchesExpected) {
            matches.push({
              container: current,
              priority,
              controlCount: controls.length,
              domDepth: getDomDepth(current),
            });
            break;
          }
        }
        current = current.parentElement;
      }
    }

    if (matches.length === 0) return null;

    const innermost = matches.filter(
      (a) => !matches.some((b) => b.container !== a.container && a.container.contains(b.container))
    );
    const pool = innermost.length > 0 ? innermost : matches;
    pool.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (a.controlCount !== b.controlCount) return a.controlCount - b.controlCount;
      return b.domDepth - a.domDepth;
    });
    return pool[0].container;
  };

  const getTabPattern = (tab: StudioTabKey): RegExp => {
    switch (tab) {
      case 'colors':
        return /colors?\s*(?:&|and)?\s*finish/i;
      case 'text':
        return /text\s*(?:&|and)?\s*font/i;
      case 'extras':
        return /keycaps?\s*(?:&|and)?\s*(?:switch|extras)|extras|charms?/i;
      case 'hardware':
        return /hardware/i;
    }
  };

  const queryTab = (tab: StudioTabKey): HTMLElement | null => {
    const main = getMain();
    const pattern = getTabPattern(tab);
    const tabs = within(main)
      .queryAllByRole('tab')
      .filter((el) => !isInsideDialog(el) && pattern.test(getAccessibleLabel(el)));
    if (tabs.length > 0) return tabs[0];
    const buttons = within(main)
      .queryAllByRole('button')
      .filter((el) => !isInsideDialog(el) && pattern.test(getAccessibleLabel(el)));
    return buttons[0] ?? null;
  };

  const selectTab = async (tab: StudioTabKey): Promise<void> => {
    const tabBtn = queryTab(tab);
    if (!tabBtn) {
      throw new Error(`Could not find studio tab matching "${tab}"`);
    }
    if (tabBtn.getAttribute('aria-selected') !== 'true') {
      await user.click(tabBtn);
    }
  };

  const getNavbarCartBadgeCount = (): number => {
    const header = getHeader();
    const cartBtn = within(header).getByRole('button', { name: /cart/i });
    const textMatch = (cartBtn.textContent ?? '').match(/\b(\d+)\b/);
    if (textMatch) return Number(textMatch[1]);
    const ariaMatch = (cartBtn.getAttribute('aria-label') ?? '').match(/\b(\d+)\b/);
    return ariaMatch ? Number(ariaMatch[1]) : 0;
  };

  const openCartDrawer = async (): Promise<HTMLElement> => {
    const existing = queryCartDrawer();
    if (existing) return existing;
    const header = getHeader();
    const cartBtn = within(header).getByRole('button', { name: /cart/i });
    await user.click(cartBtn);
    return waitFor(() => getCartDrawer());
  };

  const closeCartDrawer = async (): Promise<void> => {
    const drawer = queryCartDrawer();
    if (!drawer) return;
    const closeBtn = within(drawer).getByRole('button', { name: /close/i });
    await user.click(closeBtn);
    await waitFor(() => {
      expect(queryCartDrawer()).toBeNull();
    });
  };

  const clickNavbarLink = async (
    name: 'Shop' | '3D Studio' | 'Materials' | 'FAQ' | 'Brand'
  ): Promise<void> => {
    const header = getHeader();
    const pattern =
      name === 'Brand'
        ? /klag\s*klig/i
        : name === '3D Studio'
          ? /3d\s*studio/i
          : new RegExp(`^${name}$|${name}`, 'i');
    const link =
      within(header).queryByRole('link', { name: pattern }) ??
      within(header).getByRole('button', { name: pattern });
    await user.click(link);
  };

  const clickProductCardCustomize = async (slug: ProductSlug): Promise<void> => {
    const main = getMain();
    const directHref = main.querySelector<HTMLAnchorElement>(`a[href="/custom/${slug}"]`);
    if (directHref) {
      await user.click(directHref);
      return;
    }
    const spec = PRODUCT_SPECS[slug];
    const heading = within(main).getByRole('heading', { name: spec.namePattern });
    const card = (heading.closest('article,section,div') as HTMLElement) ?? main;
    const link =
      within(card).queryByRole('link', { name: /customize/i }) ??
      within(card).getByRole('button', { name: /customize/i });
    await user.click(link);
  };

  const getMaterialsSection = (): HTMLElement => {
    const byId = document.getElementById('materials');
    if (byId) return byId;
    const heading = screen.getByRole('heading', { name: /materials|filament|switch\s*guide/i });
    return (heading.closest('section') as HTMLElement) ?? getMain();
  };

  const clickMaterialsSwitchTest = async (sw: SwitchChoice): Promise<void> => {
    const section = getMaterialsSection();
    const swPattern =
      sw === 'clicky-blue'
        ? /clicky\s*blue/i
        : sw === 'tactile-brown'
          ? /tactile\s*brown/i
          : /linear\s*red/i;
    const directBtn = within(section).queryByRole('button', {
      name: new RegExp(`(?:test|play|hear).*${swPattern.source}`, 'i'),
    });
    if (directBtn) {
      await user.click(directBtn);
      return;
    }
    const labelEl = within(section).getByText(swPattern);
    const card = (labelEl.closest('article,div,section') as HTMLElement) ?? section;
    const btn = within(card).getByRole('button', { name: /test|sound|play|hear|click/i });
    await user.click(btn);
  };

  const getFaqSection = (): HTMLElement => {
    const byId = document.getElementById('faq');
    if (byId) return byId;
    const heading = screen.getByRole('heading', { name: /faq|frequently\s*asked/i });
    return (heading.closest('section') as HTMLElement) ?? getMain();
  };

  const getFaqButtons = (): HTMLElement[] => {
    const section = getFaqSection();
    return within(section)
      .getAllByRole('button')
      .filter((btn) => btn.hasAttribute('aria-expanded'));
  };

  const toggleFaqItem = async (questionPattern: RegExp): Promise<HTMLElement> => {
    const section = getFaqSection();
    const btn = within(section).getByRole('button', { name: questionPattern });
    await user.click(btn);
    return btn;
  };

  const switchProduct = async (slug: ProductSlug): Promise<void> => {
    const main = getMain();
    const pattern = PRODUCT_SPECS[slug].namePattern;
    const candidates = [
      ...within(main).queryAllByRole('tab'),
      ...within(main).queryAllByRole('button'),
    ].filter((el) => !isInsideDialog(el) && pattern.test(getAccessibleLabel(el)));
    if (candidates.length === 0) {
      throw new Error(`Could not find ProductSwitcher control for "${slug}"`);
    }
    await user.click(candidates[0]);
  };

  const expectActiveProduct = (slug: ProductSlug): void => {
    const main = getMain();
    const spec = PRODUCT_SPECS[slug];
    expect(within(main).getAllByText(spec.namePattern).length).toBeGreaterThanOrEqual(1);
    expect(within(main).getAllByText(spec.dimensionsPattern).length).toBeGreaterThanOrEqual(1);
    const switcherControls = [
      ...within(main).queryAllByRole('tab'),
      ...within(main).queryAllByRole('button'),
    ].filter((el) => !isInsideDialog(el) && spec.namePattern.test(getAccessibleLabel(el)));
    const usesAria = switcherControls.some(
      (el) =>
        el.hasAttribute('aria-pressed') ||
        el.hasAttribute('aria-selected') ||
        el.hasAttribute('aria-current')
    );
    if (usesAria) {
      expect(
        switcherControls.some(
          (el) =>
            el.getAttribute('aria-pressed') === 'true' ||
            el.getAttribute('aria-selected') === 'true' ||
            el.getAttribute('aria-current') === 'true' ||
            el.getAttribute('aria-current') === 'page'
        )
      ).toBe(true);
    }
  };

  const queryKeycapSlotButtons = (): HTMLElement[] => {
    const slotPattern = /(?:key(?:cap)?\s*#?|slot\s*|#)[1-4]\b/i;
    const main = getMain();
    const group =
      within(main).queryByRole('group', {
        name: /select\s*keycap\s*slot|keycap\s*slots?/i,
      }) ?? findControlGroup(/select\s*keycap\s*slot|keycap\s*slots?/i, slotPattern);
    if (!group) return [];
    return within(group)
      .queryAllByRole('button')
      .filter((btn) => {
        const label = getAccessibleLabel(btn);
        return slotPattern.test(label) && !/color:/i.test(label);
      });
  };

  const selectKeycapSlot = async (slotIndex: 0 | 1 | 2 | 3): Promise<void> => {
    await selectTab('colors');
    const slotBtns = queryKeycapSlotButtons();
    const slotPattern = new RegExp(`(?:key(?:cap)?\\s*#?|slot\\s*|#)${slotIndex + 1}\\b`, 'i');
    const target = slotBtns.find((b) => slotPattern.test(getAccessibleLabel(b)));
    if (target) {
      await user.click(target);
    }
  };

  const getColorGroupContainer = (target: ColorTarget): HTMLElement | null => {
    const headingPattern =
      target === 'base'
        ? /base\s*(?:body\s*)?color/i
        : target === 'rim'
          ? /rim(?:\s*[\/&]\s*accent)?\s*color|accent\s*color/i
          : target === 'keycap'
            ? /keycap(?:\s*#?\d+)?\s*color/i
            : /text\s*color/i;
    return findControlGroup(headingPattern, /pastel\s*mint|#9CE5C9/i);
  };

  const getColorButtonsInGroup = (target: ColorTarget): HTMLElement[] => {
    const group = getColorGroupContainer(target);
    if (!group) return [];
    const hexOrNameRegex = new RegExp(
      ALL_FILAMENT_COLORS.map((c) => `${c.name}|${c.hex}`).join('|'),
      'i'
    );
    return within(group)
      .queryAllByRole('button')
      .filter((btn) => hexOrNameRegex.test(getAccessibleLabel(btn)));
  };

  const selectColor = async (
    target: ColorTarget,
    colorName: string,
    keycapSlotIndex?: 0 | 1 | 2 | 3
  ): Promise<void> => {
    if (target === 'text') {
      await selectTab('text');
    } else {
      await selectTab('colors');
    }
    if (target === 'keycap' && keycapSlotIndex !== undefined) {
      await selectKeycapSlot(keycapSlotIndex);
    }
    const colorSpec = ALL_FILAMENT_COLORS.find(
      (c) => c.name.toLowerCase() === colorName.toLowerCase()
    );
    const colorPattern = colorSpec
      ? new RegExp(`\\b${colorSpec.name}\\b|${colorSpec.hex}`, 'i')
      : new RegExp(colorName, 'i');

    const group = getColorGroupContainer(target);
    if (group) {
      const buttons = [
        ...within(group).queryAllByRole('button'),
        ...within(group).queryAllByRole('radio'),
      ];
      const match = buttons.find((btn) => colorPattern.test(getAccessibleLabel(btn)));
      if (match) {
        await user.click(match);
        return;
      }
    }

    const main = getMain();
    const directPattern = new RegExp(`${target}.*(?:${colorPattern.source})`, 'i');
    const fallback = [
      ...within(main).queryAllByRole('button'),
      ...within(main).queryAllByRole('radio'),
    ].find((btn) => !isInsideDialog(btn) && directPattern.test(getAccessibleLabel(btn)));
    if (!fallback) {
      throw new Error(`Could not find color swatch "${colorName}" in "${target}" group`);
    }
    await user.click(fallback);
  };

  const queryMatchAllKeycaps = (): HTMLElement | null => {
    const main = getMain();
    return (
      within(main)
        .queryAllByRole('button')
        .find(
          (b) => !isInsideDialog(b) && /match\s*all|uniform\s*keycap/i.test(getAccessibleLabel(b))
        ) ?? null
    );
  };

  const clickMatchAllKeycaps = async (): Promise<void> => {
    await selectTab('colors');
    const btn = queryMatchAllKeycaps();
    if (!btn) {
      throw new Error('Could not find Match All keycaps button');
    }
    await user.click(btn);
  };

  const selectFinish = async (finish: FinishChoice): Promise<void> => {
    await selectTab('colors');
    const finishGroup = findControlGroup(/finish|surface/i, /silk/i) ?? getMain();
    const candidates = [
      ...within(finishGroup).queryAllByRole('button'),
      ...within(finishGroup).queryAllByRole('radio'),
    ].filter((el) => !isInsideDialog(el));

    const match = candidates.find((el) => {
      const label = getAccessibleLabel(el);
      if (finish === 'matte') {
        return /\bmatte\b/i.test(label) && !/matte\s*black/i.test(label);
      }
      if (finish === 'silk') {
        return /\bsilk\b/i.test(label);
      }
      return /\bglossy\b/i.test(label);
    });
    if (!match) {
      throw new Error(`Could not find finish option "${finish}"`);
    }
    await user.click(match);
  };

  const getCustomTextInput = async (): Promise<HTMLInputElement> => {
    await selectTab('text');
    const main = getMain();
    const inputs = within(main)
      .queryAllByRole('textbox')
      .filter((el) => {
        if (isInsideDialog(el)) return false;
        const label = getAccessibleLabel(el) + ' ' + (el.getAttribute('placeholder') ?? '');
        return !/nfc|url|link/i.test(label);
      });
    if (inputs.length === 0) {
      throw new Error('Could not find custom text input');
    }
    return inputs[0] as HTMLInputElement;
  };

  const setCustomText = async (value: string): Promise<HTMLInputElement> => {
    const input = await getCustomTextInput();
    await user.clear(input);
    if (value.length > 0) {
      await user.type(input, escapeUserTypeText(value));
    }
    return input;
  };

  const queryNfcUrlInput = async (): Promise<HTMLInputElement | null> => {
    await selectTab('text');
    const main = getMain();
    const findInMain = () =>
      within(main)
        .queryAllByRole('textbox')
        .find((el) => {
          if (isInsideDialog(el)) return false;
          const label = getAccessibleLabel(el) + ' ' + (el.getAttribute('placeholder') ?? '');
          return /nfc|url|link/i.test(label);
        }) as HTMLInputElement | undefined;

    let found = findInMain();
    if (!found && queryTab('extras')) {
      await selectTab('extras');
      found = findInMain();
    }
    return found ?? null;
  };

  const setNfcUrl = async (value: string): Promise<HTMLInputElement> => {
    const input = await queryNfcUrlInput();
    if (!input) {
      throw new Error('Could not find NFC URL input');
    }
    await user.clear(input);
    if (value.length > 0) {
      await user.type(input, escapeUserTypeText(value));
    }
    return input;
  };

  const selectFont = async (font: FontChoice): Promise<void> => {
    await selectTab('text');
    const main = getMain();
    const pattern = new RegExp(font.replace(/\s+/g, '\\s*'), 'i');
    const candidates = [
      ...within(main).queryAllByRole('button'),
      ...within(main).queryAllByRole('radio'),
    ].filter((el) => !isInsideDialog(el) && pattern.test(getAccessibleLabel(el)));
    if (candidates.length === 0) {
      throw new Error(`Could not find font option "${font}"`);
    }
    await user.click(candidates[0]);
  };

  const queryKeycapShapeSection = async (): Promise<HTMLElement | null> => {
    if (!queryTab('extras')) return null;
    await selectTab('extras');
    return findControlGroup(/keycap\s*shape|keycap\s*style/i, /dsa/i);
  };

  const selectKeycapShape = async (shape: KeycapChoice): Promise<void> => {
    await selectTab('extras');
    const section = await queryKeycapShapeSection();
    const group = section ?? getMain();
    const charmSection = section ? null : await queryCharmSection();
    const pattern =
      shape === 'dsa'
        ? /(?:classic\s*)?dsa/i
        : shape === 'cat-ear'
          ? /cat[-\s]*ear/i
          : shape === 'heart'
            ? /heart(?:\s*cap)?/i
            : /(?:low[-\s]*profile\s*)?flat/i;
    const candidates = [
      ...within(group).queryAllByRole('button'),
      ...within(group).queryAllByRole('radio'),
    ].filter((el) => {
      if (isInsideDialog(el)) return false;
      if (charmSection && charmSection.contains(el)) return false;
      const label = getAccessibleLabel(el);
      if (shape === 'heart' && /charm/i.test(label)) return false;
      return pattern.test(label);
    });
    if (candidates.length === 0) {
      throw new Error(`Could not find keycap shape "${shape}"`);
    }
    await user.click(candidates[0]);
  };

  const querySwitchSection = async (): Promise<HTMLElement | null> => {
    if (!queryTab('extras')) return null;
    await selectTab('extras');
    return findControlGroup(/switch/i, /clicky\s*blue/i);
  };

  const selectSwitch = async (sw: SwitchChoice): Promise<void> => {
    await selectTab('extras');
    const group = (await querySwitchSection()) ?? getMain();
    const pattern =
      sw === 'clicky-blue'
        ? /clicky\s*blue/i
        : sw === 'tactile-brown'
          ? /tactile\s*brown/i
          : /linear\s*red/i;
    const candidates = [
      ...within(group).queryAllByRole('button'),
      ...within(group).queryAllByRole('radio'),
    ].filter((el) => !isInsideDialog(el) && pattern.test(getAccessibleLabel(el)));
    if (candidates.length === 0) {
      throw new Error(`Could not find switch option "${sw}"`);
    }
    await user.click(candidates[0]);
  };

  const clickStudioSwitchSoundPreview = async (): Promise<void> => {
    await selectTab('extras');
    const main = getMain();
    const btn = within(main)
      .queryAllByRole('button')
      .find(
        (el) =>
          !isInsideDialog(el) &&
          /hear\s*switch|test\s*sound|preview\s*sound|play\s*sound|sound\s*test/i.test(
            getAccessibleLabel(el)
          )
      );
    if (!btn) {
      throw new Error('Could not find studio switch sound preview button');
    }
    await user.click(btn);
  };

  const queryCharmSection = async (): Promise<HTMLElement | null> => {
    if (!queryTab('extras')) return null;
    await selectTab('extras');
    return findControlGroup(/charm|mini\s*charm/i, /star|none|no\s*charm/i);
  };

  const selectCharm = async (charm: CharmChoice): Promise<void> => {
    await selectTab('extras');
    const section = await queryCharmSection();
    const group = section ?? getMain();
    const keycapSection = section ? null : await queryKeycapShapeSection();
    const pattern =
      charm === 'none'
        ? /\bnone\b|no\s*charm/i
        : charm === 'star'
          ? /\bstar\b/i
          : charm === 'heart'
            ? /\bheart\b/i
            : charm === 'paw'
              ? /(?:cat\s*)?\bpaw\b/i
              : charm === 'bolt'
                ? /(?:lightning\s*)?\bbolt\b/i
                : /\bcrown\b/i;
    const candidates = [
      ...within(group).queryAllByRole('button'),
      ...within(group).queryAllByRole('radio'),
    ].filter((el) => {
      if (isInsideDialog(el)) return false;
      if (keycapSection && keycapSection.contains(el)) return false;
      const label = getAccessibleLabel(el);
      if (charm === 'heart' && /cap/i.test(label)) return false;
      return pattern.test(label);
    });
    if (candidates.length === 0) {
      throw new Error(`Could not find charm option "${charm}"`);
    }
    await user.click(candidates[0]);
  };

  const isToggleActive = (el: HTMLElement): boolean => {
    if (el instanceof HTMLInputElement && el.type === 'checkbox') {
      return el.checked;
    }
    const ariaChecked = el.getAttribute('aria-checked');
    if (ariaChecked !== null) return ariaChecked === 'true';
    const ariaPressed = el.getAttribute('aria-pressed');
    if (ariaPressed !== null) return ariaPressed === 'true';
    return false;
  };

  const queryDeskStandControl = async (): Promise<HTMLElement | null> => {
    if (queryTab('extras')) {
      await selectTab('extras');
    }
    const main = getMain();
    const findControl = () =>
      [
        ...within(main).queryAllByRole('checkbox'),
        ...within(main).queryAllByRole('switch'),
        ...within(main).queryAllByRole('button'),
      ].find((el) => !isInsideDialog(el) && /desk\s*stand/i.test(getAccessibleLabel(el))) ?? null;

    let ctrl = findControl();
    if (!ctrl && queryTab('hardware')) {
      await selectTab('hardware');
      ctrl = findControl();
    }
    return ctrl;
  };

  const setDeskStand = async (enabled: boolean): Promise<void> => {
    const ctrl = await queryDeskStandControl();
    if (!ctrl) {
      throw new Error('Could not find Desk Stand toggle');
    }
    if (isToggleActive(ctrl) !== enabled) {
      await user.click(ctrl);
    }
  };

  const queryIncludeKeyringControl = async (): Promise<HTMLElement | null> => {
    if (queryTab('hardware')) {
      await selectTab('hardware');
    }
    const main = getMain();
    return (
      [
        ...within(main).queryAllByRole('checkbox'),
        ...within(main).queryAllByRole('switch'),
        ...within(main).queryAllByRole('button'),
      ].find(
        (el) =>
          !isInsideDialog(el) && /include\s*keyring|keyring|split\s*ring/i.test(getAccessibleLabel(el))
      ) ?? null
    );
  };

  const setIncludeKeyring = async (enabled: boolean): Promise<void> => {
    const ctrl = await queryIncludeKeyringControl();
    if (!ctrl) {
      throw new Error('Could not find Include Keyring toggle');
    }
    if (isToggleActive(ctrl) !== enabled) {
      await user.click(ctrl);
    }
  };

  const selectHardwareFinish = async (hw: HardwareChoice): Promise<void> => {
    await selectTab('hardware');
    const group = findControlGroup(/hardware|ring\s*finish/i, /silver/i) ?? getMain();
    const candidates = [
      ...within(group).queryAllByRole('button'),
      ...within(group).queryAllByRole('radio'),
    ].filter((el) => !isInsideDialog(el));

    const match = candidates.find((el) => {
      const label = getAccessibleLabel(el);
      if (hw === 'silver') return /\bsilver\b/i.test(label);
      if (hw === 'gold') return /\bgold\b/i.test(label) && !/rose/i.test(label);
      if (hw === 'matte-black') return /matte\s*black/i.test(label);
      return /rose\s*gold/i.test(label);
    });
    if (!match) {
      throw new Error(`Could not find hardware finish "${hw}"`);
    }
    await user.click(match);
  };

  const normalizeToBaseline = async (productId: ProductSlug): Promise<void> => {
    await selectFinish('matte');
    if (productId === 'single-clicker' || productId === 'fidget-bar') {
      await selectKeycapShape('dsa');
      await selectSwitch('clicky-blue');
    }
    if (productId === 'fidget-bar') {
      await selectTab('colors');
      const matchAll = queryMatchAllKeycaps();
      if (matchAll) {
        await user.click(matchAll);
      }
    }
    if (
      productId === 'single-clicker' ||
      productId === 'name-keychain' ||
      productId === 'nfc-badge'
    ) {
      await selectCharm('none');
    }
    const keyringCtrl = await queryIncludeKeyringControl();
    if (keyringCtrl) {
      await setIncludeKeyring(true);
    }
    await selectHardwareFinish('silver');
    if (productId === 'nfc-badge') {
      const standCtrl = await queryDeskStandControl();
      if (standCtrl) {
        await setDeskStand(false);
      }
    }
  };

  const getCanvasElement = (): HTMLCanvasElement => {
    const canvas = getMain().querySelector('canvas');
    if (!canvas) {
      throw new Error('Could not find <canvas> inside studio viewport');
    }
    return canvas;
  };

  const getToolbarPattern = (
    action: 'reset-camera' | 'auto-rotate' | 'test-click' | 'download-png'
  ): RegExp => {
    switch (action) {
      case 'reset-camera':
        return /reset\s*(?:camera|view)/i;
      case 'auto-rotate':
        return /auto[-\s]*rotate/i;
      case 'test-click':
        return /test\s*click/i;
      case 'download-png':
        return /download\s*(?:png|snapshot|image)/i;
    }
  };

  const queryToolbarAction = (
    action: 'reset-camera' | 'auto-rotate' | 'test-click' | 'download-png'
  ): HTMLElement | null => {
    const main = getMain();
    const pattern = getToolbarPattern(action);
    return (
      within(main)
        .queryAllByRole('button')
        .find((el) => !isInsideDialog(el) && pattern.test(getAccessibleLabel(el))) ?? null
    );
  };

  const clickToolbarAction = async (
    action: 'reset-camera' | 'auto-rotate' | 'test-click' | 'download-png'
  ): Promise<void> => {
    const btn = queryToolbarAction(action);
    if (!btn) {
      throw new Error(`Could not find viewport toolbar button "${action}"`);
    }
    await user.click(btn);
  };

  const getPriceSummaryRegion = (): HTMLElement => {
    const main = getMain();
    const addToCartBtn = within(main)
      .queryAllByRole('button')
      .find((b) => !isInsideDialog(b) && /add\s*to\s*cart/i.test(getAccessibleLabel(b)));
    if (!addToCartBtn) {
      throw new Error('Could not find Add to Cart button in PriceSummaryBar');
    }
    let current: HTMLElement | null = addToCartBtn.parentElement;
    while (current && current !== main) {
      if (/\$\s*\d+(?:\.\d{2})?/.test(current.textContent ?? '')) {
        return current;
      }
      current = current.parentElement;
    }
    return main;
  };

  const getUnitPriceText = (): string => {
    const region = getPriceSummaryRegion();
    const totalCandidates = Array.from(region.querySelectorAll<HTMLElement>('*')).filter((el) => {
      const txt = el.textContent?.trim() ?? '';
      return /^(?:total|unit\s*price|estimated\s*total)/i.test(txt) && /\$\s*\d+\.\d{2}/.test(txt);
    });
    if (totalCandidates.length > 0) {
      const target = totalCandidates[totalCandidates.length - 1];
      const m = target.textContent?.match(/\$\s*\d+\.\d{2}/);
      if (m) return m[0];
    }

    const text = region.textContent ?? '';
    const matches = Array.from(text.matchAll(/(?<!\+)\$\s*(\d+\.\d{2})/g));
    if (matches.length > 0) {
      const nums = matches.map((m) => ({ raw: m[0], val: Number(m[1]) }));
      const max = nums.reduce((a, b) => (b.val >= a.val ? b : a));
      return max.raw;
    }
    throw new Error(`Could not locate unit price in PriceSummaryBar: "${text}"`);
  };

  const getUnitPrice = (): number => parseUsd(getUnitPriceText());

  const expectUnitPrice = (expectedDollars: number): void => {
    expect(getUnitPrice()).toBeCloseTo(expectedDollars, 2);
  };

  const clickResetToDefault = async (): Promise<void> => {
    const main = getMain();
    const btn = within(main)
      .queryAllByRole('button')
      .find((b) => !isInsideDialog(b) && /reset(?:\s*to)?\s*default/i.test(getAccessibleLabel(b)));
    if (!btn) {
      throw new Error('Could not find Reset to Default button');
    }
    await user.click(btn);
  };

  const clickAddToCart = async (): Promise<HTMLElement> => {
    const main = getMain();
    const btn = within(main)
      .queryAllByRole('button')
      .find((b) => !isInsideDialog(b) && /add\s*to\s*cart/i.test(getAccessibleLabel(b)));
    if (!btn) {
      throw new Error('Could not find Add to Cart button');
    }
    await user.click(btn);
    return waitFor(() => getCartDrawer());
  };

  const getStudioWhatsAppControl = (): HTMLElement => {
    const main = getMain();
    const controls = [
      ...within(main).queryAllByRole('link'),
      ...within(main).queryAllByRole('button'),
    ].filter((el) => !isInsideDialog(el) && /whatsapp/i.test(getAccessibleLabel(el)));
    if (controls.length === 0) {
      throw new Error('Could not find Studio WhatsApp control');
    }
    return controls[0];
  };

  const getStudioWhatsAppUrl = async (): Promise<string> => {
    const ctrl = getStudioWhatsAppControl();
    if (ctrl instanceof HTMLAnchorElement && ctrl.getAttribute('href')) {
      return ctrl.getAttribute('href')!;
    }
    const callsBefore = windowOpenSpy.mock.calls.length;
    await user.click(ctrl);
    const call = windowOpenSpy.mock.calls[callsBefore];
    return String(call?.[0] ?? '');
  };

  const getCartSubtotal = (): number => {
    const drawer = getCartDrawer();
    const rows = Array.from(drawer.querySelectorAll<HTMLElement>('*')).filter((el) => {
      const t = el.textContent ?? '';
      return /subtotal/i.test(t) && /\$\s*\d+\.\d{2}/.test(t);
    });
    if (rows.length > 0) {
      const target = rows[rows.length - 1];
      return parseUsd(target.textContent ?? '');
    }
    return parseUsd(drawer.textContent ?? '');
  };

  const expectCartSubtotal = (expectedDollars: number): void => {
    expect(getCartSubtotal()).toBeCloseTo(expectedDollars, 2);
  };

  const incrementCartItem = async (index = 0): Promise<void> => {
    const drawer = getCartDrawer();
    const buttons = within(drawer)
      .getAllByRole('button')
      .filter((b) => /^\+$|increase|increment|plus/i.test(getAccessibleLabel(b)));
    if (!buttons[index]) {
      throw new Error(`Could not find increment button at index ${index}`);
    }
    await user.click(buttons[index]);
  };

  const decrementCartItem = async (index = 0): Promise<void> => {
    const drawer = getCartDrawer();
    const buttons = within(drawer)
      .getAllByRole('button')
      .filter((b) => /^[−-]$|decrease|decrement|minus/i.test(getAccessibleLabel(b)));
    if (!buttons[index]) {
      throw new Error(`Could not find decrement button at index ${index}`);
    }
    await user.click(buttons[index]);
  };

  const removeCartItem = async (index = 0): Promise<void> => {
    const drawer = getCartDrawer();
    const buttons = within(drawer)
      .getAllByRole('button')
      .filter((b) => /remove|delete/i.test(getAccessibleLabel(b)));
    if (!buttons[index]) {
      throw new Error(`Could not find remove button at index ${index}`);
    }
    await user.click(buttons[index]);
  };

  const clickClearCart = async (): Promise<void> => {
    const drawer = getCartDrawer();
    const btn = within(drawer).getByRole('button', { name: /clear(?:\s*cart)?/i });
    await user.click(btn);
  };

  const clickCopyOrderSpec = async (): Promise<void> => {
    const drawer = getCartDrawer();
    const btn =
      within(drawer).queryByRole('button', { name: /copy(?:\s*order)?\s*spec/i }) ??
      within(drawer).getByRole('button', { name: /^copied!?$/i });
    await user.click(btn);
  };

  const getCartWhatsAppControl = (): HTMLElement => {
    const drawer = getCartDrawer();
    const ctrl =
      within(drawer).queryByRole('link', { name: /whatsapp/i }) ??
      within(drawer).getByRole('button', { name: /whatsapp/i });
    return ctrl;
  };

  const getCartWhatsAppUrl = async (): Promise<string> => {
    const ctrl = getCartWhatsAppControl();
    if (ctrl instanceof HTMLAnchorElement && ctrl.getAttribute('href')) {
      return ctrl.getAttribute('href')!;
    }
    const callsBefore = windowOpenSpy.mock.calls.length;
    await user.click(ctrl);
    const call = windowOpenSpy.mock.calls[callsBefore];
    return String(call?.[0] ?? '');
  };

  const getCheckoutModal = (): HTMLElement => {
    const dialogs = screen.queryAllByRole('dialog');
    for (let i = dialogs.length - 1; i >= 0; i--) {
      const d = dialogs[i];
      if (isCartHeadingLike(d)) {
        continue;
      }
      const headingText = Array.from(d.querySelectorAll('h1,h2,h3,h4'))
        .map((h) => h.textContent ?? '')
        .join(' ');
      const ariaLabel = d.getAttribute('aria-label') ?? '';
      const hasCheckoutHeading =
        /checkout|complete\s*(?:your\s*)?order|order\s*confirmed/i.test(headingText) ||
        /checkout|complete\s*(?:your\s*)?order|order\s*confirmed/i.test(ariaLabel) ||
        /KK-[A-Z0-9]{4,}/i.test(d.textContent ?? '');
      const checkoutTextboxes = within(d)
        .queryAllByRole('textbox')
        .filter((tb) => !isFallbackOrderSummaryTextbox(tb));
      const checkoutInputs = Array.from(d.querySelectorAll('input, textarea')).filter(
        (el) => !isFallbackOrderSummaryTextbox(el)
      );
      const hasCheckoutInputs = checkoutTextboxes.length > 0 || checkoutInputs.length > 0;
      if (hasCheckoutHeading || hasCheckoutInputs) {
        return d;
      }
    }
    const heading = screen.getByRole('heading', {
      name: /checkout|complete\s*(?:your\s*)?order|order\s*confirmed/i,
    });
    let current: HTMLElement | null = heading.parentElement;
    while (current && current !== document.body) {
      const checkoutTextboxes = within(current)
        .queryAllByRole('textbox')
        .filter((tb) => !isFallbackOrderSummaryTextbox(tb));
      const checkoutInputs = Array.from(current.querySelectorAll('input, textarea')).filter(
        (el) => !isFallbackOrderSummaryTextbox(el)
      );
      if (
        !isCartHeadingLike(current) &&
        (checkoutTextboxes.length > 0 ||
          checkoutInputs.length > 0 ||
          /KK-[A-Z0-9]{4,}/i.test(current.textContent ?? '') ||
          within(current).queryAllByRole('button', {
            name: /place\s*order|confirm\s*order|complete\s*order|submit/i,
          }).length > 0)
      ) {
        return current;
      }
      current = current.parentElement;
    }
    return (heading.closest('section,div') as HTMLElement) ?? document.body;
  };

  const openCheckoutModal = async (): Promise<HTMLElement> => {
    const drawer = getCartDrawer();
    const btn = within(drawer).getByRole('button', {
      name: /checkout|demo\s*checkout|place\s*order/i,
    });
    await user.click(btn);
    return waitFor(() => getCheckoutModal());
  };

  const submitCheckoutForm = async (fields: {
    name: string;
    contact: string;
    notes?: string;
  }): Promise<HTMLElement> => {
    const modal = getCheckoutModal();
    const nameInput = within(modal).getByRole('textbox', { name: /name/i });
    const contactInput = within(modal).getByRole('textbox', {
      name: /email|whatsapp|handle|contact/i,
    });
    await user.clear(nameInput);
    if (fields.name.length > 0) {
      await user.type(nameInput, escapeUserTypeText(fields.name));
    }
    await user.clear(contactInput);
    if (fields.contact.length > 0) {
      await user.type(contactInput, escapeUserTypeText(fields.contact));
    }
    if (fields.notes !== undefined) {
      const notesInput = within(modal).queryByRole('textbox', { name: /note/i });
      if (notesInput) {
        await user.clear(notesInput);
        if (fields.notes.length > 0) {
          await user.type(notesInput, escapeUserTypeText(fields.notes));
        }
      }
    }
    const submitBtn = within(modal).getByRole('button', {
      name: /place\s*(?:demo\s*)?order|confirm\s*order|complete\s*order|submit/i,
    });
    await user.click(submitBtn);
    return getCheckoutModal();
  };

  const openCheckoutAndSubmit = async (fields: {
    name: string;
    contact: string;
    notes?: string;
  }): Promise<HTMLElement> => {
    await openCheckoutModal();
    return submitCheckoutForm(fields);
  };

  const closeCheckoutModal = async (): Promise<void> => {
    const modal = getCheckoutModal();
    const closeButtons = within(modal).getAllByRole('button', { name: /close|cancel|back/i });
    const closeBtn =
      closeButtons.find((btn) => /close/i.test(getAccessibleLabel(btn))) ?? closeButtons[0];
    await user.click(closeBtn);
  };

  const remountAt = (nextRoute: string): void => {
    renderResult.unmount();
    window.history.replaceState(null, '', nextRoute);
    user = userEvent.setup();
    clipboardWriteSpy = attachClipboardSpy();
    windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderResult = render(React.createElement(App));
  };

  const mockClipboardFailure = (errorMessage = 'Clipboard denied'): void => {
    clipboardWriteSpy.mockRejectedValue(new Error(errorMessage));
  };

  return {
    get user() {
      return user;
    },
    remountAt,
    unmount: () => renderResult.unmount(),
    getCurrentPath: () => window.location.pathname + window.location.hash,
    getMain,
    getHeader,
    getFooter,
    clickNavbarLink,
    getNavbarCartBadgeCount,
    openCartDrawer,
    closeCartDrawer,
    clickProductCardCustomize,
    clickMaterialsSwitchTest,
    toggleFaqItem,
    getFaqButtons,
    expectActiveProduct,
    switchProduct,
    selectTab,
    queryTab,
    selectColor,
    getColorButtonsInGroup,
    clickMatchAllKeycaps,
    queryMatchAllKeycaps,
    selectKeycapSlot,
    queryKeycapSlotButtons,
    selectFinish,
    getCustomTextInput,
    setCustomText,
    queryNfcUrlInput,
    setNfcUrl,
    selectFont,
    selectKeycapShape,
    queryKeycapShapeSection,
    selectSwitch,
    querySwitchSection,
    clickStudioSwitchSoundPreview,
    selectCharm,
    queryCharmSection,
    setDeskStand,
    queryDeskStandControl,
    setIncludeKeyring,
    queryIncludeKeyringControl,
    selectHardwareFinish,
    normalizeToBaseline,
    getCanvasElement,
    clickToolbarAction,
    queryToolbarAction,
    getPriceSummaryRegion,
    getUnitPrice,
    getUnitPriceText,
    expectUnitPrice,
    clickResetToDefault,
    clickAddToCart,
    getStudioWhatsAppControl,
    getStudioWhatsAppUrl,
    getCartDrawer,
    queryCartDrawer,
    getCartSubtotal,
    expectCartSubtotal,
    incrementCartItem,
    decrementCartItem,
    removeCartItem,
    clickClearCart,
    clickCopyOrderSpec,
    getCartWhatsAppControl,
    getCartWhatsAppUrl,
    getCheckoutModal,
    openCheckoutModal,
    submitCheckoutForm,
    openCheckoutAndSubmit,
    closeCheckoutModal,
    getClipboardSpy: () => clipboardWriteSpy,
    mockClipboardFailure,
    getWindowOpenSpy: () => windowOpenSpy,
  };
}

export type AppDriver = ReturnType<typeof mountApp>;
