import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ACCESSORY_CATEGORIES } from '../shared/catalogData';
import { ProductCard } from '../components/ProductCard';

export function ShopPage() {
  const { products } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'All');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [compatibleFilter, setCompatibleFilter] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'name-asc'>('newest');

  useEffect(() => {
    const paramCat = searchParams.get('category');
    const paramQ = searchParams.get('q');
    setSelectedCategory(paramCat || 'All');
    setQuery(paramQ || '');
  }, [searchParams]);

  const brands = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.brand)))],
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const compat = compatibleFilter.trim().toLowerCase();

    const list = products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (selectedBrand !== 'All' && p.brand !== selectedBrand) return false;
      if (inStockOnly && p.stock <= 0) return false;
      if (compat && !p.compatibleModels.some((m) => m.toLowerCase().includes(compat))) {
        return false;
      }
      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.compatibleModels.some((m) => m.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });

    if (sortBy === 'name-asc') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [products, selectedCategory, selectedBrand, inStockOnly, compatibleFilter, query, sortBy]);

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory('All');
    setSelectedBrand('All');
    setCompatibleFilter('');
    setInStockOnly(false);
    setSortBy('newest');
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="border-b border-[#E4E4E7] pb-6 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.12em] text-[#C2410C] mb-1.5">
            ACCESSORIES CATALOGUE
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#18181B] tracking-tight">
            Upgrade Your Everyday Tech.
          </h1>
          <p className="text-sm text-[#71717A] mt-1">
            Browse compatible covers, fast chargers, earbuds, and everyday smartphone essentials. Call or send an enquiry to confirm store availability.
          </p>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => setSelectedCategory('All')}
          className={`px-3.5 py-2.5 text-xs font-semibold border whitespace-nowrap shrink-0 transition-all duration-200 active:scale-[0.98] ${
            selectedCategory === 'All'
              ? 'bg-[#18181B] text-white border-[#18181B]'
              : 'bg-white text-[#18181B] border-[#E4E4E7] hover:border-[#18181B]'
          }`}
        >
          All Categories
        </button>
        {ACCESSORY_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2.5 text-xs font-semibold border whitespace-nowrap shrink-0 transition-all duration-200 active:scale-[0.98] ${
              selectedCategory === cat
                ? 'bg-[#C2410C] text-white border-[#C2410C]'
                : 'bg-white text-[#18181B] border-[#E4E4E7] hover:border-[#18181B]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Filters */}
        <aside className="lg:col-span-3 bg-white border border-[#E4E4E7] p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#18181B] inline-flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#EA580C]" />
              Filter Accessories
            </h2>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-[#C2410C] hover:underline px-2 py-2.5 -my-2.5 -mr-2"
            >
              Reset
            </button>
          </div>

          <div>
            <label htmlFor="shop-search" className="block text-xs font-semibold mb-1">
              Keyword Search
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-2.5" />
              <input
                id="shop-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Charger, cover, earbuds..."
                className="w-full pl-9 pr-3 py-2 border border-[#E4E4E7] text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="shop-brand" className="block text-xs font-semibold mb-1">
              Brand
            </label>
            <select
              id="shop-brand"
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="w-full px-3 py-2 border border-[#E4E4E7] text-sm bg-white"
            >
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="shop-compat" className="block text-xs font-semibold mb-1">
              Compatible Phone Model
            </label>
            <input
              id="shop-compat"
              type="text"
              value={compatibleFilter}
              onChange={(e) => setCompatibleFilter(e.target.value)}
              placeholder="e.g. iPhone 15, Galaxy S24"
              className="w-full px-3 py-2 border border-[#E4E4E7] text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-[#18181B] cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="accent-[#EA580C]"
            />
            <span>Available in store only</span>
          </label>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <p className="text-sm text-[#71717A] tabular-nums">
              Showing <strong className="text-[#18181B]">{filteredProducts.length}</strong> product
              {filteredProducts.length === 1 ? '' : 's'}
            </p>
            <div className="flex items-center gap-2">
              <label htmlFor="shop-sort" className="text-xs font-semibold text-[#71717A]">
                Sort:
              </label>
              <select
                id="shop-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'name-asc')}
                className="px-3 py-2 bg-white border border-[#E4E4E7] text-xs font-medium"
              >
                <option value="newest">Newest</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-[#E4E4E7] p-12 text-center">
              <X className="w-8 h-8 text-[#71717A] mx-auto mb-2" />
              <p className="font-display font-bold text-[#18181B] mb-1">
                No matching accessories found
              </p>
              <p className="text-sm text-[#71717A] mb-4">
                Try clearing a filter or broadening your compatible model search.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 bg-[#18181B] text-white text-xs font-semibold"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  priority={index < 2}
                  sizes="(min-width: 1280px) 28vw, (min-width: 640px) 42vw, calc(100vw - 32px)"
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
