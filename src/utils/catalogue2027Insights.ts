export type DemandLevel = 'Very High' | 'High' | 'Medium' | 'Seasonal';

export type ProcurementMode =
  | 'Short Shelf Life'
  | 'Frequent Restock'
  | 'Bulk Purchase'
  | 'Cold / Careful Storage'
  | 'Seasonal Priority';

export interface ProductProfitBreakdown {
  effectivePrice: number;
  grossProfit: number;
  grossMarginPct: number;
  estOperatingCost: number;
  estNetProfit: number;
  estNetMarginPct: number;
}

/**
 * Estimates unit gross and indicative net profitability in KES.
 * Operating overhead defaults to 6% (packaging, M-Pesa/payment fee, picking & local handling).
 */
export function calculateProductProfit(
  buyingPrice: number,
  sellingPrice: number,
  discountedPrice?: number | null,
  overheadRate = 0.06
): ProductProfitBreakdown {
  const safeBuy = Number.isFinite(buyingPrice) && buyingPrice >= 0 ? buyingPrice : 0;
  const safeSell = Number.isFinite(sellingPrice) && sellingPrice > 0 ? sellingPrice : 0;
  const hasValidDiscount =
    typeof discountedPrice === 'number' &&
    Number.isFinite(discountedPrice) &&
    discountedPrice > 0 &&
    discountedPrice < safeSell;
  const effectivePrice = hasValidDiscount ? discountedPrice! : safeSell;
  const grossProfit = Math.round(effectivePrice - safeBuy);
  const grossMarginPct =
    effectivePrice > 0 ? Math.round((grossProfit / effectivePrice) * 1000) / 10 : 0;
  const estOperatingCost = Math.round(effectivePrice * overheadRate);
  const estNetProfit = Math.round(grossProfit - estOperatingCost);
  const estNetMarginPct =
    effectivePrice > 0 ? Math.round((estNetProfit / effectivePrice) * 1000) / 10 : 0;

  return {
    effectivePrice,
    grossProfit,
    grossMarginPct,
    estOperatingCost,
    estNetProfit,
    estNetMarginPct,
  };
}

export function classifyDemandLevel(input: {
  categoryId: string;
  bestSeller?: boolean;
  trending?: boolean;
  name?: string;
}): DemandLevel {
  const cat = input.categoryId;
  const lower = (input.name || '').toLowerCase();

  if (
    cat === 'cat-uniforms' ||
    cat === 'cat-books' ||
    cat === 'cat-lab' ||
    lower.includes('back-to-school') ||
    lower.includes('school ') ||
    lower.includes('exercise book') ||
    lower.includes('geometry') ||
    lower.includes('lunchbox')
  ) {
    return 'Seasonal';
  }
  if (
    cat === 'cat-produce' ||
    cat === 'cat-dairy-eggs' ||
    cat === 'cat-cereals-dry' ||
    cat === 'cat-bakery' ||
    cat === 'cat-clean' ||
    cat === 'cat-baby' ||
    input.bestSeller
  ) {
    return 'Very High';
  }
  if (
    cat === 'cat-beauty' ||
    cat === 'cat-meat-fish' ||
    cat === 'cat-bev' ||
    cat === 'cat-accessories' ||
    cat === 'cat-phones' ||
    cat === 'cat-cables' ||
    cat === 'cat-energy' ||
    input.trending
  ) {
    return 'High';
  }
  return 'Medium';
}

export function classifyProcurementMode(categoryId: string): ProcurementMode {
  switch (categoryId) {
    case 'cat-produce':
    case 'cat-bakery':
      return 'Short Shelf Life';
    case 'cat-meat-fish':
    case 'cat-dairy-eggs':
    case 'cat-frozen':
      return 'Cold / Careful Storage';
    case 'cat-uniforms':
    case 'cat-books':
    case 'cat-lab':
      return 'Seasonal Priority';
    case 'cat-cereals-dry':
    case 'cat-clean':
    case 'cat-baby':
    case 'cat-bev':
    case 'cat-beauty':
      return 'Bulk Purchase';
    default:
      return 'Frequent Restock';
  }
}

