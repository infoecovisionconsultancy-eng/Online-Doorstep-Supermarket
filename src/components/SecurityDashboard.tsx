import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { BrowserQRCodeSvgWriter } from '@zxing/browser';
import { api, setAppSessionToken, type SecurityOverview } from '../lib/api';

export function SecurityDashboard() {
  const [data, setData] = useState<SecurityOverview | null>(null);
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [recovery, setRecovery] = useState<string[]>([]);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const qr = useRef<HTMLDivElement>(null);

  const load = () => api.getSecurityOverview().then(setData).catch((e: Error) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (setup && qr.current) {
      qr.current.replaceChildren(new BrowserQRCodeSvgWriter().write(setup.uri, 200, 200));
    }
  }, [setup]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const enable = () =>
    run(async () => {
      const res = await api.enableTwoFactor(code.trim());
      setAppSessionToken(res.token);
      setRecovery(res.recovery);
      setSetup(null);
      setCode('');
      await load();
    });

  const disable = () =>
    run(async () => {
      const res = await api.disableTwoFactor(code.trim());
      setAppSessionToken(res.token);
      setRecovery([]);
      setCode('');
      await load();
    });

  if (!data) return <p className="text-sm text-slate-500">{error || 'Checking security…'}</p>;
  const passed = data.checks.filter((c) => c.ok).length;
  const input = 'h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono w-44';
  const button = 'h-10 px-4 rounded-lg bg-[#14452F] text-white text-sm font-bold disabled:opacity-50 cursor-pointer';

  return (
    <div className="space-y-4" data-testid="security-dashboard">
      <div className="rounded-2xl bg-gradient-to-r from-[#14452F] via-[#0F766E] to-[#1E3A8A] text-white p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" /> Security dashboard
          </h2>
          <p className="text-xs text-white/85 mt-1">Two layers on sign-in, two layers on stored data.</p>
        </div>
        <p className="text-3xl font-bold shrink-0">
          {passed}/{data.checks.length}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
          {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <ul className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {data.checks.map((c) => (
            <li key={c.label} className="flex items-start gap-2.5 px-4 py-3 text-sm">
              {c.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <span>
                {c.label}
                {!c.ok && <span className="block text-xs text-slate-500">{c.fix}</span>}
              </span>
            </li>
          ))}
        </ul>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <h3 className="font-bold text-sm">Two-step sign-in</h3>
          {recovery.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs">
              <p className="font-bold">Save these recovery codes now. Each works once and they are not shown again.</p>
              <p className="grid grid-cols-2 gap-1 mt-2 font-mono">
                {recovery.map((r) => (
                  <span key={r}>{r}</span>
                ))}
              </p>
            </div>
          )}

          {data.twoFactor ? (
            <>
              <p className="text-xs text-slate-600">On. {data.recoveryLeft} recovery codes left.</p>
              <div className="flex flex-wrap gap-2">
                <input aria-label="Current code" className={input} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Current code" />
                <button type="button" className={button} disabled={busy || !code} onClick={disable}>
                  Turn off
                </button>
              </div>
            </>
          ) : setup ? (
            <>
              <p className="text-xs text-slate-600">
                Scan with Google Authenticator or Microsoft Authenticator, then type the 6-digit code.
              </p>
              <div ref={qr} />
              <p className="text-xs text-slate-500 break-all">
                Or enter this key: <code>{setup.secret}</code>
              </p>
              <div className="flex flex-wrap gap-2">
                <input aria-label="6-digit code" inputMode="numeric" className={input} value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code" />
                <button type="button" className={button} disabled={busy || code.trim().length !== 6} onClick={enable}>
                  Confirm
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-xs text-slate-600">A stolen password alone will not open the dashboard.</p>
              <button type="button" className={button} disabled={busy} onClick={() => run(async () => setSetup(await api.setupTwoFactor()))}>
                Turn on two-step sign-in
              </button>
            </>
          )}
        </div>
      </div>

      {data.blocked.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <h3 className="font-bold text-sm mb-2">Blocked requests</h3>
          <ul className="text-xs font-mono space-y-1 max-h-48 overflow-auto">
            {data.blocked.map((b, i) => (
              <li key={`${b.at}-${i}`}>
                {new Date(b.at).toLocaleString('en-KE')} · {b.ip} · {b.area}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
