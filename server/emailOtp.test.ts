import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getEmailOtpProviderMode,
  getEmailStatusSummary,
  getPublicSignupMode,
  resolveSmtpSettings,
} from './emailOtp';

test('resolveSmtpSettings auto-detects smtp.gmail.com for Gmail accounts', () => {
  const smtp = resolveSmtpSettings({
    SMTP_USER: 'store@gmail.com',
    SMTP_PASS: 'app-password-here',
  });
  assert.ok(smtp);
  assert.equal(smtp.host, 'smtp.gmail.com');
  assert.equal(smtp.port, 587);
  assert.equal(smtp.secure, false);
});

test('resolveSmtpSettings requires SMTP_HOST for non-Gmail accounts', () => {
  assert.equal(
    resolveSmtpSettings({
      SMTP_USER: 'hello@myshop.co.ke',
      SMTP_PASS: 'secret',
    }),
    null
  );
  const custom = resolveSmtpSettings({
    SMTP_HOST: 'mail.myshop.co.ke',
    SMTP_PORT: '465',
    SMTP_USER: 'hello@myshop.co.ke',
    SMTP_PASS: 'secret',
  });
  assert.ok(custom);
  assert.equal(custom.host, 'mail.myshop.co.ke');
  assert.equal(custom.secure, true);
});

test('getPublicSignupMode returns direct in unconfigured production unless OTP_EMAIL_REQUIRED is true', () => {
  assert.deepEqual(
    getPublicSignupMode({ NODE_ENV: 'production' }),
    { signupMode: 'direct', emailRequired: false }
  );
  assert.deepEqual(
    getPublicSignupMode({ NODE_ENV: 'production', OTP_EMAIL_REQUIRED: 'true' }),
    { signupMode: 'blocked', emailRequired: true }
  );
  assert.deepEqual(
    getPublicSignupMode({ NODE_ENV: 'development' }),
    { signupMode: 'preview', emailRequired: false }
  );
  assert.deepEqual(
    getPublicSignupMode({ NODE_ENV: 'production', RESEND_API_KEY: 're_test_123' }),
    { signupMode: 'otp', emailRequired: true }
  );
});

test('getEmailOtpProviderMode and getEmailStatusSummary never expose secret values', () => {
  assert.equal(
    getEmailOtpProviderMode({ NODE_ENV: 'production', SMTP_USER: 'ops@gmail.com', SMTP_PASS: 'super-secret' }),
    'smtp'
  );
  const status = getEmailStatusSummary({
    NODE_ENV: 'production',
    SMTP_USER: 'ops@gmail.com',
    SMTP_PASS: 'super-secret',
  });
  assert.equal(status.liveDeliveryReady, true);
  assert.equal(status.smtpHostResolved, 'smtp.gmail.com');
  assert.equal(JSON.stringify(status).includes('super-secret'), false);
});
