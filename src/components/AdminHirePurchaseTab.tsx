import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  FileText,
  Mail,
  PackageCheck,
  Receipt,
  RefreshCw,
} from 'lucide-react';
import type { HirePurchasePlan, HirePurchaseReceipt, PaymentMethod } from '../shared/types';
import { api } from '../lib/api';
import { formatKES } from '../utils/commerce';
import { HirePurchaseReceiptModal } from './HirePurchaseReceiptModal';

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const STATUS_STYLE: Record<string, string> = {
  Quoted: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  Active: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  Cleared: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  Released: 'bg-[#F2F7F4] text-[#14452F] border-[#C6DDD0]',
  Cancelled: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
};

export function AdminHirePurchaseTab({ onNotify }: { onNotify: (msg: string) => void }) {
  const [plans, setPlans] = useState<HirePurchasePlan[]>([]);
  const [summary, setSummary] = useState<{
    totalPlans: number;
    quotedCount: number;
    activeCount: number;
    overdueCount: number;
    clearedReadyCount: number;
    releasedCount: number;
    pendingVerifications: number;
    totalCollectedKES: number;
    totalOutstandingKES: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [runningAlerts, setRunningAlerts] = useState(false);

  // Record payment form
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('mpesa');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);

  // Receipt / Quote viewer
  const [modalQuote, setModalQuote] = useState<HirePurchasePlan | null>(null);
  const [modalReceipt, setModalReceipt] = useState<HirePurchaseReceipt | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminHirePurchase();
      setPlans(res.plans);
      setSummary(res.summary);
      setSelectedId((prev) => (prev && res.plans.some((p) => p.id === prev) ? prev : res.plans[0]?.id ?? null));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not load Lipa Mdogo Mdogo plans.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const selected = plans.find((p) => p.id === selectedId) ?? null;

  useEffect(() => {
    if (!selected) return;
    if (selected.totalPaid < selected.depositAmount) {
      setPayAmount(String(selected.depositAmount - selected.totalPaid));
    } else {
      const nextUnpaid = selected.schedule.find((s) => s.amountPaid < s.amountDue);
      setPayAmount(String(nextUnpaid ? nextUnpaid.amountDue - nextUnpaid.amountPaid : selected.remainingBalance));
    }
  }, [selected?.id, selected?.remainingBalance]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRunAlerts = async () => {
    setRunningAlerts(true);
    try {
      const res = await api.runAdminHirePurchaseAlerts();
      onNotify(
        `Checked ${res.checked} active plan(s): sent ${res.remindersSent} due reminder(s) and ${res.overdueSent} overdue alert(s).`
      );
      await refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to run due/overdue alerts.');
    } finally {
      setRunningAlerts(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSubmittingPay(true);
    try {
      const res = await api.recordAdminHirePurchasePayment(selected.id, {
        amount: Number(payAmount),
        method: payMethod,
        reference: payRef.trim(),
        note: payNote.trim() || undefined,
      });
      setPayRef('');
      setPayNote('');
      setModalReceipt(res.receipt);
      onNotify(
        `Receipt ${res.receipt.receiptNumber} issued & emailed. Balance: ${formatKES(res.plan.remainingBalance)}.`
      );
      await refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Payment could not be recorded.');
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleVerifyPending = async (planId: string, paymentId: string) => {
    try {
      const res = await api.verifyAdminHirePurchasePayment(planId, paymentId);
      setModalReceipt(res.receipt);
      onNotify(`Verified! Automated receipt ${res.receipt.receiptNumber} generated.`);
      await refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  const handleSendReminder = async (planId: string) => {
    try {
      const res = await api.sendAdminHirePurchaseReminder(planId);
      onNotify(`Notification logged (${res.emailLog.deliveryMode}): ${res.emailLog.subject}`);
      await refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not send reminder.');
    }
  };

  const handleRelease = async (planId: string) => {
    try {
      const res = await api.releaseAdminHirePurchase(planId);
      onNotify(`Plan ${res.plan.quoteNumber} marked Released after 100% clearance.`);
      await refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Cannot release item yet.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            Lipa Mdogo Mdogo Quotes, Balances & Overdue Alerts
          </h2>
          <p className="text-xs text-[#64748B]">
            Non-food items (KSh 5,000+) on 4- or 5-month plans. Automated unique receipt generated once per verified payment.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRunAlerts}
            disabled={runningAlerts}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <Bell className="w-3.5 h-3.5" />
            {runningAlerts ? 'Sending alerts...' : 'Run Due & Overdue Alerts'}
          </button>
          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#334155] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
          <div className="rounded-xl bg-white border border-slate-200 p-4">
            <p className="text-xs text-[#64748B]">Total Collected</p>
            <p className="text-xl font-bold text-[#047857] mt-1">{formatKES(summary.totalCollectedKES)}</p>
            <p className="text-[11px] text-[#64748B] mt-0.5">{summary.totalPlans} total plan(s)</p>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-4">
            <p className="text-xs text-[#64748B]">Outstanding Balance</p>
            <p className="text-xl font-bold text-[#0F172A] mt-1">{formatKES(summary.totalOutstandingKES)}</p>
            <p className="text-[11px] text-[#64748B] mt-0.5">{summary.activeCount} active · {summary.quotedCount} quoted</p>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-4">
            <p className="text-xs text-[#64748B]">Overdue Plans</p>
            <p className={`text-xl font-bold mt-1 ${summary.overdueCount > 0 ? 'text-[#BE123C]' : 'text-[#047857]'}`}>
              {summary.overdueCount}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">{summary.pendingVerifications} pending verification(s)</p>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-4">
            <p className="text-xs text-[#64748B]">Cleared & Ready</p>
            <p className="text-xl font-bold text-[#14452F] mt-1">{summary.clearedReadyCount}</p>
            <p className="text-[11px] text-[#64748B] mt-0.5">{summary.releasedCount} already released</p>
          </div>
        </div>
      )}

      {loading && plans.length === 0 ? (
        <div className="h-48 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Plans List */}
          <div className="xl:col-span-5 space-y-2.5">
            {plans.length === 0 ? (
              <div className="rounded-xl bg-white border border-slate-200 p-6 text-center text-xs text-[#64748B]">
                No Lipa Mdogo Mdogo quotes yet.
              </div>
            ) : (
              plans.map((p) => {
                const pct = p.totalHirePurchasePrice > 0
                  ? Math.round((p.totalPaid / p.totalHirePurchasePrice) * 100)
                  : 0;
                const pendingCount = p.payments.filter((x) => x.status === 'Pending').length;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`w-full text-left rounded-xl bg-white border p-4 transition-all cursor-pointer space-y-2 ${
                      selectedId === p.id ? 'border-[#14452F] ring-1 ring-[#14452F]' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm font-bold text-[#14452F]">{p.quoteNumber}</p>
                        <p className="text-xs font-medium text-[#0F172A]">{p.customerName}</p>
                        <p className="text-[11px] text-[#64748B]">{p.termMonths}-month plan · {p.items.map((i) => i.name).join(', ')}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${STATUS_STYLE[p.status] || ''}`}>
                        {p.status}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] tabular-nums">
                        <span className="text-[#047857] font-semibold">Paid {formatKES(p.totalPaid)} ({pct}%)</span>
                        <span className="text-[#334155] font-semibold">Bal {formatKES(p.remainingBalance)}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-[#047857]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-[11px]">
                      {p.hasOverdue && (
                        <span className="inline-flex items-center gap-1 text-[#BE123C] font-semibold">
                          <AlertTriangle className="w-3 h-3" /> Overdue instalment
                        </span>
                      )}
                      {pendingCount > 0 && (
                        <span className="text-[#B45309] font-semibold">{pendingCount} payment(s) to verify</span>
                      )}
                      {p.status === 'Cleared' && (
                        <span className="text-[#047857] font-semibold">Ready for {p.fulfillment}</span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Selected Plan Inspector */}
          {selected && (
            <div className="xl:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <p className="font-mono text-lg font-bold text-[#14452F]">{selected.quoteNumber}</p>
                  <p className="text-xs text-[#64748B]">
                    {selected.customerName} · {selected.customerEmail} · {selected.customerPhone}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setModalQuote(selected)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#334155] cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" /> Quote
                  </button>
                  {selected.remainingBalance > 0 && selected.status !== 'Cancelled' && (
                    <button
                      type="button"
                      onClick={() => handleSendReminder(selected.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs font-semibold text-[#92400E] cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" /> Send Reminder
                    </button>
                  )}
                  {selected.status === 'Cleared' && (
                    <button
                      type="button"
                      onClick={() => handleRelease(selected.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#14452F] text-white text-xs font-semibold cursor-pointer"
                    >
                      <PackageCheck className="w-3.5 h-3.5" /> Release Item(s)
                    </button>
                  )}
                </div>
              </div>

              {/* Release Gate Banner */}
              <div
                className={`rounded-xl p-3 text-xs flex items-start gap-2 border ${
                  selected.remainingBalance === 0
                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                    : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                }`}
              >
                {selected.remainingBalance === 0 ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <p>
                  {selected.remainingBalance === 0
                    ? `100% cleared (KSh 0 remaining). Item(s) may now be released for ${selected.fulfillment}.`
                    : `Hold item(s) — balance remaining: ${formatKES(selected.remainingBalance)}. Do not release until balance reaches KSh 0.`}
                </p>
              </div>

              {/* Pending customer submissions */}
              {selected.payments.some((pay) => pay.status === 'Pending') && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#B45309]">
                    Pending Customer Payment Submissions
                  </h3>
                  {selected.payments
                    .filter((pay) => pay.status === 'Pending')
                    .map((pay) => (
                      <div
                        key={pay.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 text-xs tabular-nums"
                      >
                        <div>
                          <p className="font-semibold text-[#0F172A]">
                            {formatKES(pay.amount)} via {pay.method.toUpperCase()} · Ref{' '}
                            <span className="font-mono">{pay.reference}</span>
                          </p>
                          <p className="text-[#64748B]">Submitted {fmtDate(pay.createdAt)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleVerifyPending(selected.id, pay.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#047857] text-white font-semibold cursor-pointer"
                        >
                          Verify & Issue Receipt
                        </button>
                      </div>
                    ))}
                </div>
              )}

              {/* Record verified payment form */}
              {selected.remainingBalance > 0 && selected.status !== 'Cancelled' && (
                <form
                  onSubmit={handleRecordPayment}
                  className="rounded-xl bg-[#F8FAF8] border border-[#E0E7E2] p-4 space-y-3"
                >
                  <h3 className="text-xs font-bold text-[#14452F]">Record Verified Payment (Auto-Generates Receipt & Email)</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      required
                      type="number"
                      min={1}
                      max={selected.remainingBalance}
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      placeholder="Amount (KES)"
                      className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm tabular-nums"
                    />
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                      className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                    >
                      <option value="mpesa">M-Pesa Paybill</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="cod">Branch Cash</option>
                      <option value="card">Card</option>
                    </select>
                    <input
                      required
                      type="text"
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="M-Pesa / Bank Ref"
                      className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-mono uppercase"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="Optional note (e.g. Month 2 instalment)"
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <button
                      type="submit"
                      disabled={submittingPay}
                      className="px-4 py-2 rounded-lg bg-[#14452F] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {submittingPay ? 'Recording...' : 'Record & Issue Receipt'}
                    </button>
                  </div>
                </form>
              )}

              {/* Instalment Schedule */}
              <div>
                <h3 className="text-xs font-bold text-[#0F172A] mb-2">Repayment Schedule ({selected.termMonths} Months)</h3>
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-xs tabular-nums">
                    <thead className="bg-slate-50 text-[#64748B]">
                      <tr>
                        <th className="text-left px-3 py-2">Instalment</th>
                        <th className="text-left px-3 py-2">Due Date</th>
                        <th className="text-right px-3 py-2">Due</th>
                        <th className="text-right px-3 py-2">Paid</th>
                        <th className="text-right px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {selected.schedule.map((row) => (
                        <tr key={row.instalmentNumber}>
                          <td className="px-3 py-2 font-medium">{row.label}</td>
                          <td className="px-3 py-2 text-[#64748B]">{fmtDate(row.dueDate)}</td>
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
                                      : 'text-[#64748B]'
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

              {/* Receipts */}
              <div>
                <h3 className="text-xs font-bold text-[#0F172A] mb-2 flex items-center gap-1.5">
                  <Receipt className="w-3.5 h-3.5" /> Automated Receipts ({selected.receipts.length})
                </h3>
                {selected.receipts.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No verified payment receipts yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selected.receipts.map((r) => (
                      <div
                        key={r.receiptNumber}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs tabular-nums"
                      >
                        <div>
                          <span className="font-mono font-bold text-[#14452F]">{r.receiptNumber}</span>
                          <span className="text-[#64748B] ml-2">
                            {formatKES(r.amountPaid)} · Bal {formatKES(r.balanceAfter)} · {fmtDate(r.issuedAt)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setModalReceipt(r)}
                          className="text-[#14452F] font-semibold hover:underline cursor-pointer"
                        >
                          Open
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Email Notification History */}
              <div>
                <h3 className="text-xs font-bold text-[#0F172A] mb-2 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" /> Email Notification History ({selected.emailLogs.length})
                </h3>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {selected.emailLogs.map((log) => (
                    <div key={log.id} className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F172A] truncate">{log.subject}</span>
                        <span className="text-[10px] font-medium uppercase text-[#64748B] shrink-0">
                          {log.deliveryMode} · {fmtDate(log.sentAt)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] mt-0.5">{log.previewSummary}</p>
                    </div>
                  ))}
                </div>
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
