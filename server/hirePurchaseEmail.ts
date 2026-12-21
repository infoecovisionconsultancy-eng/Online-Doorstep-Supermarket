import type {
  HirePurchaseEmailLog,
  HirePurchasePlan,
  HirePurchaseReceipt,
  HirePurchaseScheduleItem,
} from '../src/shared/types';
import { formatKES } from '../src/utils/commerce';
import { escapeEmailHtml, sendTransactionalEmail } from './emailOtp';

function wrapEmailFrame(subtitle: string, bodyHtml: string): string {
  return `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; background: #f8faf8; color: #17201b;">
    <div style="background: #ffffff; border: 1px solid #e0e7e2; border-radius: 14px; overflow: hidden;">
      <div style="background: #14452f; padding: 20px 24px;">
        <p style="margin: 0; font-size: 18px; font-weight: 700; color: #ffffff;">Online Doorstep Supermarket</p>
        <p style="margin: 4px 0 0; font-size: 12px; color: #cce6d8;">${escapeEmailHtml(subtitle)}</p>
      </div>
      <div style="padding: 24px; font-size: 14px; line-height: 1.55;">
        ${bodyHtml}
      </div>
    </div>
  </div>`;
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function mkLog(
  type: HirePurchaseEmailLog['type'],
  recipientEmail: string,
  subject: string,
  deliveryMode: 'email' | 'preview',
  previewSummary: string,
  instalmentNumber?: number | null
): HirePurchaseEmailLog {
  return {
    id: `hpe-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
    type,
    recipientEmail,
    subject,
    deliveryMode,
    instalmentNumber: instalmentNumber ?? null,
    previewSummary,
    sentAt: new Date().toISOString(),
  };
}

export async function sendHirePurchaseQuoteEmail(plan: HirePurchasePlan): Promise<HirePurchaseEmailLog> {
  const subject = `Lipa Mdogo Mdogo Quote ${plan.quoteNumber} (${plan.termMonths}-Month Plan)`;
  const itemsText = plan.items.map((i) => `- ${i.quantity}x ${i.name} (${formatKES(i.hpLineTotal)})`).join('\n');
  const scheduleRows = plan.schedule
    .map(
      (s) =>
        `<tr><td style="padding:6px 8px;border-bottom:1px solid #e0e7e2;">Month ${s.instalmentNumber}</td><td style="padding:6px 8px;border-bottom:1px solid #e0e7e2;">${escapeEmailHtml(fmtDate(s.dueDate))}</td><td style="padding:6px 8px;border-bottom:1px solid #e0e7e2;text-align:right;font-weight:600;">${escapeEmailHtml(formatKES(s.amountDue))}</td></tr>`
    )
    .join('');

  const html = wrapEmailFrame(
    `Lipa Mdogo Mdogo Quote • ${plan.quoteNumber}`,
    `
      <p style="margin:0 0 12px;">Hello <strong>${escapeEmailHtml(plan.customerName)}</strong>,</p>
      <p style="margin:0 0 16px;color:#475569;">Thank you for requesting a Lipa Mdogo Mdogo quotation. Review your <strong>${plan.termMonths}-month</strong> plan summary and first deposit procedure below:</p>
      <div style="background:#f2f7f4;border:1px solid #d4e4da;border-radius:10px;padding:14px;margin-bottom:16px;">
        <p style="margin:0 0 6px;"><strong>Total Lipa Mdogo Mdogo Price:</strong> ${escapeEmailHtml(formatKES(plan.totalHirePurchasePrice))}</p>
        <p style="margin:0 0 6px;"><strong>First Deposit Required:</strong> ${escapeEmailHtml(formatKES(plan.depositAmount))} (Pay using ref <strong>${escapeEmailHtml(plan.quoteNumber)}</strong>)</p>
        <p style="margin:0;"><strong>Balance Over ${plan.termMonths} Months:</strong> ${escapeEmailHtml(formatKES(plan.balanceAfterDeposit))}</p>
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:13px;">
        <thead><tr style="background:#f8faf8;"><th style="text-align:left;padding:6px 8px;">Instalment</th><th style="text-align:left;padding:6px 8px;">Due Date</th><th style="text-align:right;padding:6px 8px;">Amount</th></tr></thead>
        <tbody>${scheduleRows}</tbody>
      </table>
      <p style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:10px 12px;color:#92400e;font-size:13px;margin:0;">
        <strong>Release Policy:</strong> ${escapeEmailHtml(plan.releasePolicy)}
      </p>
    `
  );

  const text = [
    `Hello ${plan.customerName},`,
    `Quote ${plan.quoteNumber} (${plan.termMonths}-Month Lipa Mdogo Mdogo Plan)`,
    itemsText,
    `Total Lipa Mdogo Mdogo Price: ${formatKES(plan.totalHirePurchasePrice)}`,
    `First Deposit Required: ${formatKES(plan.depositAmount)} (Ref: ${plan.quoteNumber})`,
    `Balance Over ${plan.termMonths} Months: ${formatKES(plan.balanceAfterDeposit)}`,
    `Release Policy: ${plan.releasePolicy}`,
  ].join('\n');

  const res = await sendTransactionalEmail({ to: plan.customerEmail, subject, text, html });
  return mkLog(
    'quote_created',
    plan.customerEmail,
    subject,
    res.deliveryMode,
    `Quote issued: total ${formatKES(plan.totalHirePurchasePrice)}, first deposit ${formatKES(plan.depositAmount)} (${plan.termMonths} months).`
  );
}

export async function sendHirePurchaseReceiptEmail(
  plan: HirePurchasePlan,
  receipt: HirePurchaseReceipt
): Promise<HirePurchaseEmailLog> {
  const typeLabel =
    receipt.paymentType === 'deposit'
      ? 'First Deposit'
      : receipt.paymentType === 'final_clearance'
        ? 'Final Clearance Payment'
        : 'Instalment Payment';
  const subject = receipt.isFullyCleared
    ? `Fully Cleared! Official Receipt ${receipt.receiptNumber} (${plan.quoteNumber})`
    : `Official Receipt ${receipt.receiptNumber} — ${typeLabel} Received`;

  const statusBlock = receipt.isFullyCleared
    ? `<p style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:12px;color:#065f46;margin:14px 0 0;"><strong>Congratulations — Balance Cleared (KSh 0 remaining)!</strong> Your item(s) are now cleared for ${plan.fulfillment === 'pickup' ? 'store pickup at ' + escapeEmailHtml(plan.branchName) : 'delivery to your address'}.</p>`
    : `<p style="margin:14px 0 0;color:#475569;"><strong>Remaining Balance:</strong> ${escapeEmailHtml(formatKES(receipt.balanceAfter))}${receipt.nextDueDate ? ` &bull; Next due date: <strong>${escapeEmailHtml(fmtDate(receipt.nextDueDate))}</strong>` : ''}</p>
       <p style="margin:8px 0 0;font-size:12px;color:#64748b;">${escapeEmailHtml(receipt.releasePolicy)}</p>`;

  const html = wrapEmailFrame(
    `Official Receipt • ${receipt.receiptNumber}`,
    `
      <p style="margin:0 0 12px;">Hello <strong>${escapeEmailHtml(receipt.customerName)}</strong>,</p>
      <p style="margin:0 0 14px;color:#475569;">We have received and verified your <strong>${escapeEmailHtml(typeLabel)}</strong> for plan <strong>${escapeEmailHtml(receipt.quoteNumber)}</strong>.</p>
      <div style="background:#f8faf8;border:1px solid #e0e7e2;border-radius:10px;padding:14px;font-size:13px;">
        <p style="margin:0 0 6px;"><strong>Receipt No.:</strong> ${escapeEmailHtml(receipt.receiptNumber)}</p>
        <p style="margin:0 0 6px;"><strong>Previous Balance:</strong> ${escapeEmailHtml(formatKES(receipt.balanceBefore))}</p>
        <p style="margin:0 0 6px;"><strong>Amount Paid:</strong> <span style="color:#047857;font-weight:700;">${escapeEmailHtml(formatKES(receipt.amountPaid))}</span></p>
        <p style="margin:0 0 6px;"><strong>New Balance:</strong> <strong>${escapeEmailHtml(formatKES(receipt.balanceAfter))}</strong></p>
        <p style="margin:0;"><strong>Reference:</strong> ${escapeEmailHtml(receipt.reference)}</p>
      </div>
      ${statusBlock}
    `
  );

  const text = [
    `Official Receipt ${receipt.receiptNumber} (${receipt.quoteNumber})`,
    `${typeLabel}: ${formatKES(receipt.amountPaid)}`,
    `Previous Balance: ${formatKES(receipt.balanceBefore)}`,
    `New Balance: ${formatKES(receipt.balanceAfter)}`,
    receipt.isFullyCleared
      ? 'Plan FULLY CLEARED — Ready for pickup/delivery.'
      : receipt.nextDueDate
        ? `Next due date: ${fmtDate(receipt.nextDueDate)}`
        : '',
    receipt.releasePolicy,
  ]
    .filter(Boolean)
    .join('\n');

  const res = await sendTransactionalEmail({ to: receipt.customerEmail, subject, text, html });
  return mkLog(
    receipt.isFullyCleared ? 'fully_cleared' : 'payment_receipt',
    receipt.customerEmail,
    subject,
    res.deliveryMode,
    `Receipt ${receipt.receiptNumber}: paid ${formatKES(receipt.amountPaid)}, balance ${formatKES(receipt.balanceAfter)}.`
  );
}

export async function sendHirePurchaseReminderEmail(
  plan: HirePurchasePlan,
  instalment: HirePurchaseScheduleItem,
  kind: 'due_reminder' | 'overdue_alert'
): Promise<HirePurchaseEmailLog> {
  const unpaid = Math.max(0, instalment.amountDue - instalment.amountPaid);
  const dueStr = fmtDate(instalment.dueDate);
  const isOverdue = kind === 'overdue_alert';
  const subject = isOverdue
    ? `OVERDUE: Instalment ${instalment.instalmentNumber} for ${plan.quoteNumber} (${formatKES(unpaid)} due)`
    : `Payment Reminder: Instalment ${instalment.instalmentNumber} due ${dueStr} (${plan.quoteNumber})`;

  const bannerColor = isOverdue
    ? 'background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;'
    : 'background:#fffbeb;border:1px solid #fde68a;color:#92400e;';

  const html = wrapEmailFrame(
    isOverdue ? 'Overdue Instalment Notice' : 'Upcoming Instalment Reminder',
    `
      <p style="margin:0 0 12px;">Hello <strong>${escapeEmailHtml(plan.customerName)}</strong>,</p>
      <div style="${bannerColor}border-radius:10px;padding:12px 14px;margin-bottom:16px;">
        <strong>${isOverdue ? 'Payment Overdue' : 'Upcoming Due Date'}:</strong>
        Month ${instalment.instalmentNumber} instalment for <strong>${escapeEmailHtml(plan.quoteNumber)}</strong>
        ${isOverdue ? `was due on <strong>${escapeEmailHtml(dueStr)}</strong>.` : `is due on <strong>${escapeEmailHtml(dueStr)}</strong>.`}
      </div>
      <p style="margin:0 0 6px;"><strong>Instalment Amount Due:</strong> ${escapeEmailHtml(formatKES(unpaid))}</p>
      <p style="margin:0 0 14px;"><strong>Total Remaining Balance:</strong> ${escapeEmailHtml(formatKES(plan.remainingBalance))}</p>
      <p style="margin:0 0 10px;color:#475569;">Please quote reference <strong>${escapeEmailHtml(plan.quoteNumber)}</strong> when paying via M-Pesa Paybill or Bank Transfer so an automated receipt is issued immediately.</p>
      <p style="margin:0;font-size:12px;color:#64748b;">${escapeEmailHtml(plan.releasePolicy)}</p>
    `
  );

  const text = [
    `Hello ${plan.customerName},`,
    isOverdue
      ? `Your Month ${instalment.instalmentNumber} instalment for ${plan.quoteNumber} was due on ${dueStr} and is now OVERDUE.`
      : `Reminder: Your Month ${instalment.instalmentNumber} instalment for ${plan.quoteNumber} is due on ${dueStr}.`,
    `Amount Due Now: ${formatKES(unpaid)}`,
    `Total Remaining Balance: ${formatKES(plan.remainingBalance)}`,
    `Reference: ${plan.quoteNumber}`,
    plan.releasePolicy,
  ].join('\n');

  const res = await sendTransactionalEmail({ to: plan.customerEmail, subject, text, html });
  return mkLog(
    kind,
    plan.customerEmail,
    subject,
    res.deliveryMode,
    `${isOverdue ? 'Overdue alert' : 'Due reminder'} for Month ${instalment.instalmentNumber} (${formatKES(unpaid)} due ${dueStr}).`,
    instalment.instalmentNumber
  );
}
