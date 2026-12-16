import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { ArrowLeft, Sparkles } from 'lucide-react';

import { Layout } from './components/layout/Layout';
import { CartProvider } from './context/CartContext';
import { CustomizerPage } from './pages/CustomizerPage';
import { HomePage } from './pages/HomePage';

function NotFoundFallback() {
  return (
    <section className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <div className="tactile-card studio-grid-bg p-8 text-center">
        <span className="tactile-pill inline-block bg-[#FF8FAB] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#1E293B]">
          404 · Page Not Found
        </span>
        <h1 className="mt-4 font-heading text-3xl font-bold text-[#1E293B]">
          That print bed is empty
        </h1>
        <p className="mt-2 text-sm text-slate-600 sm:text-base">
          We couldn&apos;t find the page you were looking for. Head back to the storefront or jump
          straight into the 3D Studio.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="tactile-btn inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#1E293B] hover:bg-[#FFF8E7]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
          <Link
            to="/custom"
            className="tactile-btn inline-flex items-center gap-2 rounded-full bg-[#FFE66D] px-5 py-2.5 text-sm font-bold text-[#1E293B]"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Open 3D Studio</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <CartProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/custom" element={<CustomizerPage />} />
            <Route path="/custom/:slug" element={<CustomizerPage />} />
            <Route path="*" element={<NotFoundFallback />} />
          </Route>
        </Routes>
      </CartProvider>
    </BrowserRouter>
  );
}

export default App;
