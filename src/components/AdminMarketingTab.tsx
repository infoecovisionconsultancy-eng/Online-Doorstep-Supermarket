import { useEffect, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { api } from '../lib/api';
import type { Promotion } from '../shared/types';

interface Props {
  promotions: Promotion[];
  onNotify: (message: string) => void;
}

const offerText = (p?: Promotion) => {
  const link = window.location.origin;
  if (!p) return `Doorstep Supermarket: fresh groceries delivered to your door. Order at ${link}`;
  const deal = p.type === 'percentage' ? `${p.value}% off` : p.type === 'fixed' ? `KSh ${p.value} off` : 'free delivery';
  return `Doorstep Supermarket: get ${deal} with code ${p.code}. Order at ${link}`;
};

export function AdminMarketingTab({ promotions, onNotify }: Props) {
  const active = promotions.filter((p) => p.active);
  const [message, setMessage] = useState(() => offerText(active[0]));
  const [testPhone, setTestPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<Awaited<ReturnType<typeof api.getMarketing>> | null>(null);

  useEffect(() => {
    api.getMarketing().then(setInfo).catch((e: Error) => onNotify(e.message));
  }, []);

  const ready = info !== null && info.missing.length === 0;
  const length = message.length + (info?.optOut.length || 0);

  const send = async (phone?: string) => {
    if (!phone && !window.confirm(`Send this SMS to ${info?.recipients} customers? SMS is charged per message.`)) return;
    setBusy(true);
    try {
      const r = await api.sendSms(message, phone);
      onNotify(`SMS accepted for ${r.sent} of ${r.total} numbers.`);
    } catch (e) {
      onNotify((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const card = 'bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-3';
  const input = 'h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs bg-white';
  const button = 'h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div className="space-y-4 max-w-3xl">
      <div className={card}>
        <label className="block text-sm font-semibold text-[#17201B]" htmlFor="mk-message">Your message</label>
        <select
          aria-label="Start from a promotion"
          className={`${input} w-full`}
          onChange={(e) => setMessage(offerText(active.find((p) => p.id === e.target.value)))}
          defaultValue={active[0]?.id || ''}
        >
          <option value="">General announcement</option>
          {active.map((p) => <option key={p.id} value={p.id}>{p.code}: {p.title}</option>)}
        </select>
        <textarea id="mk-message" rows={4} maxLength={400} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full p-3 rounded-lg border border-[#E0E7E2] text-sm" />
        <p className="text-xs text-[#55635B] tabular-nums">{length} characters with the opt-out line · about {length <= 160 ? 1 : Math.ceil(length / 153)} SMS per person</p>
      </div>

      <div className={card}>
        <h3 className="text-sm font-semibold text-[#17201B]">WhatsApp (free)</h3>
        <p className="text-xs text-[#55635B]">Post to your status, groups or chats. You pick who gets it in WhatsApp.</p>
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className={`${button} bg-[#14452F] text-white`}>
          <MessageCircle className="w-4 h-4" /> Share on WhatsApp
        </a>
      </div>

      <div className={card}>
        <h3 className="text-sm font-semibold text-[#17201B]">Bulk SMS (reaches any phone)</h3>
        <p className="text-xs text-[#55635B]">{info ? `Customers who agreed to SMS offers: ${info.recipients}` : 'Loading…'}</p>
        {info && info.missing.length > 0 && (
          <p className="text-xs rounded-lg bg-amber-50 border border-amber-200 text-amber-900 p-3">
            To send, add your Africa&apos;s Talking keys: {info.missing.join(', ')}.
          </p>
        )}
        {info?.sandbox && <p className="text-xs text-amber-800">Sandbox mode: messages go to the simulator only.</p>}
        <div className="flex flex-wrap gap-2">
          <input value={testPhone} onChange={(e) => setTestPhone(e.target.value)} placeholder="07XX XXX XXX" aria-label="Test phone number" className={input} />
          <button type="button" disabled={!ready || busy || !testPhone} onClick={() => send(testPhone)} className={`${button} border border-[#14452F] text-[#14452F]`}>Send test</button>
          <button type="button" disabled={!ready || busy || !info?.recipients} onClick={() => send()} className={`${button} bg-[#14452F] text-white`}>
            <Send className="w-4 h-4" /> Send to all
          </button>
        </div>
      </div>
    </div>
  );
}