export function isRegulatedHealthItem(input: { categoryId: string; name: string }): boolean {
  const lower = input.name.toLowerCase();
  return (
    input.categoryId === 'cat-wellness' &&
    (lower.includes('thermometer') ||
      lower.includes('first-aid') ||
      lower.includes('first aid') ||
      lower.includes('pressure') ||
      lower.includes('oximeter') ||
      lower.includes('bandage') ||
      lower.includes('antiseptic') ||
      lower.includes('sanitizer'))
  );
}

export function buildSeoKeywords(input: {
  name: string;
  categoryName: string;
  brand?: string;
}): string {
  const tokens = [
    input.name,
    input.brand || '',
    input.categoryName,
    'Kenya',
    'Nairobi delivery',
    'KES price',
    'Online Doorstep Supermarket',
  ]
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set(tokens)).join(', ');
}

export interface PriorityCollection2027 {
  id: string;
  rank: string;
  title: string;
  subtitle: string;
  badge: string;
  categoryId: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
}

export const JAN_2027_PRIORITY_COLLECTIONS: PriorityCollection2027[] = [
  {
    id: 'back-to-school',
    rank: '01',
    title: 'Back-to-School Collection',
    subtitle: 'Uniforms, school shoes, bags, exercise books, geometry sets & lunchboxes',
    badge: 'Very High Seasonal Priority',
    categoryId: 'cat-uniforms',
    accentBg: '#FEF3C7',
    accentBorder: '#F3A712',
    accentText: '#92400E',
  },
  {
    id: 'everyday-groceries',
    rank: '02',
    title: 'Everyday Groceries',
    subtitle: 'Flour, rice, sugar, cooking oil, milk, beans & fresh Kenyan vegetables',
    badge: 'High Repeat Purchases',
    categoryId: 'cat-cereals-dry',
    accentBg: '#E6F3EC',
    accentBorder: '#168447',
    accentText: '#116A39',
  },
  {
    id: 'beauty-personal-care',
    rank: '03',
    title: 'Beauty & Personal Care',
    subtitle: 'Lotions, bathing soaps, shampoos, hair oils, toothpaste & hygiene',
    badge: 'Daily Essential',
    categoryId: 'cat-beauty',
    accentBg: '#FCE7F3',
    accentBorder: '#DB2777',
    accentText: '#9D174D',
  },
  {
    id: 'electronics-accessories',
    rank: '04',
    title: 'Electronics & Accessories',
    subtitle: 'Fast chargers, power banks, earphones, cables & solar lighting',
    badge: 'Fast-Moving Tech',
    categoryId: 'cat-accessories',
    accentBg: '#E0F2FE',
    accentBorder: '#0284C7',
    accentText: '#075985',
  },
  {
    id: 'home-household',
    rank: '05',
    title: 'Home & Household Essentials',
    subtitle: 'Detergents, sufurias, storage racks, flasks, bedding & cleaning tools',
    badge: 'Family Restock',
    categoryId: 'cat-clean',
    accentBg: '#F1F5F3',
    accentBorder: '#14452F',
    accentText: '#14452F',
  },
];

export const Q1_2027_MARKETING_CALENDAR: Array<{
  month: string;
  theme: string;
  priorityFocus: string[];
  recommendedAction: string;
}> = [
  {
    month: 'January 2027',
    theme: 'Back-to-School & New Year Pantry Reset',
    priorityFocus: ['School Uniforms', 'Books & Stationery', 'Lab Kits', 'Monthly Grocery Staples'],
    recommendedAction: 'Lead homepage with Term 1 starter kits, free-item bundles, and code KARIBU10 for first-time parents.',
  },
  {
    month: 'February 2027',
    theme: 'Mid-Term Restock & Personal Care Value',
    priorityFocus: ['Groceries & Oils', 'Beauty & Hygiene', 'Baby Care', 'Solar & Backup Gear'],
    recommendedAction: 'Launch subscription-style repeat basket prompts, soap/detergent multi-packs, and campus tech offers.',
  },
  {
    month: 'March 2027',
    theme: 'Home Upgrade, Business & Everyday Repeat Orders',
    priorityFocus: ['Home & Kitchen', 'Electronics Accessories', 'Cyber Café & Office', 'Health & Fitness'],
    recommendedAction: 'Promote Lipa Mdogo Mdogo (4/5 months) on appliances, TVs, woofers, and small-business workstation packs.',
  },
];

