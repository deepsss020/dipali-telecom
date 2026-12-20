import React, { createContext, useCallback, useContext, useEffect, useState, useMemo } from 'react';
import {
  DEFAULT_BUSINESS_SETTINGS,
  DEMO_PRODUCTS,
  REPAIR_SERVICES,
} from '../shared/catalogData';
import type {
  BusinessSettings,
  CustomerReview,
  Product,
  RepairServiceItem,
} from '../shared/types';

export interface PublicIntegrations {
  aiAssistantLive: boolean;
  whatsappConfigured: boolean;
  adminAuthConfigured: boolean;
  emailEnquiryConfigured?: boolean;
}

export interface ToastMessage {
  id: string;
  title: string;
  tone: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  loading: boolean;
  loadError: string | null;
  demonstrationMode: boolean;
  integrations: PublicIntegrations;
  settings: BusinessSettings;
  services: RepairServiceItem[];
  products: Product[];
  reviews: CustomerReview[];
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  refreshCatalog: () => Promise<void>;
  notify: (title: string, tone?: ToastMessage['tone']) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [demonstrationMode, setDemonstrationMode] = useState(false);
  const [integrations, setIntegrations] = useState<PublicIntegrations>({
    aiAssistantLive: false,
    whatsappConfigured: false,
    adminAuthConfigured: false,
    emailEnquiryConfigured: false,
  });
  const [settings, setSettings] = useState<BusinessSettings>(DEFAULT_BUSINESS_SETTINGS);
  const [services, setServices] = useState<RepairServiceItem[]>(REPAIR_SERVICES);
  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);

  const [searchOpen, setSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, tone: ToastMessage['tone'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, tone }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4000);
    },
    [dismissToast]
  );

  const refreshCatalog = useCallback(async () => {
    try {
      const [cfgRes, catRes] = await Promise.all([
        fetch('/api/config/public'),
        fetch('/api/catalog'),
      ]);
      if (!cfgRes.ok || !catRes.ok) {
        setLoadError('Live store service returned an error. Showing cached catalogue.');
      } else {
        setLoadError(null);
      }
      if (cfgRes.ok) {
        const cfg = await cfgRes.json();
        setDemonstrationMode(Boolean(cfg.demonstrationMode));
        if (cfg.integrations) setIntegrations(cfg.integrations);
        if (cfg.settings) setSettings(cfg.settings);
      }
      if (catRes.ok) {
        const cat = await catRes.json();
        if (Array.isArray(cat.services)) setServices(cat.services);
        if (Array.isArray(cat.products)) setProducts(cat.products);
        if (Array.isArray(cat.reviews)) setReviews(cat.reviews);
        if (cat.settings) setSettings(cat.settings);
      }
    } catch (err) {
      console.error('Failed to load catalog:', err);
      setLoadError('Unable to reach store server. Showing cached catalogue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  // Memoised so a toast or a search keystroke does not re-render every page that reads the store.
  const value = useMemo<StoreContextValue>(
    () => ({
      loading,
      loadError,
      demonstrationMode,
      integrations,
      settings,
      services,
      products,
      reviews,
      searchOpen,
      setSearchOpen,
      quickViewProduct,
      setQuickViewProduct,
      assistantOpen,
      setAssistantOpen,
      refreshCatalog,
      notify,
      toasts,
      dismissToast,
    }),
    [
      loading,
      loadError,
      demonstrationMode,
      integrations,
      settings,
      services,
      products,
      reviews,
      searchOpen,
      setSearchOpen,
      quickViewProduct,
      setQuickViewProduct,
      assistantOpen,
      setAssistantOpen,
      refreshCatalog,
      notify,
      toasts,
      dismissToast,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
