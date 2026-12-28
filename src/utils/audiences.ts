import type { PublicProduct } from '../shared/types';

export interface AudienceDirectoryEntry {
  id: string;
  label: string;
  shortLabel: string;
  group: 'university' | 'school' | 'citizen';
  region: string;
}

/**
 * Major Kenyan universities, national secondary schools, and citizen buyer groups
 * that items in the catalogue can be tagged for quick browsing.
 */
export const KENYA_AUDIENCE_DIRECTORY: AudienceDirectoryEntry[] = [
  // Universities & Colleges
  { id: 'uon', label: 'University of Nairobi', shortLabel: 'UoN', group: 'university', region: 'Nairobi' },
  { id: 'ku', label: 'Kenyatta University', shortLabel: 'KU', group: 'university', region: 'Kiambu / Nairobi' },
  { id: 'jkuat', label: 'JKUAT', shortLabel: 'JKUAT', group: 'university', region: 'Juja / Kiambu' },
  { id: 'strathmore', label: 'Strathmore University', shortLabel: 'Strathmore', group: 'university', region: 'Nairobi' },
  { id: 'moi-uni', label: 'Moi University', shortLabel: 'Moi Univ.', group: 'university', region: 'Uasin Gishu' },
  { id: 'egerton', label: 'Egerton University', shortLabel: 'Egerton', group: 'university', region: 'Nakuru' },
  { id: 'maseno-uni', label: 'Maseno University', shortLabel: 'Maseno Univ.', group: 'university', region: 'Kisumu' },
  { id: 'tuk', label: 'Technical University of Kenya', shortLabel: 'TUK', group: 'university', region: 'Nairobi' },

  // Big Kenyan Secondary Schools
  { id: 'alliance', label: 'Alliance High School', shortLabel: 'Alliance High', group: 'school', region: 'Kikuyu / Kiambu' },
  { id: 'kenya-high', label: 'Kenya High School', shortLabel: 'Kenya High', group: 'school', region: 'Nairobi' },
  { id: 'mangu', label: "Mang'u High School", shortLabel: "Mang'u High", group: 'school', region: 'Kiambu' },
  { id: 'starehe', label: "Starehe Boys' Centre", shortLabel: 'Starehe', group: 'school', region: 'Nairobi' },
  { id: 'precious-blood', label: 'Precious Blood Riruta', shortLabel: 'Precious Blood', group: 'school', region: 'Nairobi' },
  { id: 'loreto-limuru', label: 'Loreto Limuru', shortLabel: 'Loreto Limuru', group: 'school', region: 'Kiambu' },
  { id: 'maseno-school', label: 'Maseno School', shortLabel: 'Maseno School', group: 'school', region: 'Kisumu' },
  { id: 'kabarak', label: 'Moi High School Kabarak', shortLabel: 'Kabarak High', group: 'school', region: 'Nakuru' },

  // Everyday Kenyan Citizens & Buyer Groups
  { id: 'households', label: 'Everyday Households', shortLabel: 'Households', group: 'citizen', region: 'Nationwide' },
  { id: 'students', label: 'University Students', shortLabel: 'Students', group: 'citizen', region: 'Nationwide' },
  { id: 'workers', label: 'Office & Remote Workers', shortLabel: 'Professionals', group: 'citizen', region: 'Nationwide' },
  { id: 'athletes', label: 'Youth & Athletes', shortLabel: 'Sports & Youth', group: 'citizen', region: 'Nationwide' },
  { id: 'smes', label: 'Small Businesses (SMEs)', shortLabel: 'SMEs', group: 'citizen', region: 'Nationwide' },
];

export const AUDIENCE_GROUP_LABELS: Record<AudienceDirectoryEntry['group'], string> = {
  university: 'Universities & Colleges',
  school: 'National Secondary Schools',
  citizen: 'Kenyan Citizens & Buyers',
};

export interface DiscountPricingSummary {
  originalPrice: number;
  finalPrice: number;
  hasDiscount: boolean;
  savingsAmount: number;
  savingsPercent: number;
}

/**
 * Computes transparent retail vs discounted savings to protect shoppers from overcharging.
 */
export function calculateDiscountInfo(
  sellingPrice: number,
  discountedPrice: number | null | undefined
): DiscountPricingSummary {
  const original = Math.max(0, Math.round(Number.isFinite(sellingPrice) ? sellingPrice : 0));
  const rawDisc =
    typeof discountedPrice === 'number' && Number.isFinite(discountedPrice) && discountedPrice > 0
      ? Math.round(discountedPrice)
      : null;
  if (rawDisc !== null && rawDisc < original) {
    const savingsAmount = original - rawDisc;
    const savingsPercent = original > 0 ? Math.round((savingsAmount / original) * 100) : 0;
    return {
      originalPrice: original,
      finalPrice: rawDisc,
      hasDiscount: true,
      savingsAmount,
      savingsPercent,
    };
  }
  return {
    originalPrice: original,
    finalPrice: original,
    hasDiscount: false,
    savingsAmount: 0,
    savingsPercent: 0,
  };
}

