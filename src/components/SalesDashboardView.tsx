import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Lock,
  Minus,
  Plus,
  Receipt,
  ScanBarcode,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Branch, Order, OrderStatus, PaymentMethod, PublicProduct } from '../shared/types';
import { api } from '../lib/api';
import { formatKES } from '../utils/commerce';

const LOGO_URL = '/assets/brand/doorstep-trolley-logo.png';

type SalesTab = 'pos' | 'prep' | 'lookup' | 'history';

interface SalesDashboardViewProps {
  onStorefrontChanged: () => void;
  onNotify: (msg: string) => void;
}

export function SalesDashboardView({ onStorefrontChanged, onNotify }: SalesDashboardViewProps) {
  const [tab, setTab] = useState<SalesTab>('pos');
  const [branchId, setBranchId] = useState('all');
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<{
    metrics: {
      totalSalesAmount: number;
      posSalesAmount: number;
      ordersHandled: number;
      posTransactions: number;
      itemsSold: number;
      averageBasket: number;
      pendingPrepCount: number;
    };
    byMethod: Record<PaymentMethod, number>;
    branches: Branch[];
    products: PublicProduct[];
    orders: Order[];
  } | null>(null);

  // POS Register state (Nairobi hubs)
  const [posBranch, setPosBranch] = useState('br-nbo-kil');
  const [posQuery, setPosQuery] = useState('');
  const [posCart, setPosCart] = useState<Array<{ productId: string; quantity: number }>>([]);
  const [posCustomer, setPosCustomer] = useState('Walk-in Customer');
  const [posMethod, setPosMethod] = useState<PaymentMethod>('mpesa');
  const [submitting, setSubmitting] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<Order | null>(null);

  // Lookup state
  const [lookupQuery, setLookupQuery] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSalesSummary(branchId);
      setSummary(res);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load sales dashboard.');
    } finally {
      setLoading(false);
    }
  }, [branchId, onNotify]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const posMatches = useMemo(() => {
    const q = posQuery.trim().toLowerCase();
    const list = summary?.products ?? [];
    if (!q) return list.slice(0, 12);
    return list
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [summary, posQuery]);

  const lookupMatches = useMemo(() => {
    const q = lookupQuery.trim().toLowerCase();
    const list = summary?.products ?? [];
    if (!q) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
    );
  }, [summary, lookupQuery]);

  const addToPosCart = (product: PublicProduct) => {
    if (product.availableQuantity <= 0) {
      onNotify(`${product.name} is out of stock.`);
      return;
    }
    setPosCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.availableQuantity) return prev;
        return prev.map((i) => (i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { productId: product.id, quantity: 1 }];
    });
  };

  const updatePosQty = (productId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setPosCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    const p = summary?.products.find((x) => x.id === productId);
    const cap = p?.availableQuantity ?? 99;
    setPosCart((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity: Math.min(cap, nextQty) } : i))
    );
  };

  const posTotal = posCart.reduce((sum, line) => {
    const p = summary?.products.find((x) => x.id === line.productId);
    return sum + (p ? (p.discountedPrice ?? p.sellingPrice) * line.quantity : 0);
  }, 0);

  const handleCompleteSale = async () => {
    if (posCart.length === 0) return;
    setSubmitting(true);
    try {
      const res = await api.posCheckout({
        branchId: posBranch,
        customerName: posCustomer.trim() || 'Walk-in Customer',
        paymentMethod: posMethod,
        items: posCart,
      });
      setLastReceipt(res.order);
      setPosCart([]);
      setPosCustomer('Walk-in Customer');
      onNotify(`Sale ${res.order.orderNumber} completed (${formatKES(res.order.totalAmount)}).`);
      refresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'POS checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvanceStatus = async (order: Order, nextStatus: OrderStatus) => {
    try {
      await api.updateOrderStatus(order.id, nextStatus, `Updated by Sales Desk to ${nextStatus}`);
      onNotify(`${order.orderNumber} marked ${nextStatus}.`);
      refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update order status.');
    }
  };

  if (loading && !summary) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-sm text-[#475569]">
        Loading Sales Dashboard…
      </div>
    );
  }

  const prepQueue = (summary?.orders ?? []).filter((o) =>
    ['Pending', 'Confirmed', 'Payment processing', 'Paid', 'Preparing', 'Packed'].includes(o.orderStatus)
  );

  return (
    <div className="space-y-6">
      {/* Vivid Sales Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#0F766E] text-white p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4">
          <img
            src={LOGO_URL}
            alt="Online Doorstep Supermarket logo"
            className="w-16 h-16 rounded-full object-contain bg-white p-0.5 shrink-0 shadow-xs"
          />
          <div>
            <p className="text-xs font-semibold text-[#BAE6FD]">Cashier &amp; Sales Attendant Workspace · Kenya-wide Orders</p>
            <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold">Sales Dashboard</h2>
            <p className="text-xs text-white/85 mt-0.5">
              Fast counter checkout, order packing, and read-only price &amp; stock lookup across Nairobi dispatch hubs.
            </p>
          </div>
        </div>
        <select
          value={branchId}
          onChange={(e) => setBranchId(e.target.value)}
          aria-label="Filter by Nairobi hub"
          className="h-10 px-3.5 rounded-xl bg-white text-[#0F172A] text-xs font-semibold border border-white/40 shadow-xs cursor-pointer"
        >
          <option value="all">All Nairobi hubs</option>
          {(summary?.branches ?? []).map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </div>

      {/* Role-safe Colour-Coded KPI Strip */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Total Sales Volume',
              value: formatKES(summary.metrics.totalSalesAmount),
              sub: `POS counter: ${formatKES(summary.metrics.posSalesAmount)}`,
              bar: 'bg-[#2563EB]',
              well: 'bg-[#EFF6FF]',
              iconColor: 'text-[#2563EB]',
              valueColor: 'text-[#1E3A8A]',
              icon: TrendingUp,
            },
            {
              label: 'Orders Handled',
              value: String(summary.metrics.ordersHandled),
              sub: `${summary.metrics.posTransactions} walk-in POS receipts`,
              bar: 'bg-[#059669]',
              well: 'bg-[#ECFDF5]',
              iconColor: 'text-[#059669]',
              valueColor: 'text-[#065F46]',
              icon: ShoppingBag,
            },
            {
              label: 'Average Basket',
              value: formatKES(summary.metrics.averageBasket),
              sub: `${summary.metrics.itemsSold} total units sold`,
              bar: 'bg-[#D97706]',
              well: 'bg-[#FFFBEB]',
              iconColor: 'text-[#D97706]',
              valueColor: 'text-[#92400E]',
              icon: CreditCard,
            },
            {
              label: 'Prep Queue',
              value: String(summary.metrics.pendingPrepCount),
              sub: 'Orders ready for packing',
              bar: 'bg-[#E11D48]',
              well: 'bg-[#FFF1F2]',
              iconColor: 'text-[#E11D48]',
              valueColor: 'text-[#9F1239]',
              icon: Clock,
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
                  <p className="mt-1 text-xs text-[#64748B] tabular-nums">{kpi.sub}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'pos', label: 'Counter POS', icon: ScanBarcode },
          { id: 'prep', label: `Order Prep (${prepQueue.length})`, icon: ClipboardList },
          { id: 'lookup', label: 'Price & Stock Lookup', icon: Search },
          { id: 'history', label: 'Shift Sales Log', icon: Receipt },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as SalesTab)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-[#475569] hover:border-[#2563EB] hover:text-[#1D4ED8]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'pos' && summary && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#0F172A]">Scan Barcode or Pick Items</h3>
              <select
                value={posBranch}
                onChange={(e) => setPosBranch(e.target.value)}
                aria-label="POS Register Hub"
                className="h-9 px-2.5 rounded-lg border border-slate-300 text-xs bg-white font-medium"
              >
                {summary.branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="relative">
              <ScanBarcode className="w-4 h-4 text-[#1D4ED8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={posQuery}
                onChange={(e) => setPosQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && posMatches.length === 1) {
                    addToPosCart(posMatches[0]);
                    setPosQuery('');
                  }
                }}
                placeholder="Scan EAN-13 barcode, enter SKU, or search item…"
                aria-label="Search or scan POS product"
                className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
              {posMatches.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={p.availableQuantity <= 0}
                  onClick={() => addToPosCart(p)}
                  className="text-left p-3 rounded-xl border border-slate-200 hover:border-[#2563EB] hover:bg-[#EFF6FF]/60 disabled:opacity-45 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A] truncate">{p.name}</p>
                    <p className="text-[11px] font-mono text-[#64748B]">
                      {p.barcode} · Qty {p.availableQuantity}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[#047857] bg-[#ECFDF5] px-2 py-1 rounded-md tabular-nums shrink-0">
                    {formatKES(p.discountedPrice ?? p.sellingPrice)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="h-1 bg-gradient-to-r from-[#1D4ED8] to-[#059669]" />
              <div className="p-5 space-y-4">
                <h3 className="font-display text-base font-bold text-[#0F172A]">Counter Basket</h3>
                <input
                  value={posCustomer}
                  onChange={(e) => setPosCustomer(e.target.value)}
                  placeholder="Customer name or phone"
                  aria-label="Walk-in customer name"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                />
                {posCart.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-8 text-center">
                    Tap a product or press Enter on a scanned barcode to start ringing up a sale.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    {posCart.map((line) => {
                      const p = summary.products.find((x) => x.id === line.productId);
                      if (!p) return null;
                      const price = p.discountedPrice ?? p.sellingPrice;
                      return (
                        <div key={line.productId} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 text-xs">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-[#0F172A] truncate">{p.name}</p>
                            <p className="text-[#64748B] tabular-nums">{formatKES(price)} each</p>
                          </div>
                          <div className="inline-flex items-center border border-slate-300 rounded-md">
                            <button type="button" onClick={() => updatePosQty(line.productId, line.quantity - 1)} aria-label={`Decrease ${p.name}`} className="w-6 h-6 flex items-center justify-center cursor-pointer">
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center font-bold tabular-nums">{line.quantity}</span>
                            <button type="button" onClick={() => updatePosQty(line.productId, line.quantity + 1)} aria-label={`Increase ${p.name}`} className="w-6 h-6 flex items-center justify-center cursor-pointer">
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <button type="button" onClick={() => updatePosQty(line.productId, 0)} aria-label={`Remove ${p.name}`} className="text-[#64748B] hover:text-[#BE123C] cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 flex justify-between items-center font-display text-lg font-bold text-[#065F46] tabular-nums">
                  <span>Total due</span>
                  <span>{formatKES(posTotal)}</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'mpesa', label: 'M-Pesa Till', active: 'border-[#059669] bg-[#ECFDF5] text-[#047857]' },
                    { id: 'cod', label: 'Cash', active: 'border-[#D97706] bg-[#FFFBEB] text-[#B45309]' },
                    { id: 'card', label: 'Card Terminal', active: 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]' },
                    { id: 'bank_transfer', label: 'Bank Transfer', active: 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPosMethod(m.id as PaymentMethod)}
                      className={`h-9 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        posMethod === m.id ? m.active : 'border-slate-200 text-[#475569] hover:bg-slate-50'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={posCart.length === 0 || submitting}
                  onClick={handleCompleteSale}
                  className="w-full h-11 rounded-xl bg-gradient-to-r from-[#059669] to-[#0F766E] text-white text-sm font-bold hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Completing sale…' : 'Complete Counter Sale'}
                </button>
              </div>
            </div>

            {lastReceipt && (
              <div className="bg-[#ECFDF5] border border-[#6EE7B7] rounded-2xl p-4 text-xs space-y-1.5">
                <p className="font-bold text-[#047857] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Receipt issued: {lastReceipt.orderNumber}
                </p>
                <p className="text-[#065F46] tabular-nums">
                  {lastReceipt.customerName} · {lastReceipt.items.length} line(s) · {formatKES(lastReceipt.totalAmount)} ({lastReceipt.paymentMethod})
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'prep' && (
        <div className="space-y-3">
          {prepQueue.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-[#475569]">
              All online Nairobi orders are dispatched! Nothing waiting in prep.
            </div>
          ) : (
            prepQueue.map((o) => (
              <div key={o.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
                <div className="space-y-1 text-xs">
                  <p className="font-mono font-bold text-[#1D4ED8]">{o.orderNumber} · {o.orderStatus}</p>
                  <p className="text-sm font-bold text-[#0F172A]">{o.customerName} · {o.zoneName}</p>
                  <p className="text-[#475569]">
                    {o.items.map((i) => `${i.quantity}× ${i.name}`).join(' · ')}
                  </p>
                  {o.deliveryInstructions && (
                    <p className="font-semibold text-[#047857]">Note: {o.deliveryInstructions}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {o.orderStatus !== 'Preparing' && o.orderStatus !== 'Packed' && (
                    <button type="button" onClick={() => handleAdvanceStatus(o, 'Preparing')} className="px-3 py-1.5 rounded-lg border border-[#D97706] bg-[#FFFBEB] text-[#B45309] text-xs font-bold cursor-pointer">
                      Start Preparing
                    </button>
                  )}
                  {o.orderStatus !== 'Packed' && (
                    <button type="button" onClick={() => handleAdvanceStatus(o, 'Packed')} className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer">
                      Mark Packed
                    </button>
                  )}
                  <button type="button" onClick={() => handleAdvanceStatus(o, 'Ready for dispatch')} className="px-3 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-bold cursor-pointer">
                    Ready for Dispatch
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'lookup' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[260px] max-w-md">
              <Search className="w-4 h-4 text-[#1D4ED8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder="Check price or hub stock by name, SKU or barcode"
                aria-label="Lookup product price and stock"
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-[#334155]">
              <Lock className="w-3.5 h-3.5 text-[#1E3A8A]" />
              <span>Read-only prices — adding, deleting &amp; price edits require Admin Dashboard</span>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F1F5F9] text-[#334155]">
                <tr>
                  <th className="p-3.5 font-bold">SKU / Barcode</th>
                  <th className="p-3.5 font-bold">Product</th>
                  <th className="p-3.5 font-bold text-right">Selling Price</th>
                  <th className="p-3.5 font-bold text-right text-[#047857]">Kilimani</th>
                  <th className="p-3.5 font-bold text-right text-[#1D4ED8]">Westlands</th>
                  <th className="p-3.5 font-bold text-right text-[#6D28D9]">Karen</th>
                  <th className="p-3.5 font-bold text-right">Total Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {lookupMatches.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFC]">
                    <td className="p-3 font-mono text-[11px] text-[#64748B]">{p.sku}<br />{p.barcode}</td>
                    <td className="p-3 font-semibold text-[#0F172A]">{p.name}<span className="block font-normal text-[#64748B]">{p.categoryName} · {p.unit}</span></td>
                    <td className="p-3 text-right font-bold text-[#047857]">{formatKES(p.discountedPrice ?? p.sellingPrice)}</td>
                    <td className="p-3 text-right font-medium text-[#0F172A]">{p.branchStock['br-nbo-kil'] ?? 0}</td>
                    <td className="p-3 text-right font-medium text-[#0F172A]">{p.branchStock['br-nbo-wst'] ?? 0}</td>
                    <td className="p-3 text-right font-medium text-[#0F172A]">{p.branchStock['br-nbo-krn'] ?? 0}</td>
                    <td className={`p-3 text-right font-bold ${p.availableQuantity <= p.minStockLevel ? 'text-[#BE123C]' : 'text-[#0F172A]'}`}>
                      {p.availableQuantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'history' && summary && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
            {[
              { label: 'M-Pesa Collections', val: summary.byMethod.mpesa, bar: 'bg-[#059669]', text: 'text-[#065F46]' },
              { label: 'Cash / COD', val: summary.byMethod.cod, bar: 'bg-[#D97706]', text: 'text-[#92400E]' },
              { label: 'Bank Transfers', val: summary.byMethod.bank_transfer, bar: 'bg-[#2563EB]', text: 'text-[#1E3A8A]' },
              { label: 'Card Terminal', val: summary.byMethod.card, bar: 'bg-[#7C3AED]', text: 'text-[#5B21B6]' },
            ].map((b) => (
              <div key={b.label} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                <div className={`h-1 ${b.bar}`} />
                <div className="p-4">
                  <p className="font-semibold text-[#475569]">{b.label}</p>
                  <p className={`mt-1 font-display text-xl font-bold ${b.text}`}>{formatKES(b.val)}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <p className="text-xs font-bold text-[#0F172A] mb-3">Collections by Payment Channel (KES)</p>
            <div className="h-[180px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    { name: 'M-Pesa', value: summary.byMethod.mpesa, color: '#059669' },
                    { name: 'Cash / COD', value: summary.byMethod.cod, color: '#D97706' },
                    { name: 'Bank Transfer', value: summary.byMethod.bank_transfer, color: '#2563EB' },
                    { name: 'Card', value: summary.byMethod.card, color: '#7C3AED' },
                  ]}
                  margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                >
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 12 }}
                    formatter={(value: unknown) => [formatKES(Number(value) || 0), 'Collected']}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={42}>
                    {['#059669', '#D97706', '#2563EB', '#7C3AED'].map((c) => (
                      <Cell key={c} fill={c} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F1F5F9] text-[#334155]">
                <tr>
                  <th className="p-3.5 font-bold">Receipt</th>
                  <th className="p-3.5 font-bold">Channel</th>
                  <th className="p-3.5 font-bold">Customer</th>
                  <th className="p-3.5 font-bold">Method</th>
                  <th className="p-3.5 font-bold">Status</th>
                  <th className="p-3.5 font-bold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {summary.orders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#F8FAFC]">
                    <td className="p-3 font-mono font-bold text-[#1D4ED8]">{o.orderNumber}</td>
                    <td className="p-3 uppercase text-[11px] font-semibold text-[#64748B]">{o.source}</td>
                    <td className="p-3 font-medium text-[#0F172A]">{o.customerName}</td>
                    <td className="p-3 text-[#475569]">{o.paymentMethod}</td>
                    <td className="p-3 font-medium text-[#0F172A]">{o.orderStatus}</td>
                    <td className="p-3 text-right font-bold text-[#047857]">{formatKES(o.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
