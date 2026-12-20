import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Eye, MessageSquare } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../shared/types';
import { ResilientImage } from './ResilientImage';

/** `priority` = this card is visible without scrolling (it may be the page's largest image), so its picture is loaded eagerly. */
export function ProductCard({
  product,
  priority = false,
  sizes = '(min-width: 1024px) 30vw, (min-width: 640px) 45vw, calc(100vw - 32px)',
}: {
  product: Product;
  priority?: boolean;
  sizes?: string;
}) {
  const { setQuickViewProduct } = useStore();

  return (
    <article className="group dt-accent-rule bg-white border border-[#E4E4E7] hover:border-[#18181B]/40 flex flex-col justify-between transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-md">
      <div>
        <div className="relative aspect-[4/3] bg-[#F4F3EF] overflow-hidden border-b border-[#E4E4E7]">
          <Link to={`/product/${product.id}`} className="block w-full h-full">
            <ResilientImage
              src={product.images[0]}
              alt={`${product.name} by ${product.brand}`}
              loading={priority ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : 'auto'}
              sizes={sizes}
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.045]"
            />
          </Link>
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setQuickViewProduct(product)}
              aria-label={`Quick view ${product.name}`}
              className="w-9 h-9 flex items-center justify-center bg-white/95 text-[#18181B] border border-[#E4E4E7] hover:border-[#EA580C] hover:text-[#C2410C] transition-colors active:scale-95"
            >
              <Eye className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center gap-1.5 text-xs text-[#71717A] mb-1.5">
            <span className="font-medium text-[#18181B]">{product.brand}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.category}</span>
          </div>

          <h3 className="font-display text-base font-bold text-[#18181B] leading-snug line-clamp-2 mb-1.5">
            <Link to={`/product/${product.id}`} className="hover:text-[#C2410C] transition-colors">
              {product.name}
            </Link>
          </h3>

          <p className="text-xs text-[#71717A] line-clamp-1 mb-3">
            Fits: {product.compatibleModels.slice(0, 2).join(', ')}
            {product.compatibleModels.length > 2 ? ` +${product.compatibleModels.length - 2}` : ''}
          </p>
        </div>
      </div>

      <div className="px-4 pb-4 pt-3 border-t border-[#F4F3EF] space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-[#71717A]">
            {product.variants.length > 1 ? `${product.variants.length} variants` : product.variants[0] || 'In-store item'}
          </span>
          <Link
            to={`/product/${product.id}`}
            className="group/details py-2.5 -my-2.5 font-semibold text-[#18181B] hover:text-[#C2410C] inline-flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            View Details <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/details:translate-x-0.5" />
          </Link>
        </div>

        <Link
          to={`/contact?category=${encodeURIComponent('Product Enquiry')}&item=${encodeURIComponent(product.name)}`}
          className="group/cta w-full py-2.5 px-4 text-sm font-medium bg-[#18181B] text-white hover:bg-[#C2410C] transition-all duration-200 active:scale-[0.99] flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <MessageSquare className="w-4 h-4 transition-transform duration-200 group-hover/cta:-translate-y-0.5" />
          Enquire Now
        </Link>
      </div>
    </article>
  );
}
