export interface BarcodeReferencePreset {
  barcode: string;
  name: string;
  brand: string;
  categoryId: string;
  subcategory: string;
  unit: string;
  weight: string;
  buyingPrice: number;
  sellingPrice: number;
  discountedPrice: number;
  description: string;
}

/**
 * Built-in Kenyan retail & electronics barcode lookup presets used when a scanned
 * barcode is not yet installed in the active store database.
 */
export const BARCODE_REFERENCE_PRESETS: BarcodeReferencePreset[] = [
  {
    barcode: '6161100001007',
    name: 'Jogoo Fortified Maize Meal',
    brand: 'Unga Ltd',
    categoryId: 'cat-cereals-dry',
    subcategory: 'Maize Flour',
    unit: '2 kg Pack',
    weight: '2kg',
    buyingPrice: 120,
    sellingPrice: 170,
    discountedPrice: 149,
    description: 'Smooth sifted white maize meal enriched with iron, zinc, and vitamins for everyday ugali.',
  },
  {
    barcode: '6161100002011',
    name: 'Brookside Fresh Whole Milk',
    brand: 'Brookside',
    categoryId: 'cat-dairy-eggs',
    subcategory: 'Fresh Milk',
    unit: '500ml Pouch',
    weight: '500ml',
    buyingPrice: 48,
    sellingPrice: 68,
    discountedPrice: 60,
    description: 'Daily pasteurised fresh Kenyan whole milk, rich and creamy.',
  },
  {
    barcode: '8806095341125',
    name: 'Samsung Galaxy A15 5G (128GB)',
    brand: 'Samsung',
    categoryId: 'cat-phones',
    subcategory: 'Smartphones',
    unit: '1 Unit',
    weight: '200g',
    buyingPrice: 17200,
    sellingPrice: 24500,
    discountedPrice: 21499,
    description: '6.5-inch Super AMOLED 90Hz display smartphone, 50MP camera, 5000mAh battery, official East Africa warranty.',
  },
  {
    barcode: '0197497461022',
    name: 'HP Pavilion 15 Core i5 (16GB / 512GB)',
    brand: 'HP',
    categoryId: 'cat-laptops',
    subcategory: 'Laptops',
    unit: '1 Unit',
    weight: '1.75kg',
    buyingPrice: 54000,
    sellingPrice: 74900,
    discountedPrice: 66900,
    description: '15.6-inch FHD laptop with Intel Core i5, 16GB RAM, and 512GB SSD ideal for Kenyan university students and professionals.',
  },
  {
    barcode: '6941812749012',
    name: '20,000mAh Fast-Charge Power Bank (22.5W)',
    brand: 'Anker / Oraimo Style',
    categoryId: 'cat-accessories',
    subcategory: 'Power Banks',
    unit: '1 Unit',
    weight: '410g',
    buyingPrice: 1650,
    sellingPrice: 2900,
    discountedPrice: 2350,
    description: 'High-capacity dual-USB and USB-C PD fast-charging power bank for phones and tablets.',
  },
  {
    barcode: '4065429801129',
    name: 'Match-Grade Size 5 Football',
    brand: 'ProKick KE',
    categoryId: 'cat-sports',
    subcategory: 'Team Sports',
    unit: '1 Ball',
    weight: '430g',
    buyingPrice: 1150,
    sellingPrice: 2100,
    discountedPrice: 1690,
    description: 'Thermo-bonded all-weather Size 5 football built for Kenyan schools, clubs, and weekend matches.',
  },
];

export function findBarcodeReferencePreset(code: string): BarcodeReferencePreset | null {
  const clean = String(code ?? '').replace(/[^A-Za-z0-9-]/g, '').toUpperCase();
  if (clean.length < 4) return null;
  return BARCODE_REFERENCE_PRESETS.find((p) => p.barcode.toUpperCase() === clean) ?? null;
}
