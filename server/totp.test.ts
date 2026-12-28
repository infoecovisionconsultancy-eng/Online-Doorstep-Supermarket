import assert from 'node:assert/strict';
import test from 'node:test';
import { Buffer } from 'node:buffer';
import { base32Encode, totpCode, verifyTotp } from './totp';

const secret = base32Encode(Buffer.from('12345678901234567890'));

test('totpCode matches the RFC 6238 test vector', () => {
  assert.equal(totpCode(secret, 1), '287082');
});

test('verifyTotp accepts a current code once and rejects others', () => {
  assert.equal(verifyTotp(secret, '287082', 0, 59_000), 1);
  assert.equal(verifyTotp(secret, '287082', 1, 59_000), null);
  assert.equal(verifyTotp(secret, '000000', 0, 59_000), null);
});
