import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MessageCircle,
  MessageSquare,
  Phone,
  Store,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  buildProductEnquiryMessage,
  buildWhatsAppUrl,
  formatTelHref,
} from '../shared/domainHelpers';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { products, settings } = useStore();

  const displayPhone = settings.phone || '+91 7378158386';
  const telHref = formatTelHref(displayPhone);

  const product = useMemo(
    () => products.find((p) => p.id === id || p.slug === id),
    [products, id]
  );

  const [selectedVariant, setSelectedVariant] = useState(product?.variants[0] || 'Standard');
  const [activeImage, setActiveImage] = useState(0);

  useEffect(() => {
    setSelectedVariant(product?.variants[0] || 'Standard');
    setActiveImage(0);
  }, [product?.id]);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold mb-2">Product Not Found</h1>
        <p className="text-sm text-[#71717A] mb-6">
          This accessory may have been archived or moved.
        </p>
        <Link to="/shop" className="px-5 py-2.5 bg-[#18181B] text-white text-sm font-medium">
          Back to Shop
        </Link>
      </div>
    );
  }

  const waUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    buildProductEnquiryMessage(product.name, selectedVariant)
  );

  const related = products
    .filter((p) => p.id !== product.id && (p.category === product.category || p.featured))
    .slice(0, 3);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#71717A] hover:text-[#18181B]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start mb-16">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-[4/3] bg-white border border-[#E4E4E7] overflow-hidden">
            <ResilientImage
              src={product.images[activeImage] || product.images[0]}
              alt={product.name}
              loading="eager"
              fetchPriority="high"
              sizes="(min-width: 1024px) 560px, calc(100vw - 32px)"
              className="w-full h-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`w-20 h-16 border overflow-hidden ${
                    activeImage === idx ? 'border-[#EA580C]' : 'border-[#E4E4E7]'
                  }`}
                >
                  <ResilientImage src={img} alt={`${product.name} view ${idx + 1}`} sizes="80px" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Showcase Details */}
        <div className="lg:col-span-6 bg-white border border-[#E4E4E7] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs text-[#71717A] mb-2">
            <span className="font-semibold text-[#18181B]">{product.brand}</span>
            <span aria-hidden="true">·</span>
            <span>{product.category}</span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#18181B] mb-4">
            {product.name}
          </h1>

          <p className="text-sm text-[#71717A] leading-relaxed mb-5">{product.description}</p>

          <div className="mb-5">
            <p className="text-xs font-semibold text-[#18181B] mb-2">Compatible Models</p>
            <p className="text-sm text-[#71717A]">{product.compatibleModels.join(' · ')}</p>
          </div>

          {product.variants.length > 0 && (
            <div className="mb-6">
              <p className="text-xs font-semibold text-[#18181B] mb-2">Available Options</p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSelectedVariant(v)}
                    className={`px-3.5 py-2 text-xs font-semibold border ${
                      selectedVariant === v
                        ? 'border-[#EA580C] bg-[#FFEDD5] text-[#18181B]'
                        : 'border-[#E4E4E7] hover:border-[#18181B]'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5 mb-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Link
                to={`/contact?category=${encodeURIComponent('Product Enquiry')}&item=${encodeURIComponent(`${product.name}${selectedVariant ? ` (${selectedVariant})` : ''}`)}`}
                className="py-3 px-5 bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold flex items-center justify-center gap-2"
              >
                <MessageSquare className="w-4 h-4" />
                Enquire Now
              </Link>
              <a
                href={telHref}
                className="py-3 px-5 border border-[#18181B] text-[#18181B] hover:bg-[#18181B] hover:text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Phone className="w-4 h-4" />
                Call Now
              </a>
            </div>

            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3 px-5 bg-[#25D366] text-[#18181B] text-sm font-semibold flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                Enquire on WhatsApp
              </a>
            )}
          </div>

          <div className="p-3.5 bg-[#FAF9F6] border border-[#E4E4E7] flex items-center gap-3 text-xs text-[#71717A] mb-6">
            <Store className="w-4 h-4 text-[#EA580C] shrink-0" />
            <span>Visit Dipali Telecom in person or call {displayPhone} to confirm store availability and smartphone compatibility.</span>
          </div>

          {Object.keys(product.specs).length > 0 && (
            <div>
              <h2 className="font-display text-sm font-bold text-[#18181B] mb-2">Specifications</h2>
              <dl className="divide-y divide-[#E4E4E7] border-t border-[#E4E4E7] text-xs">
                {Object.entries(product.specs).map(([k, v]) => (
                  <div key={k} className="py-2 flex justify-between gap-4">
                    <dt className="text-[#71717A]">{k}</dt>
                    <dd className="font-medium text-[#18181B] text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section>
          <h2 className="font-display text-2xl font-extrabold text-[#18181B] mb-6">
            Related Accessories
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
