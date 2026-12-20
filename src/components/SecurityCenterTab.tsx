import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import type { AuditLog } from '../shared/types';
import { api, setAppSessionToken, type AdminSecurityStatus } from '../lib/api';
import { evaluatePasswordStrength, generateStrongPassword } from '../utils/security';

const SECURITY_ACTION_PREFIXES = ['ADMIN_', 'SECURITY_', 'STAFF_', 'CUSTOMER_REGISTER'];

interface SecurityCenterTabProps {
  securityStatus: AdminSecurityStatus;
  auditLogs: AuditLog[];
  onStatusChanged: (next: AdminSecurityStatus) => void;
  onLockNow: () => void;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}

export function SecurityCenterTab({
  securityStatus,
  auditLogs,
  onStatusChanged,
  onLockNow,
  onRefresh,
  onNotify,
}: SecurityCenterTabProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const [timeoutMins, setTimeoutMins] = useState(securityStatus.sessionTimeoutMinutes);
  const [savingSettings, setSavingSettings] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const strength = evaluatePasswordStrength(newPassword);

  const securityLogs = auditLogs.filter((l) =>
    SECURITY_ACTION_PREFIXES.some((prefix) => l.action.startsWith(prefix))
  );

  const handleGenerate = () => {
    const gen = generateStrongPassword(18);
    setNewPassword(gen);
    setConfirmPassword(gen);
    setCopied(false);
    setError(null);
  };

  const handleCopy = async () => {
    if (!newPassword) return;
    try {
      await navigator.clipboard.writeText(newPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleRotatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!strength.valid) {
      setError(strength.errors[0] || 'Choose a stronger new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await api.changeAdminPassword({ currentPassword, newPassword });
      setAppSessionToken(res.token);
      onStatusChanged(res.status);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify('Admin password updated and all other sessions revoked.');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rotate password.');
    } finally {
      setSavingPw(false);
    }
  };

  const handleSaveTimeout = async () => {
    setSavingSettings(true);
    try {
      const res = await api.updateAdminSecuritySettings({ sessionTimeoutMinutes: timeoutMins });
      onStatusChanged(res.status);
      onNotify(`Auto-lock timeout updated to ${timeoutMins} minutes.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save security setting.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRevokeOthers = async () => {
    setRevoking(true);
    try {
      const res = await api.revokeAdminSessions();
      setAppSessionToken(res.token);
      onStatusChanged(res.status);
      onNotify('All other admin and staff sessions have been invalidated.');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to revoke sessions.');
    } finally {
      setRevoking(false);
    }
  };

  const dp = securityStatus.dataProtection;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#059669]" /> Security &amp; Data Protection Center
          </h2>
          <p className="text-xs text-[#475569] mt-0.5">
            Manage your Admin Dashboard password, session auto-lock timer, and active data safeguards.
          </p>
        </div>
        <button
          type="button"
          onClick={onLockNow}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#0F172A] text-white text-xs font-bold hover:bg-[#1E293B] cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" /> Lock Dashboard Now
        </button>
      </div>

      {/* Safeguards Overview Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { title: 'Password Hashing', detail: dp.passwordHashing, active: true },
          { title: 'Session Storage', detail: dp.sessionMode, active: true },
          { title: 'Brute-Force Lockout', detail: dp.bruteForceProtection, active: true },
          { title: 'Store File Permissions', detail: dp.storeFilePermissions, active: true },
          { title: 'CSV Formula Guard', detail: 'Neutralizes spreadsheet formula cells on export', active: dp.csvFormulaGuard },
          {
            title: 'Field Encryption at Rest',
            detail: dp.fieldEncryptionAtRest
              ? 'AES-256-GCM active via DATA_ENCRYPTION_KEY'
              : 'Optional: set DATA_ENCRYPTION_KEY in Secrets',
            active: dp.fieldEncryptionAtRest,
          },
        ].map((item) => (
          <div key={item.title} className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3 shadow-xs">
            {item.active ? (
              <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0F172A]">{item.title}</p>
              <p className="text-[11px] text-[#475569] mt-0.5 leading-snug">{item.detail}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Rotate Admin Password */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#0F172A] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#14452F]" /> Rotate Admin Password
            </h3>
            <span className="text-[11px] font-semibold text-[#475569]">
              Source: {securityStatus.source === 'env' ? 'Environment Secret' : 'Saved Password Hash'}
            </span>
          </div>

          {securityStatus.source === 'env' ? (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-950 leading-relaxed">
              Your Admin Dashboard password is managed by the <code className="font-mono font-semibold">ADMIN_DASHBOARD_PASSWORD</code> environment secret. To rotate it, update that secret in <strong>Settings → Secrets</strong> and restart the app.
            </div>
          ) : (
            <form onSubmit={handleRotatePassword} className="space-y-3">
              {error && (
                <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div>
                <label htmlFor="sec-cur-pw" className="block text-[11px] font-semibold text-[#475569] mb-1">
                  Current password
                </label>
                <input
                  id="sec-cur-pw"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="sec-new-pw" className="block text-[11px] font-semibold text-[#475569]">
                    New strong password (12+ chars)
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleGenerate}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" /> Generate
                    </button>
                    {newPassword && (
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
                <input
                  id="sec-new-pw"
                  type="text"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Include upper, lower, digits & symbols"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs font-mono"
                />
                {newPassword && (
                  <p className="text-[11px] mt-1 text-[#475569]">
                    Strength: <strong>{strength.label}</strong>
                    {!strength.valid && ` — ${strength.errors[0]}`}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="sec-confirm-pw" className="block text-[11px] font-semibold text-[#475569] mb-1">
                  Confirm new password
                </label>
                <input
                  id="sec-confirm-pw"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={savingPw || !strength.valid}
                className="h-10 px-5 rounded-xl bg-[#14452F] text-white text-xs font-bold hover:bg-[#1A563B] disabled:opacity-50 cursor-pointer"
              >
                {savingPw ? 'Updating…' : 'Update Password & Revoke Old Sessions'}
              </button>
            </form>
          )}
        </div>

        {/* Session & Timeout Controls */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <h3 className="font-display text-base font-bold text-[#0F172A]">Session Controls</h3>

          <div className="space-y-2">
            <label htmlFor="sec-timeout" className="block text-xs font-semibold text-[#334155]">
              Idle auto-lock timeout
            </label>
            <div className="flex gap-2">
              <select
                id="sec-timeout"
                value={timeoutMins}
                onChange={(e) => setTimeoutMins(Number(e.target.value))}
                className="flex-1 h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs"
              >
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour (recommended)</option>
                <option value={120}>2 hours</option>
                <option value={240}>4 hours</option>
                <option value={480}>8 hours</option>
              </select>
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSaveTimeout}
                className="h-10 px-4 rounded-lg bg-[#14452F] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {savingSettings ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-2">
            <p className="text-xs font-semibold text-[#334155]">Emergency Session Revocation</p>
            <p className="text-[11px] text-[#475569] leading-relaxed">
              Immediately sign out all other open Admin and Staff sessions while keeping your current window signed in.
            </p>
            <button
              type="button"
              disabled={revoking}
              onClick={handleRevokeOthers}
              className="w-full h-10 rounded-xl border border-rose-300 bg-rose-50 text-rose-800 text-xs font-bold hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
            >
              {revoking ? 'Revoking…' : 'Revoke All Other Sessions'}
            </button>
          </div>
        </div>
      </div>

      {/* Security Event Log */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
        <h3 className="font-display text-base font-bold text-[#0F172A]">
          Recent Security Events ({securityLogs.length})
        </h3>
        {securityLogs.length === 0 ? (
          <p className="text-xs text-[#64748B]">No security events recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-200 max-h-72 overflow-y-auto text-xs">
            {securityLogs.map((log) => (
              <div key={log.id} className="py-2.5 flex justify-between gap-4">
                <div>
                  <p className="font-semibold text-[#0F172A] font-mono">{log.action}</p>
                  <p className="text-[#475569]">{log.details}</p>
                </div>
                <div className="text-right text-[#64748B] shrink-0">
                  <p>{log.actor}</p>
                  <p>{new Date(log.createdAt).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
