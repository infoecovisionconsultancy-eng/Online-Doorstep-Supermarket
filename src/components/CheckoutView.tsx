import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Landmark,
  MapPin,
  Smartphone,
  Wallet,
} from 'lucide-react';
import type {
  BankAccount,
  Branch,
  CustomerProfile,
  DeliveryLocation,
  DeliveryZone,
  Order,
  PaymentMethod,
  Promotion,
  PublicProduct,
} from '../shared/types';
import type { LocalCartItem } from './CartDrawer';
import { api } from '../lib/api';
import { calculateCartTotals, formatKES, validatePromoCode } from '../utils/commerce';
import {
  LOCATION_CATEGORY_META,
  SUPPORTED_COUNTIES,
  UPCOMING_COUNTIES,
  calculateDynamicDeliveryFee,
  calculateTransportCommission,
  extractNeighbourhoodsForZone,
  isZoneCheckoutAllowed,
} from '../utils/locations';
import { LocationPinPicker } from './LocationPinPicker';

interface CheckoutViewProps {
  items: LocalCartItem[];
  products: PublicProduct[];
  zones: DeliveryZone[];
  branches: Branch[];
  locations: DeliveryLocation[];
  bankAccounts: BankAccount[];
  selectedZoneId: string;
  appliedPromo: Promotion | null;
  customer: CustomerProfile | null;
  onSelectZone: (zoneId: string) => void;
  onOrderComplete: (order: Order) => void;
  onBack: () => void;
  onTrackOrder: (orderNumber: string) => void;
}

const TIME_SLOTS = [
  '8:00 AM – 10:00 AM',
  '10:00 AM – 12:00 PM',
  '12:00 PM – 2:00 PM',
  '2:00 PM – 4:00 PM',
  '4:00 PM – 6:00 PM',
  '6:00 PM – 8:00 PM',
];

