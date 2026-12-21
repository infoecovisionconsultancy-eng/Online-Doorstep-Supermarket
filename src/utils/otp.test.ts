import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateOtpChallengeStatus,
  getResendCooldownSeconds,
  isValidEmailAddress,
  isValidOtpFormat,
  maskEmail,
  normalizeOtpInput,
  OTP_MAX_ATTEMPTS,
  validateCustomerSignupInput,
} from './otp';

test('normalizeOtpInput strips non-digits and caps at 6 digits', () => {
  assert.equal(normalizeOtpInput('12 34-56'), '123456');
  assert.equal(normalizeOtpInput('abc987654321'), '987654');
  assert.equal(normalizeOtpInput(''), '');
});

test('isValidOtpFormat accepts strictly 6 ASCII digits', () => {
  assert.equal(isValidOtpFormat('048291'), true);
  assert.equal(isValidOtpFormat(' 123456 '), true);
  assert.equal(isValidOtpFormat('12345'), false);
  assert.equal(isValidOtpFormat('1234567'), false);
  assert.equal(isValidOtpFormat('12a456'), false);
});

test('maskEmail obscures local part while preserving domain', () => {
  assert.equal(maskEmail('amina.demo@doorstep.co.ke'), 'am***@doorstep.co.ke');
  assert.equal(maskEmail('jo@example.com'), 'j***@example.com');
  assert.equal(maskEmail('A@Domain.KE'), 'a***@domain.ke');
});

test('isValidEmailAddress checks email syntax', () => {
  assert.equal(isValidEmailAddress('customer@doorstep.co.ke'), true);
  assert.equal(isValidEmailAddress('not-an-email'), false);
  assert.equal(isValidEmailAddress('a@b'), false);
  assert.equal(isValidEmailAddress(''), false);
});

test('validateCustomerSignupInput normalizes valid data and rejects invalid input', () => {
  const ok = validateCustomerSignupInput({
    fullName: '  Wanjiku Kamau ',
    email: ' Wanjiku@Example.CO.KE ',
    phone: '0712 345 678',
    password: 'StrongPassword1',
    confirmPassword: 'StrongPassword1',
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.fullName, 'Wanjiku Kamau');
    assert.equal(ok.email, 'wanjiku@example.co.ke');
    assert.equal(ok.phone, '+254712345678');
  }

  assert.equal(
    validateCustomerSignupInput({
      fullName: 'A',
      email: 'ok@example.com',
      phone: '0712345678',
      password: 'password1',
    }).ok,
    false
  );
  assert.equal(
    validateCustomerSignupInput({
      fullName: 'Wanjiku Kamau',
      email: 'bad-email',
      phone: '0712345678',
      password: 'password1',
    }).ok,
    false
  );
  assert.equal(
    validateCustomerSignupInput({
      fullName: 'Wanjiku Kamau',
      email: 'ok@example.com',
      phone: '12345',
      password: 'password1',
    }).ok,
    false
  );
  assert.equal(
    validateCustomerSignupInput({
      fullName: 'Wanjiku Kamau',
      email: 'ok@example.com',
      phone: '0712345678',
      password: 'password1',
      confirmPassword: 'differentPassword',
    }).ok,
    false
  );
});

test('getResendCooldownSeconds counts down cleanly to zero', () => {
  const base = 1_000_000;
  assert.equal(getResendCooldownSeconds(base, base, 60_000), 60);
  assert.equal(getResendCooldownSeconds(base, base + 29_100, 60_000), 31);
  assert.equal(getResendCooldownSeconds(base, base + 60_000, 60_000), 0);
  assert.equal(getResendCooldownSeconds(base, base + 90_000, 60_000), 0);
});

test('evaluateOtpChallengeStatus reports active, expired, and locked accurately', () => {
  const now = 5_000_000;
  assert.equal(evaluateOtpChallengeStatus({ expiresAtMs: now + 1000, attempts: 0 }, now), 'active');
  assert.equal(evaluateOtpChallengeStatus({ expiresAtMs: now, attempts: 0 }, now), 'expired');
  assert.equal(evaluateOtpChallengeStatus({ expiresAtMs: now + 1000, attempts: OTP_MAX_ATTEMPTS }, now), 'locked');
});
