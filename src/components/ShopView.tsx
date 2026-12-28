import { useEffect, useMemo, useState } from 'react';
import { Heart, MapPin, Plus, ScanBarcode, Search, Star, X } from 'lucide-react';
import type { Branch, Category, ProductReview, PublicProduct } from '../shared/types';
import { api } from '../lib/api';
import { formatKES } from '../utils/commerce';
import {
  calculateDiscountInfo,
  getProductAudienceTags,
  KENYA_AUDIENCE_DIRECTORY,
  productMatchesAudience,
} from '../utils/audiences';
import { getEffectiveMarketTier, MARKET_TIER_MAP, MARKET_TIERS } from '../utils/marketTiers';
import { isRegulatedHealthItem } from '../utils/catalogue2027Insights';
import { ProductCard } from './ProductCard';
import { PublicBarcodeLookupModal } from './PublicBarcodeLookupModal';

interface ShopViewProps {
  mode: 'shop' | 'categories';
  products: PublicProduct[];
  categories: Category[];
  branches?: Branch[];
  initialCategory: string;
  initialAudience?: string;
  initialTier?: string;
  initialQuery?: string;
  wishlistIds: string[];
  onAdd: (product: PublicProduct, variationId?: string) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenDetail: (product: PublicProduct) => void;
  onSelectCategoryMode: (catId: string) => void;
}

