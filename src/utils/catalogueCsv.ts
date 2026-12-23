import { escapeCsvCell } from './reporting';

export interface ParsedCatalogueRow {
  sku?: string;
  barcode?: string;
  name?: string;
  category?: string;
  subcategory?: string;
  brand?: string;
  unit?: string;
  weight?: string;
  buyingPrice?: number;
  sellingPrice?: number;
  discountedPrice?: number | null;
  stock?: number;
  status?: 'active' | 'out_of_stock' | 'draft';
  description?: string;
  imageUrl?: string;
}

export const CATALOGUE_CSV_HEADERS = [
  'SKU',
  'Barcode',
  'Name',
  'Category',
  'Brand',
  'Unit',
  'BuyingPrice',
  'SellingPrice',
  'DiscountedPrice',
  'Stock',
  'Status',
  'Description',
  'ImageUrl',
] as const;

/**
 * RFC-4180 aware CSV line splitter supporting quoted commas and escaped double quotes ("").
 */
export function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseOptionalNumber(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const cleaned = raw.replace(/[, ]+/g, '').replace(/^(KSh|KES)/i, '').trim();
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}

function parseOptionalStatus(raw: string | undefined): 'active' | 'out_of_stock' | 'draft' | undefined {
  if (!raw) return undefined;
  const s = raw.trim().toLowerCase().replace(/\s+/g, '_');
  if (s === 'active' || s === 'out_of_stock' || s === 'draft') return s;
  return undefined;
}

/**
 * Parses either the legacy 6-column format (Name,Brand,SellingPrice,BuyingPrice,Stock,Unit)
 * or the full header-mapped catalogue CSV format.
 */
export function parseCatalogueCsv(csv: string): { rows: ParsedCatalogueRow[]; format: 'header-mapped' | 'legacy' } {
  const lines = csv
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { rows: [], format: 'header-mapped' };

  const rawHeaders = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const isLegacyExact =
    rawHeaders.length <= 6 &&
    rawHeaders[0] === 'name' &&
    rawHeaders[1] === 'brand' &&
    (rawHeaders[2] === 'sellingprice' || rawHeaders[2] === 'price');

  if (isLegacyExact) {
    const rows: ParsedCatalogueRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = splitCsvLine(lines[i]);
      const [name, brand, sellingStr, buyingStr, stockStr, unit] = cols;
      rows.push({
        name: name || undefined,
        brand: brand || undefined,
        sellingPrice: parseOptionalNumber(sellingStr),
        buyingPrice: parseOptionalNumber(buyingStr),
        stock: parseOptionalNumber(stockStr),
        unit: unit || undefined,
      });
    }
    return { rows, format: 'legacy' };
  }

  const findIdx = (...aliases: string[]) =>
    rawHeaders.findIndex((h) => aliases.includes(h));

  const idx = {
    sku: findIdx('sku', 'productsku'),
    barcode: findIdx('barcode', 'ean', 'upc'),
    name: findIdx('name', 'productname', 'title', 'item'),
    category: findIdx('category', 'categoryname', 'aisle', 'department'),
    subcategory: findIdx('subcategory', 'sub'),
    brand: findIdx('brand', 'manufacturer'),
    unit: findIdx('unit', 'packsize', 'size'),
    weight: findIdx('weight'),
    buyingPrice: findIdx('buyingprice', 'costprice', 'cost', 'buyprice'),
    sellingPrice: findIdx('sellingprice', 'price', 'sellprice', 'kes', 'ksh', 'retailprice'),
    discountedPrice: findIdx('discountedprice', 'discountprice', 'saleprice', 'offerprice', 'promo'),
    stock: findIdx('stock', 'quantity', 'availablequantity', 'qty'),
    status: findIdx('status', 'availability'),
    description: findIdx('description', 'desc', 'details'),
    imageUrl: findIdx('imageurl', 'image', 'photo'),
  };

  const rows: ParsedCatalogueRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const get = (k: number) => (k >= 0 && k < cols.length ? cols[k] : undefined);
    const discRaw = get(idx.discountedPrice);
    let discountedPrice: number | null | undefined = undefined;
    if (discRaw !== undefined) {
      const cleaned = discRaw.trim().toLowerCase();
      if (!cleaned || cleaned === 'none' || cleaned === 'null' || cleaned === '0') {
        discountedPrice = null;
      } else {
        const n = parseOptionalNumber(discRaw);
        if (n !== undefined) discountedPrice = n;
      }
    }

    rows.push({
      sku: get(idx.sku) || undefined,
      barcode: get(idx.barcode) || undefined,
      name: get(idx.name) || undefined,
      category: get(idx.category) || undefined,
      subcategory: get(idx.subcategory) || undefined,
      brand: get(idx.brand) || undefined,
      unit: get(idx.unit) || undefined,
      weight: get(idx.weight) || undefined,
      buyingPrice: parseOptionalNumber(get(idx.buyingPrice)),
      sellingPrice: parseOptionalNumber(get(idx.sellingPrice)),
      discountedPrice,
      stock: parseOptionalNumber(get(idx.stock)),
      status: parseOptionalStatus(get(idx.status)),
      description: get(idx.description) || undefined,
      imageUrl: get(idx.imageUrl) || undefined,
    });
  }

  return { rows, format: 'header-mapped' };
}

export function buildCatalogueExportCsv(
  products: Array<{
    sku: string;
    barcode: string;
    name: string;
    categoryName: string;
    brand: string;
    unit: string;
    buyingPrice: number;
    sellingPrice: number;
    discountedPrice: number | null;
    availableQuantity: number;
    status: string;
    description: string;
    imageUrl: string;
  }>
): string {
  const header = CATALOGUE_CSV_HEADERS.join(',');
  const lines = products.map((p) =>
    [
      p.sku,
      p.barcode,
      p.name,
      p.categoryName,
      p.brand,
      p.unit,
      p.buyingPrice,
      p.sellingPrice,
      p.discountedPrice ?? '',
      p.availableQuantity,
      p.status,
      p.description,
      p.imageUrl.startsWith('data:') ? '' : p.imageUrl,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header, ...lines].join('\n');
}
