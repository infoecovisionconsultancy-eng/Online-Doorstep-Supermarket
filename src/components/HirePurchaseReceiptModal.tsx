import { CheckCircle2, Printer, X } from 'lucide-react';
import type { HirePurchasePlan, HirePurchaseReceipt } from '../shared/types';
import { formatKES } from '../utils/commerce';

const LOGO_URL = '/assets/aistudio/online_doorstep_supermarket_logo_768px_631e61e8.png';

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function fmtPaymentType(t: HirePurchaseReceipt['paymentType']): string {
  if (t === 'deposit') return 'First Deposit';
  if (t === 'final_clearance') return 'Final Clearance Payment';
  return 'Monthly Instalment';
}

function fmtMethod(m: string): string {
  if (m === 'mpesa') return 'M-Pesa Paybill';
  if (m === 'bank_transfer') return 'Bank Transfer';
  if (m === 'card') return 'Card';
  return 'Cash / Branch';
}

export function HirePurchaseReceiptModal({
  receipt,
  plan,
  onClose,
}: {
  receipt?: HirePurchaseReceipt | null;
  plan?: HirePurchasePlan | null;
  onClose: () => void;
}) {
  if (!receipt && !plan) return null;

  const isQuoteMode = !receipt && Boolean(plan);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={isQuoteMode ? 'Official Lipa Mdogo Mdogo Quote' : 'Official Lipa Mdogo Mdogo Receipt'}
    >
      <div className="bg-white rounded-2xl border border-[#E0E7E2] shadow-xl w-full max-w-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 bg-[#14452F] text-white print:bg-white print:text-[#14452F] print:border-b print:border-[#E0E7E2]">
          <div className="flex items-center gap-3">
            <img src={LOGO_URL} alt="Online Doorstep logo" className="w-9 h-9 rounded-full bg-white object-contain" />
            <div>
              <p className="font-display text-base font-bold leading-tight">Online Doorstep Supermarket</p>
              <p className="text-xs text-[#CCE6D8] print:text-[#55635B]">
                {isQuoteMode ? 'Official Lipa Mdogo Mdogo Quote' : 'Official Automated Payment Receipt'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium text-white cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto text-sm text-[#17201B]">
          {receipt ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E0E7E2] pb-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-[#55635B]">Receipt Number</p>
                  <p className="font-mono text-lg font-bold text-[#14452F]">{receipt.receiptNumber}</p>
                  <p className="text-xs text-[#55635B] mt-0.5">Issued {fmtDate(receipt.issuedAt)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium uppercase tracking-wide text-[#55635B]">Quote Reference</p>
                  <p className="font-mono font-semibold text-[#17201B]">{receipt.quoteNumber}</p>
                  <p className="text-xs text-[#047857] font-semibold mt-0.5">{fmtPaymentType(receipt.paymentType)}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8FAF8] rounded-xl border border-[#E0E7E2] p-4 text-xs">
                <div>
                  <p className="font-semibold text-[#17201B]">{receipt.customerName}</p>
                  <p className="text-[#55635B]">{receipt.customerEmail}</p>
                  <p className="text-[#55635B]">{receipt.customerPhone}</p>
                </div>
                <div className="sm:text-right">
                  <p className="text-[#55635B]">Method: <strong className="text-[#17201B]">{fmtMethod(receipt.method)}</strong></p>
                  <p className="text-[#55635B]">Reference: <strong className="font-mono text-[#17201B]">{receipt.reference}</strong></p>
                  <p className="text-[#55635B]">Plan Term: <strong className="text-[#17201B]">{receipt.termMonths} months</strong></p>
                </div>
              </div>

              <div className="border border-[#E0E7E2] rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-[#F2F7F4] text-xs font-semibold text-[#14452F]">
                  Items: {receipt.itemsSummary}
                </div>
                <div className="p-4 space-y-2 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#55635B]">Total Lipa Mdogo Mdogo Price</span>
                    <span className="font-medium">{formatKES(receipt.totalHirePurchasePrice)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#55635B]">Balance Before This Payment</span>
                    <span className="font-medium">{formatKES(receipt.balanceBefore)}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-[#047857] border-t border-[#E0E7E2] pt-2">
                    <span>Amount Paid (This Receipt)</span>
                    <span>{formatKES(receipt.amountPaid)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-[#17201B]">
                    <span>Remaining Balance After Payment</span>
                    <span>{formatKES(receipt.balanceAfter)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[#55635B]">
                    <span>Total Paid To Date</span>
                    <span>{formatKES(receipt.totalPaidToDate)}</span>
                  </div>
                </div>
              </div>

              {receipt.isFullyCleared ? (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <p>
                    <strong>100% Balance Cleared — Ready for Pickup / Delivery.</strong> No further instalments are due on quote{' '}
                    <span className="font-mono">{receipt.quoteNumber}</span>. Present this receipt when collecting your item(s).
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs space-y-1">
                  {receipt.nextDueDate && (
                    <p>
                      <strong>Next Instalment Due Date:</strong> {fmtDate(receipt.nextDueDate)}
                    </p>
                  )}
                  <p>{receipt.releasePolicy}</p>
                </div>
              )}
            </>
          ) : plan ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E0E7E2] pb-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-[#55635B]">Quote Reference</p>
                  <p className="font-mono text-lg font-bold text-[#14452F]">{plan.quoteNumber}</p>
                  <p className="text-xs text-[#55635B] mt-0.5">
                    Issued {fmtDate(plan.createdAt)} · Valid until {fmtDate(plan.quoteExpiresAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs uppercase tracking-wide text-[#55635B]">Plan Duration</p>
                  <p className="text-base font-bold text-[#17201B]">{plan.termMonths} Months</p>
                  <p className="text-xs text-[#55635B] capitalize">
                    Fulfillment: {plan.fulfillment === 'pickup' ? `Pickup (${plan.branchName})` : `Delivery (${plan.zoneName || 'Kenya'})`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8FAF8] rounded-xl border border-[#E0E7E2] p-4 text-xs">
                <div>
                  <p className="font-semibold text-[#17201B]">{plan.customerName}</p>
                  <p className="text-[#55635B]">{plan.customerEmail}</p>
                  <p className="text-[#55635B]">{plan.customerPhone}</p>
                </div>
                <div className="sm:text-right">
                  <p className="text-[#55635B]">Status: <strong className="text-[#17201B]">{plan.status}</strong></p>
                  <p className="text-[#55635B]">First Deposit: <strong className="text-[#14452F]">{formatKES(plan.depositAmount)}</strong></p>
                  <p className="text-[#55635B]">Balance Remaining: <strong className="text-[#17201B]">{formatKES(plan.remainingBalance)}</strong></p>
                </div>
              </div>

              <div className="border border-[#E0E7E2] rounded-xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[#F2F7F4] text-[#14452F]">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">Item</th>
                      <th className="text-right px-3 py-2 font-semibold">Qty</th>
                      <th className="text-right px-3 py-2 font-semibold">Cash Price</th>
                      <th className="text-right px-3 py-2 font-semibold">Plan Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E7E2] tabular-nums">
                    {plan.items.map((item) => (
                      <tr key={item.productId}>
                        <td className="px-3 py-2 font-medium text-[#17201B]">{item.name}</td>
                        <td className="px-3 py-2 text-right">{item.quantity}</td>
                        <td className="px-3 py-2 text-right text-[#55635B]">{formatKES(item.cashLineTotal)}</td>
                        <td className="px-3 py-2 text-right font-semibold">{formatKES(item.hpLineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="p-4 border-t border-[#E0E7E2] space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between text-[#55635B]">
                    <span>Cash Subtotal</span>
                    <span>{formatKES(plan.cashSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#55635B]">
                    <span>Lipa Mdogo Mdogo Financing & Reservation ({Math.round(plan.markupRate * 100)}%)</span>
                    <span>{formatKES(plan.markupAmount)}</span>
                  </div>
                  {plan.deliveryFee > 0 && (
                    <div className="flex justify-between text-[#55635B]">
                      <span>Delivery Freight ({plan.zoneName})</span>
                      <span>{formatKES(plan.deliveryFee)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-bold text-[#14452F] pt-1.5 border-t border-[#E0E7E2]">
                    <span>Total Lipa Mdogo Mdogo Price</span>
                    <span>{formatKES(plan.totalHirePurchasePrice)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-[#17201B]">
                    <span>Required First Deposit ({Math.round(plan.depositRate * 100)}%)</span>
                    <span>{formatKES(plan.depositAmount)}</span>
                  </div>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#14452F] mb-2">
                  {plan.termMonths}-Month Payment Schedule
                </p>
                <div className="border border-[#E0E7E2] rounded-xl overflow-hidden">
                  <table className="w-full text-xs tabular-nums">
                    <thead className="bg-[#F8FAF8] text-[#55635B]">
                      <tr>
                        <th className="text-left px-3 py-2">Instalment</th>
                        <th className="text-left px-3 py-2">Due Date</th>
                        <th className="text-right px-3 py-2">Amount</th>
                        <th className="text-right px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E0E7E2]">
                      {plan.schedule.map((row) => (
                        <tr key={row.instalmentNumber}>
                          <td className="px-3 py-2 font-medium">{row.label}</td>
                          <td className="px-3 py-2 text-[#55635B]">{fmtDate(row.dueDate)}</td>
                          <td className="px-3 py-2 text-right font-semibold">{formatKES(row.amountDue)}</td>
                          <td className="px-3 py-2 text-right font-medium">
                            <span
                              className={
                                row.status === 'Paid'
                                  ? 'text-[#047857]'
                                  : row.status === 'Overdue'
                                    ? 'text-[#BE123C]'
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

              <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs space-y-1">
                <p className="font-bold">Mandatory Release & Collection Policy</p>
                <p>{plan.releasePolicy}</p>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