/**
 * Assigns sensible Kenyan school, university, and citizen audience tags
 * when a product does not explicitly specify custom tags.
 */
export function getProductAudienceTags(product: Pick<PublicProduct, 'categoryId' | 'audienceTags'>): string[] {
  if (Array.isArray(product.audienceTags) && product.audienceTags.length > 0) {
    return product.audienceTags;
  }
  switch (product.categoryId) {
    case 'cat-laptops':
      return ['University of Nairobi', 'Kenyatta University', 'JKUAT', 'Strathmore University', 'Moi University', 'University Students', 'Office & Remote Workers'];
    case 'cat-phones':
      return ['University of Nairobi', 'Strathmore University', 'Technical University of Kenya', 'Everyday Households', 'University Students', 'Office & Remote Workers'];
    case 'cat-accessories':
      return ['University of Nairobi', 'Kenyatta University', 'Strathmore University', 'Starehe Boys\' Centre', 'University Students', 'Office & Remote Workers'];
    case 'cat-sports':
      return ['Alliance High School', 'Kenya High School', "Mang'u High School", "Starehe Boys' Centre", 'Maseno School', 'Moi High School Kabarak', 'Youth & Athletes'];
    case 'cat-furniture':
      return ['Everyday Households', 'Office & Remote Workers', 'Small Businesses (SMEs)'];
    case 'cat-electronics':
      return ['Everyday Households', 'Small Businesses (SMEs)', 'Office & Remote Workers'];
    case 'cat-cables':
      return ['Everyday Households', 'Small Businesses (SMEs)', 'Office & Remote Workers', 'University of Nairobi', 'Technical University of Kenya', 'JKUAT'];
    case 'cat-music':
      return ['Alliance High School', 'Kenya High School', "Mang'u High School", "Starehe Boys' Centre", 'Moi High School Kabarak', 'Maseno School', 'Kenyatta University', 'Youth & Athletes', 'Small Businesses (SMEs)'];
    case 'cat-uniforms':
      return ['Alliance High School', 'Kenya High School', "Mang'u High School", "Starehe Boys' Centre", 'Precious Blood Riruta', 'Loreto Limuru', 'Maseno School', 'Moi High School Kabarak', 'Everyday Households'];
    case 'cat-lab':
      return ['Alliance High School', 'Kenya High School', "Mang'u High School", "Starehe Boys' Centre", 'Maseno School', 'Moi High School Kabarak', 'University of Nairobi', 'Kenyatta University', 'JKUAT', 'Technical University of Kenya'];
    case 'cat-books':
      return ['Alliance High School', 'Kenya High School', "Mang'u High School", "Starehe Boys' Centre", 'Precious Blood Riruta', 'Loreto Limuru', 'Maseno School', 'Moi High School Kabarak', 'University of Nairobi', 'Kenyatta University', 'University Students', 'Everyday Households'];
    case 'cat-smart-tvs':
      return ['Everyday Households', 'Office & Remote Workers', 'Small Businesses (SMEs)', 'University Students'];
    case 'cat-woofers':
      return ['Everyday Households', 'Youth & Athletes', 'University Students', 'Small Businesses (SMEs)'];
    case 'cat-cyber-cafe':
      return ['Small Businesses (SMEs)', 'Office & Remote Workers', 'University of Nairobi', 'Kenyatta University', 'JKUAT', 'Technical University of Kenya'];
    case 'cat-energy':
      return ['Everyday Households', 'Small Businesses (SMEs)', 'Office & Remote Workers'];
    case 'cat-fashion':
      return ['Everyday Households', 'University Students', 'Office & Remote Workers', 'Youth & Athletes'];
    case 'cat-auto-office':
      return ['Small Businesses (SMEs)', 'Office & Remote Workers', 'Everyday Households'];
    case 'cat-wellness':
      return ['Everyday Households', 'Youth & Athletes', 'University Students', 'Office & Remote Workers'];
    case 'cat-cereals-dry':
    case 'cat-produce':
    case 'cat-dairy-eggs':
    case 'cat-bakery':
    case 'cat-meat-fish':
      return ['Everyday Households', 'Alliance High School', 'Kenya High School', 'Loreto Limuru', 'Precious Blood Riruta', 'Small Businesses (SMEs)'];
    default:
      return ['Everyday Households', 'University Students'];
  }
}

export function productMatchesAudience(
  product: Pick<PublicProduct, 'categoryId' | 'audienceTags'>,
  audienceLabel: string
): boolean {
  if (!audienceLabel || audienceLabel === 'all') return true;
  const target = audienceLabel.trim().toLowerCase();
  return getProductAudienceTags(product).some((tag) => tag.toLowerCase() === target);
}

/**
 * Computes great-circle distance between two GPS coordinates in kilometres.
 */
export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const km = 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(km * 10) / 10;
}