export function CheckoutView({
  items,
  products,
  zones,
  branches,
  locations,
  bankAccounts,
  selectedZoneId,
  appliedPromo,
  customer,
  onSelectZone,
  onOrderComplete,
  onBack,
  onTrackOrder,
}: CheckoutViewProps) {
  const activeZones = zones.filter((z) => z.active);
  const [step, setStep] = useState(1);
  const [idempotencyKey] = useState(() => `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  const [customerName, setCustomerName] = useState(customer?.fullName || '');
  const [customerEmail, setCustomerEmail] = useState(customer?.email || '');
  const [customerPhone, setCustomerPhone] = useState(customer?.phone || '');

  // Dependent location directory selections
  const [county, setCounty] = useState<string>('Nairobi');
  const [zoneId, setZoneId] = useState(selectedZoneId || activeZones[0]?.id || '');
  const [neighbourhood, setNeighbourhood] = useState<string>(
    customer?.addresses[0]?.estate || activeZones[0]?.estate || ''
  );
  const [manualNeighbourhood, setManualNeighbourhood] = useState(false);
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string>('');
  const [manualLandmarkMode, setManualLandmarkMode] = useState(false);
  const [landmark, setLandmark] = useState(customer?.addresses[0]?.landmark || '');
  const [deliveryAddress, setDeliveryAddress] = useState(customer?.addresses[0]?.streetAddress || '');
  const [deliveryCoords, setDeliveryCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);

  const [deliveryDate, setDeliveryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[2]);
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [contactBeforeArrival, setContactBeforeArrival] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mpesa');
  const [mpesaPhone, setMpesaPhone] = useState(customer?.phone || '');
  const [bankReference, setBankReference] = useState('');
  const [selectedBankId, setSelectedBankId] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<string | undefined>(undefined);
  const [confirmBankRef, setConfirmBankRef] = useState('');
  const [savingConfirmRef, setSavingConfirmRef] = useState(false);
  const [confirmRefMsg, setConfirmRefMsg] = useState<string | null>(null);
  const [mpesaStatus, setMpesaStatus] = useState<{ configured: boolean; liveReady: boolean; environment: 'sandbox' | 'production' }>({
    configured: false,
    liveReady: false,
    environment: 'sandbox',
  });

  useEffect(() => {
    fetch('/api/payments/mpesa/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((st) => {
        if (st && typeof st.configured === 'boolean') setMpesaStatus(st);
      })
      .catch(() => {
        // Keep honest sandbox default if check fails
      });
  }, []);

  const activeBanks = bankAccounts.filter((b) => b.active);
  const defaultBank = activeBanks.find((b) => b.isDefault) ?? activeBanks[0] ?? null;
  const chosenBank = activeBanks.find((b) => b.id === selectedBankId) ?? defaultBank;

  const isCountySupported = (SUPPORTED_COUNTIES as readonly string[]).includes(county);
  const countyZones = useMemo(() => {
    const matches = zones.filter((z) => z.county.toLowerCase() === county.toLowerCase());
    return matches.length > 0 ? matches : zones;
  }, [zones, county]);
  const selectedZone = countyZones.find((z) => z.id === zoneId) ?? zones.find((z) => z.id === zoneId) ?? activeZones[0] ?? null;
  const assignedBranch = useMemo(
    () => branches.find((b) => b.id === selectedZone?.branchId) ?? branches[0],
    [branches, selectedZone]
  );

  const zoneNeighbourhoods = useMemo(
    () => (selectedZone ? extractNeighbourhoodsForZone(selectedZone, locations) : []),
    [selectedZone, locations]
  );

  const landmarkOptions = useMemo(() => {
    if (!selectedZone) return [];
    const inZone = locations.filter((l) => l.active && l.zoneId === selectedZone.id);
    if (!neighbourhood || manualNeighbourhood) return inZone;
    const exactHood = inZone.filter((l) => l.neighbourhood.toLowerCase() === neighbourhood.toLowerCase());
    const othersInZone = inZone.filter((l) => l.neighbourhood.toLowerCase() !== neighbourhood.toLowerCase());
    return [...exactHood, ...othersInZone];
  }, [locations, selectedZone, neighbourhood, manualNeighbourhood]);

  const zoneCheck = isCountySupported
    ? isZoneCheckoutAllowed(selectedZone, false)
    : {
        allowed: false,
        reason: `${county} County delivery is coming soon. Orders outside active counties require administrator approval.`,
      };

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const resolved = items
    .map((ci) => {
      const p = products.find((x) => x.id === ci.productId);
      if (!p) return null;
      const v = ci.variationId ? p.variations.find((x) => x.id === ci.variationId) : undefined;
      const unitPrice = (p.discountedPrice ?? p.sellingPrice) + (v?.priceDelta ?? 0);
      return { ...ci, name: p.name, unitPrice, lineTotal: unitPrice * ci.quantity };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const baseTotals = calculateCartTotals({
    items: resolved,
    promo: appliedPromo,
    zone: selectedZone,
  });
  const promoCheck = appliedPromo ? validatePromoCode(appliedPromo, baseTotals.subtotal) : null;
  const hasHeavyItems = items.some((ci) => {
    const p = products.find((x) => x.id === ci.productId);
    return Boolean(p && (p.categoryId === 'cat-furniture' || p.subcategory === 'Major Appliances' || p.subcategory === 'Televisions'));
  });
  const feeBreakdown = calculateTransportCommission({
    zone: selectedZone,
    subtotalAfterDiscount: Math.max(0, baseTotals.subtotal - baseTotals.discountAmount),
    distanceKm,
    hasHeavyItems,
    promoFreeDelivery: Boolean(promoCheck?.valid && promoCheck.freeDelivery),
  });
  void calculateDynamicDeliveryFee;
  const totalPayable = Math.max(0, baseTotals.subtotal - baseTotals.discountAmount + feeBreakdown.totalFee);

  const handleCountyChange = (newCounty: string) => {
    setCounty(newCounty);
    const matching = zones.filter((z) => z.county.toLowerCase() === newCounty.toLowerCase());
    const firstZone = matching.find((z) => z.active) ?? matching[0];
    if (firstZone) {
      handleZoneChange(firstZone.id);
    }
  };

  const handleZoneChange = (newZoneId: string) => {
    setZoneId(newZoneId);
    onSelectZone(newZoneId);
    const z = zones.find((x) => x.id === newZoneId);
    const hoods = z ? extractNeighbourhoodsForZone(z, locations) : [];
    setNeighbourhood(hoods[0] || z?.estate || '');
    setManualNeighbourhood(false);
    setSelectedLandmarkId('');
    setManualLandmarkMode(false);
    setDistanceKm(null);
  };

  const handleLandmarkSelect = (locId: string) => {
    setSelectedLandmarkId(locId);
    if (locId === '__manual__') {
      setManualLandmarkMode(true);
      setLandmark('');
      return;
    }
    setManualLandmarkMode(false);
    const matched = locations.find((l) => l.id === locId);
    if (matched) {
      setLandmark(matched.name);
      if (matched.neighbourhood) setNeighbourhood(matched.neighbourhood);
      // Use landmark coords only as optional map helper preview (mall/supermarket is landmark, not residential address)
      if (matched.lat != null && matched.lng != null && !deliveryCoords) {
        setDeliveryCoords({ lat: matched.lat, lng: matched.lng });
      }
    } else {
      setLandmark('');
    }
  };

  if (placedOrder) {
    return (
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white border border-[#E0E7E2] rounded-2xl p-8 text-center">
          <CheckCircle2 className="w-12 h-12 text-[#1F6E4A] mx-auto" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[#14452F]">
            Order {placedOrder.orderNumber} Confirmed
          </h1>
          <p className="mt-2 text-sm text-[#55635B]">
            Thank you, {placedOrder.customerName}. Your groceries are reserved for {placedOrder.deliveryDate} ({placedOrder.timeSlot}).
          </p>
          <div className="mt-6 bg-[#F2F7F4] rounded-xl p-5 text-left text-sm space-y-2 tabular-nums">
            <div className="flex justify-between gap-3">
              <span className="text-[#55635B]">Delivery zone</span>
              <span className="font-medium text-[#17201B] text-right">{placedOrder.zoneName}</span>
            </div>
            {placedOrder.neighbourhood && (
              <div className="flex justify-between gap-3">
                <span className="text-[#55635B]">Neighbourhood</span>
                <span className="font-medium text-[#17201B]">{placedOrder.neighbourhood}</span>
              </div>
            )}
            {placedOrder.landmark && (
              <div className="flex justify-between gap-3">
                <span className="text-[#55635B]">Nearby landmark</span>
                <span className="font-medium text-[#17201B] text-right">{placedOrder.landmark}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#55635B]">Delivery PIN (give to rider)</span>
              <span className="font-mono font-semibold text-[#14452F]">{placedOrder.deliveryConfirmationCode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#55635B]">Payment reference</span>
              <span className="font-mono text-xs text-[#17201B]">{placedOrder.paymentReference}</span>
            </div>
            <div className="flex justify-between font-bold text-[#14452F] pt-2 border-t border-[#E0E7E2]">
              <span>Total payable</span>
              <span>{formatKES(placedOrder.totalAmount)}</span>
            </div>
          </div>
          {placedOrder.paymentMethod === 'bank_transfer' && (() => {
            const matchedBank =
              activeBanks.find((b) => b.id === placedOrder.bankAccountId) ??
              activeBanks.find((b) => b.accountNumber === placedOrder.bankAccountNumber) ??
              chosenBank;
            return (
              <div className="mt-5 rounded-xl border border-[#2563EB]/30 bg-[#EFF6FF]/60 p-4 text-left text-xs space-y-2.5">
                <div className="flex items-center gap-2 text-[#1E3A8A] font-semibold text-sm">
                  <Landmark className="w-4 h-4 shrink-0" />
                  <span>Complete Your Bank Transfer</span>
                </div>
                {matchedBank ? (
                  <div className="space-y-1.5 text-[#17201B]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span><strong>{matchedBank.bankName}</strong> · {matchedBank.accountName}</span>
                      <button
                        type="button"
                        onClick={() => copyText('cf-acct', matchedBank.accountNumber)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#2563EB]/30 bg-white text-[#1E3A8A] font-medium cursor-pointer"
                      >
                        {copiedKey === 'cf-acct' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedKey === 'cf-acct' ? 'Copied' : 'Copy Acct'}
                      </button>
                    </div>
                    <p className="font-mono">
                      Account: <strong>{matchedBank.accountNumber}</strong> ({matchedBank.currency})
                      {matchedBank.branchName ? ` · ${matchedBank.branchName}` : ''}
                    </p>
                    {matchedBank.paybillOrTill && (
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                        <span>M-Pesa Paybill: <strong>{matchedBank.paybillOrTill}</strong> · Ref: <strong>{placedOrder.orderNumber}</strong></span>
                        <button
                          type="button"
                          onClick={() => copyText('cf-pb', matchedBank.paybillOrTill || '')}
                          className="text-[#1E3A8A] underline cursor-pointer font-sans"
                        >
                          {copiedKey === 'cf-pb' ? 'Copied' : 'Copy Paybill'}
                        </button>
                      </div>
                    )}
                    {matchedBank.swiftCode && <p className="font-mono text-[#55635B]">SWIFT: {matchedBank.swiftCode}</p>}
                  </div>
                ) : (
                  <p className="text-[#55635B]">Transfer the total amount to our store bank account and enter your reference below.</p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#2563EB]/20">
                  <span className="font-semibold text-[#1E3A8A] tabular-nums">Amount to transfer: {formatKES(placedOrder.totalAmount)}</span>
                  <button
                    type="button"
                    onClick={() => copyText('cf-amt', String(placedOrder.totalAmount))}
                    className="text-[#1E3A8A] underline cursor-pointer"
                  >
                    {copiedKey === 'cf-amt' ? 'Copied' : 'Copy amount'}
                  </button>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!confirmBankRef.trim()) return;
                    setSavingConfirmRef(true);
                    setConfirmRefMsg(null);
                    try {
                      const res = await api.submitBankReference(placedOrder.orderNumber, confirmBankRef.trim());
                      setPlacedOrder(res.order);
                      setConfirmRefMsg(`Saved reference ${res.order.paymentReference}. Finance will verify and confirm your order.`);
                      setConfirmBankRef('');
                    } catch (err) {
                      setConfirmRefMsg(err instanceof Error ? err.message : 'Could not save reference.');
                    } finally {
                      setSavingConfirmRef(false);
                    }
                  }}
                  className="pt-2 flex flex-wrap gap-2"
                >
                  <input
                    value={confirmBankRef}
                    onChange={(e) => setConfirmBankRef(e.target.value)}
                    placeholder="Enter bank transfer / slip ref (e.g. KCB-FT260188)"
                    className="flex-1 min-w-[200px] h-9 px-3 rounded-lg border border-[#2563EB]/30 bg-white text-xs font-mono"
                  />
                  <button
                    type="submit"
                    disabled={savingConfirmRef}
                    className="h-9 px-3.5 rounded-lg bg-[#1E3A8A] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {savingConfirmRef ? 'Saving…' : 'Submit reference'}
                  </button>
                </form>
                {confirmRefMsg && <p className="text-[11px] font-medium text-[#1E3A8A]">{confirmRefMsg}</p>}
              </div>
            );
          })()}
          {paymentNotice && (
            <p className="mt-4 text-xs text-[#55635B] bg-[#F8FAF8] border border-[#E0E7E2] rounded-lg p-3">
              {paymentNotice}
            </p>
          )}
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onTrackOrder(placedOrder.orderNumber)}
              className="px-5 py-2.5 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer"
            >
              Track order
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-2.5 rounded-lg border border-[#E0E7E2] text-sm font-medium text-[#17201B] cursor-pointer"
            >
              Continue shopping
            </button>
          </div>
        </div>
      </section>
    );
  }

  const submitOrder = async () => {
    setError(null);
    if (!zoneCheck.allowed) {
      setError(zoneCheck.reason || 'Delivery is unavailable in the selected area.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createOrder({
        idempotencyKey,
        customerName,
        customerEmail,
        customerPhone,
        zoneId,
        county,
        neighbourhood: neighbourhood.trim(),
        landmarkLocationId: selectedLandmarkId && selectedLandmarkId !== '__manual__' ? selectedLandmarkId : null,
        deliveryAddress,
        landmark,
        distanceKm: distanceKm ?? undefined,
        deliveryCoords: deliveryCoords ?? undefined,
        deliveryDate,
        timeSlot,
        deliveryInstructions,
        contactBeforeArrival,
        paymentMethod,
        mpesaPhone: paymentMethod === 'mpesa' ? mpesaPhone || customerPhone : undefined,
        bankAccountId: paymentMethod === 'bank_transfer' ? chosenBank?.id : undefined,
        bankReference: paymentMethod === 'bank_transfer' ? bankReference : undefined,
        promoCode: appliedPromo?.code,
        items,
      });
      setPlacedOrder(res.order);
      setPaymentNotice(res.paymentNotice);
      setStep(6);
      onOrderComplete(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit order.');
    } finally {
      setSubmitting(false);
    }
  };

  const STEPS = ['Customer', 'Address & Pin', 'Time slot', 'Instructions', 'Payment'];

  return (
    <section className="max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#55635B] hover:text-[#14452F] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to shopping</span>
      </button>

      <h1 className="font-display text-3xl font-bold text-[#14452F]">Checkout</h1>

      <div className="mt-5 mb-8 flex flex-wrap gap-2">
        {STEPS.map((label, idx) => {
          const n = idx + 1;
          return (
            <button
              key={label}
              type="button"
              onClick={() => n <= step && setStep(n)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                step === n
                  ? 'bg-[#14452F] text-white'
                  : n < step
                    ? 'bg-[#E6F0EA] text-[#14452F]'
                    : 'bg-white border border-[#E0E7E2] text-[#55635B]'
              }`}
            >
              {n}. {label}
            </button>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E0E7E2] rounded-2xl p-6 sm:p-8 space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-[#17201B]">1. Customer information</h2>
              <div>
                <label htmlFor="co-name" className="block text-xs font-medium text-[#55635B] mb-1">Full name</label>
                <input id="co-name" required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="e.g. Amina Hassan" className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="co-email" className="block text-xs font-medium text-[#55635B] mb-1">Email address</label>
                  <input id="co-email" type="email" required value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="you@example.com" className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                </div>
                <div>
                  <label htmlFor="co-phone" className="block text-xs font-medium text-[#55635B] mb-1">Kenyan mobile number</label>
                  <input id="co-phone" required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="0712 345 678" className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!customerName.trim() || !customerEmail.includes('@') || customerPhone.replace(/\D/g, '').length < 9) {
                    setError('Please enter your name, a valid email, and a Kenyan mobile number.');
                    return;
                  }
                  setError(null);
                  setStep(2);
                }}
                className="px-6 py-2.5 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer"
              >
                Continue to delivery address
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-[#17201B]">2. Kenya Delivery Address &amp; Landmark</h2>
                <span className="text-[11px] text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 rounded-full font-semibold">
                  {SUPPORTED_COUNTIES.length} counties · {activeZones.length} active zones
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="co-county" className="block text-xs font-medium text-[#55635B] mb-1">County</label>
                  <select
                    id="co-county"
                    value={county}
                    onChange={(e) => handleCountyChange(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm bg-white"
                  >
                    {SUPPORTED_COUNTIES.map((c) => (
                      <option key={c} value={c}>
                        {c} County {c === 'Nairobi' ? '(Same-day)' : '(Courier / Freight)'}
                      </option>
                    ))}
                    {UPCOMING_COUNTIES.map((c) => (
                      <option key={c} value={c}>{c} County (Coming soon)</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="co-zone" className="block text-xs font-medium text-[#55635B] mb-1">Delivery zone</label>
                  <select
                    id="co-zone"
                    disabled={!isCountySupported}
                    value={selectedZone?.id ?? zoneId}
                    onChange={(e) => handleZoneChange(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm bg-white disabled:opacity-50"
                  >
                    {countyZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} (KSh {z.fee}{!z.active ? ' — Paused' : ''})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isCountySupported && county !== 'Nairobi' && selectedZone && (
                <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950">
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-blue-700" />
                  <span>
                    <strong>Nationwide dispatch to {county} County:</strong> Dispatched from our Nairobi warehouse ({selectedZone.etaWindow}). Ideal for Furniture, Electronics, and bulk household orders. Free freight above KSh {selectedZone.freeDeliveryThreshold.toLocaleString('en-KE')}.
                  </span>
                </div>
              )}

              {!zoneCheck.allowed && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>{zoneCheck.reason}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3 items-end">
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label htmlFor="co-hood" className="block text-xs font-medium text-[#55635B] truncate">Neighbourhood / estate</label>
                    <button
                      type="button"
                      onClick={() => setManualNeighbourhood((v) => !v)}
                      className="text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {manualNeighbourhood ? 'From list' : 'Enter manually'}
                    </button>
                  </div>
                  {manualNeighbourhood || zoneNeighbourhoods.length === 0 ? (
                    <input
                      id="co-hood"
                      value={neighbourhood}
                      onChange={(e) => setNeighbourhood(e.target.value)}
                      placeholder="e.g. Kileleshwa, Garden Estate"
                      className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm"
                    />
                  ) : (
                    <select
                      id="co-hood"
                      value={neighbourhood}
                      onChange={(e) => {
                        setNeighbourhood(e.target.value);
                        setSelectedLandmarkId('');
                      }}
                      className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm bg-white"
                    >
                      {zoneNeighbourhoods.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label htmlFor="co-landmark-select" className="block text-xs font-medium text-[#55635B] truncate">
                      Nearby landmark / mall
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setManualLandmarkMode((v) => !v);
                        setSelectedLandmarkId(manualLandmarkMode ? '' : '__manual__');
                      }}
                      className="text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {manualLandmarkMode ? 'Directory list' : 'Not listed?'}
                    </button>
                  </div>
                  {manualLandmarkMode ? (
                    <input
                      id="co-landmark-select"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="Enter nearby landmark or stage"
                      className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm"
                    />
                  ) : (
                    <select
                      id="co-landmark-select"
                      value={selectedLandmarkId}
                      onChange={(e) => handleLandmarkSelect(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm bg-white"
                    >
                      <option value="">Optional: select nearby landmark…</option>
                      {landmarkOptions.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name} · {LOCATION_CATEGORY_META[loc.category].shortLabel} ({loc.neighbourhood})
                        </option>
                      ))}
                      <option value="__manual__">— Not listed, enter manually —</option>
                    </select>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-[#55635B] bg-[#F8FAF8] border border-[#E0E7E2] rounded-lg px-3 py-2">
                Note: Malls and supermarkets serve only as nearby reference landmarks for your rider. Please enter your exact residential or office street, building, and house number below.
              </p>

              <div>
                <label htmlFor="co-addr" className="block text-xs font-medium text-[#55635B] mb-1">
                  Street, building and house number
                </label>
                <input
                  id="co-addr"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="e.g. Ole Dume Rd, Emerald Court, Apt 4B"
                  className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="co-phone-step2" className="block text-xs font-medium text-[#55635B] mb-1">
                    Delivery contact phone number
                  </label>
                  <input
                    id="co-phone-step2"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="0712 345 678"
                    className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="co-instr-step2" className="block text-xs font-medium text-[#55635B] mb-1">
                    Gate / delivery instructions (optional)
                  </label>
                  <input
                    id="co-instr-step2"
                    value={deliveryInstructions}
                    onChange={(e) => setDeliveryInstructions(e.target.value)}
                    placeholder="e.g. Blue gate, call 5 min ahead"
                    className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm"
                  />
                </div>
              </div>

              {/* Google Maps Pin Picker */}
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F2F7F4] border border-[#E0E7E2] p-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#14452F] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      {deliveryCoords
                        ? `GPS pinned: ${deliveryCoords.lat.toFixed(5)}, ${deliveryCoords.lng.toFixed(5)}`
                        : 'Optional: pin exact drop-off location on Google Maps'}
                    </p>
                    {distanceKm !== null && (
                      <p className="text-[11px] text-[#047857] mt-0.5 tabular-nums">
                        Driving distance from {assignedBranch?.name || 'hub'}: <strong>{distanceKm.toFixed(1)} km</strong>
                        {feeBreakdown.extraKm > 0
                          ? ` (+${formatKES(feeBreakdown.distanceFee)} distance surcharge)`
                          : ' (within base zone distance)'}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMapPicker((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#14452F] text-[#14452F] font-semibold hover:bg-[#14452F] hover:text-white transition-colors cursor-pointer shrink-0"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {showMapPicker ? 'Hide Map Picker' : 'Pin on Google Map'}
                  </button>
                </div>

                {showMapPicker && (
                  <LocationPinPicker
                    value={deliveryCoords}
                    hubAddress={assignedBranch?.address}
                    initialSearchQuery={landmark || neighbourhood}
                    onDistanceKm={(km) => setDistanceKm(km)}
                    onChange={(coords, place) => {
                      setDeliveryCoords(coords);
                      if (place?.name && !landmark) setLandmark(place.name);
                    }}
                  />
                )}
              </div>

              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setStep(1)} className="px-4 py-2.5 rounded-lg border border-[#E0E7E2] text-sm cursor-pointer">Back</button>
                <button
                  type="button"
                  disabled={!zoneCheck.allowed}
                  onClick={() => {
                    if (!zoneCheck.allowed) {
                      setError(zoneCheck.reason || 'Delivery is unavailable in this area.');
                      return;
                    }
                    if (deliveryAddress.trim().length < 4) {
                      setError('Enter your street, building, and house number.');
                      return;
                    }
                    if (customerPhone.replace(/\D/g, '').length < 9) {
                      setError('Provide a valid Kenyan mobile number for delivery.');
                      return;
                    }
                    setError(null);
                    setStep(3);
                  }}
                  className="px-6 py-2.5 rounded-lg bg-[#14452F] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Continue to time slot
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-[#17201B]">3. Delivery date &amp; time slot</h2>
              <p className="text-xs text-[#55635B]">
                Estimated window for <strong>{selectedZone?.name}</strong>: {selectedZone?.etaWindow || '45 – 75 mins'}.
              </p>
              <div>
                <label htmlFor="co-date" className="block text-xs font-medium text-[#55635B] mb-1">Preferred date</label>
                <input id="co-date" type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTimeSlot(slot)}
                    className={`px-3 py-2.5 rounded-lg border text-xs font-medium cursor-pointer ${
                      timeSlot === slot ? 'border-[#14452F] bg-[#F2F7F4] text-[#14452F]' : 'border-[#E0E7E2] text-[#55635B]'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setStep(2)} className="px-4 py-2.5 rounded-lg border border-[#E0E7E2] text-sm cursor-pointer">Back</button>
                <button type="button" onClick={() => setStep(4)} className="px-6 py-2.5 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer">
                  Continue to instructions
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-[#17201B]">4. Delivery instructions</h2>
              <textarea
                rows={3}
                value={deliveryInstructions}
                onChange={(e) => setDeliveryInstructions(e.target.value)}
                placeholder="Any gate codes, packaging notes, or substitutions guidance..."
                className="w-full p-3 rounded-lg border border-[#E0E7E2] text-sm"
              />
              <label className="flex items-center gap-2 text-sm text-[#17201B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={contactBeforeArrival}
                  onChange={(e) => setContactBeforeArrival(e.target.checked)}
                  className="accent-[#14452F]"
                />
                <span>Please call me 5 minutes before arrival</span>
              </label>
              <div className="flex gap-3">
                <button type="button" onClick={() => setStep(3)} className="px-4 py-2.5 rounded-lg border border-[#E0E7E2] text-sm cursor-pointer">Back</button>
                <button type="button" onClick={() => setStep(5)} className="px-6 py-2.5 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer">
                  Continue to payment
                </button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-[#17201B]">5. Payment method</h2>
              <div className="space-y-2.5">
                {[
                  {
                    id: 'mpesa',
                    title: mpesaStatus.liveReady
                      ? 'M-Pesa STK Push (Live)'
                      : mpesaStatus.configured
                        ? 'M-Pesa STK Push (Daraja Sandbox)'
                        : 'M-Pesa STK Push (Sandbox)',
                    desc: mpesaStatus.liveReady
                      ? 'Sends a live Safaricom M-Pesa PIN prompt straight to your phone.'
                      : mpesaStatus.configured
                        ? 'Sends a Safaricom Daraja sandbox STK Push test prompt.'
                        : 'Queues Daraja API STK Push in sandbox mode until server credentials are configured.',
                    icon: Smartphone,
                  },
                  { id: 'cod', title: 'Cash on Delivery', desc: 'Pay cash or M-Pesa Till directly upon doorstep arrival.', icon: Wallet },
                  { id: 'bank_transfer', title: 'Bank Transfer', desc: chosenBank ? `${chosenBank.bankName} · ${chosenBank.accountName} · Acct ${chosenBank.accountNumber}.` : 'Transfer to store bank account configured by Admin.', icon: Landmark },
                  { id: 'card', title: 'Card Payment (Gateway setup required)', desc: 'No raw card numbers stored. Configure gateway keys for live capture.', icon: CreditCard },
                ].map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentMethod(opt.id as PaymentMethod)}
                      className={`w-full text-left p-4 rounded-xl border flex items-start gap-3 cursor-pointer ${
                        paymentMethod === opt.id ? 'border-[#14452F] bg-[#F2F7F4]' : 'border-[#E0E7E2]'
                      }`}
                    >
                      <Icon className="w-5 h-5 text-[#14452F] mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-[#17201B]">{opt.title}</p>
                        <p className="text-xs text-[#55635B] mt-0.5">{opt.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {paymentMethod === 'mpesa' && (
                <div>
                  <label htmlFor="co-mpesa" className="block text-xs font-medium text-[#55635B] mb-1">M-Pesa phone number</label>
                  <input id="co-mpesa" value={mpesaPhone} onChange={(e) => setMpesaPhone(e.target.value)} placeholder={customerPhone || '0712 345 678'} className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                </div>
              )}
              {paymentMethod === 'bank_transfer' && (
                <div className="space-y-3 rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF]/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#1E3A8A] flex items-center gap-1.5">
                      <Landmark className="w-4 h-4" />
                      <span>Direct Bank Transfer (EFT · RTGS · PesaLink · Paybill)</span>
                    </p>
                    <span className="text-[11px] font-medium text-[#1E3A8A] tabular-nums">
                      Amount: {formatKES(totalPayable)}
                    </span>
                  </div>

                  {activeBanks.length > 0 && chosenBank ? (
                    <div className="bg-white border border-[#E0E7E2] rounded-xl p-4 space-y-2.5 text-xs">
                      <div>
                        <label htmlFor="co-bank-select" className="block text-[11px] font-medium text-[#55635B] mb-1">
                          Select store bank account ({activeBanks.length} available)
                        </label>
                        <select
                          id="co-bank-select"
                          value={chosenBank.id}
                          onChange={(e) => setSelectedBankId(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs font-medium"
                        >
                          {activeBanks.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.bankName} — {b.accountNumber}{b.isDefault ? ' (Default)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div>
                          <p className="font-semibold text-[#14452F] text-sm">{chosenBank.bankName}</p>
                          <p className="text-[#17201B]">{chosenBank.accountName} · {chosenBank.branchName || 'Main Branch'}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText('acct', chosenBank.accountNumber)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E0E7E2] bg-[#F8FAF8] text-[#14452F] font-medium cursor-pointer shrink-0"
                        >
                          {copiedKey === 'acct' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedKey === 'acct' ? 'Copied' : 'Copy Acct'}</span>
                        </button>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-2 pt-1">
                        <div className="rounded-lg bg-[#F8FAF8] px-3 py-2 font-mono">
                          <span className="block text-[10px] font-sans text-[#55635B]">Account Number ({chosenBank.currency})</span>
                          <strong className="text-[#17201B]">{chosenBank.accountNumber}</strong>
                        </div>
                        <div className="rounded-lg bg-[#F8FAF8] px-3 py-2 font-mono flex items-center justify-between gap-2">
                          <div>
                            <span className="block text-[10px] font-sans text-[#55635B]">Exact Amount Due</span>
                            <strong className="text-[#14452F] tabular-nums">{formatKES(totalPayable)}</strong>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText('amt', String(totalPayable))}
                            className="text-[11px] font-sans text-[#14452F] underline cursor-pointer"
                          >
                            {copiedKey === 'amt' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>

                      {chosenBank.paybillOrTill && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[#55635B]">M-Pesa Paybill / Till: <strong className="text-[#17201B]">{chosenBank.paybillOrTill}</strong></span>
                          <button
                            type="button"
                            onClick={() => copyText('paybill', chosenBank.paybillOrTill || '')}
                            className="text-[#14452F] underline cursor-pointer"
                          >
                            {copiedKey === 'paybill' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      )}
                      {chosenBank.swiftCode && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[#55635B]">SWIFT Code: <strong className="text-[#17201B]">{chosenBank.swiftCode}</strong></span>
                          <button
                            type="button"
                            onClick={() => copyText('swift', chosenBank.swiftCode || '')}
                            className="text-[#14452F] underline cursor-pointer"
                          >
                            {copiedKey === 'swift' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      )}
                      {chosenBank.instructions && <p className="text-[#55635B] pt-1.5 border-t border-[#E0E7E2]">{chosenBank.instructions}</p>}
                    </div>
                  ) : (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs text-amber-900">
                      No active store bank account is configured yet. An administrator can add one under Admin → Finance &amp; Payments. You can still place this order as pending bank transfer.
                    </div>
                  )}

                  <div>
                    <label htmlFor="co-bank" className="block text-xs font-medium text-[#17201B] mb-1">
                      Transfer reference number <span className="text-[#55635B] font-normal">(optional now — you can also submit it right after placing your order)</span>
                    </label>
                    <input
                      id="co-bank"
                      value={bankReference}
                      onChange={(e) => setBankReference(e.target.value)}
                      placeholder="e.g. KCB-FT260188 or PesaLink / Paybill receipt code"
                      className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] bg-white text-sm font-mono"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setStep(4)} className="px-4 py-2.5 rounded-lg border border-[#E0E7E2] text-sm cursor-pointer">Back</button>
                <button
                  type="button"
                  disabled={submitting || resolved.length === 0 || !zoneCheck.allowed}
                  onClick={submitOrder}
                  className="px-6 py-2.5 rounded-lg bg-[#14452F] text-white text-sm font-semibold hover:bg-[#1A563B] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Placing order…' : `Place order · ${formatKES(totalPayable)}`}
                </button>
              </div>
            </div>
          )}

          {error && (
            <p className="text-sm text-[#9A3412] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}
        </div>

        {/* Summary Card */}
        <aside className="lg:col-span-5 bg-white border border-[#E0E7E2] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#14452F]">Order Summary</h2>
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {resolved.map((item) => (
              <div key={`${item.productId}-${item.variationId ?? 'std'}`} className="flex justify-between text-sm gap-2">
                <span className="text-[#17201B] truncate">
                  {item.quantity}× {item.name}
                </span>
                <span className="tabular-nums text-[#55635B] shrink-0">{formatKES(item.lineTotal)}</span>
              </div>
            ))}
          </div>
          <dl className="pt-4 border-t border-[#E0E7E2] space-y-1.5 text-sm tabular-nums">
            <div className="flex justify-between text-[#55635B]">
              <dt>Subtotal</dt>
              <dd>{formatKES(baseTotals.subtotal)}</dd>
            </div>
            {baseTotals.discountAmount > 0 && (
              <div className="flex justify-between text-[#1F6E4A]">
                <dt>Promo ({appliedPromo?.code})</dt>
                <dd>−{formatKES(baseTotals.discountAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-[#55635B]">
              <dt>Base transport ({selectedZone?.estate || '—'})</dt>
              <dd>{feeBreakdown.waivedReason ? 'Free' : formatKES(feeBreakdown.baseFee)}</dd>
            </div>
            {feeBreakdown.distanceFee > 0 && !feeBreakdown.waivedReason && (
              <div className="flex justify-between text-[#55635B] text-xs">
                <dt>Distance charge (+{feeBreakdown.extraKm} km)</dt>
                <dd>{formatKES(feeBreakdown.distanceFee)}</dd>
              </div>
            )}
            {feeBreakdown.bulkyFee > 0 && (
              <div className="flex justify-between text-[#55635B] text-xs">
                <dt>Bulky / freight handling</dt>
                <dd>{formatKES(feeBreakdown.bulkyFee)}</dd>
              </div>
            )}
            {feeBreakdown.totalFee > 0 && (
              <div className="flex justify-between text-[#047857] text-[11px] bg-[#F2F7F4] rounded-md px-2 py-1">
                <dt>Transport split ({feeBreakdown.commissionRatePct}% dispatch / {100 - feeBreakdown.commissionRatePct}% rider)</dt>
                <dd>{formatKES(feeBreakdown.transportCommission)} / {formatKES(feeBreakdown.riderPayout)}</dd>
              </div>
            )}
            {selectedZone && (
              <div className="flex justify-between text-xs text-[#55635B]">
                <dt>Est. delivery time</dt>
                <dd>{selectedZone.etaWindow}</dd>
              </div>
            )}
            <div className="flex justify-between text-xs text-[#55635B]">
              <dt>Included VAT (16%)</dt>
              <dd>{formatKES(baseTotals.taxAmount)}</dd>
            </div>
            <div className="pt-2 border-t border-[#E0E7E2] flex justify-between font-display text-base font-bold text-[#14452F]">
              <dt>Total payable</dt>
              <dd>{formatKES(totalPayable)}</dd>
            </div>
          </dl>
          {selectedZone && !feeBreakdown.waivedReason && selectedZone.freeDeliveryThreshold > 0 && (
            <p className="text-[11px] text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-3 py-2">
              Free delivery in {selectedZone.name} on orders over {formatKES(selectedZone.freeDeliveryThreshold)}.
            </p>
          )}
        </aside>
      </div>
    </section>
  );
}
