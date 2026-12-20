import { useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import type { DeliveryZone, Promotion, PublicProduct } from '../shared/types';
import { calculateCartTotals, formatKES } from '../utils/commerce';

export interface LocalCartItem {
  productId: string;
  variationId?: string;
  quantity: number;
}

interface CartDrawerProps {
  open: boolean;
  items: LocalCartItem[];
  products: PublicProduct[];
  selectedZone: DeliveryZone | null;
  appliedPromo: Promotion | null;
  onClose: () => void;
  onUpdateQty: (productId: string, variationId: string | undefined, qty: number) => void;
  onRemove: (productId: string, variationId?: string) => void;
  onApplyPromo: (code: string) => Promise<{ ok: boolean; message: string }>;
  onClearPromo: () => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  products,
  selectedZone,
  appliedPromo,
  onClose,
  onUpdateQty,
  onRemove,
  onApplyPromo,
  onClearPromo,
  onCheckout,
}: CartDrawerProps) {
  const [promoInput, setPromoInput] = useState('');
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  if (!open) return null;

  const resolved = items
    .map((ci) => {
      const p = products.find((x) => x.id === ci.productId);
      if (!p) return null;
      const v = ci.variationId ? p.variations.find((x) => x.id === ci.variationId) : undefined;
      const unitPrice = (p.discountedPrice ?? p.sellingPrice) + (v?.priceDelta ?? 0);
      return {
        ...ci,
        product: p,
        variationLabel: v?.label ?? p.unit,
        unitPrice,
        lineTotal: unitPrice * ci.quantity,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const totals = calculateCartTotals({
    items: resolved,
    promo: appliedPromo,
    zone: selectedZone,
  });

  const handlePromoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    setCheckingPromo(true);
    const res = await onApplyPromo(promoInput.trim());
    setPromoMessage(res.message);
    if (res.ok) setPromoInput('');
    setCheckingPromo(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-l border-[#E0E7E2]"
      >
        <div className="px-6 h-16 border-b border-[#E0E7E2] flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#14452F]">
            Your Cart ({resolved.reduce((s, r) => s + r.quantity, 0)})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping cart"
            className="w-9 h-9 rounded-lg border border-[#E0E7E2] flex items-center justify-center text-[#17201B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {resolved.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-base font-semibold text-[#17201B]">Your basket is empty</p>
              <p className="mt-1 text-sm text-[#55635B]">Add fresh groceries or pantry items to start your order.</p>
            </div>
          ) : (
            resolved.map((row) => (
              <div
                key={`${row.productId}-${row.variationId ?? 'std'}`}
                className="flex gap-3 pb-4 border-b border-[#E0E7E2]"
              >
                <img
                  src={row.product.imageUrl}
                  alt={row.product.name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-lg object-cover bg-[#F2F7F4] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[#17201B] truncate">{row.product.name}</p>
                    <button
                      type="button"
                      onClick={() => onRemove(row.productId, row.variationId)}
                      aria-label={`Remove ${row.product.name}`}
                      className="text-[#55635B] hover:text-[#9A3412] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#55635B]">{row.variationLabel}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#E0E7E2] rounded-lg">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(row.productId, row.variationId, row.quantity - 1)}
                        aria-label={`Decrease quantity of ${row.product.name}`}
                        className="w-7 h-7 flex items-center justify-center text-[#17201B] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold tabular-nums">{row.quantity}</span>
                      <button
                        type="button"
                        disabled={row.quantity >= row.product.availableQuantity}
                        onClick={() => onUpdateQty(row.productId, row.variationId, row.quantity + 1)}
                        aria-label={`Increase quantity of ${row.product.name}`}
                        className="w-7 h-7 flex items-center justify-center text-[#17201B] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-[#17201B] tabular-nums">
                      {formatKES(row.lineTotal)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {resolved.length > 0 && (
          <div className="border-t border-[#E0E7E2] px-6 py-5 bg-[#F8FAF8] space-y-4">
            <form onSubmit={handlePromoSubmit} className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Promo code (e.g. KARIBU10)"
                aria-label="Promotion code"
                className="flex-1 h-9 px-3 rounded-lg border border-[#E0E7E2] bg-white text-xs"
              />
              <button
                type="submit"
                disabled={checkingPromo}
                className="px-3.5 h-9 rounded-lg border border-[#14452F] text-[#14452F] text-xs font-semibold hover:bg-[#14452F] hover:text-white transition-colors cursor-pointer"
              >
                Apply
              </button>
            </form>
            {(promoMessage || appliedPromo) && (
              <div className="flex items-center justify-between text-xs">
                <span className={appliedPromo ? 'text-[#1F6E4A] font-medium' : 'text-[#9A3412]'}>
                  {appliedPromo ? `Applied: ${appliedPromo.code} — ${appliedPromo.title}` : promoMessage}
                </span>
                {appliedPromo && (
                  <button type="button" onClick={onClearPromo} className="text-[#55635B] hover:underline cursor-pointer">
                    Remove
                  </button>
                )}
              </div>
            )}

            <dl className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between text-[#55635B]">
                <dt>Subtotal</dt>
                <dd>{formatKES(totals.subtotal)}</dd>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-[#1F6E4A]">
                  <dt>Discount</dt>
                  <dd>−{formatKES(totals.discountAmount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-[#55635B]">
                <dt>Delivery ({selectedZone?.estate ?? 'select at checkout'})</dt>
                <dd>{totals.deliveryFee === 0 ? 'Free' : formatKES(totals.deliveryFee)}</dd>
              </div>
              <div className="flex justify-between text-xs text-[#55635B]">
                <dt>Included VAT (16%)</dt>
                <dd>{formatKES(totals.taxAmount)}</dd>
              </div>
              <div className="pt-2 border-t border-[#E0E7E2] flex justify-between font-display text-base font-bold text-[#14452F]">
                <dt>Total payable</dt>
                <dd>{formatKES(totals.totalAmount)}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={onCheckout}
              className="w-full h-11 rounded-lg bg-[#14452F] text-white text-sm font-semibold hover:bg-[#1A563B] transition-colors cursor-pointer"
            >
              Proceed to checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
