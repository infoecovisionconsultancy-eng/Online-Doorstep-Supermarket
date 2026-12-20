import { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, Heart, HelpCircle, Landmark, LocateFixed, MapPin, Package, Search, Truck } from 'lucide-react';
import type { BankAccount, CustomerProfile, DeliveryZone, Order, OrderStatus, PublicProduct, StaffMember } from '../shared/types';
import { api } from '../lib/api';
import { formatKES } from '../utils/commerce';
import { LiveDeliveryMap } from './LiveDeliveryMap';

const TRACK_MILESTONES: OrderStatus[] = [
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

const FAQS = [
  { q: 'Which areas do you deliver to?', a: 'We offer same-day grocery delivery across 15 Nairobi zones, plus insured courier and freight delivery for Furniture, Electronics, and bulk orders to Kiambu, Machakos, Kajiado, Mombasa, Kisumu, Nakuru, Uasin Gishu (Eldoret), Nyeri, and Meru.' },
  { q: 'How does M-Pesa payment work?', a: 'In live production, our backend initiates a Safaricom Daraja STK Push and verifies the callback securely. In this preview environment, M-Pesa runs in sandbox mode so no real funds are charged.' },
  { q: 'How does bank transfer payment work?', a: 'Select Bank Transfer at checkout to view our verified store bank account, Paybill, and SWIFT details. Transfer via EFT, RTGS, PesaLink, or M-Pesa Paybill using your order number as reference, then enter your transfer slip reference on the confirmation or order tracking screen for Finance verification.' },
  { q: 'What is the free delivery threshold?', a: 'Orders above KSh 3,000–4,000 qualify for free delivery within Nairobi. Upcountry courier and freight orders qualify for free delivery from KSh 12,000 (Kiambu) to KSh 45,000 (Mombasa).' },
  { q: 'Can I return damaged or expired items?', a: 'Yes. Report any fresh produce, furniture, electronics, or packaging issue within 24 hours via our Support Centre or your order number for replacement or refund.' },
];

interface OrdersViewProps {
  initialOrderNumber?: string;
  customer: CustomerProfile | null;
  bankAccounts?: BankAccount[];
  onGoAccount: () => void;
}

export function OrdersView({ initialOrderNumber, customer, bankAccounts = [], onGoAccount }: OrdersViewProps) {
  const [query, setQuery] = useState(initialOrderNumber || 'ODS-2026-1001');
  const [tracked, setTracked] = useState<Order | null>(null);
  const [trackErr, setTrackErr] = useState<string | null>(null);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [pinningGps, setPinningGps] = useState(false);
  const [gpsMsg, setGpsMsg] = useState<string | null>(null);
  const [refDraft, setRefDraft] = useState('');
  const [savingRef, setSavingRef] = useState(false);
  const [refMsg, setRefMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const runTrack = async (num: string, silent = false) => {
    const clean = num.trim();
    if (!clean) return;
    if (!silent) {
      setLoading(true);
      setTrackErr(null);
    }
    try {
      const res = await api.trackOrder(clean);
      setTracked(res.order);
    } catch (err) {
      if (!silent) {
        setTracked(null);
        setTrackErr(err instanceof Error ? err.message : 'Order not found.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    const target = initialOrderNumber || 'ODS-2026-1001';
    setQuery(target);
    runTrack(target);
  }, [initialOrderNumber]);

  // Live poll rider GPS location every 10s while order is actively en route
  useEffect(() => {
    if (!tracked) return;
    if (!['Assigned to rider', 'Out for delivery'].includes(tracked.orderStatus)) return;
    const timer = setInterval(() => {
      runTrack(tracked.orderNumber, true);
    }, 10_000);
    return () => clearInterval(timer);
  }, [tracked?.orderNumber, tracked?.orderStatus]);

  const handlePinDropOffGps = () => {
    if (!tracked) return;
    if (!('geolocation' in navigator)) {
      setGpsMsg('Geolocation is not supported in this browser.');
      return;
    }
    setPinningGps(true);
    setGpsMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await api.setOrderDeliveryPin(tracked.id, {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
          setTracked((prev) => (prev ? { ...prev, deliveryCoords: res.deliveryCoords } : prev));
          setGpsMsg('Your exact drop-off GPS pin has been shared with the rider.');
        } catch (err) {
          setGpsMsg(err instanceof Error ? err.message : 'Could not save drop-off pin.');
        } finally {
          setPinningGps(false);
        }
      },
      () => {
        setGpsMsg('Location permission declined. Your street address remains active.');
        setPinningGps(false);
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  useEffect(() => {
    if (customer) {
      api.getMyOrders().then((r) => setMyOrders(r.orders)).catch(() => setMyOrders([]));
    }
  }, [customer]);

  const activeIdx = tracked
    ? Math.max(
        0,
        TRACK_MILESTONES.indexOf(tracked.orderStatus === 'Payment processing' ? 'Confirmed' : tracked.orderStatus)
      )
    : -1;

  return (
    <section className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#14452F]">Orders & Live Tracking</h1>
          <p className="mt-1 text-sm text-[#55635B]">Enter any order number (try <span className="font-mono">ODS-2026-1001</span>) to see live status and timeline.</p>
        </div>
        <button
          type="button"
          onClick={onGoAccount}
          className="text-sm font-medium text-[#14452F] hover:underline cursor-pointer"
        >
          {customer ? `Signed in as ${customer.fullName}` : 'Sign in for order history'}
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runTrack(query);
        }}
        className="flex gap-2 max-w-lg"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#55635B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ODS-2026-1001"
            aria-label="Order number"
            className="w-full h-11 pl-9 pr-3 rounded-lg border border-[#E0E7E2] bg-white text-sm font-mono"
          />
        </div>
        <button type="submit" disabled={loading} className="px-5 h-11 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer">
          {loading ? 'Checking…' : 'Track'}
        </button>
      </form>

      {trackErr && <p className="text-sm text-[#9A3412]">{trackErr}</p>}

      {tracked && (
        <div className="bg-white border border-[#E0E7E2] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E0E7E2] pb-5">
            <div>
              <p className="text-xs font-mono text-[#55635B]">{tracked.orderNumber}</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#14452F]">{tracked.orderStatus}</h2>
              <p className="text-sm text-[#55635B] mt-1">
                {tracked.zoneName} · {tracked.deliveryAddress}
                {tracked.riderName ? ` · Rider: ${tracked.riderName}` : ''}
              </p>
            </div>
            <div className="text-right tabular-nums">
              <p className="text-xs text-[#55635B]">Total</p>
              <p className="text-xl font-bold text-[#17201B]">{formatKES(tracked.totalAmount)}</p>
              <p className="text-xs text-[#1F6E4A] mt-0.5">Payment: {tracked.paymentStatus}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-9 gap-2">
            {TRACK_MILESTONES.map((stage, i) => {
              const done = i <= activeIdx && !['Cancelled', 'Returned', 'Refunded'].includes(tracked.orderStatus);
              return (
                <div key={stage} className="text-center">
                  <div className={`h-1.5 rounded-full ${done ? 'bg-[#14452F]' : 'bg-[#E0E7E2]'}`} />
                  <p className={`mt-1.5 text-[10px] leading-tight ${done ? 'text-[#14452F] font-semibold' : 'text-[#55635B]'}`}>
                    {stage}
                  </p>
                </div>
              );
            })}
          </div>

          {tracked.paymentMethod === 'bank_transfer' && tracked.paymentStatus !== 'Successful' && (() => {
            const activeBanks = bankAccounts.filter((b) => b.active);
            const matchedBank =
              activeBanks.find((b) => b.id === tracked.bankAccountId) ??
              activeBanks.find((b) => b.accountNumber === tracked.bankAccountNumber) ??
              activeBanks.find((b) => b.isDefault) ??
              activeBanks[0] ??
              null;
            return (
              <div className="rounded-xl border border-[#2563EB]/30 bg-[#EFF6FF]/60 p-4 text-xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-[#1E3A8A] text-sm flex items-center gap-1.5">
                    <Landmark className="w-4 h-4 shrink-0" />
                    <span>Bank Transfer Payment Pending ({tracked.paymentStatus})</span>
                  </p>
                  <span className="font-mono text-[#1E3A8A]">Current ref: <strong>{tracked.paymentReference || 'Not submitted'}</strong></span>
                </div>
                {matchedBank && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#17201B]">
                    <span><strong>{matchedBank.bankName}</strong> · {matchedBank.accountName}</span>
                    <span className="font-mono">Acct: <strong>{matchedBank.accountNumber}</strong></span>
                    <button
                      type="button"
                      onClick={() => copyText('ord-acct', matchedBank.accountNumber)}
                      className="inline-flex items-center gap-1 text-[#1E3A8A] underline cursor-pointer"
                    >
                      {copiedKey === 'ord-acct' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedKey === 'ord-acct' ? 'Copied' : 'Copy acct'}
                    </button>
                    {matchedBank.paybillOrTill && (
                      <span className="font-mono">Paybill: <strong>{matchedBank.paybillOrTill}</strong></span>
                    )}
                    <span className="font-semibold text-[#14452F] tabular-nums">Due: {formatKES(tracked.totalAmount)}</span>
                  </div>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!refDraft.trim()) return;
                    setSavingRef(true);
                    setRefMsg(null);
                    try {
                      const res = await api.submitBankReference(tracked.orderNumber, refDraft.trim());
                      setTracked(res.order);
                      setRefDraft('');
                      setRefMsg(`Reference ${res.order.paymentReference} submitted for Finance verification.`);
                    } catch (err) {
                      setRefMsg(err instanceof Error ? err.message : 'Could not update reference.');
                    } finally {
                      setSavingRef(false);
                    }
                  }}
                  className="flex flex-wrap gap-2 pt-1"
                >
                  <input
                    value={refDraft}
                    onChange={(e) => setRefDraft(e.target.value)}
                    placeholder="Enter bank transfer / slip reference (e.g. KCB-FT260188)"
                    aria-label="Bank transfer reference number"
                    className="flex-1 min-w-[220px] h-9 px-3 rounded-lg border border-[#2563EB]/30 bg-white text-xs font-mono"
                  />
                  <button
                    type="submit"
                    disabled={savingRef}
                    className="h-9 px-4 rounded-lg bg-[#1E3A8A] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {savingRef ? 'Submitting…' : 'Submit reference'}
                  </button>
                </form>
                {refMsg && <p className="text-[11px] font-medium text-[#1E3A8A]">{refMsg}</p>}
              </div>
            );
          })()}

          <div className="space-y-3">
            <LiveDeliveryMap order={tracked} heightClass="h-[360px]" />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="text-[#55635B]">
                {gpsMsg || 'Optional: share your exact current GPS pin so the Nairobi rider finds your gate faster.'}
              </p>
              <button
                type="button"
                disabled={pinningGps}
                onClick={handlePinDropOffGps}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#14452F] text-[#14452F] font-semibold hover:bg-[#14452F] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                {pinningGps ? 'Locating…' : 'Pin my drop-off GPS'}
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6 pt-2">
            <div>
              <h3 className="text-sm font-semibold text-[#17201B] mb-2">Items ({tracked.items.length})</h3>
              <ul className="space-y-1.5 text-sm tabular-nums">
                {tracked.items.map((item) => (
                  <li key={`${item.productId}-${item.sku}`} className="flex justify-between text-[#55635B]">
                    <span>{item.quantity}× {item.name}</span>
                    <span>{formatKES(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#17201B] mb-2">Activity timeline</h3>
              <ul className="space-y-2.5 text-xs">
                {tracked.activity.map((ev, idx) => (
                  <li key={idx} className="flex gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1F6E4A] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-[#17201B]">{ev.status} — {ev.note}</p>
                      <p className="text-[#55635B]">{new Date(ev.at).toLocaleString()} · {ev.actor}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {myOrders.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-xl font-bold text-[#17201B]">Your Order History</h2>
          <div className="grid gap-3">
            {myOrders.map((o) => (
              <div key={o.id} className="bg-white border border-[#E0E7E2] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-semibold text-[#14452F]">{o.orderNumber}</p>
                  <p className="text-xs text-[#55635B]">{o.createdAt.slice(0, 10)} · {o.orderStatus} · {o.items.length} items</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-semibold text-sm tabular-nums">{formatKES(o.totalAmount)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(o.orderNumber);
                      runTrack(o.orderNumber);
                    }}
                    className="text-xs font-medium text-[#14452F] hover:underline cursor-pointer"
                  >
                    View status
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

interface AccountViewProps {
  customer: CustomerProfile | null;
  staffUser: StaffMember | null;
  products: PublicProduct[];
  zones: DeliveryZone[];
  wishlistIds: string[];
  onAuthSuccess: (kind: 'customer' | 'staff', user: CustomerProfile | StaffMember, token: string) => void;
  onLogout: () => void;
  onAddCart: (product: PublicProduct) => void;
  onToggleWishlist: (productId: string) => void;
}

export function AccountView({
  customer,
  staffUser,
  products,
  zones,
  wishlistIds,
  onAuthSuccess,
  onLogout,
  onAddCart,
  onToggleWishlist,
}: AccountViewProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [addrStreet, setAddrStreet] = useState('');
  const [addrZone, setAddrZone] = useState(zones.find((z) => z.active)?.id || '');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const res = await api.login({ email, password });
      onAuthSuccess(res.kind, res.user, res.token);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const res = await api.register({ fullName, email, phone, password });
      onAuthSuccess('customer', res.user, res.token);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  const handleAddAddr = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.addAddress({
        label: zones.find((z) => z.id === addrZone)?.estate || 'Home',
        zoneId: addrZone,
        streetAddress: addrStreet,
        landmark: '',
        phone: customer?.phone || '',
      });
      onAuthSuccess('customer', res.user, '');
      setAddrStreet('');
      setNotice('Delivery address saved.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not save address.');
    }
  };

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <section className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-10 grid lg:grid-cols-12 gap-8">
      <div className="lg:col-span-6">
        {!customer && !staffUser ? (
          <div className="bg-white border border-[#E0E7E2] rounded-2xl p-6 sm:p-8">
            <h1 className="font-display text-2xl font-bold text-[#14452F]">Customer Account</h1>
            <div className="mt-4 flex gap-2 border-b border-[#E0E7E2] pb-3">
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${authTab === 'login' ? 'bg-[#14452F] text-white' : 'text-[#55635B]'}`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('register')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${authTab === 'register' ? 'bg-[#14452F] text-white' : 'text-[#55635B]'}`}
              >
                Create account
              </button>
            </div>

            {authTab === 'login' ? (
              <form onSubmit={handleLogin} className="mt-5 space-y-4">
                <input type="email" required placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                <input type="password" required placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                <button type="submit" className="w-full h-11 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer">Sign in</button>
                <p className="text-xs text-[#55635B]">
                  Demo customer: <span className="font-mono">amina.demo@doorstep.co.ke</span> / <span className="font-mono">Customer123!</span>
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="mt-5 space-y-4">
                <input required placeholder="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                <input type="email" required placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                <input required placeholder="Kenyan mobile (e.g. 0712 345 678)" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                <input type="password" required minLength={6} placeholder="Create password (6+ chars)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                <button type="submit" className="w-full h-11 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer">Register</button>
              </form>
            )}
            {notice && <p className="mt-3 text-xs text-[#9A3412]">{notice}</p>}
          </div>
        ) : (
          <div className="bg-white border border-[#E0E7E2] rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-[#1F6E4A] font-medium">{staffUser ? staffUser.role : 'Verified Customer Profile'}</p>
                <h1 className="font-display text-2xl font-bold text-[#14452F]">{(customer ?? staffUser)!.fullName}</h1>
                <p className="text-sm text-[#55635B]">{(customer ?? staffUser)!.email}</p>
              </div>
              <button type="button" onClick={onLogout} className="px-3.5 py-1.5 rounded-lg border border-[#E0E7E2] text-xs font-medium cursor-pointer">
                Sign out
              </button>
            </div>
            {customer && (
              <>
                <div className="pt-4 border-t border-[#E0E7E2]">
                  <p className="text-sm font-semibold text-[#17201B] flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#14452F]" />
                    Saved Addresses ({customer.addresses.length})
                  </p>
                  <div className="mt-2 space-y-2">
                    {customer.addresses.map((a) => (
                      <div key={a.id} className="text-xs bg-[#F8FAF8] border border-[#E0E7E2] rounded-lg p-3">
                        <p className="font-semibold text-[#17201B]">{a.label} — {a.county}</p>
                        <p className="text-[#55635B]">{a.streetAddress}</p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleAddAddr} className="mt-3 flex flex-col sm:flex-row gap-2">
                    <select value={addrZone} onChange={(e) => setAddrZone(e.target.value)} className="h-9 px-2 rounded-lg border border-[#E0E7E2] text-xs bg-white">
                      {zones.filter((z) => z.active).map((z) => (
                        <option key={z.id} value={z.id}>{z.county} — {z.estate}</option>
                      ))}
                    </select>
                    <input value={addrStreet} onChange={(e) => setAddrStreet(e.target.value)} placeholder="Street / building" className="flex-1 h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs" />
                    <button type="submit" className="h-9 px-3 rounded-lg bg-[#14452F] text-white text-xs font-medium cursor-pointer">Save</button>
                  </form>
                </div>
                {notice && <p className="text-xs text-[#1F6E4A]">{notice}</p>}
              </>
            )}
          </div>
        )}
      </div>

      {/* Wishlist */}
      <div className="lg:col-span-6 space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#17201B] flex items-center gap-2">
          <Heart className="w-5 h-5 text-[#14452F]" />
          Saved Wishlist ({wishlistProducts.length})
        </h2>
        {wishlistProducts.length === 0 ? (
          <div className="bg-white border border-[#E0E7E2] rounded-2xl p-8 text-sm text-[#55635B]">
            Tap the heart icon on any product to keep favourites handy for your next shop.
          </div>
        ) : (
          <div className="space-y-3">
            {wishlistProducts.map((p) => (
              <div key={p.id} className="bg-white border border-[#E0E7E2] rounded-xl p-3 flex items-center gap-3">
                <img src={p.imageUrl} alt={p.name} className="w-14 h-14 rounded-lg object-cover bg-[#F2F7F4]" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#17201B] truncate">{p.name}</p>
                  <p className="text-xs text-[#55635B] tabular-nums">{formatKES(p.discountedPrice ?? p.sellingPrice)} · {p.unit}</p>
                </div>
                <button type="button" onClick={() => onAddCart(p)} className="px-3 py-1.5 rounded-lg bg-[#14452F] text-white text-xs font-medium cursor-pointer">Add</button>
                <button type="button" onClick={() => onToggleWishlist(p.id)} className="text-xs text-[#55635B] hover:underline cursor-pointer">Remove</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function SupportView() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [category, setCategory] = useState('Order Issue');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const res = await api.submitTicket({ customerName: name, customerEmail: email, customerPhone: phone, orderNumber, category, subject, message });
      setNotice(`Ticket ${res.ticket.ticketNumber} created. Our support team will reply promptly.`);
      setSubject('');
      setMessage('');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to send ticket.');
    }
  };

  return (
    <section className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-10 grid lg:grid-cols-12 gap-8">
      <div className="lg:col-span-7 bg-white border border-[#E0E7E2] rounded-2xl p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-[#14452F]">Customer Support Centre</h1>
        <p className="mt-1 text-sm text-[#55635B]">Questions about an order, refund, or delivery slot? Send a ticket below.</p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <input required placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} className="h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
            <input type="email" required placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <input placeholder="Phone (+254...)" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
            <input placeholder="Order # (optional)" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} className="h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm bg-white">
              <option>Order Issue</option>
              <option>Delivery</option>
              <option>Refund Request</option>
              <option>Product Enquiry</option>
              <option>General</option>
            </select>
          </div>
          <input required placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
          <textarea required rows={4} placeholder="Describe how we can help..." value={message} onChange={(e) => setMessage(e.target.value)} className="w-full p-3 rounded-lg border border-[#E0E7E2] text-sm" />
          <button type="submit" className="px-6 py-2.5 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer">Submit ticket</button>
          {notice && <p className="text-sm text-[#1F6E4A]">{notice}</p>}
        </form>
      </div>
      <div className="lg:col-span-5 space-y-4">
        <h2 className="font-display text-xl font-bold text-[#17201B] flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-[#14452F]" />
          Frequently Asked Questions
        </h2>
        {FAQS.map((f) => (
          <div key={f.q} className="bg-white border border-[#E0E7E2] rounded-xl p-4">
            <p className="text-sm font-semibold text-[#17201B]">{f.q}</p>
            <p className="mt-1.5 text-xs text-[#55635B] leading-relaxed">{f.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function PolicyView({ initialTab = 'delivery' }: { initialTab?: string }) {
  const [tab, setTab] = useState(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { id: 'delivery', label: 'Delivery & Returns' },
          { id: 'privacy', label: 'Privacy Policy' },
          { id: 'terms', label: 'Terms & Conditions' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${tab === t.id ? 'bg-[#14452F] text-white' : 'bg-white border border-[#E0E7E2] text-[#55635B]'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="bg-white border border-[#E0E7E2] rounded-2xl p-8 space-y-4 text-sm leading-relaxed text-[#55635B]">
        {tab === 'delivery' && (
          <>
            <h1 className="font-display text-2xl font-bold text-[#14452F] flex items-center gap-2"><Truck className="w-5 h-5" /> Delivery & Returns Policy</h1>
            <p>Online Doorstep Supermarket delivers across active service areas within Nairobi (Kilimani, Westlands, Karen, Runda, South B/C, and CBD/Upper Hill) within your selected time slot. Orders above the zone threshold qualify for free delivery.</p>
            <p>Fresh produce, dairy, meat, and sealed pantry products damaged or defective on arrival may be reported within 24 hours via our Support Centre for replacement or refund.</p>
          </>
        )}
        {tab === 'privacy' && (
          <>
            <h1 className="font-display text-2xl font-bold text-[#14452F] flex items-center gap-2"><Package className="w-5 h-5" /> Privacy & Data Protection</h1>
            <p>We follow data minimisation principles aligned with Kenya&apos;s Data Protection Act. We collect only the contact and delivery details needed to fulfil orders and never store raw payment card numbers.</p>
            <p>When you connect Gmail for the Digests reader, your permission token stays in browser memory only and is never stored on disk or shared with third parties.</p>
            <p>GPS delivery tracking is optional and requires explicit, revocable browser location consent. Map and routing features integrate Google Maps Platform subject to the Google Maps End User Additional Terms of Service.</p>
          </>
        )}
        {tab === 'terms' && (
          <>
            <h1 className="font-display text-2xl font-bold text-[#14452F]">Terms & Conditions</h1>
            <p>All catalogue prices are displayed in Kenyan Shillings (KES) and recalculated authoritatively on the server at checkout. Promotions are subject to minimum spend and expiry validation.</p>
            <p>Payment integrations in this environment operate in sandbox mode unless valid merchant credentials are configured by the store administrator. Delivery map and routing views use Google Maps Platform features and are subject to the Google Maps Terms of Service.</p>
          </>
        )}
      </div>
    </section>
  );
}
