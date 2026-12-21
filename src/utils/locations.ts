import type {
  DeliveryLocation,
  DeliveryZone,
  LocationCategory,
  Order,
} from '../shared/types';

export const LOCATION_CATEGORY_META: Record<
  LocationCategory,
  { label: string; shortLabel: string; badgeBg: string; badgeText: string; pinColor: string }
> = {
  supermarket: {
    label: 'Major Supermarket',
    shortLabel: 'Supermarket',
    badgeBg: 'bg-[#ECFDF5]',
    badgeText: 'text-[#065F46]',
    pinColor: '#059669',
  },
  mall: {
    label: 'Shopping Mall',
    shortLabel: 'Mall',
    badgeBg: 'bg-[#EFF6FF]',
    badgeText: 'text-[#1E3A8A]',
    pinColor: '#2563EB',
  },
  mini_supermarket: {
    label: 'Mini-Supermarket',
    shortLabel: 'Mini-Mart',
    badgeBg: 'bg-[#F0FDFA]',
    badgeText: 'text-[#115E59]',
    pinColor: '#0D9488',
  },
  convenience_shop: {
    label: 'Convenience Shop',
    shortLabel: 'Convenience',
    badgeBg: 'bg-[#FFFBEB]',
    badgeText: 'text-[#92400E]',
    pinColor: '#D97706',
  },
  shopping_centre: {
    label: 'Shopping Centre',
    shortLabel: 'Centre',
    badgeBg: 'bg-[#F5F3FF]',
    badgeText: 'text-[#5B21B6]',
    pinColor: '#7C3AED',
  },
  residential_estate: {
    label: 'Residential Estate / Neighbourhood',
    shortLabel: 'Estate',
    badgeBg: 'bg-[#FFF1F2]',
    badgeText: 'text-[#9F1239]',
    pinColor: '#E11D48',
  },
  market_commercial: {
    label: 'Market / Commercial Centre',
    shortLabel: 'Market',
    badgeBg: 'bg-[#F0F9FF]',
    badgeText: 'text-[#075985]',
    pinColor: '#0284C7',
  },
};

export const SUPERMARKET_CHAINS = [
  'Naivas',
  'Quickmart',
  'Carrefour',
  'Chandarana Foodplus',
  'Cleanshelf',
  'Magunas',
  'Eastmatt',
  'Khetias',
  'Powerstar',
] as const;

export const SUPPORTED_COUNTIES = [
  'Nairobi',
  'Kiambu',
  'Machakos',
  'Kajiado',
  'Mombasa',
  'Kisumu',
  'Nakuru',
  'Uasin Gishu',
  'Nyeri',
  'Meru',
] as const;

export const UPCOMING_COUNTIES = ['Kilifi', 'Kakamega', 'Laikipia', 'Kericho'] as const;

export function normalizeLocationText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function isDuplicateLocation(
  existing: DeliveryLocation[],
  candidate: {
    id?: string;
    name: string;
    zoneId: string;
    placeId?: string | null;
    address?: string;
  }
): DeliveryLocation | null {
  const normName = normalizeLocationText(candidate.name);
  const normAddr = normalizeLocationText(candidate.address || '');
  const cleanPlaceId = candidate.placeId?.trim() || '';

  for (const loc of existing) {
    if (candidate.id && loc.id === candidate.id) continue;
    if (cleanPlaceId && loc.placeId && loc.placeId.trim() === cleanPlaceId) {
      return loc;
    }
    if (loc.zoneId === candidate.zoneId && normalizeLocationText(loc.name) === normName) {
      return loc;
    }
    if (
      normAddr.length >= 10 &&
      loc.zoneId === candidate.zoneId &&
      normalizeLocationText(loc.address || '') === normAddr &&
      normalizeLocationText(loc.name) === normName
    ) {
      return loc;
    }
  }
  return null;
}

export interface DynamicFeeInput {
  zone: DeliveryZone | null | undefined;
  subtotalAfterDiscount: number;
  distanceKm?: number | null;
  promoFreeDelivery?: boolean;
}

export interface DynamicFeeResult {
  baseFee: number;
  distanceFee: number;
  totalFee: number;
  extraKm: number;
  waivedReason: 'promo' | 'threshold' | null;
}

