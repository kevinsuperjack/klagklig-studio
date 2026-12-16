import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';

const STUDIO_WHATSAPP_URL = `https://api.whatsapp.com/send?text=${encodeURIComponent(
  'Hi KlagKlig Studio! I have a question about a custom 3D-printed order.',
)}`;

export function Footer() {
  return (
    <footer className="border-t-2 border-[#1E293B] bg-[#FFF8E7] text-[#1E293B]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-jua text-2xl tracking-wide text-[#1E293B]">KLAGKLIG</span>
              <span className="rounded-full border border-[#1E293B] bg-[#FFE66D] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#1E293B] uppercase">
                Studio
              </span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-700">
              Custom 3D-printed mechanical switch clickers, 4-key fidget bars, raised-text name
              keychains, and creator NFC tap badges crafted to order in vibrant PLA &amp; PETG.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-sm font-bold tracking-wider text-[#1E293B] uppercase">
              Explore Studio
            </h2>
            <nav aria-label="Footer navigation" className="mt-3 flex flex-col gap-2 text-sm">
              <Link
                to="/#shop"
                className="w-fit font-semibold text-slate-700 underline-offset-4 hover:text-[#1E293B] hover:underline"
              >
                Shop
              </Link>
              <Link
                to="/custom"
                className="w-fit font-semibold text-slate-700 underline-offset-4 hover:text-[#1E293B] hover:underline"
              >
                3D Studio
              </Link>
              <Link
                to="/#materials"
                className="w-fit font-semibold text-slate-700 underline-offset-4 hover:text-[#1E293B] hover:underline"
              >
                Materials
              </Link>
              <Link
                to="/#faq"
                className="w-fit font-semibold text-slate-700 underline-offset-4 hover:text-[#1E293B] hover:underline"
              >
                FAQ
              </Link>
            </nav>
          </div>

          <div>
            <h2 className="font-heading text-sm font-bold tracking-wider text-[#1E293B] uppercase">
              Custom &amp; Bulk Inquiries
            </h2>
            <p className="mt-3 text-sm text-slate-700">
              Need event keychains, team NFC badges, or custom color matching? Message the studio
              directly.
            </p>
            <a
              href={STUDIO_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="tactile-btn mt-4 inline-flex items-center gap-2 rounded-full bg-[#9CE5C9] px-4 py-2 text-sm font-bold text-[#1E293B]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Chat on WhatsApp</span>
            </a>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t-2 border-[#1E293B]/15 pt-6 text-xs text-slate-600 sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} KlagKlig Studio. All rights reserved.</p>
          <p className="font-medium">
            Demo storefront &amp; 3D customizer — orders are exported via spec copy or WhatsApp
            chat; no real payments are processed.
          </p>
        </div>
      </div>
    </footer>
  );
}
