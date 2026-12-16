import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, ShoppingBag, X } from 'lucide-react';

import { useCart } from '../../context/CartContext';

interface NavItem {
  label: string;
  to: string;
  sectionId: string | null;
}

const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Shop', to: '/#shop', sectionId: 'shop' },
  { label: '3D Studio', to: '/custom', sectionId: null },
  { label: 'Materials', to: '/#materials', sectionId: 'materials' },
  { label: 'FAQ', to: '/#faq', sectionId: 'faq' },
];

function scrollToSection(sectionId: string): boolean {
  const target = document.getElementById(sectionId);
  if (!target) return false;
  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return true;
}

export function Navbar() {
  const { totalQuantity, isDrawerOpen, openDrawer } = useCart();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setIsMobileMenuOpen(false);

    if (location.pathname !== '/' || !location.hash) {
      return;
    }

    const targetId = location.hash.slice(1);
    if (!targetId) return;

    if (scrollToSection(targetId)) {
      return;
    }

    const rafId = window.requestAnimationFrame(() => {
      scrollToSection(targetId);
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [location.pathname, location.hash, location.key]);

  useEffect(() => {
    if (!isMobileMenuOpen || isDrawerOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsMobileMenuOpen(false);
        mobileMenuButtonRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMenuOpen, isDrawerOpen]);

  const isNavItemActive = (item: NavItem): boolean => {
    if (item.sectionId === null) {
      return location.pathname === '/custom' || location.pathname.startsWith('/custom/');
    }
    return location.pathname === '/' && location.hash === `#${item.sectionId}`;
  };

  const handleNavClick = (item: NavItem) => {
    setIsMobileMenuOpen(false);
    if (item.sectionId && location.pathname === '/') {
      scrollToSection(item.sectionId);
    }
  };

  const handleBrandClick = () => {
    setIsMobileMenuOpen(false);
    if (location.pathname === '/') {
      window.scrollTo?.({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <header
      className="sticky top-0 z-40 border-b-2 border-[#1E293B] bg-[#FFFDF7]/95 backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          aria-label="KlagKlig Studio Home"
          onClick={handleBrandClick}
          className="group inline-flex items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3A86FF]"
        >
          <span
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#1E293B] bg-[#9CE5C9] shadow-[0_2px_0_#1E293B] transition-transform duration-150 group-hover:-translate-y-0.5"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none">
              <rect
                x="4"
                y="4"
                width="16"
                height="16"
                rx="4"
                fill="#FFE66D"
                stroke="#1E293B"
                strokeWidth="2"
              />
              <circle
                cx="12"
                cy="12"
                r="3.2"
                fill="#FF8FAB"
                stroke="#1E293B"
                strokeWidth="1.6"
              />
            </svg>
          </span>
          <span className="flex items-center gap-2">
            <span className="font-jua text-xl tracking-wide text-[#1E293B] sm:text-2xl">
              KLAGKLIG
            </span>
            <span className="rounded-full border border-[#1E293B] bg-[#FFE66D] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#1E293B] uppercase">
              Studio
            </span>
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1.5 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item);
            return (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => handleNavClick(item)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors ${
                  active
                    ? 'border-2 border-[#1E293B] bg-[#FFE66D] text-[#1E293B] shadow-[0_2px_0_#1E293B]'
                    : 'border-2 border-transparent text-[#1E293B] hover:border-[#1E293B] hover:bg-[#FFF8E7]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openDrawer}
            aria-label={`Open cart, ${totalQuantity} ${totalQuantity === 1 ? 'item' : 'items'}`}
            className="tactile-btn inline-flex items-center gap-2 rounded-full bg-[#FFE66D] px-3.5 py-2 text-sm font-bold text-[#1E293B]"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Cart</span>
            <span
              data-testid="cart-badge"
              className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-[#1E293B] px-1.5 text-xs font-extrabold text-[#1E293B] ${
                totalQuantity > 0 ? 'bg-[#FF8FAB]' : 'bg-white'
              }`}
            >
              {totalQuantity}
            </span>
          </button>

          <button
            ref={mobileMenuButtonRef}
            type="button"
            className="tactile-btn inline-flex items-center justify-center rounded-xl bg-white p-2 text-[#1E293B] md:hidden"
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-nav"
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          >
            {isMobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {isMobileMenuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Mobile navigation"
          className="border-t-2 border-[#1E293B] bg-[#FFF8E7] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-2">
            {NAV_ITEMS.map((item) => {
              const active = isNavItemActive(item);
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => handleNavClick(item)}
                  className={`rounded-xl border-2 px-4 py-2.5 text-sm font-bold ${
                    active
                      ? 'border-[#1E293B] bg-[#FFE66D] text-[#1E293B] shadow-[0_2px_0_#1E293B]'
                      : 'border-transparent bg-white text-[#1E293B] hover:border-[#1E293B]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