export const PROMOTIONAL_BUNDLES_2027: Array<{
  title: string;
  audience: string;
  contents: string;
  indicativeRangeKES: string;
  suggestedPromo: string;
}> = [
  {
    title: 'Back-to-School Term 1 Starter Pack',
    audience: 'Primary & Secondary Parents',
    contents: '2 shirts, sweater, trousers/skirt, tie & socks, 12 exercise books, geometry set & lunchbox',
    indicativeRangeKES: 'KSh 5,900 – 7,800',
    suggestedPromo: 'Save 10% vs buying individually',
  },
  {
    title: 'Monthly Family Grocery Basket',
    audience: 'Kenyan Households (4–6 people)',
    contents: '5kg maize meal, 2kg wheat flour, 2kg rice, 2kg sugar, 2L cooking oil, beans, tea & tissue pack',
    indicativeRangeKES: 'KSh 3,200 – 4,200',
    suggestedPromo: 'Free Nairobi delivery badge over KSh 3,500',
  },
  {
    title: 'New Year Home Cleaning Bundle',
    audience: 'Families & Hostels',
    contents: '2kg washing powder, 750ml dish liquid, bleach, toilet cleaner, disinfectant, sponges & 10-roll tissue',
    indicativeRangeKES: 'KSh 1,650 – 2,250',
    suggestedPromo: 'Bundle discount of KSh 250',
  },
  {
    title: 'University Campus Starter Kit',
    audience: 'UoN, KU, JKUAT & College Students',
    contents: 'Laptop backpack, 20,000mAh power bank, USB-C cable, 3-way extension cord, kettle & bedsheet set',
    indicativeRangeKES: 'KSh 7,500 – 9,800',
    suggestedPromo: 'Eligible for Lipa Mdogo Mdogo (4/5 mo)',
  },
  {
    title: 'Personal Care & Hygiene Duo Pack',
    audience: 'Everyday Citizens & Professionals',
    contents: '400ml body lotion, bathing soap 6-pack, shampoo, deodorant, toothpaste & sanitary/shaving essentials',
    indicativeRangeKES: 'KSh 1,450 – 1,950',
    suggestedPromo: 'Ideal monthly repeat-order pack',
  },
  {
    title: 'Affordable Tech Essentials Kit',
    audience: 'Commuters & Remote Workers',
    contents: '20W/65W fast charger, braided USB cable, screen protector, phone stand & wireless earbuds',
    indicativeRangeKES: 'KSh 3,400 – 4,900',
    suggestedPromo: 'Use code KARIBU10 for 10% off',
  },
  {
    title: 'Blackout-Ready Energy Backup Kit',
    audience: 'Homes & Small Shops',
    contents: 'Solar lighting kit with 2 LED bulbs, rechargeable torch, 6-way surge protector & AA/AAA battery pack',
    indicativeRangeKES: 'KSh 4,800 – 6,500',
    suggestedPromo: 'High demand during rainy seasons',
  },
  {
    title: 'New Year Wellness & Fitness Starter',
    audience: 'Active Kenyan Citizens',
    contents: '8mm yoga/exercise mat, stainless insulated water bottle, resistance bands & compact first-aid kit',
    indicativeRangeKES: 'KSh 2,900 – 3,950',
    suggestedPromo: 'Featured in Jan 2027 New Year goal campaign',
  },
];

export const RETENTION_RECOMMENDATIONS_2027: string[] = [
  'Highlight transparent KSh shelf prices, unit savings badges, and promo code KARIBU10 on checkout.',
  'Offer one-click Reorder Previous Basket in the Customer Dashboard for monthly grocery & cleaning staples.',
  'Schedule diaspora/abroad order reminders on WhatsApp (+254701313210) before Term 1, Term 2 & festive seasons.',
  'Reward verified repeat buyers with loyalty points redeemable on everyday staples and back-to-school kits.',
  'Flag low-stock SKUs early in Admin Inventory and keep bulk purchase safety stock for flour, oil, milk & uniforms.',
];
