import { useState } from 'react';
import { Heart, Plus } from 'lucide-react';
import type { PublicProduct } from '../shared/types';
import { formatKES } from '../utils/commerce';

interface ProductCardProps {
  product: PublicProduct;
  isWishlisted: boolean;
  onAdd: (product: PublicProduct) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenDetail: (product: PublicProduct) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  onAdd,
  onToggleWishlist,
  onOpenDetail,
}: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const price = product.discountedPrice ?? product.sellingPrice;
  const outOfStock = product.availableQuantity <= 0;

  return (
    <article className="group bg-white border border-[#E0E7E2] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#14452F]/35">
      <div className="relative aspect-[4/3] bg-[#F2F7F4] overflow-hidden">
        {!imgFailed ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            onClick={() => onOpenDetail(product)}
            className="w-full h-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            onClick={() => onOpenDetail(product)}
            className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#F2F7F4] to-[#E6F0EA] cursor-pointer"
          >
            <span className="text-xs font-medium text-[#14452F]/70">{product.categoryName}</span>
            <span className="mt-1 text-sm font-semibold text-[#14452F]">{product.name}</span>
          </div>
        )}
        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 hover:bg-white flex items-center justify-center text-[#17201B] transition-colors cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#14452F] text-[#14452F]' : 'text-[#55635B]'}`} />
        </button>
      </div>

      <div className="p-4 flex flex-col flex-1">
        <div className="text-xs text-[#55635B] flex items-center gap-1.5">
          <span className="truncate">{product.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">{product.unit}</span>
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="mt-1 text-left font-display text-[15px] font-semibold text-[#17201B] leading-snug hover:text-[#14452F] line-clamp-2 cursor-pointer"
        >
          {product.name}
        </button>

        <div className="mt-1 text-xs text-[#55635B]">
          {product.brand}
          <span aria-hidden="true" className="mx-1.5">·</span>
          {outOfStock ? (
            <span className="text-[#9A3412] font-medium">Out of stock</span>
          ) : product.availableQuantity <= product.minStockLevel ? (
            <span className="text-[#92400E] font-medium">Only {product.availableQuantity} left</span>
          ) : (
            <span>In stock</span>
          )}
        </div>

        <div className="mt-auto pt-4 flex items-center justify-between gap-2">
          <div className="tabular-nums">
            <span className="text-[15px] font-semibold text-[#17201B]">{formatKES(price)}</span>
            {product.discountedPrice && (
              <span className="ml-2 text-xs text-[#55635B] line-through">
                {formatKES(product.sellingPrice)}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAdd(product)}
            aria-label={`Add ${product.name} to cart`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#14452F] text-[#14452F] text-xs font-semibold hover:bg-[#14452F] hover:text-white disabled:border-[#E0E7E2] disabled:text-[#55635B]/60 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{outOfStock ? 'Unavailable' : 'Add'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