export function calculateDynamicDeliveryFee(input: DynamicFeeInput): DynamicFeeResult {
  const { zone, subtotalAfterDiscount, distanceKm = null, promoFreeDelivery = false } = input;
  if (!zone) {
    return { baseFee: 0, distanceFee: 0, totalFee: 0, extraKm: 0, waivedReason: null };
  }
  const baseFee = Math.max(0, Math.round(zone.fee));
  const includedKm = Math.max(0, zone.baseDistanceKm ?? 5);
  const perKm = Math.max(0, zone.perKmFee ?? 25);

  const safeDist =
    typeof distanceKm === 'number' && Number.isFinite(distanceKm) && distanceKm > 0
      ? distanceKm
      : 0;
  const extraKm = safeDist > includedKm ? Math.round((safeDist - includedKm) * 10) / 10 : 0;
  const distanceFee = extraKm > 0 ? Math.round(Math.ceil(extraKm) * perKm) : 0;

  if (promoFreeDelivery) {
    return { baseFee, distanceFee, totalFee: 0, extraKm, waivedReason: 'promo' };
  }
  if (zone.freeDeliveryThreshold > 0 && subtotalAfterDiscount >= zone.freeDeliveryThreshold) {
    return { baseFee, distanceFee, totalFee: 0, extraKm, waivedReason: 'threshold' };
  }
  return {
    baseFee,
    distanceFee,
    totalFee: baseFee + distanceFee,
    extraKm,
    waivedReason: null,
  };
}

export const TRANSPORT_COMMISSION_RATE = 0.12; // 12% platform dispatch & insurance commission
export const BULKY_FREIGHT_HANDLING_FEE = 350; // KES flat handling for furniture/major appliances

export interface TransportCommissionInput extends DynamicFeeInput {
  hasHeavyItems?: boolean;
  commissionRate?: number;
}

export interface TransportCommissionResult extends DynamicFeeResult {
  distanceKmUsed: number;
  bulkyFee: number;
  commissionRatePct: number;
  transportCommission: number;
  riderPayout: number;
}

/**
 * Computes transparent distance-based transport fee, bulky handling surcharge,
 * platform dispatch commission, and rider payout without double-charging.
 */
export function calculateTransportCommission(input: TransportCommissionInput): TransportCommissionResult {
  const base = calculateDynamicDeliveryFee(input);
  const distanceKmUsed =
    typeof input.distanceKm === 'number' && Number.isFinite(input.distanceKm) && input.distanceKm > 0
      ? Math.round(input.distanceKm * 10) / 10
      : 0;
  const bulkyFee = input.hasHeavyItems && input.zone ? BULKY_FREIGHT_HANDLING_FEE : 0;
  const rate =
    typeof input.commissionRate === 'number' && input.commissionRate >= 0 && input.commissionRate <= 0.4
      ? input.commissionRate
      : TRANSPORT_COMMISSION_RATE;
  const commissionRatePct = Math.round(rate * 100);

  if (base.waivedReason) {
    return {
      ...base,
      distanceKmUsed,
      bulkyFee,
      totalFee: bulkyFee, // Free grocery delivery waives base + distance; bulky freight still applies if needed
      commissionRatePct,
      transportCommission: bulkyFee > 0 ? Math.round(bulkyFee * rate) : 0,
      riderPayout: bulkyFee > 0 ? bulkyFee - Math.round(bulkyFee * rate) : 0,
    };
  }

  const totalFee = base.baseFee + base.distanceFee + bulkyFee;
  const transportCommission = Math.round(totalFee * rate);
  const riderPayout = Math.max(0, totalFee - transportCommission);

  return {
    ...base,
    distanceKmUsed,
    bulkyFee,
    totalFee,
    commissionRatePct,
    transportCommission,
    riderPayout,
  };
}

export function isZoneCheckoutAllowed(
  zone: DeliveryZone | null | undefined,
  adminApproved = false
): { allowed: boolean; reason?: string } {
  if (!zone) {
    return {
      allowed: false,
      reason: 'Delivery is currently limited to supported Kenyan county delivery zones unless approved by an administrator.',
    };
  }
  if (zone.active) {
    return { allowed: true };
  }
  if (adminApproved) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: `${zone.name} is temporarily paused or outside standard coverage. Administrator approval is required to proceed.`,
  };
}