export function ShopView({
  mode,
  products,
  categories,
  branches = [],
  initialCategory,
  initialAudience = 'all',
  initialTier = 'all',
  initialQuery = '',
  wishlistIds,
  onAdd,
  onToggleWishlist,
  onOpenDetail,
  onSelectCategoryMode,
}: ShopViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [categoryId, setCategoryId] = useState(initialCategory || 'all');
  const [subcategory, setSubcategory] = useState('all');
  const [brand, setBrand] = useState('all');
  const [branchId, setBranchId] = useState('all');
  const [audience, setAudience] = useState(initialAudience || 'all');
  const [tier, setTier] = useState(initialTier || 'all');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState<'featured' | 'price_asc' | 'price_desc' | 'bestseller' | 'newest'>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [discountedOnly, setDiscountedOnly] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    setCategoryId(initialCategory || 'all');
    setSubcategory('all');
  }, [initialCategory]);

  useEffect(() => {
    setAudience(initialAudience || 'all');
  }, [initialAudience]);

  useEffect(() => {
    setTier(initialTier || 'all');
  }, [initialTier]);

  useEffect(() => {
    setQuery(initialQuery || '');
  }, [initialQuery]);

  const subcategories = useMemo(() => {
    const scope = categoryId === 'all' ? products : products.filter((p) => p.categoryId === categoryId);
    const set = new Set<string>();
    scope.forEach((p) => {
      if (p.subcategory?.trim()) set.add(p.subcategory.trim());
    });
    return Array.from(set).sort();
  }, [products, categoryId]);

  const brands = useMemo(() => {
    const scope = categoryId === 'all' ? products : products.filter((p) => p.categoryId === categoryId);
    const set = new Set<string>();
    scope.forEach((p) => {
      if (p.brand?.trim()) set.add(p.brand.trim());
    });
    return Array.from(set).sort();
  }, [products, categoryId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const maxP = maxPrice.trim() ? Number(maxPrice) : NaN;
    let list = products.filter((p) => {
      if (categoryId !== 'all' && p.categoryId !== categoryId) return false;
      if (subcategory !== 'all' && p.subcategory !== subcategory) return false;
      if (brand !== 'all' && p.brand !== brand) return false;
      if (branchId !== 'all' && (p.branchStock[branchId] ?? 0) <= 0) return false;
      if (audience !== 'all' && !productMatchesAudience(p, audience)) return false;
      if (tier !== 'all' && getEffectiveMarketTier(p) !== tier) return false;
      if (Number.isFinite(maxP) && maxP > 0 && (p.discountedPrice ?? p.sellingPrice) > maxP) return false;
      if (inStockOnly && p.availableQuantity <= 0) return false;
      if (discountedOnly && !p.discountedPrice) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.subcategory.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          getProductAudienceTags(p).some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
    if (sort === 'price_asc') {
      list = [...list].sort((a, b) => (a.discountedPrice ?? a.sellingPrice) - (b.discountedPrice ?? b.sellingPrice));
    } else if (sort === 'price_desc') {
      list = [...list].sort((a, b) => (b.discountedPrice ?? b.sellingPrice) - (a.discountedPrice ?? a.sellingPrice));
    } else if (sort === 'bestseller') {
      list = [...list].sort((a, b) => Number(b.bestSeller) - Number(a.bestSeller));
    } else if (sort === 'newest') {
      list = [...list].sort((a, b) => Number(b.newArrival) - Number(a.newArrival));
    } else {
      list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
    }
    return list;
  }, [products, query, categoryId, subcategory, brand, branchId, audience, tier, maxPrice, sort, inStockOnly, discountedOnly]);

  const hasActiveFilters =
    Boolean(query) ||
    categoryId !== 'all' ||
    subcategory !== 'all' ||
    brand !== 'all' ||
    branchId !== 'all' ||
    audience !== 'all' ||
    tier !== 'all' ||
    Boolean(maxPrice) ||
    inStockOnly ||
    discountedOnly;

  const resetAllFilters = () => {
    setQuery('');
    setCategoryId('all');
    setSubcategory('all');
    setBrand('all');
    setBranchId('all');
    setAudience('all');
    setTier('all');
    setMaxPrice('');
    setInStockOnly(false);
    setDiscountedOnly(false);
  };

  if (mode === 'categories') {
    return (
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-bold text-[#14452F]">All {categories.length} Supermarket Aisles</h1>
          <p className="mt-2 text-sm text-[#55635B]">Select any category to shop fresh stock with doorstep delivery.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {categories.map((cat) => {
            const count = products.filter((p) => p.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategoryMode(cat.id)}
                className="group text-left bg-white border border-[#E0E7E2] rounded-xl overflow-hidden hover:border-[#14452F]/45 transition-colors flex flex-col cursor-pointer"
              >
                <div className="aspect-[16/10] bg-[#F2F7F4] overflow-hidden">
                  {cat.imageUrl && (
                    <img
                      src={cat.imageUrl}
                      alt={cat.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-[#17201B] group-hover:text-[#14452F]">
                      {cat.name}
                    </h2>
                    <span className="text-xs text-[#55635B] tabular-nums shrink-0">{count} items</span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#55635B] leading-relaxed">{cat.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E0E7E2]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#14452F]">
            {categoryId === 'all'
              ? 'Supermarket Catalogue'
              : categories.find((c) => c.id === categoryId)?.name ?? 'Products'}
          </h1>
          <p className="mt-1 text-sm text-[#55635B] tabular-nums">
            Showing {filtered.length} of {products.length} products · Kenyan Shilling (KES)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#55635B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, brand, SKU, barcode"
              aria-label="Search products"
              className="h-10 pl-9 pr-3 w-72 max-w-full rounded-lg border border-[#E0E7E2] bg-white text-sm text-[#17201B] focus:border-[#14452F]"
            />
          </div>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg bg-[#14452F] text-white text-xs font-semibold hover:bg-[#1A563B] transition-colors cursor-pointer"
          >
            <ScanBarcode className="w-4 h-4 text-[#34D399]" />
            <span>Scan Barcode</span>
          </button>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            aria-label="Sort products"
            className="h-10 px-3 rounded-lg border border-[#E0E7E2] bg-white text-sm text-[#17201B]"
          >
            <option value="featured">Featured</option>
            <option value="bestseller">Best sellers</option>
            <option value="newest">New arrivals</option>
            <option value="price_asc">Price: Low to high</option>
            <option value="price_desc">Price: High to low</option>
          </select>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="py-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setCategoryId('all');
            setSubcategory('all');
          }}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
            categoryId === 'all' ? 'bg-[#14452F] text-white' : 'bg-white border border-[#E0E7E2] text-[#55635B] hover:text-[#14452F]'
          }`}
        >
          All aisles ({categories.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setCategoryId(cat.id);
              setSubcategory('all');
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              categoryId === cat.id ? 'bg-[#14452F] text-white' : 'bg-white border border-[#E0E7E2] text-[#55635B] hover:text-[#14452F]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Attribute Filters Row */}
      <div className="flex flex-wrap items-end gap-3 pb-4">
        <div>
          <label htmlFor="shop-filter-subcat" className="block text-[11px] text-[#55635B] mb-1">Subcategory</label>
          <select
            id="shop-filter-subcat"
            value={subcategory}
            onChange={(e) => setSubcategory(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs text-[#17201B] min-w-[140px]"
          >
            <option value="all">All subcategories</option>
            {subcategories.map((sc) => (
              <option key={sc} value={sc}>{sc}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="shop-filter-brand" className="block text-[11px] text-[#55635B] mb-1">Brand</label>
          <select
            id="shop-filter-brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs text-[#17201B] min-w-[140px]"
          >
            <option value="all">All brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>

        {branches.length > 0 && (
          <div>
            <label htmlFor="shop-filter-branch" className="block text-[11px] text-[#55635B] mb-1">Branch / warehouse</label>
            <select
              id="shop-filter-branch"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs text-[#17201B] min-w-[155px]"
            >
              <option value="all">All Nairobi hubs</option>
              {branches.map((br) => (
                <option key={br.id} value={br.id}>{br.name}</option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="shop-filter-audience" className="block text-[11px] text-[#55635B] mb-1">Schools &amp; citizens</label>
          <select
            id="shop-filter-audience"
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs text-[#17201B] min-w-[165px]"
          >
            <option value="all">All schools &amp; citizens</option>
            <optgroup label="Universities & Colleges">
              {KENYA_AUDIENCE_DIRECTORY.filter((a) => a.group === 'university').map((a) => (
                <option key={a.id} value={a.label}>{a.label}</option>
              ))}
            </optgroup>
            <optgroup label="National Secondary Schools">
              {KENYA_AUDIENCE_DIRECTORY.filter((a) => a.group === 'school').map((a) => (
                <option key={a.id} value={a.label}>{a.label}</option>
              ))}
            </optgroup>
            <optgroup label="Citizens & Buyers">
              {KENYA_AUDIENCE_DIRECTORY.filter((a) => a.group === 'citizen').map((a) => (
                <option key={a.id} value={a.label}>{a.label}</option>
              ))}
            </optgroup>
          </select>
        </div>

        <div>
          <label htmlFor="shop-filter-tier" className="block text-[11px] text-[#55635B] mb-1">Demand tier</label>
          <select
            id="shop-filter-tier"
            value={tier}
            onChange={(e) => setTier(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs text-[#17201B] min-w-[155px]"
          >
            <option value="all">All tiers (Value–Premium)</option>
            {MARKET_TIERS.map((mt) => (
              <option key={mt.id} value={mt.id}>{mt.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="shop-filter-maxprice" className="block text-[11px] text-[#55635B] mb-1">Max price (KES)</label>
          <input
            id="shop-filter-maxprice"
            type="number"
            min="0"
            step="50"
            placeholder="Any price"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="h-9 w-28 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs text-[#17201B] tabular-nums"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-5 pb-6 text-xs text-[#55635B]">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} className="accent-[#14452F]" />
          <span>In stock only</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={discountedOnly} onChange={(e) => setDiscountedOnly(e.target.checked)} className="accent-[#14452F]" />
          <span>Special offers only</span>
        </label>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-[#14452F] font-medium hover:underline cursor-pointer"
          >
            Reset filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E0E7E2] rounded-xl p-12 text-center">
          <p className="font-display text-lg font-semibold text-[#17201B]">No matching products found</p>
          <p className="mt-1 text-sm text-[#55635B]">Try another search term, barcode, brand, or clear your filters.</p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-4 px-4 py-2 rounded-lg bg-[#14452F] text-white text-xs font-semibold cursor-pointer"
            >
              Show all products
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onAdd={(p) => onAdd(p)}
              onToggleWishlist={onToggleWishlist}
              onOpenDetail={onOpenDetail}
            />
          ))}
        </div>
      )}
      <PublicBarcodeLookupModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onAddToCart={(p) => onAdd(p)}
        onOpenDetail={onOpenDetail}
      />
    </section>
  );
}

interface ProductDetailModalProps {
  product: PublicProduct | null;
  branches?: Branch[];
  isWishlisted: boolean;
  defaultCustomerName?: string;
  onClose: () => void;
  onAdd: (product: PublicProduct, variationId?: string) => void;
  onToggleWishlist: (productId: string) => void;
}

export function ProductDetailModal({
  product,
  branches = [],
  isWishlisted,
  defaultCustomerName,
  onClose,
  onAdd,
  onToggleWishlist,
}: ProductDetailModalProps) {
  const [selectedVariationId, setSelectedVariationId] = useState<string | undefined>(undefined);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [revName, setRevName] = useState(defaultCustomerName || '');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revNotice, setRevNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    setSelectedVariationId(product.variations[0]?.id);
    setRevNotice(null);
    setLoadingReviews(true);
    api
      .getProductDetail(product.id)
      .then((res) => setReviews(res.reviews))
      .catch(() => setReviews([]))
      .finally(() => setLoadingReviews(false));
  }, [product]);

  if (!product) return null;

  const activeVariation = product.variations.find((v) => v.id === selectedVariationId);
  const unitPrice = (product.discountedPrice ?? product.sellingPrice) + (activeVariation?.priceDelta ?? 0);
  const outOfStock = product.availableQuantity <= 0;

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevNotice(null);
    try {
      const res = await api.postReview(product.id, {
        customerName: revName.trim(),
        rating: revRating,
        comment: revComment.trim(),
      });
      setReviews((prev) => [res.review, ...prev]);
      setRevComment('');
      setRevNotice('Review submitted. Thank you!');
    } catch (err) {
      setRevNotice(err instanceof Error ? err.message : 'Could not post review.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-2xl border border-[#E0E7E2] max-w-4xl w-full max-h-[90vh] overflow-y-auto relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-white/95 border border-[#E0E7E2] flex items-center justify-center text-[#17201B] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid md:grid-cols-2">
          <div className="aspect-[4/3] md:aspect-auto bg-[#F2F7F4]">
            <img
              src={product.imageUrl}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 sm:p-8 flex flex-col">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#55635B]">
              <span>{product.categoryName}</span>
              {product.subcategory && product.subcategory !== product.categoryName && (
                <span>· {product.subcategory}</span>
              )}
              <span className="text-[#14452F] font-medium">· {product.brand}</span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#14452F]">{product.name}</h2>
            <p className="mt-2 text-sm text-[#55635B] leading-relaxed">{product.description}</p>

            <div className="mt-4 flex flex-wrap items-baseline gap-3 tabular-nums">
              <span className="text-2xl font-bold text-[#17201B]">{formatKES(unitPrice)}</span>
              {(() => {
                const disc = calculateDiscountInfo(product.sellingPrice, product.discountedPrice);
                if (!disc.hasDiscount || activeVariation?.priceDelta) return null;
                return (
                  <>
                    <span className="text-sm text-[#55635B] line-through">{formatKES(disc.originalPrice)}</span>
                    <span className="text-xs font-semibold text-[#047857]">Save {disc.savingsPercent}% ({formatKES(disc.savingsAmount)})</span>
                  </>
                );
              })()}
              <span className="text-xs text-[#55635B]">{activeVariation?.label ?? product.unit}</span>
            </div>

            <div className="mt-4 rounded-xl bg-[#F8FAF8] border border-[#E0E7E2] p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#55635B]">Availability</span>
                <span className={`font-semibold ${outOfStock ? 'text-[#9A3412]' : 'text-[#1F6E4A]'}`}>
                  {outOfStock ? 'Out of stock' : `In stock (${product.availableQuantity} units)`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#55635B]">Unit / Weight</span>
                <span className="font-medium text-[#17201B]">{product.unit}{product.weight && product.weight !== product.unit ? ` · ${product.weight}` : ''}</span>
              </div>
              <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
                <span className="text-[#55635B] font-sans">SKU / Barcode</span>
                <span className="text-[#17201B]">{product.sku} · {product.barcode}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#55635B]">Demand tier</span>
                <span className={`font-semibold ${MARKET_TIER_MAP[getEffectiveMarketTier(product)].textClass}`}>
                  {MARKET_TIER_MAP[getEffectiveMarketTier(product)].label}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3 pt-1 border-t border-[#E0E7E2]">
                <span className="text-[#55635B] shrink-0">Tagged for</span>
                <span className="text-right text-[#14452F] font-medium">
                  {getProductAudienceTags(product).join(' · ')}
                </span>
              </div>
              {product.expiryDate && (
                <div className="flex items-center justify-between gap-2 tabular-nums">
                  <span className="text-[#55635B]">Expiry / Best before</span>
                  <span className="font-medium text-[#17201B]">{product.expiryDate}</span>
                </div>
              )}
              {product.categoryId === 'cat-wellness' && (
                <div className="flex items-start justify-between gap-3 pt-1 border-t border-[#E0E7E2]">
                  <span className="text-[#55635B] shrink-0">Classification</span>
                  <span
                    className={`text-right font-medium ${
                      isRegulatedHealthItem({ categoryId: product.categoryId, name: product.name })
                        ? 'text-[#9A3412]'
                        : 'text-[#1F6E4A]'
                    }`}
                  >
                    {isRegulatedHealthItem({ categoryId: product.categoryId, name: product.name })
                      ? 'Regulated health item (verify packaging & PPB/KEBS label)'
                      : 'Ordinary consumer wellness good'}
                  </span>
                </div>
              )}
            </div>

            {Object.keys(product.branchStock || {}).length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-medium text-[#17201B] mb-2 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#14452F]" />
                  <span>Nairobi branch &amp; warehouse stock</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(branches.length > 0
                    ? branches
                    : Object.keys(product.branchStock).map((id) => ({ id, name: id.replace('br-nbo-', '').toUpperCase() }))
                  ).map((br) => {
                    const qty = product.branchStock[br.id] ?? 0;
                    return (
                      <div key={br.id} className="rounded-lg border border-[#E0E7E2] bg-white px-2.5 py-2 text-[11px]">
                        <p className="text-[#55635B] truncate" title={br.name}>{br.name.replace(/^Nairobi\s+/i, '')}</p>
                        <p className={`font-semibold tabular-nums mt-0.5 ${qty > 0 ? 'text-[#1F6E4A]' : 'text-[#9A3412]'}`}>
                          {qty > 0 ? `${qty} available` : 'Out of stock'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {product.variations.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-medium text-[#17201B] mb-2">Package size</p>
                <div className="flex flex-wrap gap-2">
                  {product.variations.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariationId(v.id)}
                      className={`px-3 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                        selectedVariationId === v.id
                          ? 'border-[#14452F] bg-[#F2F7F4] text-[#14452F]'
                          : 'border-[#E0E7E2] text-[#55635B]'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  onAdd(product, selectedVariationId);
                  onClose();
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#14452F] text-white text-sm font-semibold hover:bg-[#1A563B] disabled:bg-[#E0E7E2] disabled:text-[#55635B] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{outOfStock ? 'Out of stock' : 'Add to cart'}</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className="h-11 w-11 rounded-lg border border-[#E0E7E2] flex items-center justify-center cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#14452F] text-[#14452F]' : 'text-[#55635B]'}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Reviews section */}
        <div className="border-t border-[#E0E7E2] p-6 sm:p-8 bg-[#F8FAF8]">
          <h3 className="font-display text-lg font-bold text-[#17201B]">Customer Reviews ({reviews.length})</h3>
          {loadingReviews ? (
            <p className="mt-2 text-xs text-[#55635B]">Loading reviews…</p>
          ) : reviews.length === 0 ? (
            <p className="mt-2 text-sm text-[#55635B]">No reviews yet. Be the first to share feedback.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {reviews.map((r) => (
                <div key={r.id} className="bg-white border border-[#E0E7E2] rounded-lg p-3.5">
                  <div className="flex items-center justify-between text-xs text-[#55635B]">
                    <span className="font-semibold text-[#17201B]">
                      {r.customerName}
                      {r.verifiedPurchase && <span className="ml-2 text-[#1F6E4A] font-medium">· Verified buyer</span>}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-[#14452F]">
                      <Star className="w-3.5 h-3.5 fill-[#14452F]" />
                      {r.rating}/5
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-[#17201B]">{r.comment}</p>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={submitReview} className="mt-6 grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Your name"
              value={revName}
              onChange={(e) => setRevName(e.target.value)}
              className="h-10 px-3 rounded-lg border border-[#E0E7E2] bg-white text-sm"
            />
            <select
              value={revRating}
              onChange={(e) => setRevRating(Number(e.target.value))}
              aria-label="Rating"
              className="h-10 px-3 rounded-lg border border-[#E0E7E2] bg-white text-sm"
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} stars</option>
              ))}
            </select>
            <button
              type="submit"
              className="h-10 px-4 rounded-lg bg-[#14452F] text-white text-sm font-medium cursor-pointer"
            >
              Post review
            </button>
            <textarea
              required
              rows={2}
              placeholder="Write your experience with this product…"
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              className="sm:col-span-3 p-3 rounded-lg border border-[#E0E7E2] bg-white text-sm"
            />
            {revNotice && <p className="sm:col-span-3 text-xs text-[#14452F]">{revNotice}</p>}
          </form>
        </div>
      </div>
    </div>
  );
}
