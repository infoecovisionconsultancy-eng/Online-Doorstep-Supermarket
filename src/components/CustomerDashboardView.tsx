import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bell,
  CalendarClock,
  CheckCircle2,
  Heart,
  MapPin,
  Package,
  Receipt,
  RotateCcw,
  ShoppingBag,
  Tag,
  Truck,
  Wallet,
} from 'lucide-react';
import { FestiveCustomerGreeting } from './FestiveSeason';
import type {
  CustomerProfile,
  DeliveryZone,
  HirePurchasePlan,
  HirePurchaseReceipt,
  Order,
  OrderStatus,
  PublicProduct,
} from '../shared/types';
import { api } from '../lib/api';
import { formatKES } from '../utils/commerce';
import { LiveDeliveryMap } from './LiveDeliveryMap';
import { CustomerOtpSignupForm } from './CustomerOtpSignupForm';
import { HirePurchaseReceiptModal } from './HirePurchaseReceiptModal';

const LOGO_URL = '/assets/aistudio/online_doorstep_supermarket_logo_768px_631e61e8.png';

const TRACK_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Paid',
  'Preparing',
  'Packed',
  'Ready for dispatch',
  'Assigned to rider',
  'Out for delivery',
  'Delivered',
];

const STATUS_STYLE: Record<string, string> = {
  Delivered: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  'Out for delivery': 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  Preparing: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  Packed: 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]',
  Pending: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
  Cancelled: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
};

interface CustomerDashboardViewProps {
  customer: CustomerProfile | null;
  products: PublicProduct[];
  zones: DeliveryZone[];
  wishlistIds: string[];
  onAuthSuccess: (customer: CustomerProfile, token: string) => void;
  onLogout: () => void;
  onAddCart: (product: PublicProduct) => void;
  onReorder: (order: Order) => void;
  onToggleWishlist: (productId: string) => void;
  onGoShop: () => void;
  onTrackOrder: (orderNumber: string) => void;
  onNotify: (msg: string) => void;
}

