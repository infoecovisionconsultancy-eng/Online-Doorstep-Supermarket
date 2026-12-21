import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  FileText,
  Landmark,
  Minus,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  BankAccount,
  Branch,
  CustomerProfile,
  DeliveryZone,
  HirePurchaseFulfillment,
  HirePurchasePlan,
  HirePurchaseReceipt,
  HirePurchaseTermMonths,
  PublicProduct,
} from '../shared/types';
import { api } from '../lib/api';
import { formatKES } from '../utils/commerce';
import {
  buildHirePurchaseReleasePolicy,
  HP_MARKUP_BY_TERM,
  HP_MIN_DEPOSIT_RATE,
} from '../utils/hirePurchase';
import { HirePurchaseReceiptModal } from './HirePurchaseReceiptModal';

interface HpCatalogItem extends PublicProduct {
  cashPrice: number;
  hirePurchase: {
    plan4: { total: number; deposit: number; monthly: number; markupRatePct: number };
    plan5: { total: number; deposit: number; monthly: number; markupRatePct: number };
  };
}

interface HirePurchaseViewProps {
  customer: CustomerProfile | null;
  onNotify: (msg: string) => void;
}

const STATUS_TEXT_COLOR: Record<string, string> = {
  Quoted: 'text-[#B45309]',
  Active: 'text-[#1D4ED8]',
  Cleared: 'text-[#047857]',
  Released: 'text-[#14452F]',
  Cancelled: 'text-[#BE123C]',
};

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function HirePurchaseView({ customer, onNotify }: HirePurchaseViewProps) {
  const [tab, setTab] = useState<'browse' | 'track'>('browse');
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<HpCatalogItem[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Proposal cart
  const [selectedItems, setSelectedItems] = useState<Array<{ productId: string; quantity: number }>>([]);
  const [termMonths, setTermMonths] = useState<HirePurchaseTermMonths>(4);
  const [customDeposit, setCustomDeposit] = useState('');
  const [fulfillment, setFulfillment] = useState<HirePurchaseFulfillment>('pickup');
  const [branchId, setBranchId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [fullName, setFullName] = useState(customer?.fullName ?? '');
  const [email, setEmail] = useState(customer?.email ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdQuote, setCreatedQuote] = useState<HirePurchasePlan | null>(null);
  const [emailMode, setEmailMode] = useState<'email' | 'preview' | null>(null);

  // Lookup / tracking tab
  const [lookupNumber, setLookupNumber] = useState('');
  const [lookupEmail, setLookupEmail] = useState(customer?.email ?? '');
  const [lookupPlan, setLookupPlan] = useState<HirePurchasePlan | null>(null);
  const [lookupVerified, setLookupVerified] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  // Customer payment reference submission
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'mpesa' | 'bank_transfer'>('mpesa');
  const [payRef, setPayRef] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);

  // Modal viewer
  const [modalQuote, setModalQuote] = useState<HirePurchasePlan | null>(null);
  const [modalReceipt, setModalReceipt] = useState<HirePurchaseReceipt | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getHirePurchaseCatalog();
      setCatalog(res.products);
      setBranches(res.branches);
      setZones(res.zones);
      setBankAccounts(res.bankAccounts);
      setBranchId((prev) => prev || res.branches[0]?.id || '');
      setZoneId((prev) => prev || res.zones[0]?.id || '');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not load Lipa Mdogo Mdogo catalogue.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (customer) {
      setFullName((v) => v || customer.fullName);
      setEmail((v) => v || customer.email);
      setPhone((v) => v || customer.phone);
      setLookupEmail((v) => v || customer.email);
    }
  }, [customer]);

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of catalog) map.set(p.categoryId, p.categoryName);
    return [...map.entries()];
  }, [catalog]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [catalog, categoryFilter, search]);

  const toggleItem = (productId: string) => {
    setSelectedItems((prev) => {
      const exists = prev.find((i) => i.productId === productId);
      if (exists) return prev.filter((i) => i.productId !== productId);
      return [...prev, { productId, quantity: 1 }];
    });
  };

  const adjustQty = (productId: string, delta: number) => {
    setSelectedItems((prev) =>
      prev
        .map((i) => (i.productId === productId ? { ...i, quantity: Math.max(0, Math.min(20, i.quantity + delta)) } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  // Live preview math (authoritative computation still happens on server)
  const previewCalc = useMemo(() => {
    const selectedZone = fulfillment === 'delivery' ? zones.find((z) => z.id === zoneId) : undefined;
    const deliveryFee = selectedZone ? selectedZone.fee : 0;
    const markupRate = HP_MARKUP_BY_TERM[termMonths];
    let cashSubtotal = 0;
    let hpItemsTotal = 0;
    const lines = selectedItems
      .map((line) => {
        const prod = catalog.find((p) => p.id === line.productId);
        if (!prod) return null;
        const cashLine = prod.cashPrice * line.quantity;
        const hpLine = Math.round(cashLine * (1 + markupRate));
        cashSubtotal += cashLine;
        hpItemsTotal += hpLine;
        return { prod, quantity: line.quantity, cashLine, hpLine };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const totalHp = hpItemsTotal + deliveryFee;
    const minDeposit = totalHp > 0 ? Math.ceil(totalHp * HP_MIN_DEPOSIT_RATE) : 0;
    const parsedCustom = customDeposit.trim() ? Number(customDeposit) : NaN;
    const deposit =
      Number.isFinite(parsedCustom) && parsedCustom >= minDeposit && parsedCustom <= totalHp * 0.8
        ? Math.round(parsedCustom)
        : minDeposit;
    const balance = Math.max(0, totalHp - deposit);
    const monthly = termMonths > 0 ? Math.floor(balance / termMonths) : 0;

    return {
      lines,
      cashSubtotal,
      markupAmount: hpItemsTotal - cashSubtotal,
      deliveryFee,
      totalHp,
      minDeposit,
      deposit,
      balance,
      monthly,
      markupRatePct: Math.round(markupRate * 100),
    };
  }, [selectedItems, catalog, termMonths, customDeposit, fulfillment, zones, zoneId]);

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (selectedItems.length === 0) {
      setFormError('Select at least one eligible item on the left to build your quote.');
      return;
    }
    setSubmitting(true);
    try {
      const requestedDepositAmount = customDeposit.trim() ? Number(customDeposit) : undefined;
      const res = await api.createHirePurchaseQuote({
        customerName: fullName.trim(),
        customerEmail: email.trim(),
        customerPhone: phone.trim(),
        termMonths,
        requestedDepositAmount:
          typeof requestedDepositAmount === 'number' && Number.isFinite(requestedDepositAmount)
            ? requestedDepositAmount
            : undefined,
        fulfillment,
        branchId: fulfillment === 'pickup' ? branchId : undefined,
        zoneId: fulfillment === 'delivery' ? zoneId : undefined,
        deliveryAddress: fulfillment === 'delivery' ? deliveryAddress.trim() : undefined,
        notes: notes.trim() || undefined,
        items: selectedItems,
      });
      setCreatedQuote(res.plan);
      setEmailMode(res.emailDeliveryMode);
      setBankAccounts(res.bankAccounts);
      setSelectedItems([]);
      setCustomDeposit('');
      setLookupNumber(res.plan.quoteNumber);
      setLookupEmail(res.plan.customerEmail);
      onNotify(`Lipa Mdogo Mdogo quote ${res.plan.quoteNumber} generated!`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to generate quote.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e?: React.FormEvent, overrideNum?: string, overrideEmail?: string) => {
    if (e) e.preventDefault();
    const num = (overrideNum ?? lookupNumber).trim().toUpperCase();
    if (!num) return;
    setLookupLoading(true);
    setLookupError(null);
    try {
      const res = await api.lookupHirePurchaseQuote(num, (overrideEmail ?? lookupEmail).trim() || undefined);
      setLookupPlan(res.plan);
      setLookupVerified(res.verifiedOwner);
      setBankAccounts(res.bankAccounts);
      if (res.plan.totalPaid < res.plan.depositAmount) {
        setPayAmount(String(res.plan.depositAmount - res.plan.totalPaid));
      } else {
        const nextUnpaid = res.plan.schedule.find((s) => s.amountPaid < s.amountDue);
        setPayAmount(String(nextUnpaid ? nextUnpaid.amountDue - nextUnpaid.amountPaid : res.plan.remainingBalance));
      }
    } catch (err) {
      setLookupPlan(null);
      setLookupError(err instanceof Error ? err.message : 'Quote not found.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSubmitPaymentRef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupPlan) return;
    setPaySubmitting(true);
    try {
      const res = await api.submitHirePurchasePayment(lookupPlan.quoteNumber, {
        email: lookupEmail.trim() || undefined,
        amount: Number(payAmount),
        method: payMethod,
        reference: payRef.trim(),
      });
      setLookupPlan(res.plan);
      setPayRef('');
      onNotify('Payment reference submitted for verification.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not submit payment reference.');
    } finally {
      setPaySubmitting(false);
    }
  };

  const defaultBank = bankAccounts.find((b) => b.isDefault) ?? bankAccounts[0];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <section className="rounded-2xl bg-[#14452F] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A7F3D0]">
            Non-Food High-Value Items Only · 25% First Deposit
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Lipa Mdogo Mdogo (4 or 5 Months)
          </h1>
          <p className="text-sm text-[#E0EFE7] leading-relaxed">
            Reserve laptops, phones, furniture, electronics, and sports gear priced at <strong>KSh 5,000+</strong> (food stuff excluded).
            Pay a <strong>25% first deposit</strong>, clear the balance over <strong>4 or 5 monthly instalments</strong> with automated email receipts and reminders, and collect or receive delivery once 100% cleared.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'browse' ? 'bg-white text-[#14452F]' : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            Browse & Request Quote
          </button>
          <button
            type="button"
            onClick={() => setTab('track')}
            className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'track' ? 'bg-white text-[#14452F]' : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            Track Quote & Receipts
          </button>
        </div>
      </section>

      {/* Created Quote Confirmation Banner */}
      {createdQuote && tab === 'browse' && (
        <section className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#047857] font-bold">
                <CheckCircle2 className="w-5 h-5" />
                Official Quote Generated: <span className="font-mono">{createdQuote.quoteNumber}</span>
              </div>
              <p className="text-xs text-[#065F46]">
                {emailMode === 'preview'
                  ? 'Email notification logged in preview mode (configure RESEND_API_KEY or SMTP secrets for live inbox delivery).'
                  : `Quote details emailed to ${createdQuote.customerEmail}.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setModalQuote(createdQuote)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14452F] text-white text-xs font-semibold cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" /> View / Print Quote
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('track');
                  handleLookup(undefined, createdQuote.quoteNumber, createdQuote.customerEmail);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#047857]/30 text-[#047857] text-xs font-semibold cursor-pointer"
              >
                Submit First Deposit
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white rounded-xl border border-[#A7F3D0] p-4 text-xs tabular-nums">
            <div>
              <p className="text-[#55635B]">First Deposit Procedure</p>
              <p className="text-base font-bold text-[#14452F]">{formatKES(createdQuote.depositAmount)}</p>
              <p className="text-[#55635B] mt-0.5">
                Pay via M-Pesa Paybill <strong>{defaultBank?.paybillOrTill || '522522'}</strong> or Bank Transfer using ref{' '}
                <strong className="font-mono">{createdQuote.quoteNumber}</strong>.
              </p>
            </div>
            <div>
              <p className="text-[#55635B]">Repayment Plan ({createdQuote.termMonths} Months)</p>
              <p className="text-base font-bold text-[#17201B]">
                ~{formatKES(createdQuote.monthlyInstalmentAmount)} / month
              </p>
              <p className="text-[#55635B] mt-0.5">Total Lipa Mdogo Mdogo Price: {formatKES(createdQuote.totalHirePurchasePrice)}</p>
            </div>
            <div>
              <p className="text-[#92400E] font-semibold">Release Condition</p>
              <p className="text-[#55635B] mt-0.5">{createdQuote.releasePolicy}</p>
            </div>
          </div>
        </section>
      )}

      {tab === 'browse' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Eligible Non-Food Expensive Catalog */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#55635B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search laptops, phones, sofas, TVs, sports gear..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#E0E7E2] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#14452F]/20"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter eligible Lipa Mdogo Mdogo category"
                className="px-3 py-2.5 rounded-lg border border-[#E0E7E2] bg-white text-sm"
              >
                <option value="all">All eligible categories ({catalog.length})</option>
                {categories.map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-56 rounded-xl bg-white border border-[#E0E7E2] animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredCatalog.map((item) => {
                  const chosen = selectedItems.find((i) => i.productId === item.id);
                  const activePlan = termMonths === 4 ? item.hirePurchase.plan4 : item.hirePurchase.plan5;
                  return (
                    <article
                      key={item.id}
                      className={`rounded-xl bg-white border p-4 flex flex-col gap-3 transition-all ${
                        chosen ? 'border-[#14452F] ring-1 ring-[#14452F]' : 'border-[#E0E7E2] hover:border-[#14452F]/50'
                      }`}
                    >
                      <div className="flex gap-3">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-20 h-20 rounded-lg object-cover bg-[#F2F7F4] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-medium text-[#55635B] truncate">
                            {item.categoryName} · {item.brand}
                          </p>
                          <h3 className="font-semibold text-sm text-[#17201B] leading-snug line-clamp-2">
                            {item.name}
                          </h3>
                          <p className="text-xs text-[#55635B] mt-1 tabular-nums">
                            Cash: <strong className="text-[#17201B]">{formatKES(item.cashPrice)}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs bg-[#F8FAF8] rounded-lg p-2.5 border border-[#E0E7E2] tabular-nums">
                        <div>
                          <p className="text-[#55635B]">4-Month Plan (+6%)</p>
                          <p className="font-bold text-[#14452F]">{formatKES(item.hirePurchase.plan4.total)}</p>
                          <p className="text-[11px] text-[#55635B]">Dep {formatKES(item.hirePurchase.plan4.deposit)}</p>
                        </div>
                        <div className="border-l border-[#E0E7E2] pl-2.5">
                          <p className="text-[#55635B]">5-Month Plan (+8%)</p>
                          <p className="font-bold text-[#14452F]">{formatKES(item.hirePurchase.plan5.total)}</p>
                          <p className="text-[11px] text-[#55635B]">Dep {formatKES(item.hirePurchase.plan5.deposit)}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-auto pt-1">
                        <span className="text-[11px] text-[#55635B] tabular-nums">
                          {termMonths} mo: ~<strong>{formatKES(activePlan.monthly)}/mo</strong>
                        </span>
                        {chosen ? (
                          <div className="inline-flex items-center gap-1.5 border border-[#14452F] rounded-lg px-1.5 py-1">
                            <button
                              type="button"
                              onClick={() => adjustQty(item.id, -1)}
                              aria-label="Decrease quantity"
                              className="p-0.5 text-[#14452F] cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-bold tabular-nums px-1">{chosen.quantity}</span>
                            <button
                              type="button"
                              onClick={() => adjustQty(item.id, 1)}
                              aria-label="Increase quantity"
                              className="p-0.5 text-[#14452F] cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleItem(item.id)}
                            className="px-3 py-1.5 rounded-lg bg-[#14452F] hover:bg-[#1A563B] text-white text-xs font-semibold cursor-pointer"
                          >
                            + Add to Quote
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quote Builder Sidebar */}
          <form
            onSubmit={handleSubmitQuote}
            className="lg:col-span-5 xl:col-span-4 rounded-2xl bg-white border border-[#E0E7E2] p-5 space-y-4 lg:sticky lg:top-20"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-[#14452F]">Build Lipa Mdogo Mdogo Quote</h2>
              <p className="text-xs text-[#55635B]">Propose your items, pick 4 or 5 months, and receive deposit instructions.</p>
            </div>

            {previewCalc.lines.length === 0 ? (
              <div className="rounded-xl bg-[#F8FAF8] border border-dashed border-[#CBD5D0] p-4 text-center text-xs text-[#55635B]">
                Select one or more expensive non-food items from the left catalogue to calculate your deposit and monthly plan.
              </div>
            ) : (
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {previewCalc.lines.map(({ prod, quantity, hpLine }) => (
                  <div key={prod.id} className="flex items-center justify-between gap-2 text-xs bg-[#F8FAF8] rounded-lg px-3 py-2 border border-[#E0E7E2]">
                    <div className="min-w-0">
                      <p className="font-medium text-[#17201B] truncate">{quantity}× {prod.name}</p>
                      <p className="text-[11px] text-[#55635B] tabular-nums">Plan Total: {formatKES(hpLine)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleItem(prod.id)}
                      aria-label={`Remove ${prod.name}`}
                      className="text-[#55635B] hover:text-[#BE123C] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Term Selection: 4 or 5 months strictly */}
            <div>
              <p className="text-xs font-semibold text-[#17201B] mb-1.5">Repayment Period (strictly 4 or 5 months)</p>
              <div className="grid grid-cols-2 gap-2">
                {([4, 5] as HirePurchaseTermMonths[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTermMonths(t)}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      termMonths === t
                        ? 'bg-[#14452F] text-white border-[#14452F]'
                        : 'bg-white text-[#17201B] border-[#E0E7E2] hover:border-[#14452F]'
                    }`}
                  >
                    {t} Months (+{Math.round(HP_MARKUP_BY_TERM[t] * 100)}%)
                  </button>
                ))}
              </div>
            </div>

            {/* Live Totals & Deposit */}
            {previewCalc.totalHp > 0 && (
              <div className="rounded-xl bg-[#F2F7F4] border border-[#D4E4DA] p-3.5 space-y-1.5 text-xs tabular-nums">
                <div className="flex justify-between text-[#55635B]">
                  <span>Cash Subtotal</span>
                  <span>{formatKES(previewCalc.cashSubtotal)}</span>
                </div>
                <div className="flex justify-between text-[#55635B]">
                  <span>Reservation & Financing ({previewCalc.markupRatePct}%)</span>
                  <span>{formatKES(previewCalc.markupAmount)}</span>
                </div>
                {previewCalc.deliveryFee > 0 && (
                  <div className="flex justify-between text-[#55635B]">
                    <span>Delivery Freight</span>
                    <span>{formatKES(previewCalc.deliveryFee)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-[#14452F] text-sm pt-1 border-t border-[#D4E4DA]">
                  <span>Total Lipa Mdogo Mdogo</span>
                  <span>{formatKES(previewCalc.totalHp)}</span>
                </div>
                <div className="flex justify-between font-semibold text-[#17201B]">
                  <span>First Deposit (min 25%)</span>
                  <span>{formatKES(previewCalc.deposit)}</span>
                </div>
                <div className="flex justify-between text-[#047857] font-semibold">
                  <span>{termMonths} Monthly Payments</span>
                  <span>~{formatKES(previewCalc.monthly)} / mo</span>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#55635B] mb-1">
                Optional custom first deposit (KES, min 25%)
              </label>
              <input
                type="number"
                min={previewCalc.minDeposit || 0}
                value={customDeposit}
                onChange={(e) => setCustomDeposit(e.target.value)}
                placeholder={previewCalc.minDeposit ? `Min ${previewCalc.minDeposit}` : 'Auto 25% deposit'}
                className="w-full px-3 py-2 rounded-lg border border-[#E0E7E2] text-sm tabular-nums"
              />
            </div>

            {/* Fulfillment */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFulfillment('pickup')}
                  className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                    fulfillment === 'pickup' ? 'border-[#14452F] bg-[#F2F7F4] text-[#14452F]' : 'border-[#E0E7E2] text-[#55635B]'
                  }`}
                >
                  Store Pickup
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillment('delivery')}
                  className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                    fulfillment === 'delivery' ? 'border-[#14452F] bg-[#F2F7F4] text-[#14452F]' : 'border-[#E0E7E2] text-[#55635B]'
                  }`}
                >
                  Doorstep Delivery
                </button>
              </div>
              {fulfillment === 'pickup' ? (
                <select
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E0E7E2] text-xs bg-white"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              ) : (
                <>
                  <select
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E0E7E2] text-xs bg-white"
                  >
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.county} — {z.name} (+{formatKES(z.fee)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Street, estate, building / house number"
                    className="w-full px-3 py-2 rounded-lg border border-[#E0E7E2] text-xs"
                  />
                </>
              )}
            </div>

            {/* Customer contact */}
            <div className="space-y-2.5 pt-1 border-t border-[#E0E7E2]">
              <input
                required
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3 py-2 rounded-lg border border-[#E0E7E2] text-sm"
              />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email for quote, receipts & due alerts"
                className="w-full px-3 py-2 rounded-lg border border-[#E0E7E2] text-sm"
              />
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Kenyan phone (0712 345 678)"
                className="w-full px-3 py-2 rounded-lg border border-[#E0E7E2] text-sm"
              />
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note or preferred deposit date"
                className="w-full px-3 py-2 rounded-lg border border-[#E0E7E2] text-xs"
              />
            </div>

            <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] p-3 text-[11px] text-[#92400E] leading-relaxed">
              <strong>Release Policy:</strong> {buildHirePurchaseReleasePolicy(termMonths)}
            </div>

            {formError && (
              <p className="text-xs text-[#BE123C] flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" /> {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || selectedItems.length === 0}
              className="w-full py-2.5 px-4 rounded-lg bg-[#14452F] hover:bg-[#1A563B] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? 'Generating official quote...' : 'Generate Official Quote'}
            </button>
          </form>
        </div>
      ) : (
        /* ---------- TRACK QUOTE, BALANCES, RECEIPTS & PAY REFERENCE ---------- */
        <div className="space-y-6 max-w-4xl mx-auto">
          <form
            onSubmit={handleLookup}
            className="rounded-2xl bg-white border border-[#E0E7E2] p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
          >
            <div className="flex-1">
              <label className="block text-xs font-medium text-[#55635B] mb-1">Quote Number</label>
              <input
                required
                type="text"
                value={lookupNumber}
                onChange={(e) => setLookupNumber(e.target.value)}
                placeholder="e.g. HPQ-2026-1001"
                className="w-full px-3 py-2 rounded-lg border border-[#E0E7E2] text-sm font-mono uppercase"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs font-medium text-[#55635B] mb-1">Quote Email (for receipts & payments)</label>
              <input
                type="email"
                value={lookupEmail}
                onChange={(e) => setLookupEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 rounded-lg border border-[#E0E7E2] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={lookupLoading}
              className="px-5 py-2.5 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              {lookupLoading ? 'Checking...' : 'Track Plan'}
            </button>
          </form>

          {lookupError && (
            <p className="text-sm text-[#BE123C] text-center">{lookupError}</p>
          )}

          {lookupPlan && (
            <div className="rounded-2xl bg-white border border-[#E0E7E2] p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E0E7E2] pb-4">
                <div>
                  <p className="font-mono text-lg font-bold text-[#14452F]">{lookupPlan.quoteNumber}</p>
                  <p className="text-xs text-[#55635B]">
                    {lookupPlan.customerName} · {lookupPlan.termMonths}-Month Plan ·{' '}
                    <span className={`font-semibold ${STATUS_TEXT_COLOR[lookupPlan.status] || ''}`}>
                      {lookupPlan.status}
                    </span>
                    {lookupPlan.hasOverdue && (
                      <span className="ml-2 font-bold text-[#BE123C]">· OVERDUE</span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalQuote(lookupPlan)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E0E7E2] text-xs font-semibold text-[#17201B] hover:border-[#14452F] cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" /> Printable Quote
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                <div className="rounded-xl bg-[#F8FAF8] border border-[#E0E7E2] p-3">
                  <p className="text-[#55635B]">Total Plan Price</p>
                  <p className="text-base font-bold text-[#17201B]">{formatKES(lookupPlan.totalHirePurchasePrice)}</p>
                </div>
                <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
                  <p className="text-[#065F46]">Verified Paid</p>
                  <p className="text-base font-bold text-[#047857]">{formatKES(lookupPlan.totalPaid)}</p>
                </div>
                <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3">
                  <p className="text-[#92400E]">Remaining Balance</p>
                  <p className="text-base font-bold text-[#92400E]">{formatKES(lookupPlan.remainingBalance)}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAF8] border border-[#E0E7E2] p-3">
                  <p className="text-[#55635B]">Next Due Date</p>
                  <p className="text-sm font-bold text-[#17201B]">
                    {lookupPlan.remainingBalance === 0 ? 'Cleared!' : fmtDate(lookupPlan.nextDueDate)}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5 text-xs text-[#92400E] flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{lookupPlan.releasePolicy}</p>
              </div>

              {/* Payment Schedule */}
              <div>
                <h3 className="text-sm font-bold text-[#14452F] mb-2 flex items-center gap-1.5">
                  <CalendarClock className="w-4 h-4" /> Instalment Schedule
                </h3>
                <div className="border border-[#E0E7E2] rounded-xl overflow-x-auto">
                  <table className="w-full text-xs tabular-nums">
                    <thead className="bg-[#F8FAF8] text-[#55635B]">
                      <tr>
                        <th className="text-left px-3 py-2">Instalment</th>
                        <th className="text-left px-3 py-2">Due Date</th>
                        <th className="text-right px-3 py-2">Amount Due</th>
                        <th className="text-right px-3 py-2">Paid</th>
                        <th className="text-right px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E0E7E2]">
                      {lookupPlan.schedule.map((row) => (
                        <tr key={row.instalmentNumber}>
                          <td className="px-3 py-2 font-medium">{row.label}</td>
                          <td className="px-3 py-2 text-[#55635B]">{fmtDate(row.dueDate)}</td>
                          <td className="px-3 py-2 text-right font-semibold">{formatKES(row.amountDue)}</td>
                          <td className="px-3 py-2 text-right text-[#047857]">{formatKES(row.amountPaid)}</td>
                          <td className="px-3 py-2 text-right font-semibold">
                            <span
                              className={
                                row.status === 'Paid'
                                  ? 'text-[#047857]'
                                  : row.status === 'Overdue'
                                    ? 'text-[#BE123C]'
                                    : row.status === 'Partial'
                                      ? 'text-[#B45309]'
                                      : 'text-[#55635B]'
                              }
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Submit Deposit / Instalment Payment Reference */}
              {lookupVerified && lookupPlan.remainingBalance > 0 && lookupPlan.status !== 'Cancelled' && (
                <form
                  onSubmit={handleSubmitPaymentRef}
                  className="rounded-xl bg-[#F2F7F4] border border-[#D4E4DA] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <h3 className="text-sm font-bold text-[#14452F] flex items-center gap-1.5">
                        <Landmark className="w-4 h-4" /> Submit Deposit or Instalment Payment Reference
                      </h3>
                      <p className="text-xs text-[#55635B] mt-0.5">
                        Paybill <strong>{defaultBank?.paybillOrTill || '522522'}</strong> or {defaultBank?.bankName || 'KCB Bank'}{' '}
                        ({defaultBank?.accountNumber || '1280 0445 99'}) · Account Ref:{' '}
                        <strong className="font-mono">{lookupPlan.quoteNumber}</strong>
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <input
                      required
                      type="number"
                      min={1}
                      max={lookupPlan.remainingBalance}
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      placeholder="Amount (KES)"
                      className="px-3 py-2 rounded-lg border border-[#E0E7E2] bg-white text-sm tabular-nums"
                    />
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as 'mpesa' | 'bank_transfer')}
                      className="px-3 py-2 rounded-lg border border-[#E0E7E2] bg-white text-sm"
                    >
                      <option value="mpesa">M-Pesa Paybill</option>
                      <option value="bank_transfer">Bank Transfer</option>
                    </select>
                    <input
                      required
                      type="text"
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="Confirmation Code"
                      className="px-3 py-2 rounded-lg border border-[#E0E7E2] bg-white text-sm font-mono uppercase"
                    />
                    <button
                      type="submit"
                      disabled={paySubmitting}
                      className="px-4 py-2 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer"
                    >
                      {paySubmitting ? 'Submitting...' : 'Submit Payment'}
                    </button>
                  </div>
                </form>
              )}

              {/* Receipts History */}
              <div>
                <h3 className="text-sm font-bold text-[#14452F] mb-2 flex items-center gap-1.5">
                  <Receipt className="w-4 h-4" /> Automated Official Receipts ({lookupPlan.receipts.length})
                </h3>
                {lookupPlan.receipts.length === 0 ? (
                  <p className="text-xs text-[#55635B]">
                    No verified payments yet. An official receipt is generated automatically once each payment is verified.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {lookupPlan.receipts.map((r) => (
                      <div
                        key={r.receiptNumber}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E0E7E2] px-4 py-3 text-xs tabular-nums"
                      >
                        <div>
                          <p className="font-mono font-bold text-[#14452F]">{r.receiptNumber}</p>
                          <p className="text-[#55635B]">
                            {fmtDate(r.issuedAt)} · Paid <strong className="text-[#047857]">{formatKES(r.amountPaid)}</strong> · Balance{' '}
                            <strong>{formatKES(r.balanceAfter)}</strong>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setModalReceipt(r)}
                          className="px-3 py-1.5 rounded-lg border border-[#14452F]/30 text-[#14452F] font-semibold hover:bg-[#F2F7F4] cursor-pointer"
                        >
                          View Receipt
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <HirePurchaseReceiptModal
        plan={modalQuote}
        receipt={modalReceipt}
        onClose={() => {
          setModalQuote(null);
          setModalReceipt(null);
        }}
      />
    </div>
  );
}
