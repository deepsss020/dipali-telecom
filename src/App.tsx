import React, { Component, Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { DEFAULT_ROUTE_META, ROUTE_META } from './shared/seoMeta';

// The home page is bundled with the app shell (it is the landing page). Every other page is downloaded on demand.
const loaders = {
  repair: () => import('./pages/RepairServicesPage').then((m) => ({ default: m.RepairServicesPage })),
  shop: () => import('./pages/ShopPage').then((m) => ({ default: m.ShopPage })),
  product: () => import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })),
  about: () => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
  contact: () => import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })),
  policy: () => import('./pages/PolicyPage').then((m) => ({ default: m.PolicyPage })),
  admin: () => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })),
};
const RepairServicesPage = lazy(loaders.repair);
const ShopPage = lazy(loaders.shop);
const ProductDetailPage = lazy(loaders.product);
const AboutPage = lazy(loaders.about);
const ContactPage = lazy(loaders.contact);
const PolicyPage = lazy(loaders.policy);
const AdminPage = lazy(loaders.admin);

/** Starts downloading a page the moment a visitor shows intent (hover, keyboard focus or touch on a link), so the click feels instant without costing anything on the first load. */
function useIntentPrefetch() {
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const byPath: Record<string, () => Promise<unknown>> = {
      '/repair': loaders.repair,
      '/shop': loaders.shop,
      '/about': loaders.about,
      '/contact': loaders.contact,
    };
    const seen = new Set<string>();
    const onIntent = (e: Event) => {
      const link = (e.target as Element | null)?.closest?.('a[href^="/"]');
      if (!link) return;
      const path = (link.getAttribute('href') || '').split(/[?#]/)[0];
      const load = path.startsWith('/product/') ? loaders.product : byPath[path];
      if (!load || seen.has(path)) return;
      seen.add(path);
      void load();
    };
    const opts = { passive: true, capture: true } as const;
    document.addEventListener('pointerover', onIntent, opts);
    document.addEventListener('touchstart', onIntent, opts);
    document.addEventListener('focusin', onIntent, opts);
    return () => {
      document.removeEventListener('pointerover', onIntent, opts);
      document.removeEventListener('touchstart', onIntent, opts);
      document.removeEventListener('focusin', onIntent, opts);
    };
  }, []);
}

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] px-4">
          <div className="max-w-md bg-white border border-[#E4E4E7] p-8 text-center">
            <h1 className="font-display text-xl font-bold text-[#18181B] mb-2">
              Something went wrong
            </h1>
            <p className="text-sm text-[#71717A] mb-5">
              Please reload the page or return to the Dipali Telecom homepage.
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-5 py-2.5 bg-[#C2410C] text-white text-sm font-semibold"
            >
              Reload Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function NotFoundPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
      <p className="font-mono text-xs font-semibold text-[#C2410C] mb-2">404 · PAGE NOT FOUND</p>
      <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#18181B] mb-3">
        We could not find that page
      </h1>
      <p className="text-sm text-[#71717A] mb-7">
        The link may be outdated or mistyped. Explore smartphone repairs, accessories, or reach
        Dipali Telecom directly below.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link to="/" className="px-5 py-2.5 bg-[#18181B] text-white text-sm font-semibold">
          Back to Home
        </Link>
        <Link to="/contact" className="px-5 py-2.5 bg-[#C2410C] text-white text-sm font-semibold">
          Contact Us
        </Link>
        <Link
          to="/shop"
          className="px-5 py-2.5 border border-[#E4E4E7] bg-white text-[#18181B] text-sm font-semibold"
        >
          Shop Accessories
        </Link>
      </div>
    </div>
  );
}


function RouteMetaSync() {
  const { pathname } = useLocation();
  useIntentPrefetch();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const meta = ROUTE_META[pathname] || DEFAULT_ROUTE_META;
    document.title = meta.title;

    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', meta.description);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', meta.title);

    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', meta.description);

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', `${window.location.origin}${pathname}`);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <AppErrorBoundary>
      <StoreProvider>
        <BrowserRouter>
          <RouteMetaSync />
          <Layout>
            <Suspense
              fallback={
                <div className="max-w-7xl mx-auto px-4 py-16 text-sm text-[#71717A]">
                  Loading…
                </div>
              }
            >
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/repair" element={<RepairServicesPage />} />
                <Route path="/shop" element={<ShopPage />} />
                <Route path="/product/:id" element={<ProductDetailPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/privacy-policy" element={<PolicyPage policyKey="privacy" />} />
                <Route path="/terms" element={<PolicyPage policyKey="terms" />} />
                <Route path="/warranty-policy" element={<PolicyPage policyKey="warranty" />} />
                <Route path="/return-policy" element={<PolicyPage policyKey="returns" />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </Layout>
        </BrowserRouter>
      </StoreProvider>
    </AppErrorBoundary>
  );
}
