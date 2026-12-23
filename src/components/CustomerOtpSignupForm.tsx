import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react';
import type { CustomerProfile } from '../shared/types';
import { api } from '../lib/api';
import {
  isValidOtpFormat,
  maskEmail,
  normalizeOtpInput,
  validateCustomerSignupInput,
} from '../utils/otp';

interface CustomerOtpSignupFormProps {
  onSuccess: (customer: CustomerProfile, token: string) => void;
  onNotify?: (msg: string) => void;
}

export function CustomerOtpSignupForm({ onSuccess, onNotify }: CustomerOtpSignupFormProps) {
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [signupMode, setSignupMode] = useState<'otp' | 'preview' | 'direct' | 'blocked'>('otp');

  // Step 1 fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 2 OTP state
  const [challengeId, setChallengeId] = useState('');
  const [otp, setOtp] = useState('');
  const [deliveryMode, setDeliveryMode] = useState<'email' | 'preview'>('email');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  // Status
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getSignupMode()
      .then((res) => {
        if (active) setSignupMode(res.signupMode);
      })
      .catch(() => {
        // Keep default OTP mode if mode lookup temporarily fails.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const validated = validateCustomerSignupInput({
      fullName,
      email,
      phone,
      password,
      confirmPassword,
    });
    if (!validated.ok) {
      setError(validated.error);
      return;
    }

    setSubmitting(true);
    try {
      if (signupMode === 'direct') {
        const res = await api.register({
          fullName: validated.fullName,
          email: validated.email,
          phone: validated.phone,
          password,
          confirmPassword,
        });
        onNotify?.('Account created! Welcome to Online Doorstep Supermarket (+50 loyalty points).');
        onSuccess(res.user, res.token);
        return;
      }

      const res = await api.requestRegisterOtp({
        fullName: validated.fullName,
        email: validated.email,
        phone: validated.phone,
        password,
        confirmPassword,
      });
      setEmail(validated.email);
      setChallengeId(res.challengeId);
      setDeliveryMode(res.deliveryMode);
      setPreviewOtp(res.previewOtp ?? null);
      setCooldown(res.resendAvailableInSeconds);
      setOtp('');
      setStep('otp');
      setInfo(
        res.deliveryMode === 'preview'
          ? 'Verification code generated in preview mode.'
          : `We sent a 6-digit verification code to ${maskEmail(validated.email)}.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send verification code.';
      if (/not active yet/i.test(msg)) {
        setSignupMode('direct');
      }
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || resending) return;
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      const res = await api.resendRegisterOtp({ challengeId, email });
      setChallengeId(res.challengeId);
      setDeliveryMode(res.deliveryMode);
      setPreviewOtp(res.previewOtp ?? null);
      setCooldown(res.resendAvailableInSeconds);
      setOtp('');
      setInfo(
        res.deliveryMode === 'preview'
          ? 'A fresh preview verification code has been generated.'
          : `A fresh 6-digit code was sent to ${maskEmail(email)}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend verification code.');
    } finally {
      setResending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!isValidOtpFormat(otp)) {
      setError('Enter the full 6-digit verification code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.verifyRegisterOtp({ challengeId, email, otp });
      onNotify?.('Email verified! Welcome to Online Doorstep Supermarket (+50 loyalty points).');
      onSuccess(res.user, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'otp') {
    return (
      <form onSubmit={handleVerifyOtp} className="space-y-4">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]">
          <MailCheck className="w-5 h-5 text-[#047857] shrink-0 mt-0.5" />
          <div className="text-xs text-[#064E3B] space-y-0.5">
            <p className="font-semibold text-sm text-[#047857]">Verify your email address</p>
            <p>
              Enter the 6-digit code for <span className="font-mono font-semibold">{maskEmail(email)}</span>. It expires in 10 minutes.
            </p>
          </div>
        </div>

        {deliveryMode === 'preview' && previewOtp && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FCD34D] text-xs text-[#92400E] space-y-1.5"
          >
            <p className="font-semibold">
              Preview Mode — Email provider not configured yet
            </p>
            <p>
              Your one-time verification code is{' '}
              <span className="font-mono font-bold text-sm tracking-[0.2em] text-[#78350F] bg-white px-2 py-0.5 rounded border border-[#FDE68A]">
                {previewOtp}
              </span>
            </p>
            <p className="text-[11px] text-[#A16207]">
              Configure Resend or SMTP settings on the server to send codes directly to customer inboxes.
            </p>
          </div>
        )}

        <div>
          <label htmlFor="otp-code-input" className="block text-xs font-semibold text-[#334155] mb-1.5">
            6-digit verification code
          </label>
          <input
            id="otp-code-input"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            placeholder="000000"
            value={otp}
            onChange={(e) => setOtp(normalizeOtpInput(e.target.value))}
            className="w-full h-12 px-4 rounded-lg border border-slate-300 bg-white text-center font-mono text-2xl font-bold tracking-[0.4em] text-[#0F172A] focus:outline-none focus:border-[#059669]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || otp.length !== 6}
          className="w-full h-11 rounded-lg bg-[#14452F] text-white text-sm font-bold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          {submitting ? 'Verifying…' : 'Verify & create account'}
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
          <button
            type="button"
            onClick={() => {
              setStep('details');
              setOtp('');
              setError(null);
              setInfo(null);
            }}
            className="inline-flex items-center gap-1 text-[#475569] hover:text-[#0F172A] font-medium cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Change details
          </button>

          <button
            type="button"
            onClick={handleResendOtp}
            disabled={cooldown > 0 || resending}
            className="inline-flex items-center gap-1 font-semibold text-[#047857] hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer disabled:cursor-default"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
            {cooldown > 0 ? `Resend code in ${cooldown}s` : resending ? 'Sending…' : 'Resend code'}
          </button>
        </div>

        {info && <p className="text-xs font-medium text-[#047857]">{info}</p>}
        {error && (
          <p role="alert" className="text-xs font-medium text-[#BE123C]">
            {error}
          </p>
        )}
      </form>
    );
  }

  return (
    <form onSubmit={handleRequestOtp} className="space-y-3">
      <div>
        <label htmlFor="signup-fullname" className="sr-only">
          Full name
        </label>
        <input
          id="signup-fullname"
          type="text"
          required
          autoComplete="name"
          placeholder="Full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#059669]"
        />
      </div>

      <div>
        <label htmlFor="signup-email" className="sr-only">
          Email address
        </label>
        <input
          id="signup-email"
          type="email"
          required
          autoComplete="email"
          placeholder={
            signupMode === 'direct'
              ? 'Email address'
              : 'Email address (OTP will be sent here)'
          }
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#059669]"
        />
      </div>

      <div>
        <label htmlFor="signup-phone" className="sr-only">
          Kenyan mobile number
        </label>
        <input
          id="signup-phone"
          type="tel"
          required
          autoComplete="tel"
          placeholder="Kenyan mobile (e.g. 0712 345 678)"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#059669]"
        />
      </div>

      <div className="relative">
        <label htmlFor="signup-password" className="sr-only">
          Create password
        </label>
        <input
          id="signup-password"
          type={showPassword ? 'text' : 'password'}
          required
          minLength={6}
          autoComplete="new-password"
          placeholder="Create password (6+ characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#059669]"
        />
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>

      <div>
        <label htmlFor="signup-confirm-password" className="sr-only">
          Confirm password
        </label>
        <input
          id="signup-confirm-password"
          type={showPassword ? 'text' : 'password'}
          required
          minLength={6}
          autoComplete="new-password"
          placeholder="Confirm password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#059669]"
        />
      </div>

      <p className="text-[11px] text-[#475569] flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-[#047857] shrink-0" />
        <span>
          {signupMode === 'direct'
            ? 'Your account activates immediately. Email verification will turn on once store mail delivery is connected.'
            : signupMode === 'blocked'
              ? 'Email verification is temporarily unavailable. Call or WhatsApp +254701313210 for assistance.'
              : 'We verify every new account with a 6-digit email OTP before activation.'}
        </span>
      </p>

      <button
        type="submit"
        disabled={submitting || signupMode === 'blocked'}
        className="w-full h-11 rounded-lg bg-[#14452F] text-white text-sm font-bold hover:opacity-95 disabled:opacity-60 cursor-pointer"
      >
        {submitting
          ? signupMode === 'direct'
            ? 'Creating account…'
            : 'Sending verification code…'
          : signupMode === 'direct'
            ? 'Create customer account'
            : 'Send verification code'}
      </button>

      {error && (
        <p role="alert" className="text-xs font-medium text-[#BE123C]">
          {error}
        </p>
      )}
    </form>
  );
}
