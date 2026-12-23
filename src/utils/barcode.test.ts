import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeBarcode,
  computeAdminMargin,
  createWedgeBuffer,
  generateKenyaEan13,
  processWedgeKey,
  sanitizeScannedBarcode,
  validateGs1CheckDigit,
} from './barcode';

test('sanitizeScannedBarcode strips AIM symbology prefixes and control chars', () => {
  assert.equal(sanitizeScannedBarcode(']E06161100100003\r\n'), '6161100100003');
  assert.equal(sanitizeScannedBarcode(']C1 ODS-MUS-0107 '), 'ODS-MUS-0107');
  assert.equal(sanitizeScannedBarcode(''), '');
});

test('validateGs1CheckDigit and generateKenyaEan13 produce valid EAN-13 codes', () => {
  const generated = generateKenyaEan13(123456789);
  assert.equal(generated.length, 13);
  assert.ok(generated.startsWith('616'));
  assert.equal(validateGs1CheckDigit(generated), true);

  // Flip last digit to confirm invalid check digit is rejected
  const lastDigit = Number(generated[12]);
  const bad = `${generated.slice(0, 12)}${(lastDigit + 1) % 10}`;
  assert.equal(validateGs1CheckDigit(bad), false);
});

test('analyzeBarcode identifies EAN-13 Kenya, UPC-A, SKU, and Code-128 accurately', () => {
  const kenya = generateKenyaEan13(55);
  const res = analyzeBarcode(kenya);
  assert.equal(res.symbology, 'EAN-13');
  assert.equal(res.hasValidCheckDigit, true);
  assert.equal(res.originHint, 'Kenya (GS1 616)');

  assert.equal(analyzeBarcode('036000291452').symbology, 'UPC-A');
  assert.equal(analyzeBarcode('036000291452').hasValidCheckDigit, true);
  assert.equal(analyzeBarcode('ODS-LAP-0091').symbology, 'SKU / Custom');
  assert.equal(analyzeBarcode('ABC12345').symbology, 'CODE-128 / 39');
});

test('computeAdminMargin calculates effective price, discount %, profit, and loss detection', () => {
  const m = computeAdminMargin(120, 200, 160);
  assert.equal(m.effectivePrice, 160);
  assert.equal(m.discountPercent, 20);
  assert.equal(m.unitProfitKES, 40);
  assert.equal(m.grossMarginPercent, 25);
  assert.equal(m.isLossMaking, false);

  const loss = computeAdminMargin(180, 200, 150);
  assert.equal(loss.unitProfitKES, -30);
  assert.equal(loss.isLossMaking, true);
});

test('processWedgeKey captures rapid USB HID scanner bursts and ignores slow human typing', () => {
  let state = createWedgeBuffer();
  const code = '6161100100003';
  let t = 1000;
  for (const ch of code) {
    const out = processWedgeKey(state, ch, t);
    state = out.state;
    assert.equal(out.scannedCode, null);
    t += 15; // typical 15ms hardware scanner interval
  }
  const final = processWedgeKey(state, 'Enter', t);
  assert.equal(final.scannedCode, code);

  // Slow human typing should NOT trigger HID scan
  let human = createWedgeBuffer();
  let ht = 5000;
  for (const ch of '6161') {
    human = processWedgeKey(human, ch, ht).state;
    ht += 250;
  }
  assert.equal(processWedgeKey(human, 'Enter', ht).scannedCode, null);
});
