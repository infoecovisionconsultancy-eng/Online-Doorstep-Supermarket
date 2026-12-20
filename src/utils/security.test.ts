import assert from 'node:assert/strict';
import test from 'node:test';
import {
  escapeCsvCell,
  evaluatePasswordStrength,
  formatLockoutRemaining,
  generateStrongPassword,
  maskAddress,
  maskEmail,
  maskPhone,
} from './security';

test('evaluatePasswordStrength rejects weak, short, and common passwords', () => {
  assert.equal(evaluatePasswordStrength('').valid, false);
  assert.equal(evaluatePasswordStrength('short1!A').valid, false);
  assert.equal(evaluatePasswordStrength('Admin123456!').valid, false);
  assert.equal(evaluatePasswordStrength('NoSymbol123456').valid, false);
  assert.equal(evaluatePasswordStrength('aaaaBBBB1111!').valid, false);
});

test('evaluatePasswordStrength accepts strong 12+ and rates 16+ as Very strong', () => {
  const strong = evaluatePasswordStrength('K9m#Vx2qP7r!');
  assert.equal(strong.valid, true);
  assert.equal(strong.score, 3);
  assert.equal(strong.label, 'Strong');

  const veryStrong = evaluatePasswordStrength('K9m#Vx2qP7r!Z4t@8');
  assert.equal(veryStrong.valid, true);
  assert.equal(veryStrong.score, 4);
  assert.equal(veryStrong.label, 'Very strong');
});

test('generateStrongPassword produces unique passwords passing strength checks', () => {
  const p1 = generateStrongPassword(18);
  const p2 = generateStrongPassword(18);
  assert.equal(p1.length, 18);
  assert.notEqual(p1, p2);
  assert.equal(evaluatePasswordStrength(p1).valid, true);
  assert.equal(evaluatePasswordStrength(p2).valid, true);
});

test('escapeCsvCell neutralizes spreadsheet formula injection and escapes quotes', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('+254712345678'), `"'+254712345678"`);
  assert.equal(escapeCsvCell('@evil'), `"'@evil"`);
  assert.equal(escapeCsvCell('Plain "Text"'), `"Plain ""Text"""`);
  assert.equal(escapeCsvCell(1250), `"1250"`);
});

test('maskEmail, maskPhone, and maskAddress hide sensitive customer PII', () => {
  assert.equal(maskEmail('amina.hassan@example.co.ke'), 'am***@example.co.ke');
  assert.equal(maskPhone('+254712345678'), '+254***678');
  assert.equal(maskAddress('Apt 4B, Emerald Court, Kilimani'), 'Kilimani (full street hidden)');
});

test('formatLockoutRemaining formats future lockout duration and returns null when expired', () => {
  const now = 1_700_000_000_000;
  assert.equal(formatLockoutRemaining(new Date(now - 1000).toISOString(), now), null);
  assert.equal(formatLockoutRemaining(new Date(now + 125_000).toISOString(), now), '2m 5s');
  assert.equal(formatLockoutRemaining(new Date(now + 19_000).toISOString(), now), '19s');
});
