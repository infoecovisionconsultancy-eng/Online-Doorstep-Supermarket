import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCatalogueExportCsv, parseCatalogueCsv, splitCsvLine } from './catalogueCsv';

test('splitCsvLine handles quoted commas and escaped quotes', () => {
  assert.deepEqual(
    splitCsvLine('SKU-1,"Flour, ""Gold"" Edition",180'),
    ['SKU-1', 'Flour, "Gold" Edition', '180']
  );
});

test('parseCatalogueCsv parses legacy 6-column format', () => {
  const parsed = parseCatalogueCsv(
    'Name,Brand,SellingPrice,BuyingPrice,Stock,Unit\nFresh Milk,Brookside,85,60,40,500ml'
  );
  assert.equal(parsed.format, 'legacy');
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].name, 'Fresh Milk');
  assert.equal(parsed.rows[0].sellingPrice, 85);
  assert.equal(parsed.rows[0].buyingPrice, 60);
  assert.equal(parsed.rows[0].stock, 40);
});

test('parseCatalogueCsv round-trips full exported CSV with quoted descriptions and formula neutralization', () => {
  const csv = buildCatalogueExportCsv([
    {
      sku: 'ODS-001',
      barcode: '6161100100011',
      name: 'Mwea Rice, Grade 1',
      categoryName: 'Cereals and dry foods',
      brand: 'Mwea Heritage',
      unit: '2 kg Pack',
      buyingPrice: 380,
      sellingPrice: 590,
      discountedPrice: 490,
      availableQuantity: 72,
      status: 'active',
      description: 'Pure, aromatic Pishori rice',
      imageUrl: '/assets/rice.jpg',
    },
  ]);
  const parsed = parseCatalogueCsv(csv);
  assert.equal(parsed.format, 'header-mapped');
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].sku, 'ODS-001');
  assert.equal(parsed.rows[0].name, 'Mwea Rice, Grade 1');
  assert.equal(parsed.rows[0].discountedPrice, 490);
  assert.equal(parsed.rows[0].status, 'active');

  const unsafeCsv = buildCatalogueExportCsv([
    {
      sku: 'ODS-002',
      barcode: '1234',
      name: '=SUM(A1:A2)',
      categoryName: 'Test',
      brand: 'Brand',
      unit: '1',
      buyingPrice: 10,
      sellingPrice: 20,
      discountedPrice: null,
      availableQuantity: 1,
      status: 'draft',
      description: '',
      imageUrl: 'data:image/png;base64,abc',
    },
  ]);
  assert.ok(unsafeCsv.includes("'=SUM(A1:A2)"));
  assert.equal(unsafeCsv.includes('data:image/png'), false);
});
