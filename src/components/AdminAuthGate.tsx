import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { api, setAppSessionToken, type AdminSecurityStatus } from '../lib/api';
import {
  evaluatePasswordStrength,
  formatLockoutRemaining,
  generateStrongPassword,
} from '../utils/security';

const LOGO_URL = '/assets/brand/doorstep-trolley-logo.png';

const STRENGTH_COLORS = [
  'bg-slate-200',
  'bg-rose-500',
  'bg-amber-500',
  'bg-emerald-500',
  'bg-[#047857]',
];

interface AdminAuthGateProps {
  status: AdminSecurityStatus;
  onAuthenticated: (nextStatus: AdminSecurityStatus) => void;
}

export function AdminAuthGate({ status, onAuthenticated }: AdminAuthGateProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('admin@doorstep.co.ke');
  const [showStaffEmail, setShowStaffEmail] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState<string | null>(status.lockedUntil);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    setLockedUntil(status.lockedUntil);
  }, [status.lockedUntil]);

  useEffect(() => {
    if (!lockedUntil) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [lockedUntil]);

  const lockoutRemaining = formatLockoutRemaining(lockedUntil, nowMs);
  const strength = evaluatePasswordStrength(password);

  const handleGenerate = () => {
    const generated = generateStrongPassword(18);
    setPassword(generated);
    setConfirmPassword(generated);
    setShowPw(true);
    setCopied(false);
    setError(null);
  };

  const handleCopy = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!strength.valid) {
      setError(strength.errors[0] || 'Please choose a stronger password.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.setupAdminPassword({
        password,
        confirmPassword,
        email: email.trim() || undefined,
      });
      setAppSessionToken(res.token);
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(res.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save admin password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password) {
      setError('Enter your Admin Dashboard password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.loginAdminDashboard({
        password,
        email: showStaffEmail ? email.trim() : undefined,
        code: needsCode ? code.trim() : undefined,
      });
      setAppSessionToken(res.token);
      setCode('');
      setPassword('');
      onAuthenticated(res.status);
    } catch (err) {
      if ((err as { code?: string }).code === 'TOTP_REQUIRED') setNeedsCode(true);
      setError(err instanceof Error ? err.message : 'Invalid password.');
      // Re-check lockout status
      api.getAdminSecurityStatus().then((s) => setLockedUntil(s.lockedUntil)).catch(() => {});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-[540px] mx-auto px-4 py-10">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-[#14452F] via-[#0F766E] to-[#1E3A8A] p-6 text-white flex items-center gap-4">
          <img
            src={LOGO_URL}
            alt="Online Doorstep Supermarket logo"
            className="w-16 h-16 rounded-full object-contain bg-white p-0.5 shrink-0 shadow-xs"
          />
          <div>
            <p className="text-xs font-semibold text-[#A7F3D0] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Protected Operations Console
            </p>
            <h1 className="font-display text-2xl font-bold leading-tight mt-0.5">
              {status.needsSetup ? 'Set Admin Password' : 'Admin Dashboard Locked'}
            </h1>
            <p className="text-xs text-white/85 mt-0.5">
              {status.needsSetup
                ? 'First-run setup: create a strong password to lock customer, order, and finance data.'
                : 'Enter your administrator password to unlock protected store operations.'}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {lockoutRemaining && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 flex items-start gap-2.5"
            >
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Temporary Security Lockout Active</p>
                <p className="mt-0.5">
                  Repeated failed attempts triggered a cooldown. Try again in <strong>{lockoutRemaining}</strong>.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {status.needsSetup ? (
            <form onSubmit={handleSetup} className="space-y-4" data-testid="admin-setup-form">
              <div>
                <label htmlFor="admin-setup-email" className="block text-xs font-semibold text-[#334155] mb-1">
                  Administrator email
                </label>
                <input
                  id="admin-setup-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label htmlFor="admin-setup-password" className="block text-xs font-semibold text-[#334155]">
                    Create strong password
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleGenerate}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" /> Generate strong password
                    </button>
                    {password && (
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#047857] hover:underline cursor-pointer"
                      >
                        {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <input
                    id="admin-setup-password"
                    type={showPw ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 12 characters with symbols"
                    autoComplete="new-password"
                    className="w-full h-11 pl-3 pr-10 rounded-lg border border-slate-300 text-sm font-mono text-[#0F172A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Live strength meter */}
                <div className="mt-2 space-y-1.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((bar) => (
                      <div
                        key={bar}
                        className={`h-1.5 rounded-full transition-colors ${
                          strength.score >= bar ? STRENGTH_COLORS[strength.score] : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-[#475569] flex justify-between">
                    <span>Strength: <strong className="text-[#0F172A]">{strength.label}</strong></span>
                    <span>{password.length} chars</span>
                  </p>
                  <div className="grid grid-cols-2 gap-1 text-[11px]">
                    {[
                      { ok: strength.checks.minLength, text: '12+ characters' },
                      { ok: strength.checks.uppercase, text: 'Uppercase (A–Z)' },
                      { ok: strength.checks.lowercase, text: 'Lowercase (a–z)' },
                      { ok: strength.checks.digit, text: 'Number (0–9)' },
                      { ok: strength.checks.symbol, text: 'Special symbol' },
                      { ok: strength.checks.notCommon, text: 'No weak patterns' },
                    ].map((req) => (
                      <span
                        key={req.text}
                        className={`inline-flex items-center gap-1 ${req.ok ? 'text-[#065F46]' : 'text-[#64748B]'}`}
                      >
                        <CheckCircle2 className={`w-3 h-3 shrink-0 ${req.ok ? 'text-[#059669]' : 'text-slate-300'}`} />
                        {req.text}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="admin-setup-confirm" className="block text-xs font-semibold text-[#334155] mb-1">
                  Confirm password
                </label>
                <input
                  id="admin-setup-confirm"
                  type={showPw ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm font-mono text-[#0F172A]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !strength.valid}
                className="w-full h-11 rounded-xl bg-[#14452F] text-white text-sm font-bold hover:bg-[#1A563B] disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                {submitting ? 'Securing Dashboard…' : 'Set Password & Unlock Admin'}
              </button>

              <p className="text-[11px] text-[#64748B] leading-relaxed bg-[#F8FAFC] border border-slate-200 rounded-lg p-3">
                Save your generated password in a password manager. This setup locks permanently once saved. Setting <code className="font-mono">ADMIN_DASHBOARD_PASSWORD</code> in Settings → Secrets always overrides this password.
              </p>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4" data-testid="admin-login-form">
              {showStaffEmail && (
                <div>
                  <label htmlFor="admin-login-email" className="block text-xs font-semibold text-[#334155] mb-1">
                    Staff email
                  </label>
                  <input
                    id="admin-login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="staff@doorstep.co.ke"
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="admin-login-password" className="block text-xs font-semibold text-[#334155]">
                    Admin Dashboard password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowStaffEmail((v) => !v)}
                    className="text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    {showStaffEmail ? 'Use master password' : 'Sign in as staff'}
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="admin-login-password"
                    type={showPw ? 'text' : 'password'}
                    required
                    disabled={Boolean(lockoutRemaining)}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="Enter administrator password"
                    className="w-full h-11 pl-3 pr-10 rounded-lg border border-slate-300 text-sm font-mono text-[#0F172A] disabled:bg-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {needsCode && (
                <div>
                  <label htmlFor="admin-login-code" className="block text-xs font-semibold text-[#334155] mb-1">
                    Authenticator code or recovery code
                  </label>
                  <input
                    id="admin-login-code"
                    autoFocus
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm font-mono tracking-widest text-[#0F172A]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || Boolean(lockoutRemaining)}
                className="w-full h-11 rounded-xl bg-[#14452F] text-white text-sm font-bold hover:bg-[#1A563B] disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                {submitting ? 'Verifying…' : 'Unlock Admin Dashboard'}
              </button>

              <p className="text-[11px] text-[#64748B] text-center">
                Protected by salted scrypt verification, memory-only sessions, and 15-minute lockout after 5 failed attempts.
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
