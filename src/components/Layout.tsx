import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Menu,
  MessageCircle,
  Phone,
  Search,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  buildRepairEnquiryMessage,
  buildWhatsAppUrl,
  formatMailtoHref,
  formatTelHref,
  sanitizeSafeUrl,
} from '../shared/domainHelpers';
import { BrandLogo } from './BrandLogo';
import { ResilientImage } from './ResilientImage';
// The assistant window is downloaded only when it is first needed (the launcher button below is always visible).
const loadAssistant = () => import('./TechAssistantModal').then((m) => ({ default: m.TechAssistantModal }));
const TechAssistantModal = lazy(loadAssistant);

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    settings,
    products,
    searchOpen,
    setSearchOpen,
    quickViewProduct,
    setQuickViewProduct,
    assistantOpen,
    setAssistantOpen,
    toasts,
    dismissToast,
    loadError,
    refreshCatalog,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const isAdminRoute = location.pathname.startsWith('/admin');
  const displayPhone = settings.phone || '+91 7378158386';
  const telHref = formatTelHref(displayPhone);
  const displayEmail = settings.email || 'dipalivarjani@gmail.com';
  const mailtoHref = formatMailtoHref(displayEmail);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (quickViewProduct) setQuickViewProduct(null);
      else if (searchOpen) setSearchOpen(false);
      else if (mobileMenuOpen) setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickViewProduct, searchOpen, mobileMenuOpen, setQuickViewProduct, setSearchOpen]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 4);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.compatibleModels.some((m) => m.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [products, searchQuery]);

  const whatsappRepairUrl = useMemo(
    () => buildWhatsAppUrl(settings.whatsappNumber, buildRepairEnquiryMessage()),
    [settings.whatsappNumber]
  );
  const safeInstagramUrl = useMemo(() => sanitizeSafeUrl(settings.instagramUrl), [settings.instagramUrl]);
  const safeFacebookUrl = useMemo(() => sanitizeSafeUrl(settings.facebookUrl), [settings.facebookUrl]);
  const safeYoutubeUrl = useMemo(() => sanitizeSafeUrl(settings.youtubeUrl), [settings.youtubeUrl]);

  if (isAdminRoute) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-[#18181B]">
        {children}
        <ToastStack toasts={toasts} dismissToast={dismissToast} />
      </div>
    );
  }

  const navItems = [
    { to: '/', label: 'Home' },
    { to: '/repair', label: 'Repair Services' },
    { to: '/shop', label: 'Shop Accessories' },
    { to: '/about', label: 'About Us' },
    { to: '/contact', label: 'Contact Us' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#18181B] pb-14 md:pb-0">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-4 focus:py-2 focus:bg-[#18181B] focus:text-white focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Top Announcement Strip (hidden on small mobile to honor <=15% sticky height cap) */}
      <div className="hidden sm:block bg-[#18181B] text-[#FAF9F6] text-xs py-2 px-4 text-center border-b border-[#27272A]">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-3">
          <span>Your Trusted Destination for Mobile Repairs &amp; Accessories.</span>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E4E4E7]">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 xl:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 xl:gap-4">
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2.5 -ml-2.5 text-[#18181B] hover:text-[#C2410C]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link to="/" aria-label="Dipali Telecom Home" className="shrink-0">
              <BrandLogo variant="light" animateOnLoad />
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-3 xl:gap-6">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `dt-nav-link text-[13px] xl:text-sm font-medium whitespace-nowrap shrink-0 py-1 transition-colors ${
                    isActive
                      ? 'text-[#18181B]'
                      : 'text-[#71717A] hover:text-[#18181B]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Header Search & Primary CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 xl:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search accessories"
              className="w-10 h-10 flex items-center justify-center text-[#18181B] hover:text-[#C2410C] transition-colors"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            <a
              href={telHref}
              className="dt-btn-lift hidden sm:inline-flex items-center gap-1.5 px-3 xl:px-4 py-2 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs xl:text-sm font-medium whitespace-nowrap shrink-0"
            >
              <Phone className="w-4 h-4" />
              Call Now
            </a>
          </div>
        </div>

        {/* Mobile Hamburger Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="dt-mobile-drawer lg:hidden bg-white border-t border-[#E4E4E7] px-4 py-4 space-y-1"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-[#FFEDD5] text-[#18181B]'
                      : 'text-[#18181B] hover:bg-[#FAF9F6]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 border-t border-[#E4E4E7] grid grid-cols-2 gap-2">
              <a
                href={telHref}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 text-center text-sm font-medium border border-[#E4E4E7] text-[#18181B]"
              >
                Call Now
              </a>
              <Link
                to="/contact"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 text-center text-sm font-medium bg-[#C2410C] text-white"
              >
                Contact Us
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {loadError && (
          <div
            role="status"
            className="bg-[#FFEDD5] border-b border-[#EA580C]/40 px-4 py-2 text-xs text-[#18181B]"
          >
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-[#C2410C] shrink-0" />
                {loadError}
              </span>
              <button
                type="button"
                onClick={() => refreshCatalog()}
                className="px-2.5 py-1 bg-[#18181B] text-white font-semibold shrink-0"
              >
                Retry
              </button>
            </div>
          </div>
        )}
        {children}
      </main>

      {/* Graphite Black Footer */}
      <footer className="bg-[#18181B] text-[#FAF9F6] border-t border-[#27272A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            <div>
              <BrandLogo variant="dark" className="mb-3" />
              <p className="text-sm font-medium text-[#FFEDD5] mb-3">{settings.tagline}</p>
              <p className="text-sm text-[#A1A1AA] leading-relaxed mb-4">
                Mobile repairing, smartphone accessories, and dependable device diagnostics built for
                everyday smartphone users.
              </p>
              <p className="text-xs text-[#A1A1AA]">{settings.secondaryTagline}</p>
            </div>

            <div>
              <h2 className="font-display text-sm font-bold text-white mb-4">Quick Links</h2>
              <ul className="space-y-2.5 text-sm text-[#A1A1AA]">
                <li><Link to="/repair" className="dt-footer-link hover:text-[#EA580C]">Repair Services</Link></li>
                <li><Link to="/shop" className="dt-footer-link hover:text-[#EA580C]">Shop Accessories</Link></li>
                <li><Link to="/about" className="dt-footer-link hover:text-[#EA580C]">About Us</Link></li>
                <li><Link to="/contact" className="dt-footer-link hover:text-[#EA580C]">Contact Us</Link></li>
              </ul>
            </div>

            <div>
              <h2 className="font-display text-sm font-bold text-white mb-4">Repair &amp; Shop</h2>
              <ul className="space-y-2.5 text-sm text-[#A1A1AA]">
                <li><Link to="/repair#screen-replacement" className="dt-footer-link hover:text-[#EA580C]">Screen Replacement</Link></li>
                <li><Link to="/repair#battery-replacement" className="dt-footer-link hover:text-[#EA580C]">Battery Replacement</Link></li>
                <li><Link to="/repair#charging-port-repair" className="dt-footer-link hover:text-[#EA580C]">Charging Port Repair</Link></li>
                <li><Link to="/repair#motherboard-repair" className="dt-footer-link hover:text-[#EA580C]">Motherboard Repair</Link></li>
                <li><Link to="/shop?category=Chargers" className="dt-footer-link hover:text-[#EA580C]">Chargers &amp; Cables</Link></li>
                <li><Link to="/shop?category=Mobile%20Back%20Covers" className="dt-footer-link hover:text-[#EA580C]">Covers &amp; Tempered Glass</Link></li>
              </ul>
            </div>

            <div>
              <h2 className="font-display text-sm font-bold text-white mb-4">Store Details &amp; Hours</h2>
              <div className="space-y-2.5 text-sm text-[#A1A1AA]">
                <p>
                  {settings.address
                    ? settings.address
                    : 'Shop address: Configurable in Store Settings.'}
                </p>
                <p>
                  Phone:{' '}
                  <a href={telHref} className="text-white hover:text-[#EA580C]">
                    {displayPhone}
                  </a>
                </p>
                <p>
                  Email:{' '}
                  <a href={mailtoHref} className="text-white hover:text-[#EA580C]">
                    {displayEmail}
                  </a>
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  Hours: Monday to Sunday, 10:30 AM – 9:30 PM IST
                </p>
                <div className="pt-2 flex flex-wrap gap-3 text-xs">
                  {safeInstagramUrl && (
                    <a href={safeInstagramUrl} target="_blank" rel="noreferrer" className="hover:text-[#EA580C]">
                      Instagram
                    </a>
                  )}
                  {safeFacebookUrl && (
                    <a href={safeFacebookUrl} target="_blank" rel="noreferrer" className="hover:text-[#EA580C]">
                      Facebook
                    </a>
                  )}
                  {safeYoutubeUrl && (
                    <a href={safeYoutubeUrl} target="_blank" rel="noreferrer" className="hover:text-[#EA580C]">
                      YouTube
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-[#27272A] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A1A1AA]">
            <p>© {new Date().getFullYear()} {settings.businessName}. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-5">
              <Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-white">Terms &amp; Conditions</Link>
              <Link to="/warranty-policy" className="hover:text-white">Repair Warranty Policy</Link>
              <Link to="/return-policy" className="hover:text-white">Return &amp; Refund Policy</Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white border-t border-[#E4E4E7] grid grid-cols-5"
      >
        {[
          { to: '/', label: 'Home' },
          { to: '/repair', label: 'Repair' },
          { to: '/shop', label: 'Shop' },
          { to: '/about', label: 'About' },
          { to: '/contact', label: 'Contact' },
        ].map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex items-center justify-center text-xs font-medium ${
                isActive ? 'text-[#C2410C] font-semibold' : 'text-[#71717A]'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Floating Dipali Tech Assistant & Conditional WhatsApp Button */}
      <div className="fixed bottom-[72px] md:bottom-6 right-4 z-40 flex flex-col items-end gap-2.5 no-print">
        {whatsappRepairUrl && (
          <a
            href={whatsappRepairUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Chat with Dipali Telecom on WhatsApp"
            className="h-11 px-4 bg-[#25D366] text-[#18181B] font-medium text-sm shadow-md flex items-center gap-2 hover:brightness-95 transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span className="hidden sm:inline">WhatsApp</span>
          </a>
        )}
        <button
          type="button"
          onClick={() => setAssistantOpen(true)}
          onPointerEnter={() => void loadAssistant()}
          onFocus={() => void loadAssistant()}
          onTouchStart={() => void loadAssistant()}
          aria-label="Open Dipali Tech Assistant"
          className="h-11 px-4 bg-[#18181B] text-white border border-[#27272A] shadow-md text-sm font-medium flex items-center gap-2 hover:bg-[#C2410C] transition-colors"
        >
          <Bot className="w-4 h-4 text-[#EA580C]" />
          <span>Tech Assistant</span>
        </button>
      </div>

      {/* Product Search Overlay */}
      {searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search Dipali Telecom accessories"
          className="fixed inset-0 z-50 bg-[#18181B]/60 flex items-start justify-center pt-16 px-4"
        >
          <div className="w-full max-w-2xl bg-white border border-[#E4E4E7] shadow-xl">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[#E4E4E7]">
              <Search className="w-5 h-5 text-[#71717A]" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    e.preventDefault();
                    setSearchOpen(false);
                    navigate(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
                  }
                }}
                placeholder="Search covers, GaN chargers, earbuds, or phone model (e.g. iPhone 15)..."
                aria-label="Search accessories"
                className="flex-1 text-sm text-[#18181B] placeholder:text-[#71717A] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-1.5 text-[#71717A] hover:text-[#18181B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-[#E4E4E7]">
              {searchResults.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#71717A]">
                  No matching accessories found for "{searchQuery}".
                </div>
              ) : (
                searchResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/product/${item.id}`);
                    }}
                    className="w-full px-4 py-3 flex items-center gap-4 text-left hover:bg-[#FAF9F6]"
                  >
                    <ResilientImage
                      src={item.images[0]}
                      alt={item.name}
                      sizes="56px"
                      className="w-14 h-12 object-cover shrink-0 border border-[#E4E4E7]"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#18181B] truncate">{item.name}</p>
                      <p className="text-xs text-[#71717A] truncate">
                        {item.brand} · {item.category}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#C2410C] inline-flex items-center gap-1 shrink-0">
                      View Details <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ))
              )}
            </div>
            <div className="px-4 py-3 bg-[#FAF9F6] border-t border-[#E4E4E7] flex justify-between items-center text-xs">
              <span className="text-[#71717A]">Press Esc or close to continue browsing</span>
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  navigate(`/shop${searchQuery ? `?q=${encodeURIComponent(searchQuery)}` : ''}`);
                }}
                className="font-medium text-[#C2410C] hover:underline inline-flex items-center gap-1"
              >
                View all in Shop <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick View Modal */}
      {quickViewProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Quick view ${quickViewProduct.name}`}
          className="fixed inset-0 z-50 bg-[#18181B]/60 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E4E4E7] max-w-2xl w-full grid grid-cols-1 md:grid-cols-2 overflow-hidden">
            <div className="bg-[#F4F3EF]">
              <ResilientImage
                src={quickViewProduct.images[0]}
                alt={quickViewProduct.name}
                sizes="(min-width: 768px) 336px, calc(100vw - 32px)"
                className="w-full h-full object-cover min-h-[240px]"
              />
            </div>
            <div className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-xs text-[#71717A]">
                    {quickViewProduct.brand} · {quickViewProduct.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuickViewProduct(null)}
                    aria-label="Close quick view"
                    className="p-1 text-[#71717A] hover:text-[#18181B]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <h3 className="font-display text-xl font-bold text-[#18181B] mb-3">
                  {quickViewProduct.name}
                </h3>
                <p className="text-sm text-[#71717A] mb-4">{quickViewProduct.description}</p>
                <p className="text-xs text-[#18181B] mb-4">
                  <span className="font-semibold">Compatible:</span>{' '}
                  {quickViewProduct.compatibleModels.join(', ')}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const name = quickViewProduct.name;
                    setQuickViewProduct(null);
                    navigate(
                      `/contact?category=${encodeURIComponent('Product Enquiry')}&item=${encodeURIComponent(name)}`
                    );
                  }}
                  className="w-full py-2.5 bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-medium"
                >
                  Enquire Now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = quickViewProduct.id;
                    setQuickViewProduct(null);
                    navigate(`/product/${id}`);
                  }}
                  className="w-full py-2.5 border border-[#E4E4E7] text-sm font-medium text-[#18181B] hover:border-[#18181B]"
                >
                  Full Product Details
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {assistantOpen && (
        <Suspense fallback={null}>
          <TechAssistantModal onClose={() => setAssistantOpen(false)} />
        </Suspense>
      )}

      <ToastStack toasts={toasts} dismissToast={dismissToast} />
    </div>
  );
}

function ToastStack({
  toasts,
  dismissToast,
}: {
  toasts: { id: string; title: string; tone: 'success' | 'error' | 'info' }[];
  dismissToast: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="fixed top-16 sm:top-28 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto px-4 py-3 border shadow-md flex items-center justify-between gap-3 text-sm bg-white ${
            t.tone === 'error'
              ? 'border-[#DC2626] text-[#DC2626]'
              : t.tone === 'success'
              ? 'border-[#15803D] text-[#18181B]'
              : 'border-[#18181B] text-[#18181B]'
          }`}
        >
          <span>{t.title}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="text-[#71717A] hover:text-[#18181B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