export function CustomerDashboardView({
  customer,
  products,
  zones,
  wishlistIds,
  onAuthSuccess,
  onLogout,
  onAddCart,
  onReorder,
  onToggleWishlist,
  onGoShop,
  onTrackOrder,
  onNotify,
}: CustomerDashboardViewProps) {
  const [subTab, setSubTab] = useState<'overview' | 'orders' | 'hire-purchase' | 'wishlist' | 'addresses'>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [hpPlans, setHpPlans] = useState<HirePurchasePlan[]>([]);
  const [hpModalQuote, setHpModalQuote] = useState<HirePurchasePlan | null>(null);
  const [hpModalReceipt, setHpModalReceipt] = useState<HirePurchaseReceipt | null>(null);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [showLiveMap, setShowLiveMap] = useState(false);

  // Auth / quick demo sign-in state for guests
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  // Address form
  const [addrZone, setAddrZone] = useState(zones.find((z) => z.active)?.id || '');
  const [addrLabel, setAddrLabel] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');

  useEffect(() => {
    if (!customer) {
      setOrders([]);
      setHpPlans([]);
      return;
    }
    setLoadingOrders(true);
    api
      .getMyOrders()
      .then((res) => setOrders(res.orders))
      .catch(() => setOrders([]))
      .finally(() => setLoadingOrders(false));
    api
      .getMyHirePurchasePlans()
      .then((res) => setHpPlans(res.plans))
      .catch(() => setHpPlans([]));
  }, [customer]);

  const handleLogin = async (loginEmail: string, loginPass: string) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const res = await api.login({ email: loginEmail, password: loginPass });
      if (res.kind !== 'customer') {
        setAuthError('Please use a customer account here, or switch to the Sales or Admin dashboard.');
        return;
      }
      onAuthSuccess(res.user as CustomerProfile, res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    try {
      const res = await api.addAddress({
        label: addrLabel.trim() || zones.find((z) => z.id === addrZone)?.estate || 'Home',
        zoneId: addrZone,
        streetAddress: addrStreet.trim(),
        landmark: addrLandmark.trim(),
        phone: customer.phone,
      });
      onAuthSuccess(res.user, '');
      setAddrLabel('');
      setAddrStreet('');
      setAddrLandmark('');
      onNotify('Nairobi delivery address saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save address.');
    }
  };

  const handlePrefToggle = async (field: 'smsOptIn' | 'marketingOptIn', value: boolean) => {
    if (!customer) return;
    try {
      const res = await api.updateProfile({ [field]: value });
      onAuthSuccess(res.user, '');
      onNotify('Notification preferences updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update preference.');
    }
  };

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));
  const activeOrders = orders.filter(
    (o) => !['Delivered', 'Cancelled', 'Returned', 'Refunded'].includes(o.orderStatus)
  );
  const totalSpent = orders
    .filter((o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Refunded')
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const latestActive = activeOrders[0] ?? null;

  if (!customer) {
    return (
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="h-1.5 bg-gradient-to-r from-[#059669] via-[#0D9488] to-[#2563EB]" />
          <div className="p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-3.5">
              <img
                src={LOGO_URL}
                alt="Online Doorstep Supermarket logo"
                className="w-14 h-14 rounded-full object-contain bg-white p-0.5 shrink-0"
              />
              <div>
                <p className="text-xs font-semibold text-[#047857]">Kenya Customer Account</p>
                <h2 className="font-display text-2xl font-bold text-[#0F172A]">
                  {authMode === 'login' ? 'Sign in to your Dashboard' : 'Create your Account'}
                </h2>
              </div>
            </div>
            <p className="text-sm text-[#475569]">
              {authMode === 'login'
                ? 'Track live deliveries across Kenya, reorder groceries, furniture & electronics, manage saved addresses, and redeem loyalty points.'
                : 'Sign up with your email address and verify your 6-digit OTP code to unlock 50 welcome loyalty points and faster checkout.'}
            </p>

            <div className="flex gap-2 border-b border-slate-200 pb-3" role="tablist" aria-label="Customer authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'login'}
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold cursor-pointer ${
                  authMode === 'login' ? 'bg-[#14452F] text-white' : 'text-[#475569] hover:bg-slate-100'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'signup'}
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError(null);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold cursor-pointer ${
                  authMode === 'signup' ? 'bg-[#14452F] text-white' : 'text-[#475569] hover:bg-slate-100'
                }`}
              >
                Create account (OTP)
              </button>
            </div>

            {authMode === 'login' ? (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleLogin(email, password);
                  }}
                  className="space-y-3"
                >
                  <input
                    type="email"
                    required
                    placeholder="Customer email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#059669]"
                  />
                  <input
                    type="password"
                    required
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#059669]"
                  />
                  <button
                    type="submit"
                    disabled={signingIn}
                    className="w-full h-11 rounded-lg bg-gradient-to-r from-[#047857] to-[#0F766E] text-white text-sm font-bold hover:opacity-95 disabled:opacity-60 cursor-pointer"
                  >
                    {signingIn ? 'Signing in…' : 'Sign in'}
                  </button>
                </form>

                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[#475569]">
                    Demo account: <span className="font-mono font-semibold text-[#0F172A]">amina.demo@doorstep.co.ke</span>
                  </span>
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => handleLogin('amina.demo@doorstep.co.ke', 'Customer123!')}
                    className="px-4 py-2 rounded-lg bg-[#ECFDF5] border border-[#059669] text-[#047857] text-xs font-bold hover:bg-[#059669] hover:text-white transition-colors cursor-pointer"
                  >
                    Load demo customer
                  </button>
                </div>

                {authError && <p className="text-xs font-medium text-[#BE123C]">{authError}</p>}
              </>
            ) : (
              <CustomerOtpSignupForm
                onSuccess={(user, token) => onAuthSuccess(user, token)}
                onNotify={onNotify}
              />
            )}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className="h-1 bg-[#E11D48]" />
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#475569]">Saved Wishlist</p>
                  <div className="w-9 h-9 rounded-lg bg-[#FFF1F2] flex items-center justify-center">
                    <Heart className="w-4 h-4 text-[#E11D48]" />
                  </div>
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-[#0F172A] tabular-nums">
                  {wishlistIds.length}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">Ready for quick add</p>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className="h-1 bg-[#D97706]" />
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#475569]">Welcome Code</p>
                  <div className="w-9 h-9 rounded-lg bg-[#FFFBEB] flex items-center justify-center">
                    <Tag className="w-4 h-4 text-[#D97706]" />
                  </div>
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-[#B45309]">KARIBU10</p>
                <p className="mt-1 text-xs text-[#64748B]">10% off over KSh 1,000</p>
              </div>
            </div>
          </div>

          {wishlistProducts.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-xs">
              <h3 className="font-display text-base font-bold text-[#0F172A]">Your Saved Favourites</h3>
              {wishlistProducts.slice(0, 3).map((p) => (
                <div key={p.id} className="flex items-center gap-3 border-b border-slate-100 last:border-b-0 pb-2.5 last:pb-0">
                  <img src={p.imageUrl} alt={p.name} className="w-12 h-12 rounded-lg object-cover bg-[#F1F5F9]" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">{p.name}</p>
                    <p className="text-xs font-medium text-[#047857] tabular-nums">{formatKES(p.discountedPrice ?? p.sellingPrice)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddCart(p)}
                    className="px-3 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-bold hover:bg-[#047857] cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const activeIdx = latestActive
    ? Math.max(
        0,
        TRACK_STEPS.indexOf(
          latestActive.orderStatus === 'Payment processing' ? 'Confirmed' : latestActive.orderStatus
        )
      )
    : 0;

  return (
    <div className="space-y-6">
      {/* Vivid Welcome Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#14452F] via-[#047857] to-[#0F766E] text-white p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4 min-w-0">
          <img
            src={LOGO_URL}
            alt="Online Doorstep Supermarket logo"
            className="w-16 h-16 rounded-full object-contain bg-white p-0.5 shrink-0 shadow-xs"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#A7F3D0]">Customer Dashboard · {customer.phone}</p>
            <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold truncate">
              Welcome back, {customer.fullName}
            </h2>
            <p className="text-xs text-white/85 mt-0.5 truncate">
              {customer.email} · Nairobi Express Member since {new Date(customer.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onGoShop}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F59E0B] text-[#0F172A] text-xs font-bold hover:bg-[#FBBF24] transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Shop groceries</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>

      <FestiveCustomerGreeting customerName={customer.fullName} />

      {/* Colour-Coded KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Orders',
            value: String(orders.length),
            sub: `${activeOrders.length} active right now`,
            bar: 'bg-[#2563EB]',
            well: 'bg-[#EFF6FF]',
            iconColor: 'text-[#2563EB]',
            valueColor: 'text-[#1E3A8A]',
            icon: Package,
          },
          {
            label: 'Total Spent',
            value: formatKES(totalSpent),
            sub: 'Valid & delivered orders',
            bar: 'bg-[#059669]',
            well: 'bg-[#ECFDF5]',
            iconColor: 'text-[#059669]',
            valueColor: 'text-[#065F46]',
            icon: Wallet,
          },
          {
            label: 'Loyalty Points',
            value: String(customer.loyaltyPoints),
            sub: 'Earn rewards every shop',
            bar: 'bg-[#D97706]',
            well: 'bg-[#FFFBEB]',
            iconColor: 'text-[#D97706]',
            valueColor: 'text-[#92400E]',
            icon: Award,
          },
          {
            label: 'Wishlist Items',
            value: String(wishlistProducts.length),
            sub: `${customer.addresses.length} saved Nairobi address(es)`,
            bar: 'bg-[#E11D48]',
            well: 'bg-[#FFF1F2]',
            iconColor: 'text-[#E11D48]',
            valueColor: 'text-[#9F1239]',
            icon: Heart,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className={`h-1 ${kpi.bar}`} />
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-[#475569]">{kpi.label}</p>
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${kpi.well}`}>
                    <Icon className={`w-4 h-4 ${kpi.iconColor}`} />
                  </div>
                </div>
                <p className={`mt-2 font-display text-2xl sm:text-3xl font-bold tabular-nums ${kpi.valueColor}`}>
                  {kpi.value}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">{kpi.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'overview', label: 'Overview', icon: Package },
          { id: 'orders', label: `My Orders (${orders.length})`, icon: Truck },
          { id: 'hire-purchase', label: `Lipa Mdogo Mdogo (${hpPlans.length})`, icon: CalendarClock },
          { id: 'wishlist', label: `Wishlist (${wishlistProducts.length})`, icon: Heart },
          { id: 'addresses', label: 'Addresses & Alerts', icon: MapPin },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                subTab === t.id
                  ? 'bg-[#047857] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-[#475569] hover:border-[#059669] hover:text-[#047857]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'overview' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-5">
            {latestActive ? (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="h-1 bg-gradient-to-r from-[#2563EB] to-[#059669]" />
                <div className="p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-[#2563EB]">Live Nairobi Delivery</p>
                      <h3 className="mt-0.5 font-display text-lg font-bold text-[#0F172A]">
                        {latestActive.orderNumber} · {latestActive.orderStatus}
                      </h3>
                      <p className="text-xs text-[#475569] mt-0.5">
                        {latestActive.zoneName} · {latestActive.deliveryAddress}
                      </p>
                    </div>
                    <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-4 py-2 text-center">
                      <p className="text-[11px] font-semibold text-[#92400E]">Delivery PIN</p>
                      <p className="font-mono text-lg font-bold text-[#B45309] tabular-nums">
                        {latestActive.deliveryConfirmationCode}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
                    {TRACK_STEPS.map((st, idx) => (
                      <div key={st} className="text-center">
                        <div
                          className={`h-2 rounded-full transition-colors ${
                            idx <= activeIdx ? 'bg-gradient-to-r from-[#059669] to-[#2563EB]' : 'bg-slate-200'
                          }`}
                        />
                        <p
                          className={`mt-1.5 text-[10px] leading-tight ${
                            idx <= activeIdx ? 'text-[#047857] font-bold' : 'text-[#64748B]'
                          }`}
                        >
                          {st}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-3 border-t border-slate-100">
                    <span className="font-medium text-[#475569]">
                      {latestActive.riderName ? `Rider: ${latestActive.riderName}` : 'Awaiting rider assignment'}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setShowLiveMap((prev) => !prev)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] font-bold text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{showLiveMap ? 'Hide GPS Map' : 'Live GPS Map'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onTrackOrder(latestActive.orderNumber)}
                        className="inline-flex items-center gap-1 font-bold text-[#047857] hover:underline cursor-pointer"
                      >
                        <span>Full timeline</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {showLiveMap && (
                    <div className="pt-2">
                      <LiveDeliveryMap order={latestActive} heightClass="h-[280px]" compact />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
                <h3 className="font-display text-base font-bold text-[#0F172A]">No active deliveries</h3>
                <p className="mt-1 text-sm text-[#475569]">Start a new Nairobi grocery order or reorder a past basket below.</p>
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-xs">
              <h3 className="font-display text-base font-bold text-[#0F172A]">Recent Orders</h3>
              {loadingOrders ? (
                <p className="text-xs text-[#475569]">Loading your orders…</p>
              ) : orders.length === 0 ? (
                <p className="text-sm text-[#475569]">You have not placed any orders yet.</p>
              ) : (
                orders.slice(0, 4).map((o) => (
                  <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 last:border-b-0 pb-3 last:pb-0">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-mono text-xs font-bold text-[#1D4ED8]">{o.orderNumber}</p>
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${STATUS_STYLE[o.orderStatus] ?? 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                          {o.orderStatus}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {o.createdAt.slice(0, 10)} · {o.zoneName} · {o.items.length} items
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-[#0F172A] tabular-nums">{formatKES(o.totalAmount)}</span>
                      <button
                        type="button"
                        onClick={() => onReorder(o)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#ECFDF5] border border-[#059669] text-[#047857] text-xs font-bold hover:bg-[#059669] hover:text-white transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reorder</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-xs">
              <h3 className="font-display text-base font-bold text-[#0F172A]">Saved Favourites</h3>
              {wishlistProducts.length === 0 ? (
                <p className="text-xs text-[#475569]">No saved items yet. Tap the heart icon in the shop.</p>
              ) : (
                wishlistProducts.slice(0, 4).map((p) => (
                  <div key={p.id} className="flex items-center gap-3">
                    <img src={p.imageUrl} alt={p.name} className="w-12 h-12 rounded-lg object-cover bg-[#F1F5F9] border border-slate-200" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[#0F172A] truncate">{p.name}</p>
                      <p className="text-xs font-semibold text-[#047857] tabular-nums">{formatKES(p.discountedPrice ?? p.sellingPrice)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddCart(p)}
                      className="px-3 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-bold hover:bg-[#047857] cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="bg-gradient-to-br from-[#ECFDF5] via-[#EFF6FF] to-[#FFFBEB] border border-[#A7F3D0] rounded-2xl p-6 space-y-3 shadow-xs">
              <p className="font-display text-sm font-bold text-[#065F46] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                Active Promo Codes
              </p>
              <div className="space-y-2 text-xs">
                <div className="bg-white/90 border border-[#A7F3D0] rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#047857]">KARIBU10</span>
                  <span className="text-[#334155]">10% off over KSh 1,000</span>
                </div>
                <div className="bg-white/90 border border-[#BFDBFE] rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#1D4ED8]">FRESH200</span>
                  <span className="text-[#334155]">KSh 200 off over KSh 1,800</span>
                </div>
                <div className="bg-white/90 border border-[#FDE68A] rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#B45309]">FREEDEL</span>
                  <span className="text-[#334155]">Free delivery over KSh 1,200</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F1F5F9] text-[#334155]">
              <tr>
                <th className="p-3.5 font-bold">Order</th>
                <th className="p-3.5 font-bold">Date</th>
                <th className="p-3.5 font-bold">Delivery Area</th>
                <th className="p-3.5 font-bold">Status</th>
                <th className="p-3.5 font-bold text-right">Total</th>
                <th className="p-3.5 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-3.5 font-mono font-bold text-[#1D4ED8]">{o.orderNumber}</td>
                  <td className="p-3.5 text-[#475569]">{o.createdAt.slice(0, 10)}</td>
                  <td className="p-3.5 font-medium text-[#0F172A]">{o.zoneName}</td>
                  <td className="p-3.5">
                    <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${STATUS_STYLE[o.orderStatus] ?? 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                      {o.orderStatus}
                    </span>
                  </td>
                  <td className="p-3.5 text-right font-bold text-[#0F172A]">{formatKES(o.totalAmount)}</td>
                  <td className="p-3.5 flex gap-3">
                    <button type="button" onClick={() => onTrackOrder(o.orderNumber)} className="font-semibold text-[#1D4ED8] hover:underline cursor-pointer">
                      Track
                    </button>
                    <button type="button" onClick={() => onReorder(o)} className="font-semibold text-[#047857] hover:underline cursor-pointer">
                      Reorder
                    </button>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#64748B]">No orders placed yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'wishlist' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {wishlistProducts.map((p) => (
            <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3 shadow-xs">
              <img src={p.imageUrl} alt={p.name} className="w-16 h-16 rounded-lg object-cover bg-[#F1F5F9] border border-slate-200" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-[#0F172A] truncate">{p.name}</p>
                <p className="text-xs font-semibold text-[#047857] tabular-nums">{formatKES(p.discountedPrice ?? p.sellingPrice)} · {p.unit}</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => onAddCart(p)} className="px-3 py-1 rounded-lg bg-[#059669] text-white text-xs font-bold hover:bg-[#047857] cursor-pointer">
                    Add to cart
                  </button>
                  <button type="button" onClick={() => onToggleWishlist(p.id)} className="text-xs font-medium text-[#BE123C] hover:underline cursor-pointer">
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
          {wishlistProducts.length === 0 && (
            <div className="sm:col-span-2 lg:col-span-3 bg-white border border-slate-200 rounded-xl p-8 text-sm text-[#475569]">
              Your wishlist is empty. Save favourite items while browsing the Shop.
            </div>
          )}
        </div>
      )}

      {subTab === 'addresses' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
            <h3 className="font-display text-base font-bold text-[#0F172A]">Saved Kenya Delivery Addresses</h3>
            <div className="space-y-2.5">
              {customer.addresses.map((a) => (
                <div key={a.id} className="border border-slate-200 bg-[#F8FAFC] rounded-lg p-3.5 text-xs">
                  <p className="font-bold text-[#0F172A]">{a.label} · {a.county}</p>
                  <p className="text-[#475569] mt-0.5">{a.streetAddress}{a.landmark ? ` (${a.landmark})` : ''}</p>
                </div>
              ))}
              {customer.addresses.length === 0 && (
                <p className="text-xs text-[#64748B]">No saved addresses yet.</p>
              )}
            </div>
            <form onSubmit={handleSaveAddress} className="pt-3 border-t border-slate-200 grid sm:grid-cols-2 gap-3">
              <input value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} placeholder="Label (e.g. Home, Office)" className="h-10 px-3 rounded-lg border border-slate-300 text-xs" />
              <select value={addrZone} onChange={(e) => setAddrZone(e.target.value)} className="h-10 px-2 rounded-lg border border-slate-300 text-xs bg-white">
                {zones.filter((z) => z.active).map((z) => (
                  <option key={z.id} value={z.id}>{z.county} — {z.estate}</option>
                ))}
              </select>
              <input required value={addrStreet} onChange={(e) => setAddrStreet(e.target.value)} placeholder="Street / building / apartment" className="h-10 px-3 rounded-lg border border-slate-300 text-xs" />
              <input value={addrLandmark} onChange={(e) => setAddrLandmark(e.target.value)} placeholder="Landmark (optional)" className="h-10 px-3 rounded-lg border border-slate-300 text-xs" />
              <button type="submit" className="sm:col-span-2 h-10 rounded-lg bg-[#047857] text-white text-xs font-bold hover:bg-[#065F46] cursor-pointer">
                Save delivery address
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
            <h3 className="font-display text-base font-bold text-[#0F172A] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#047857]" />
              Notification Preferences
            </h3>
            <label className="flex items-start justify-between gap-4 text-xs cursor-pointer">
              <div>
                <p className="font-bold text-[#0F172A]">Order & Delivery SMS Updates</p>
                <p className="text-[#475569] mt-0.5">Dispatch alerts, freight updates, and delivery PIN notifications across Kenya.</p>
              </div>
              <input
                type="checkbox"
                checked={customer.smsOptIn}
                onChange={(e) => handlePrefToggle('smsOptIn', e.target.checked)}
                className="accent-[#059669] mt-1"
              />
            </label>
            <label className="flex items-start justify-between gap-4 text-xs cursor-pointer pt-3 border-t border-slate-100">
              <div>
                <p className="font-bold text-[#0F172A]">Promotions & Weekly Deals</p>
                <p className="text-[#475569] mt-0.5">Occasional discount codes and seasonal offers.</p>
              </div>
              <input
                type="checkbox"
                checked={customer.marketingOptIn}
                onChange={(e) => handlePrefToggle('marketingOptIn', e.target.checked)}
                className="accent-[#059669] mt-1"
              />
            </label>
          </div>
        </div>
      )}
      {subTab === 'hire-purchase' && (
        <div className="space-y-4">
          {hpPlans.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
              <p className="font-display text-base font-bold text-[#0F172A]">No Lipa Mdogo Mdogo plans yet</p>
              <p className="text-xs text-[#64748B]">
                Open the Lipa Mdogo Mdogo page in the top navigation to request a 4- or 5-month quote on laptops, phones, furniture, or electronics.
              </p>
            </div>
          ) : (
            hpPlans.map((plan) => (
              <div key={plan.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-base font-bold text-[#14452F]">{plan.quoteNumber}</p>
                    <p className="text-xs text-[#64748B]">
                      {plan.termMonths}-month plan · {plan.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold ${plan.hasOverdue ? 'text-[#BE123C]' : 'text-[#047857]'}`}>
                      {plan.hasOverdue ? 'OVERDUE' : plan.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => setHpModalQuote(plan)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#334155] cursor-pointer"
                    >
                      View Quote
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 text-xs tabular-nums">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                    <p className="text-[#64748B]">Total Price</p>
                    <p className="font-bold text-[#0F172A]">{formatKES(plan.totalHirePurchasePrice)}</p>
                  </div>
                  <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-3">
                    <p className="text-[#065F46]">Paid</p>
                    <p className="font-bold text-[#047857]">{formatKES(plan.totalPaid)}</p>
                  </div>
                  <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] p-3">
                    <p className="text-[#92400E]">Remaining</p>
                    <p className="font-bold text-[#92400E]">{formatKES(plan.remainingBalance)}</p>
                  </div>
                </div>
                <p className="text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
                  {plan.releasePolicy}
                </p>
                {plan.receipts.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5" /> Official Receipts
                    </p>
                    {plan.receipts.map((r) => (
                      <div key={r.receiptNumber} className="flex items-center justify-between text-xs border border-slate-200 rounded-lg px-3 py-2 tabular-nums">
                        <span>
                          <strong className="font-mono text-[#14452F]">{r.receiptNumber}</strong> — Paid {formatKES(r.amountPaid)} · Bal {formatKES(r.balanceAfter)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setHpModalReceipt(r)}
                          className="text-[#14452F] font-semibold hover:underline cursor-pointer"
                        >
                          Receipt
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <HirePurchaseReceiptModal
        plan={hpModalQuote}
        receipt={hpModalReceipt}
        onClose={() => {
          setHpModalQuote(null);
          setHpModalReceipt(null);
        }}
      />
    </div>
  );
}
