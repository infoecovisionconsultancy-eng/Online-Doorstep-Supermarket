import { useCallback, useEffect, useState } from 'react';
import type {
  BankAccount,
  Branch,
  Category,
  CustomerProfile,
  DeliveryLocation,
  DeliveryZone,
  Order,
  Promotion,
  PublicProduct,
  StaffMember,
} from './shared/types';
import { api, getAppSessionToken, setAppSessionToken } from './lib/api';
import { Header, type AppRoute } from './components/Header';
import { HomeView } from './components/HomeView';
import { ProductDetailModal, ShopView } from './components/ShopView';
import { CartDrawer, type LocalCartItem } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { AccountView, OrdersView, PolicyView, SupportView } from './components/OrdersAndAccountView';
import { GmailDigestsView } from './components/GmailDigestsView';
import { DashboardsHubView, type DashboardRole } from './components/DashboardsHubView';
import { HirePurchaseView } from './components/HirePurchaseView';
import { FestiveSparklesOverlay, FestiveTopStrip } from './components/FestiveSeason';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Footer } from './components/Footer';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [dashboardRole, setDashboardRole] = useState<DashboardRole>('trending');
  const [shopCategory, setShopCategory] = useState<string>('all');
  const [shopAudience, setShopAudience] = useState<string>('all');
  const [shopTier, setShopTier] = useState<string>('all');
  const [shopQuery, setShopQuery] = useState<string>('');
  const [policyTab, setPolicyTab] = useState<string>('delivery');
  const [trackOrderNum, setTrackOrderNum] = useState<string | undefined>(undefined);

  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [locations, setLocations] = useState<DeliveryLocation[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [loadingStore, setLoadingStore] = useState(true);
  const [storeError, setStoreError] = useState<string | null>(null);

  const [selectedZoneId, setSelectedZoneId] = useState<string>('z-nbo-kil');
  const [cart, setCart] = useState<LocalCartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('ods_cart') || '[]');
    } catch {
      return [];
    }
  });
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('ods_wishlist') || '[]');
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
  const [detailProduct, setDetailProduct] = useState<PublicProduct | null>(null);

  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [staffUser, setStaffUser] = useState<StaffMember | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [festiveBannerVisible, setFestiveBannerVisible] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ods_festive_2027_dismissed') !== '1';
    } catch {
      return true;
    }
  });
  const [festiveSparklesOn, setFestiveSparklesOn] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('ods_festive_2027_sparkles');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const isCustomerView =
    route !== 'admin' && !(route === 'dashboards' && (dashboardRole === 'admin' || dashboardRole === 'sales'));

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const loadStorefront = useCallback(async () => {
    setStoreError(null);
    try {
      const data = await api.getStorefront();
      setProducts(data.products);
      setCategories(data.categories);
      setZones(data.zones);
      setBranches(data.branches ?? []);
      setLocations(data.locations ?? []);
      setBankAccounts(data.bankAccounts ?? []);
      const firstActive = data.zones.find((z) => z.active);
      setSelectedZoneId((prev) =>
        data.zones.some((z) => z.id === prev && z.active) ? prev : firstActive?.id ?? ''
      );
    } catch (err) {
      setStoreError(err instanceof Error ? err.message : 'Unable to load storefront.');
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    loadStorefront();
    if (getAppSessionToken()) {
      api
        .me()
        .then((res) => {
          if (res.kind === 'staff') setStaffUser(res.user as StaffMember);
          else setCustomer(res.user as CustomerProfile);
        })
        .catch(() => setAppSessionToken(null));
    }
  }, [loadStorefront]);

  useEffect(() => {
    try {
      localStorage.setItem('ods_cart', JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('ods_wishlist', JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  const navigate = useCallback(
    (
      target: AppRoute,
      opts?: { category?: string; audience?: string; tier?: string; query?: string; policyTab?: string; dashboardRole?: DashboardRole }
    ) => {
      if (opts?.category) setShopCategory(opts.category);
      else if (target === 'shop' && !opts?.category) setShopCategory('all');
      if (opts?.audience) setShopAudience(opts.audience);
      else if (target === 'shop' && !opts?.audience) setShopAudience('all');
      if (opts?.tier) setShopTier(opts.tier);
      else if (target === 'shop' && !opts?.tier) setShopTier('all');
      if (typeof opts?.query === 'string') setShopQuery(opts.query);
      else if (target === 'shop') setShopQuery('');
      if (opts?.policyTab) setPolicyTab(opts.policyTab);
      if (target === 'admin') {
        setDashboardRole('admin');
        setRoute('dashboards');
      } else if (target === 'dashboards') {
        if (opts?.dashboardRole) {
          setDashboardRole(opts.dashboardRole);
        } else if (staffUser) {
          const isSales = staffUser.role === 'Cashier' || staffUser.role === 'Sales Attendant';
          setDashboardRole(isSales ? 'sales' : 'admin');
        } else {
          setDashboardRole('trending');
        }
        setRoute('dashboards');
      } else {
        setRoute(target);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [staffUser]
  );

  const handleReorder = useCallback(
    (order: Order) => {
      let addedCount = 0;
      let skippedCount = 0;
      setCart((prev) => {
        const next = [...prev];
        for (const item of order.items) {
          const product = products.find((p) => p.id === item.productId);
          if (!product || product.availableQuantity <= 0) {
            skippedCount += 1;
            continue;
          }
          const matchedVariationId = item.variationLabel
            ? product.variations.find((v) => v.label === item.variationLabel)?.id
            : undefined;
          const idx = next.findIndex(
            (ci) => ci.productId === item.productId && ci.variationId === matchedVariationId
          );
          if (idx >= 0) {
            next[idx] = {
              ...next[idx],
              quantity: Math.min(product.availableQuantity, next[idx].quantity + item.quantity),
            };
          } else {
            next.push({
              productId: item.productId,
              variationId: matchedVariationId,
              quantity: Math.min(product.availableQuantity, item.quantity),
            });
          }
          addedCount += 1;
        }
        return next;
      });
      if (addedCount > 0) {
        setCartOpen(true);
        notify(
          skippedCount > 0
            ? `Added ${addedCount} item${addedCount > 1 ? 's' : ''} to cart (${skippedCount} unavailable).`
            : `Reordered ${addedCount} item${addedCount > 1 ? 's' : ''} into your cart.`
        );
      } else {
        notify('Items from this order are currently unavailable.');
      }
    },
    [products, notify]
  );

  const handleAddToCart = (product: PublicProduct, variationId?: string) => {
    if (product.availableQuantity <= 0) {
      notify(`${product.name} is currently out of stock.`);
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id && i.variationId === variationId);
      if (idx >= 0) {
        const nextQty = Math.min(product.availableQuantity, prev[idx].quantity + 1);
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: nextQty };
        return copy;
      }
      return [...prev, { productId: product.id, variationId, quantity: 1 }];
    });
    notify(`Added ${product.name} to cart.`);
  };

  const handleUpdateQty = (productId: string, variationId: string | undefined, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variationId === variationId)));
      return;
    }
    const product = products.find((p) => p.id === productId);
    const max = product?.availableQuantity ?? 99;
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId && i.variationId === variationId
          ? { ...i, quantity: Math.min(max, qty) }
          : i
      )
    );
  };

  const handleRemoveItem = (productId: string, variationId?: string) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variationId === variationId)));
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      notify(exists ? 'Removed from wishlist.' : 'Saved to wishlist.');
      return exists ? prev.filter((x) => x !== productId) : [...prev, productId];
    });
  };

  const handleApplyPromo = async (code: string) => {
    const subtotal = cart.reduce((s, ci) => {
      const p = products.find((x) => x.id === ci.productId);
      const v = ci.variationId ? p?.variations.find((x) => x.id === ci.variationId) : undefined;
      return s + (p ? ((p.discountedPrice ?? p.sellingPrice) + (v?.priceDelta ?? 0)) * ci.quantity : 0);
    }, 0);
    try {
      const res = await api.validatePromo(code, subtotal);
      setAppliedPromo(res.promo);
      return { ok: true, message: `Code ${res.promo.code} applied.` };
    } catch (err) {
      setAppliedPromo(null);
      return { ok: false, message: err instanceof Error ? err.message : 'Invalid code.' };
    }
  };

  const handleOrderComplete = (order: Order) => {
    setCart([]);
    setAppliedPromo(null);
    loadStorefront();
    notify(`Order ${order.orderNumber} placed successfully.`);
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const selectedZone = zones.find((z) => z.id === selectedZoneId && z.active) ?? null;
  const activeCountyCount = new Set(zones.filter((z) => z.active).map((z) => z.county)).size;

  return (
    <div className={`min-h-screen flex flex-col bg-[#F8FAF8] ${isCustomerView ? '' : 'pb-16 md:pb-0'}`}>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {isCustomerView && <FestiveSparklesOverlay enabled={festiveSparklesOn} />}
      {isCustomerView && festiveBannerVisible && (
        <FestiveTopStrip
          sparklesOn={festiveSparklesOn}
          onToggleSparkles={() => {
            setFestiveSparklesOn((prev) => {
              const next = !prev;
              try {
                localStorage.setItem('ods_festive_2027_sparkles', next ? '1' : '0');
              } catch {
                // ignore storage errors
              }
              return next;
            });
          }}
          onDismiss={() => {
            setFestiveBannerVisible(false);
            try {
              localStorage.setItem('ods_festive_2027_dismissed', '1');
            } catch {
              // ignore storage errors
            }
          }}
        />
      )}
      <Header
        route={route}
        cartCount={cartCount}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {loadingStore && route === 'home' ? (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
            <div className="h-96 rounded-2xl bg-white border border-[#E0E7E2] animate-pulse" />
          </div>
        ) : storeError && route !== 'digests' ? (
          <div className="max-w-xl mx-auto px-4 py-16 text-center">
            <p className="text-sm text-[#9A3412]">{storeError}</p>
            <button
              type="button"
              onClick={loadStorefront}
              className="mt-4 px-5 py-2.5 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {route === 'home' && (
              <HomeView
                products={products}
                categories={categories}
                zones={zones}
                selectedZoneId={selectedZoneId}
                wishlistIds={wishlistIds}
                onSelectZone={setSelectedZoneId}
                onAdd={handleAddToCart}
                onToggleWishlist={handleToggleWishlist}
                onOpenDetail={setDetailProduct}
                onNavigate={navigate}
              />
            )}
            {(route === 'shop' || route === 'categories') && (
              <ShopView
                mode={route}
                products={products}
                categories={categories}
                branches={branches}
                initialCategory={shopCategory}
                initialAudience={shopAudience}
                initialTier={shopTier}
                initialQuery={shopQuery}
                wishlistIds={wishlistIds}
                onAdd={handleAddToCart}
                onToggleWishlist={handleToggleWishlist}
                onOpenDetail={setDetailProduct}
                onSelectCategoryMode={(catId) => {
                  setShopCategory(catId);
                  setRoute('shop');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}
            {route === 'checkout' && (
              <CheckoutView
                items={cart}
                products={products}
                zones={zones}
                branches={branches}
                locations={locations}
                bankAccounts={bankAccounts}
                selectedZoneId={selectedZoneId}
                appliedPromo={appliedPromo}
                customer={customer}
                onSelectZone={setSelectedZoneId}
                onOrderComplete={handleOrderComplete}
                onBack={() => navigate('shop')}
                onTrackOrder={(num) => {
                  setTrackOrderNum(num);
                  navigate('orders');
                }}
              />
            )}
            {route === 'orders' && (
              <OrdersView
                initialOrderNumber={trackOrderNum}
                customer={customer}
                bankAccounts={bankAccounts}
                onGoAccount={() => navigate('account')}
              />
            )}
            {route === 'account' && (
              <AccountView
                customer={customer}
                staffUser={staffUser}
                products={products}
                zones={zones}
                wishlistIds={wishlistIds}
                onAuthSuccess={(kind, user, token) => {
                  if (token) setAppSessionToken(token);
                  if (kind === 'staff') {
                    setStaffUser(user as StaffMember);
                    setCustomer(null);
                  } else {
                    setCustomer(user as CustomerProfile);
                    setStaffUser(null);
                  }
                  notify(`Signed in as ${user.fullName}.`);
                }}
                onLogout={() => {
                  setAppSessionToken(null);
                  setCustomer(null);
                  setStaffUser(null);
                  notify('Signed out.');
                }}
                onAddCart={(p) => handleAddToCart(p)}
                onToggleWishlist={handleToggleWishlist}
              />
            )}
            {route === 'hire-purchase' && <HirePurchaseView customer={customer} onNotify={notify} />}
            {route === 'digests' && <GmailDigestsView />}
            {route === 'support' && <SupportView />}
            {route === 'policy' && <PolicyView initialTab={policyTab} />}
            {(route === 'dashboards' || route === 'admin') && (
              <DashboardsHubView
                activeRole={dashboardRole}
                onSelectRole={setDashboardRole}
                customer={customer}
                products={products}
                categories={categories}
                zones={zones}
                wishlistIds={wishlistIds}
                onCustomerAuthSuccess={(c, token) => {
                  setAppSessionToken(token);
                  setCustomer(c);
                  setStaffUser(null);
                  notify(`Signed in as ${c.fullName}.`);
                }}
                onLogout={() => {
                  setAppSessionToken(null);
                  setCustomer(null);
                  setStaffUser(null);
                  notify('Signed out.');
                }}
                onAddCart={(p) => handleAddToCart(p)}
                onOpenDetail={setDetailProduct}
                onOpenCategory={(catId) => {
                  setShopCategory(catId);
                  setRoute('shop');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onReorder={handleReorder}
                onToggleWishlist={handleToggleWishlist}
                onGoShop={() => navigate('shop')}
                onTrackOrder={(num) => {
                  setTrackOrderNum(num);
                  navigate('orders');
                }}
                onStorefrontChanged={loadStorefront}
                onNotify={notify}
              />
            )}
          </>
        )}
      </main>

      {isCustomerView && (
        <Footer
          branches={branches}
          activeCountyCount={activeCountyCount}
          productCount={products.length}
          categoryCount={categories.length}
          onNavigate={navigate}
        />
      )}

      <CartDrawer
        open={cartOpen}
        items={cart}
        products={products}
        selectedZone={selectedZone}
        appliedPromo={appliedPromo}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveItem}
        onApplyPromo={handleApplyPromo}
        onClearPromo={() => setAppliedPromo(null)}
        onCheckout={() => {
          setCartOpen(false);
          navigate('checkout');
        }}
      />

      <ProductDetailModal
        product={detailProduct}
        branches={branches}
        isWishlisted={detailProduct ? wishlistIds.includes(detailProduct.id) : false}
        defaultCustomerName={customer?.fullName}
        onClose={() => setDetailProduct(null)}
        onAdd={handleAddToCart}
        onToggleWishlist={handleToggleWishlist}
      />

      <MobileBottomNav
        route={route}
        cartCount={cartCount}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#168447] text-white text-sm font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
