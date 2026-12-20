import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  ArrowLeft,
  BarChart3,
  Check,
  Lock,
  LogOut,
  Package,
  Plus,
  Settings,
  Users,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ACCESSORY_CATEGORIES } from '../shared/catalogData';
import { formatINR } from '../shared/domainHelpers';
import type {
  AuditLogEntry,
  BusinessSettings,
  ContactEnquiry,
  CustomerReview,
  InventoryTransaction,
  Product,
} from '../shared/types';
import { BrandLogo } from '../components/BrandLogo';

type AdminTab = 'overview' | 'products' | 'customers' | 'settings';

interface DashboardSummary {
  metrics: {
    totalProducts: number;
    lowStockCount: number;
    enquiriesCount: number;
    newEnquiriesCount: number;
    emailsToResend: number;
    pendingReviewsCount: number;
  };
  lowStockProducts: Product[];
  charts: {
    inventoryStatus: { status: string; count: number }[];
  };
}

export function AdminPage() {
  const { settings: publicSettings, refreshCatalog, notify } = useStore();

  const [sessionChecked, setSessionChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminAuthConfigured, setAdminAuthConfigured] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventoryTx, setInventoryTx] = useState<InventoryTransaction[]>([]);
  const [enquiries, setEnquiries] = useState<ContactEnquiry[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [settingsDraft, setSettingsDraft] = useState<BusinessSettings>(publicSettings);

  const [productFormOpen, setProductFormOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [productForm, setProductForm] = useState({
    name: '',
    brand: '',
    category: ACCESSORY_CATEGORIES[0],
    compatibleModels: 'Universal',
    price: 999,
    originalPrice: '',
    stock: 10,
    lowStockThreshold: 5,
    image: '/src/assets/images/product_cases_glass_1797425631756.jpg',
    description: '',
    variants: 'Standard',
    featured: false,
  });

  const loadAdminData = useCallback(async () => {
    try {
      const [dashRes, prodRes, enqRes] = await Promise.all([
        fetch('/api/admin/dashboard'),
        fetch('/api/admin/products'),
        fetch('/api/admin/enquiries'),
      ]);
      if (dashRes.ok) setDashboard(await dashRes.json());
      if (prodRes.ok) {
        const d = await prodRes.json();
        setProducts(d.products || []);
        setInventoryTx(d.transactions || []);
      }
      if (enqRes.ok) {
        const d = await enqRes.json();
        setEnquiries(d.enquiries || []);
        setReviews(d.reviews || []);
        setAuditLogs(d.auditLogs || []);
      }
    } catch (err) {
      console.error('Error loading admin data:', err);
    }
  }, []);

  const adminFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (init.method && init.method !== 'GET') {
        headers.set('X-Requested-With', 'DipaliAdmin');
      }
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, { ...init, headers });
      if (res.status === 401) {
        setAuthenticated(false);
        notify('Admin session expired. Please sign in again.', 'error');
      }
      return res;
    },
    [notify]
  );

  useEffect(() => {
    setSettingsDraft(publicSettings);
  }, [publicSettings]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/admin/session');
        if (res.ok) {
          const data = await res.json();
          setAuthenticated(Boolean(data.authenticated));
          setAdminAuthConfigured(Boolean(data.adminAuthConfigured));
          setNeedsSetup(Boolean(data.needsSetup));
          if (data.authenticated) {
            await loadAdminData();
          }
        }
      } finally {
        setSessionChecked(true);
      }
    })();
  }, [loadAdminData]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (passcode.trim().length < 8) {
      setLoginError('Passcode must be at least 8 characters.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setLoginError('Passcodes do not match.');
      return;
    }
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Could not configure administrator passcode.');
      } else {
        setAuthenticated(true);
        setAdminAuthConfigured(true);
        setNeedsSetup(false);
        setPasscode('');
        setConfirmPasscode('');
        await Promise.all([loadAdminData(), refreshCatalog()]);
        notify('Administrator passcode configured and signed in.', 'success');
      }
    } catch {
      setLoginError('Network error configuring admin passcode.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Authentication failed.');
      } else {
        setAuthenticated(true);
        setPasscode('');
        await loadAdminData();
        notify('Signed in to Dipali Telecom Admin.', 'success');
      }
    } catch {
      setLoginError('Network error signing in.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    setAuthenticated(false);
  };

  if (!sessionChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-sm text-[#71717A]">
        Verifying administrator session…
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white border border-[#E4E4E7] p-8">
          <div className="mb-6">
            <BrandLogo variant="light" className="mb-4" />
            <div className="flex items-center gap-2 text-xs font-semibold text-[#C2410C] mb-1">
              <Lock className="w-4 h-4" />
              <span>PROTECTED ADMIN CONSOLE</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[#18181B]">
              {needsSetup && !adminAuthConfigured ? 'First-Run Admin Setup' : 'Administrator Sign In'}
            </h1>
          </div>

          {!adminAuthConfigured && needsSetup ? (
            <form onSubmit={handleClaimAdmin} className="space-y-4">
              <div className="p-3.5 bg-[#FFEDD5] border border-[#EA580C] text-xs text-[#18181B] leading-relaxed">
                No <code className="font-mono font-semibold">ADMIN_PASSCODE</code> environment
                secret is set. Claim a strong administrator passcode (8+ characters) once to lock
                your store console.
              </div>
              {loginError && (
                <div role="alert" className="p-3 bg-[#DC2626]/10 border border-[#DC2626] text-xs text-[#DC2626]">
                  {loginError}
                </div>
              )}
              <div>
                <label htmlFor="claim-passcode" className="block text-xs font-semibold mb-1">
                  Create Administrator Passcode (min 8 chars)
                </label>
                <input
                  id="claim-passcode"
                  type="password"
                  required
                  minLength={8}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Choose a strong passcode"
                  className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm"
                />
              </div>
              <div>
                <label htmlFor="claim-confirm" className="block text-xs font-semibold mb-1">
                  Confirm Passcode
                </label>
                <input
                  id="claim-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-3 bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold"
              >
                {loggingIn ? 'Saving…' : 'Set Passcode & Open Dashboard'}
              </button>
              <Link to="/" className="block text-center text-xs text-[#71717A] hover:text-[#18181B] pt-2">
                ← Back to Customer Website
              </Link>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              {loginError && (
                <div role="alert" className="p-3 bg-[#DC2626]/10 border border-[#DC2626] text-xs text-[#DC2626]">
                  {loginError}
                </div>
              )}
              <div>
                <label htmlFor="admin-passcode" className="block text-xs font-semibold mb-1">
                  Administrator Passcode
                </label>
                <input
                  id="admin-passcode"
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter administrator passcode"
                  className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-3 bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold"
              >
                {loggingIn ? 'Verifying…' : 'Sign In to Dashboard'}
              </button>
              <Link to="/" className="block text-center text-xs text-[#71717A] hover:text-[#18181B] pt-2">
                ← Back to Customer Website
              </Link>
            </form>
          )}
        </div>
      </div>
    );
  }

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const compatibleModels = productForm.compatibleModels
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const variants = productForm.variants
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      name: productForm.name,
      brand: productForm.brand || 'Dipali Select',
      category: productForm.category,
      compatibleModels: compatibleModels.length > 0 ? compatibleModels : ['Universal'],
      price: Number(productForm.price),
      originalPrice: productForm.originalPrice ? Number(productForm.originalPrice) : null,
      stock: Number(productForm.stock),
      lowStockThreshold: Number(productForm.lowStockThreshold),
      images: [productForm.image],
      description: productForm.description,
      variants: variants.length > 0 ? variants : ['Standard'],
      featured: productForm.featured,
      isDemo: false,
    };

    const url = editingProductId
      ? `/api/admin/products/${editingProductId}`
      : '/api/admin/products';
    const method = editingProductId ? 'PATCH' : 'POST';

    const res = await adminFetch(url, {
      method,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      notify(editingProductId ? 'Product updated.' : 'Product added.', 'success');
      setProductFormOpen(false);
      setEditingProductId(null);
      await Promise.all([loadAdminData(), refreshCatalog()]);
    } else {
      notify(data.error || 'Failed to save product.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settingsDraft),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      notify('Store settings saved & published.', 'success');
      await refreshCatalog();
    } else {
      notify(data.error || 'Failed to save settings.', 'error');
    }
  };

  const navTabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview & Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'products', label: 'Products & Inventory', icon: <Package className="w-4 h-4" /> },
    { id: 'customers', label: 'Customers & Reviews', icon: <Users className="w-4 h-4" /> },
    { id: 'settings', label: 'Website Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const PIE_COLORS = ['#15803D', '#D97706', '#DC2626'];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF9F6]">
      {/* Graphite Sidebar */}
      <aside className="lg:w-64 bg-[#18181B] text-white flex flex-col justify-between shrink-0 no-print">
        <div>
          <div className="p-5 border-b border-[#27272A]">
            <BrandLogo variant="dark" />
            <p className="text-[11px] text-[#A1A1AA] mt-2">Store Operations Console</p>
          </div>
          <nav className="p-3 space-y-1">
            {navTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full px-3.5 py-2.5 text-sm font-medium flex items-center gap-2.5 text-left transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#C2410C] text-white'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-[#27272A]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-[#27272A] space-y-2">
          <Link
            to="/"
            className="w-full px-3 py-2 text-xs text-[#A1A1AA] hover:text-white flex items-center gap-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> View Customer Site
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full px-3 py-2 text-xs text-[#FFEDD5] hover:text-white flex items-center gap-2 text-left"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 p-5 sm:p-8 overflow-x-hidden">
        {/* 1. Overview & Analytics */}
        {activeTab === 'overview' && dashboard && (
          <div className="space-y-8">
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[#18181B]">
                Dashboard Overview
              </h1>
              <p className="text-xs text-[#71717A] mt-1">
                Counts are computed directly from saved records — nothing is estimated.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { label: 'Active Products', value: dashboard.metrics.totalProducts },
                { label: 'Low-Stock Items', value: dashboard.metrics.lowStockCount },
                { label: 'Enquiries', value: dashboard.metrics.enquiriesCount },
                { label: 'New Enquiries', value: dashboard.metrics.newEnquiriesCount },
                { label: 'Emails To Resend', value: dashboard.metrics.emailsToResend },
                { label: 'Reviews Awaiting Approval', value: dashboard.metrics.pendingReviewsCount },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white border border-[#E4E4E7] p-4">
                  <p className="text-xs text-[#71717A] mb-1">{kpi.label}</p>
                  <p className="font-display text-2xl font-extrabold text-[#18181B] tabular-nums">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              <div className="bg-white border border-[#E4E4E7] p-5">
                <h2 className="font-display text-sm font-bold mb-4">Inventory Health</h2>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={dashboard.charts.inventoryStatus}
                        dataKey="count"
                        nameKey="status"
                        outerRadius={80}
                        label
                        isAnimationActive={false}
                      >
                        {dashboard.charts.inventoryStatus.map((entry, idx) => (
                          <Cell key={entry.status} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white border border-[#E4E4E7] p-5">
                <h2 className="font-display text-sm font-bold mb-4">Low-Stock Alerts</h2>
                {dashboard.lowStockProducts.length === 0 ? (
                  <p className="text-xs text-[#15803D] py-8 text-center">
                    All active products are above their low-stock thresholds.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E4E4E7] text-xs">
                    {dashboard.lowStockProducts.map((p) => (
                      <li key={p.id} className="py-2.5 flex justify-between">
                        <span className="font-medium text-[#18181B]">{p.name}</span>
                        <span className="font-mono font-bold text-[#DC2626]">
                          {p.stock} left (min {p.lowStockThreshold})
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 3. Products & Inventory */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="font-display text-2xl font-extrabold text-[#18181B]">
                Products &amp; Inventory ({products.filter((p) => !p.archived).length})
              </h1>
              <button
                type="button"
                onClick={() => {
                  setEditingProductId(null);
                  setProductForm({
                    name: '',
                    brand: '',
                    category: ACCESSORY_CATEGORIES[0],
                    compatibleModels: 'Universal',
                    price: 999,
                    originalPrice: '',
                    stock: 10,
                    lowStockThreshold: 5,
                    image: '/src/assets/images/product_cases_glass_1797425631756.jpg',
                    description: '',
                    variants: 'Standard',
                    featured: false,
                  });
                  setProductFormOpen(true);
                }}
                className="px-4 py-2 bg-[#C2410C] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add Product
              </button>
            </div>

            {productFormOpen && (
              <form
                onSubmit={handleSaveProduct}
                className="bg-white border border-[#EA580C] p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm"
              >
                <input
                  type="text"
                  required
                  placeholder="Product Name *"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  className="px-3 py-2 border border-[#E4E4E7]"
                />
                <input
                  type="text"
                  required
                  placeholder="Brand *"
                  value={productForm.brand}
                  onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}
                  className="px-3 py-2 border border-[#E4E4E7]"
                />
                <select
                  value={productForm.category}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      category: e.target.value as Product['category'],
                    })
                  }
                  className="px-3 py-2 border border-[#E4E4E7] bg-white"
                >
                  {ACCESSORY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  placeholder="Selling Price (₹) *"
                  value={productForm.price}
                  onChange={(e) => setProductForm({ ...productForm, price: Number(e.target.value) })}
                  className="px-3 py-2 border border-[#E4E4E7]"
                />
                <input
                  type="number"
                  placeholder="MRP / Original Price (₹)"
                  value={productForm.originalPrice}
                  onChange={(e) => setProductForm({ ...productForm, originalPrice: e.target.value })}
                  className="px-3 py-2 border border-[#E4E4E7]"
                />
                <input
                  type="number"
                  required
                  placeholder="Stock Quantity *"
                  value={productForm.stock}
                  onChange={(e) => setProductForm({ ...productForm, stock: Number(e.target.value) })}
                  className="px-3 py-2 border border-[#E4E4E7]"
                />
                <input
                  type="text"
                  placeholder="Compatible Models (comma-separated)"
                  value={productForm.compatibleModels}
                  onChange={(e) =>
                    setProductForm({ ...productForm, compatibleModels: e.target.value })
                  }
                  className="px-3 py-2 border border-[#E4E4E7] sm:col-span-2"
                />
                <input
                  type="text"
                  placeholder="Variants (comma-separated)"
                  value={productForm.variants}
                  onChange={(e) => setProductForm({ ...productForm, variants: e.target.value })}
                  className="px-3 py-2 border border-[#E4E4E7]"
                />
                <textarea
                  rows={2}
                  placeholder="Description"
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="px-3 py-2 border border-[#E4E4E7] sm:col-span-3"
                />
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={productForm.featured}
                    onChange={(e) => setProductForm({ ...productForm, featured: e.target.checked })}
                  />
                  Featured on Homepage
                </label>
                <div className="sm:col-span-3 flex gap-2">
                  <button type="submit" className="px-5 py-2 bg-[#18181B] text-white text-xs font-semibold">
                    Save Product
                  </button>
                  <button
                    type="button"
                    onClick={() => setProductFormOpen(false)}
                    className="px-4 py-2 border border-[#E4E4E7] text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white border border-[#E4E4E7] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] border-b border-[#E4E4E7] text-[#71717A]">
                  <tr>
                    <th className="p-3">Product</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Price</th>
                    <th className="p-3">Stock</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]">
                  {products
                    .filter((p) => !p.archived)
                    .map((p) => (
                      <tr key={p.id}>
                        <td className="p-3">
                          <div className="font-semibold text-[#18181B]">
                            {p.name} {p.isDemo && <span className="text-[#C2410C]">(Sample)</span>}
                          </div>
                          <div className="text-[#71717A]">{p.brand}</div>
                        </td>
                        <td className="p-3">{p.category}</td>
                        <td className="p-3 tabular-nums font-semibold">{formatINR(p.price)}</td>
                        <td
                          className={`p-3 tabular-nums font-bold ${
                            p.stock <= p.lowStockThreshold ? 'text-[#DC2626]' : 'text-[#15803D]'
                          }`}
                        >
                          {p.stock}
                        </td>
                        <td className="p-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProductId(p.id);
                              setProductForm({
                                name: p.name,
                                brand: p.brand,
                                category: p.category,
                                compatibleModels: p.compatibleModels.join(', '),
                                price: p.price,
                                originalPrice: p.originalPrice ? String(p.originalPrice) : '',
                                stock: p.stock,
                                lowStockThreshold: p.lowStockThreshold,
                                image: p.images[0] || '/src/assets/images/product_cases_glass_1797425631756.jpg',
                                description: p.description,
                                variants: p.variants.join(', '),
                                featured: p.featured,
                              });
                              setProductFormOpen(true);
                            }}
                            className="px-2.5 py-1 border border-[#18181B] font-semibold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await adminFetch(`/api/admin/products/${p.id}`, {
                                method: 'DELETE',
                              });
                              if (res.ok) {
                                notify(`Archived ${p.name}`, 'info');
                                await Promise.all([loadAdminData(), refreshCatalog()]);
                              } else {
                                notify('Could not archive product.', 'error');
                              }
                            }}
                            className="px-2.5 py-1 border border-[#DC2626] text-[#DC2626]"
                          >
                            Archive
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-[#E4E4E7] p-5">
              <h2 className="font-display text-sm font-bold mb-3">
                Recent Inventory Transactions
              </h2>
              <ul className="divide-y divide-[#E4E4E7] text-xs">
                {inventoryTx.slice(0, 10).map((tx) => (
                  <li key={tx.id} className="py-2 flex justify-between">
                    <span>
                      <strong>{tx.productName}</strong> · {tx.reason} ({tx.delta >= 0 ? `+${tx.delta}` : tx.delta})
                    </span>
                    <span className="tabular-nums text-[#71717A]">
                      {tx.previousStock} → {tx.newStock}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* 5. Customers, Enquiries, Reviews & Audit */}
        {activeTab === 'customers' && (
          <div className="space-y-8">
            <h1 className="font-display text-2xl font-extrabold text-[#18181B]">
              Enquiries, Reviews &amp; Audit Log
            </h1>

            <div className="bg-white border border-[#E4E4E7] p-5">
              <h2 className="font-display text-base font-bold mb-3">
                Review Moderation ({reviews.length})
              </h2>
              {reviews.length === 0 ? (
                <p className="text-xs text-[#71717A]">No customer reviews submitted yet.</p>
              ) : (
                <div className="divide-y divide-[#E4E4E7] text-xs">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold">
                          {rev.customerName} · {rev.deviceOrItem} ({rev.rating}/5)
                        </p>
                        <p className="text-[#71717A] mt-0.5">{rev.comment}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await adminFetch(`/api/admin/reviews/${rev.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ approved: !rev.approved }),
                          });
                          if (res.ok) {
                            notify(rev.approved ? 'Review hidden.' : 'Review approved & published.', 'success');
                            await Promise.all([loadAdminData(), refreshCatalog()]);
                          } else {
                            notify('Could not update review status.', 'error');
                          }
                        }}
                        className={`px-3 py-1.5 font-semibold border ${
                          rev.approved
                            ? 'bg-[#15803D] text-white border-[#15803D]'
                            : 'border-[#18181B] text-[#18181B]'
                        }`}
                      >
                        {rev.approved ? 'Published (Click to Hide)' : 'Approve & Publish'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E4E4E7] p-5">
              <h2 className="font-display text-base font-bold mb-3">
                Contact Enquiries ({enquiries.length})
              </h2>
              {enquiries.length === 0 ? (
                <p className="text-xs text-[#71717A]">No enquiries received yet.</p>
              ) : (
                <div className="divide-y divide-[#E4E4E7] text-xs">
                  {enquiries.map((enq) => (
                    <div key={enq.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold">
                          {enq.subject} — {enq.name} ({enq.phone})
                        </p>
                        {(enq.category || enq.brand || enq.model || enq.item) && (
                          <p className="text-[#C2410C] font-medium mt-0.5">
                            {[enq.category, enq.brand, enq.model, enq.item].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        <p className="text-[#71717A] mt-0.5">{enq.message}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[#71717A]">Ref {enq.id}</span>
                          <span
                            className={`px-1.5 py-0.5 font-semibold ${
                              enq.emailStatus === 'sent'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {enq.emailStatus === 'sent'
                              ? 'Email sent to shop'
                              : enq.emailStatus === 'failed'
                                ? 'Email failed'
                                : enq.emailStatus === 'pending'
                                  ? 'Email pending'
                                  : 'Email not tracked'}
                          </span>
                          {enq.emailStatus !== 'sent' && enq.emailStatus && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await adminFetch(`/api/admin/enquiries/${enq.id}/resend-email`, {
                                  method: 'POST',
                                });
                                const body = (await res.json().catch(() => ({}))) as { delivered?: boolean; error?: string };
                                if (res.ok && body.delivered) notify('Email sent to shop inbox.', 'success');
                                else notify(body.error || 'Email still could not be sent. Check the email settings.', 'error');
                                await loadAdminData();
                              }}
                              className="underline font-semibold text-[#18181B] hover:text-[#C2410C]"
                            >
                              Resend email
                            </button>
                          )}
                        </p>
                        {enq.emailError && enq.emailStatus !== 'sent' && (
                          <p className="text-[#71717A] mt-0.5">Last error: {enq.emailError}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await adminFetch(`/api/admin/enquiries/${enq.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              status: enq.status === 'resolved' ? 'in_review' : 'resolved',
                            }),
                          });
                          if (res.ok) {
                            notify('Enquiry status updated.', 'success');
                            await loadAdminData();
                          } else {
                            notify('Could not update enquiry.', 'error');
                          }
                        }}
                        className="px-3 py-1.5 border border-[#E4E4E7] font-semibold inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> {enq.status}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="">

              <div className="bg-white border border-[#E4E4E7] p-5">
                <h2 className="font-display text-base font-bold mb-3">
                  Admin Audit Logs ({auditLogs.length})
                </h2>
                <ul className="divide-y divide-[#E4E4E7] text-xs max-h-64 overflow-y-auto">
                  {auditLogs.map((log) => (
                    <li key={log.id} className="py-2">
                      <span className="font-semibold">{log.action}:</span> {log.summary}{' '}
                      <span className="text-[#71717A]">
                        ({new Date(log.createdAt).toLocaleString('en-IN')})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Website Settings */}
        {activeTab === 'settings' && (
          <div className="space-y-8">
            <h1 className="font-display text-2xl font-extrabold text-[#18181B]">
              Website Settings
            </h1>

            <form onSubmit={handleSaveSettings} className="bg-white border border-[#E4E4E7] p-6 space-y-5">
              <h2 className="font-display text-lg font-bold">Business &amp; Contact Configuration</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold mb-1">Owner Name</label>
                  <input
                    type="text"
                    value={settingsDraft.ownerName}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, ownerName: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E4E4E7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={settingsDraft.phone}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })}
                    placeholder="+91..."
                    className="w-full px-3 py-2 border border-[#E4E4E7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    WhatsApp Business Number (International format, e.g. 9198XXXXXXXX)
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.whatsappNumber}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E4E4E7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Business Email</label>
                  <input
                    type="email"
                    value={settingsDraft.email}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, email: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E4E4E7]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Shop Address</label>
                  <input
                    type="text"
                    value={settingsDraft.address}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, address: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E4E4E7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Google Maps URL</label>
                  <input
                    type="url"
                    value={settingsDraft.googleMapsUrl}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, googleMapsUrl: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E4E4E7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Promo Banner Title</label>
                  <input
                    type="text"
                    value={settingsDraft.promoBannerTitle}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, promoBannerTitle: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E4E4E7]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settingsDraft.promoBannerEnabled}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, promoBannerEnabled: e.target.checked })
                    }
                  />
                  Show Promotional Banner
                </label>
              </div>

              <button
                type="submit"
                className="px-6 py-2.5 bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold"
              >
                Save Website Settings
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