export interface ZoneSalesRow {
  zoneId: string;
  zoneName: string;
  orderCount: number;
  revenue: number;
  deliveryFees: number;
}

export interface NeighbourhoodOrderRow {
  neighbourhood: string;
  zoneName: string;
  orderCount: number;
  revenue: number;
}

export function aggregateOrdersByZoneAndNeighbourhood(
  orders: Order[],
  zones: DeliveryZone[]
): {
  byZone: ZoneSalesRow[];
  byNeighbourhood: NeighbourhoodOrderRow[];
} {
  const validOrders = orders.filter(
    (o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Refunded' && o.orderStatus !== 'Returned'
  );
  const zoneLookup = new Map(zones.map((z) => [z.id, z]));
  const zoneMap = new Map<string, ZoneSalesRow>();
  const hoodMap = new Map<string, NeighbourhoodOrderRow>();

  for (const o of validOrders) {
    const z = zoneLookup.get(o.zoneId);
    const zoneKey = o.zoneId || 'unknown';
    const zoneLabel = z?.name || o.zoneName || 'In-Store / Other';
    const existingZone = zoneMap.get(zoneKey) ?? {
      zoneId: zoneKey,
      zoneName: zoneLabel,
      orderCount: 0,
      revenue: 0,
      deliveryFees: 0,
    };
    existingZone.orderCount += 1;
    existingZone.revenue += o.totalAmount;
    existingZone.deliveryFees += o.deliveryFee || 0;
    zoneMap.set(zoneKey, existingZone);

    const hood =
      o.neighbourhood?.trim() ||
      z?.estate ||
      (o.source === 'pos' ? 'In-Store Counter' : 'Unspecified');
    const hoodKey = `${hood.toLowerCase()}::${zoneKey}`;
    const existingHood = hoodMap.get(hoodKey) ?? {
      neighbourhood: hood,
      zoneName: zoneLabel,
      orderCount: 0,
      revenue: 0,
    };
    existingHood.orderCount += 1;
    existingHood.revenue += o.totalAmount;
    hoodMap.set(hoodKey, existingHood);
  }

  return {
    byZone: Array.from(zoneMap.values()).sort((a, b) => b.revenue - a.revenue),
    byNeighbourhood: Array.from(hoodMap.values()).sort((a, b) => b.orderCount - a.orderCount || b.revenue - a.revenue),
  };
}

export function filterLocations(
  locations: DeliveryLocation[],
  filters: {
    county?: string;
    zoneId?: string;
    neighbourhood?: string;
    category?: string;
    activeOnly?: boolean;
    verifiedOnly?: boolean;
    query?: string;
  }
): DeliveryLocation[] {
  const q = (filters.query || '').trim().toLowerCase();
  const hood = (filters.neighbourhood || '').trim().toLowerCase();
  return locations.filter((loc) => {
    if (filters.activeOnly && !loc.active) return false;
    if (filters.verifiedOnly && !loc.verified) return false;
    if (filters.county && filters.county !== 'all' && loc.county.toLowerCase() !== filters.county.toLowerCase()) {
      return false;
    }
    if (filters.zoneId && filters.zoneId !== 'all' && loc.zoneId !== filters.zoneId) {
      return false;
    }
    if (hood && hood !== 'all' && loc.neighbourhood.toLowerCase() !== hood) {
      return false;
    }
    if (filters.category && filters.category !== 'all' && loc.category !== filters.category) {
      return false;
    }
    if (q) {
      const hay = `${loc.name} ${loc.chain || ''} ${loc.neighbourhood} ${loc.address}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function extractNeighbourhoodsForZone(
  zone: DeliveryZone | undefined,
  locations: DeliveryLocation[]
): string[] {
  if (!zone) return [];
  const set = new Set<string>();
  if (zone.estate) set.add(zone.estate.trim());
  for (const n of zone.neighbourhoods ?? []) {
    if (n.trim()) set.add(n.trim());
  }
  for (const loc of locations) {
    if (loc.active && loc.zoneId === zone.id && loc.neighbourhood.trim()) {
      set.add(loc.neighbourhood.trim());
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}
