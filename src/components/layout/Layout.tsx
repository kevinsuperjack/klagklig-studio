import type { ReactNode } from 'react';
import { Outlet } from 'react-router-dom';

import { CartDrawer } from '../cart/CartDrawer';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

export interface LayoutProps {
  children?: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FFFDF7] text-[#1E293B]">
      <Navbar />
      <main className="flex-1">{children ?? <Outlet />}</main>
      <Footer />
      <CartDrawer />
    </div>
  );
}
