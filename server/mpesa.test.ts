import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appendCallbackToken,
  buildDarajaPassword,
  formatDarajaTimestamp,
  formatMpesaMsisdn,
  getMpesaStatusSummary,
  isAmountMatched,
  parseMpesaCallbackBody,
  verifyCallbackToken,
} from './mpesa';

test('formatMpesaMsisdn normalizes Kenyan Safaricom/Airtel numbers to 254XXXXXXXXX', () => {
  assert.equal(formatMpesaMsisdn('0701313210'), '254701313210');
  assert.equal(formatMpesaMsisdn('+254 701 313 210'), '254701313210');
  assert.equal(formatMpesaMsisdn('0112345678'), '254112345678');
  assert.equal(formatMpesaMsisdn('701313210'), '254701313210');
  assert.equal(formatMpesaMsisdn('12345'), null);
});

test('getMpesaStatusSummary accurately reports sandbox vs live readiness without leaking secrets', () => {
  const empty = getMpesaStatusSummary({});
  assert.equal(empty.configured, false);
  assert.equal(empty.liveReady, false);
  assert.equal(empty.missingEnvVars.length, 5);

  const live = getMpesaStatusSummary({
    MPESA_ENV: 'production',
    MPESA_CONSUMER_KEY: 'key',
    MPESA_CONSUMER_SECRET: 'secret',
    MPESA_SHORTCODE: '174379',
    MPESA_PASSKEY: 'passkey',
    MPESA_CALLBACK_URL: 'https://example.run.app/api/payments/mpesa/callback',
    MPESA_CALLBACK_TOKEN: 'tok123',
  });
  assert.equal(live.configured, true);
  assert.equal(live.liveReady, true);
  assert.equal(live.callbackTokenProtected, true);
  assert.deepEqual(live.missingEnvVars, []);
});

test('buildDarajaPassword and formatDarajaTimestamp generate EAT Daraja format', () => {
  const ts = formatDarajaTimestamp(new Date('2026-12-22T21:05:09.000Z'));
  assert.equal(ts, '20261223000509'); // UTC+3 crosses midnight into Dec 23
  const pw = buildDarajaPassword('174379', 'abc', ts);
  assert.equal(Buffer.from(pw, 'base64').toString('utf8'), `174379abc${ts}`);
});

test('verifyCallbackToken and appendCallbackToken protect webhook endpoints', () => {
  assert.equal(verifyCallbackToken('', undefined), true);
  assert.equal(verifyCallbackToken('secret-tok', 'secret-tok'), true);
  assert.equal(verifyCallbackToken('secret-tok', 'wrong-tok'), false);
  assert.equal(verifyCallbackToken('secret-tok', undefined), false);
  assert.equal(
    appendCallbackToken('https://app.example/cb', 'a b'),
    'https://app.example/cb?token=a%20b'
  );
});

test('parseMpesaCallbackBody extracts CheckoutRequestID, receipt, amount, and phone safely', () => {
  const parsed = parseMpesaCallbackBody({
    Body: {
      stkCallback: {
        MerchantRequestID: 'MR-1',
        CheckoutRequestID: 'ws_CO_22122026',
        ResultCode: 0,
        ResultDesc: 'The service request is processed successfully.',
        CallbackMetadata: {
          Item: [
            { Name: 'Amount', Value: 1500 },
            { Name: 'MpesaReceiptNumber', Value: 'UKL71ABCDE' },
            { Name: 'PhoneNumber', Value: 254701313210 },
          ],
        },
      },
    },
  });
  assert.ok(parsed);
  assert.equal(parsed.checkoutRequestId, 'ws_CO_22122026');
  assert.equal(parsed.resultCode, 0);
  assert.equal(parsed.receiptNumber, 'UKL71ABCDE');
  assert.equal(parsed.amount, 1500);
  assert.equal(parsed.phoneNumber, '254701313210');
  assert.equal(isAmountMatched(1500, parsed.amount), true);
  assert.equal(isAmountMatched(5000, parsed.amount), false);
});
