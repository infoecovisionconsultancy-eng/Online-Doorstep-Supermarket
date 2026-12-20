import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
} from '@vis.gl/react-google-maps';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Edit3,
  Globe2,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Branch,
  DeliveryLocation,
  DeliveryZone,
  LocationCategory,
  LocationCoordSource,
  Order,
} from '../shared/types';
import { api } from '../lib/api';
import { formatKES } from '../utils/commerce';
import { NAIROBI_CENTER, formatCoordPair, isValidCoordinate } from '../utils/geo';
import {
  LOCATION_CATEGORY_META,
  SUPERMARKET_CHAINS,
  aggregateOrdersByZoneAndNeighbourhood,
  extractNeighbourhoodsForZone,
  filterLocations,
} from '../utils/locations';
import { LocationPinPicker, type PlaceLookupResult } from './LocationPinPicker';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

const CATEGORY_KEYS = Object.keys(LOCATION_CATEGORY_META) as LocationCategory[];

const COORD_SOURCE_LABELS: Record<LocationCoordSource, string> = {
  user_verified: 'User verified',
  google_places: 'Google Places',
  google_geocoding: 'Google Geocoding',
  manual_admin: 'Admin pin',
  unverified: 'Unverified',
};

interface LocationDirectoryTabProps {
  locations: DeliveryLocation[];
  zones: DeliveryZone[];
  branches: Branch[];
  orders: Order[];
  onRefresh: () => void;
  onStorefrontChanged: () => void;
  onNotify: (msg: string) => void;
}

interface LocationFormState {
  id?: string;
  name: string;
  chain: string;
  category: LocationCategory;
  zoneId: string;
  neighbourhood: string;
  address: string;
  lat: string;
  lng: string;
  placeId: string | null;
  coordSource: LocationCoordSource;
  verified: boolean;
  active: boolean;
  notes: string;
}

const emptyForm = (defaultZoneId: string): LocationFormState => ({
  name: '',
  chain: '',
  category: 'supermarket',
  zoneId: defaultZoneId,
  neighbourhood: '',
  address: '',
  lat: '',
  lng: '',
  placeId: null,
  coordSource: 'unverified',
  verified: false,
  active: true,
  notes: '',
});

interface ZoneDraft {
  fee: string;
  baseDistanceKm: string;
  perKmFee: string;
  freeDeliveryThreshold: string;
  etaWindow: string;
}

export function LocationDirectoryTab({
  locations,
  zones,
  branches,
  orders,
  onRefresh,
  onStorefrontChanged,
  onNotify,
}: LocationDirectoryTabProps) {
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterZoneId, setFilterZoneId] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterVerified, setFilterVerified] = useState<'all' | 'verified' | 'pending'>('all');
  const [filterActive, setFilterActive] = useState<'all' | 'active' | 'inactive'>('all');

  // Coverage map state
  const [selectedPin, setSelectedPin] = useState<DeliveryLocation | null>(null);

  // Analytics state
  const [analytics, setAnalytics] = useState<{
    byZone: Array<{ zoneId: string; zoneName: string; orderCount: number; revenue: number; deliveryFees: number }>;
    byNeighbourhood: Array<{ neighbourhood: string; zoneName: string; orderCount: number; revenue: number }>;
  } | null>(null);

  // Add/Edit form state
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<LocationFormState>(() => emptyForm(zones[0]?.id || 'z-nbo-cbd'));
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeHint, setGeocodeHint] = useState<string | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);

  // Zone fee drafts
  const [zoneDrafts, setZoneDrafts] = useState<Record<string, ZoneDraft>>({});
  const [savingZoneId, setSavingZoneId] = useState<string | null>(null);

  useEffect(() => {
    const next: Record<string, ZoneDraft> = {};
    for (const z of zones) {
      next[z.id] = {
        fee: String(z.fee),
        baseDistanceKm: String(z.baseDistanceKm ?? 5),
        perKmFee: String(z.perKmFee ?? 25),
        freeDeliveryThreshold: String(z.freeDeliveryThreshold),
        etaWindow: z.etaWindow,
      };
    }
    setZoneDrafts(next);
  }, [zones]);

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await api.getDeliveryAnalytics();
      setAnalytics(res);
    } catch {
      setAnalytics(aggregateOrdersByZoneAndNeighbourhood(orders, zones));
    }
  }, [orders, zones]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const zoneLookup = useMemo(() => new Map(zones.map((z) => [z.id, z])), [zones]);

  const filteredLocations = useMemo(() => {
    const base = filterLocations(locations, {
      zoneId: filterZoneId,
      category: filterCategory,
      query: searchQuery,
      activeOnly: filterActive === 'active',
      verifiedOnly: filterVerified === 'verified',
    });
    return base.filter((loc) => {
      if (filterActive === 'inactive' && loc.active) return false;
      if (filterVerified === 'pending' && loc.verified) return false;
      return true;
    });
  }, [locations, filterZoneId, filterCategory, searchQuery, filterActive, filterVerified]);

  const verifiedWithCoords = useMemo(
    () =>
      locations.filter(
        (loc) =>
          loc.active &&
          loc.verified &&
          typeof loc.lat === 'number' &&
          typeof loc.lng === 'number' &&
          isValidCoordinate(loc.lat, loc.lng)
      ),
    [locations]
  );

  const stats = useMemo(() => {
    const total = locations.length;
    const verified = locations.filter((l) => l.verified).length;
    const pending = total - verified;
    const activeZones = zones.filter((z) => z.active).length;
    return { total, verified, pending, activeZones, totalZones: zones.length };
  }, [locations, zones]);

  const effectiveAnalytics = useMemo(
    () => analytics ?? aggregateOrdersByZoneAndNeighbourhood(orders, zones),
    [analytics, orders, zones]
  );

  const openNewForm = () => {
    setForm(emptyForm(zones[0]?.id || 'z-nbo-cbd'));
    setFormError(null);
    setGeocodeHint(null);
    setShowMapPicker(false);
    setFormOpen(true);
  };

  const openEditForm = (loc: DeliveryLocation) => {
    setForm({
      id: loc.id,
      name: loc.name,
      chain: loc.chain || '',
      category: loc.category,
      zoneId: loc.zoneId,
      neighbourhood: loc.neighbourhood,
      address: loc.address || '',
      lat: typeof loc.lat === 'number' ? String(loc.lat) : '',
      lng: typeof loc.lng === 'number' ? String(loc.lng) : '',
      placeId: loc.placeId || null,
      coordSource: loc.coordSource,
      verified: loc.verified,
      active: loc.active,
      notes: loc.notes || '',
    });
    setFormError(null);
    setGeocodeHint(null);
    setShowMapPicker(false);
    setFormOpen(true);
  };

  const handleServerGeocode = async () => {
    const zoneName = zoneLookup.get(form.zoneId)?.name || '';
    const query = [form.name, form.address, form.neighbourhood, zoneName]
      .filter((s) => s.trim())
      .join(', ');
    if (!query) {
      setFormError('Enter a location name or address before geocoding.');
      return;
    }
    setGeocoding(true);
    setFormError(null);
    setGeocodeHint(null);
    try {
      const res = await api.geocodeLocation(query);
      setForm((prev) => ({
        ...prev,
        address: res.formattedAddress || prev.address,
        lat: String(res.lat),
        lng: String(res.lng),
        placeId: res.placeId || prev.placeId,
        coordSource: 'google_geocoding',
        verified: true,
      }));
      setGeocodeHint(`Verified via server Geocoding API: ${res.formattedAddress}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Server geocoding unavailable.';
      setGeocodeHint(`${msg} Use "Verify via Google Maps" below to look up and pin coordinates in your browser.`);
      setShowMapPicker(true);
    } finally {
      setGeocoding(false);
    }
  };

  const handleMapPick = (coords: { lat: number; lng: number }, place?: PlaceLookupResult) => {
    setForm((prev) => ({
      ...prev,
      lat: coords.lat.toFixed(6),
      lng: coords.lng.toFixed(6),
      address: place?.formattedAddress || prev.address,
      placeId: place?.placeId ?? prev.placeId,
      coordSource: place ? 'google_places' : 'manual_admin',
      verified: true,
    }));
    if (place) {
      setGeocodeHint(`Matched Google Place: ${place.name} (${place.formattedAddress})`);
    } else {
      setGeocodeHint(`Pinned coordinates ${formatCoordPair(coords)}. Click Save Location to persist.`);
    }
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.name.trim()) {
      setFormError('Location name is required.');
      return;
    }
    const latNum = form.lat.trim() ? Number(form.lat) : null;
    const lngNum = form.lng.trim() ? Number(form.lng) : null;
    if ((latNum !== null || lngNum !== null) && (latNum === null || lngNum === null || !isValidCoordinate(latNum, lngNum))) {
      setFormError('Enter both valid Latitude and Longitude, or leave both blank until verified.');
      return;
    }

    setSaving(true);
    try {
      const payload: Partial<DeliveryLocation> = {
        name: form.name.trim(),
        chain: form.chain.trim() || undefined,
        category: form.category,
        county: 'Nairobi',
        zoneId: form.zoneId,
        neighbourhood: form.neighbourhood.trim(),
        address: form.address.trim(),
        lat: latNum,
        lng: lngNum,
        placeId: form.placeId,
        coordSource:
          latNum !== null && lngNum !== null
            ? form.coordSource === 'unverified'
              ? 'manual_admin'
              : form.coordSource
            : 'unverified',
        verified: form.verified && (latNum !== null || Boolean(form.address.trim())),
        active: form.active,
        notes: form.notes.trim(),
      };
      if (form.id) {
        await api.updateLocation(form.id, payload);
        onNotify(`Updated location "${payload.name}".`);
      } else {
        await api.createLocation(payload);
        onNotify(`Added location "${payload.name}" to Nairobi directory.`);
      }
      setFormOpen(false);
      setShowMapPicker(false);
      onRefresh();
      onStorefrontChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save location.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (loc: DeliveryLocation) => {
    try {
      await api.updateLocation(loc.id, { active: !loc.active });
      onNotify(`${loc.name} ${loc.active ? 'deactivated' : 'activated'}.`);
      onRefresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update location status.');
    }
  };

  const handleDeleteLocation = async (loc: DeliveryLocation) => {
    try {
      await api.deleteLocation(loc.id);
      onNotify(`Removed "${loc.name}" from directory.`);
      if (selectedPin?.id === loc.id) setSelectedPin(null);
      onRefresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete location.');
    }
  };

  const handleSaveZone = async (zone: DeliveryZone) => {
    const draft = zoneDrafts[zone.id];
    if (!draft) return;
    setSavingZoneId(zone.id);
    try {
      await api.updateZone(zone.id, {
        fee: Math.max(0, Number(draft.fee) || 0),
        baseDistanceKm: Math.max(0, Number(draft.baseDistanceKm) || 0),
        perKmFee: Math.max(0, Number(draft.perKmFee) || 0),
        freeDeliveryThreshold: Math.max(0, Number(draft.freeDeliveryThreshold) || 0),
        etaWindow: draft.etaWindow.trim() || zone.etaWindow,
      });
      onNotify(`Saved pricing for ${zone.name}.`);
      onRefresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save zone pricing.');
    } finally {
      setSavingZoneId(null);
    }
  };

  const handleToggleZoneActive = async (zone: DeliveryZone) => {
    try {
      await api.updateZone(zone.id, { active: !zone.active });
      onNotify(`${zone.name} ${zone.active ? 'paused' : 'activated'}.`);
      onRefresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to toggle zone.');
    }
  };

  const activeZoneNeighbourhoods = useMemo(
    () => extractNeighbourhoodsForZone(zoneLookup.get(form.zoneId), locations),
    [form.zoneId, zoneLookup, locations]
  );

  const selectedFormBranchAddress = useMemo(() => {
    const z = zoneLookup.get(form.zoneId);
    const b = branches.find((br) => br.id === z?.branchId);
    return b?.address;
  }, [form.zoneId, zoneLookup, branches]);

  const parsedFormCoords = useMemo(() => {
    const lat = form.lat.trim() ? Number(form.lat) : NaN;
    const lng = form.lng.trim() ? Number(form.lng) : NaN;
    return isValidCoordinate(lat, lng) ? { lat, lng } : null;
  }, [form.lat, form.lng]);

  return (
    <div className="space-y-6">
      {/* Header & KPIs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A] flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#059669]" /> Nairobi Delivery Location Directory
          </h2>
          <p className="text-xs text-[#475569] mt-0.5">
            Organise landmarks, supermarket chains, malls, and residential estates across all {stats.totalZones} Nairobi zones.
            Physical supermarket/mall entries are landmarks only—never assume they are customer home addresses.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#14452F] text-white text-xs font-bold hover:bg-[#1A563B] cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> Add Location
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Locations', value: stats.total, sub: '7 categories seeded', bar: 'bg-[#059669]', text: 'text-[#065F46]', bg: 'bg-[#ECFDF5]' },
          { label: 'Verified Locations', value: stats.verified, sub: `${verifiedWithCoords.length} mapped with GPS`, bar: 'bg-[#2563EB]', text: 'text-[#1E3A8A]', bg: 'bg-[#EFF6FF]' },
          { label: 'Pending Verification', value: stats.pending, sub: 'No invented coords', bar: 'bg-[#D97706]', text: 'text-[#92400E]', bg: 'bg-[#FFFBEB]' },
          { label: 'Active Nairobi Zones', value: `${stats.activeZones} / ${stats.totalZones}`, sub: 'Dynamic km pricing', bar: 'bg-[#0D9488]', text: 'text-[#115E59]', bg: 'bg-[#F0FDFA]' },
        ].map((kpi) => (
          <div key={kpi.label} className={`${kpi.bg} border border-slate-200 rounded-xl overflow-hidden shadow-xs`}>
            <div className={`h-1 ${kpi.bar}`} />
            <div className="p-4">
              <p className="text-xs font-semibold text-[#334155]">{kpi.label}</p>
              <p className={`mt-1.5 font-display text-2xl sm:text-3xl font-bold tabular-nums ${kpi.text}`}>{kpi.value}</p>
              <p className="text-[11px] text-[#475569] mt-0.5">{kpi.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Location Form */}
      {formOpen && (
        <form
          onSubmit={handleSaveLocation}
          className="bg-white border-2 border-[#14452F]/30 rounded-2xl p-5 space-y-4 shadow-sm"
          data-testid="admin-location-form"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#14452F]">
              {form.id ? `Edit / Verify: ${form.name}` : 'Add New Nairobi Location'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1.5 rounded-lg text-[#475569] hover:bg-slate-100 cursor-pointer"
              aria-label="Close location form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{formError}</span>
            </div>
          )}

          {geocodeHint && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
              {geocodeHint}
            </div>
          )}

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="lg:col-span-2">
              <label htmlFor="loc-name" className="block text-[11px] font-semibold text-[#475569] mb-1">
                Location name *
              </label>
              <input
                id="loc-name"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Naivas Westlands or Yaya Centre"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
              />
            </div>

            <div>
              <label htmlFor="loc-category" className="block text-[11px] font-semibold text-[#475569] mb-1">
                Category *
              </label>
              <select
                id="loc-category"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as LocationCategory }))}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
              >
                {CATEGORY_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {LOCATION_CATEGORY_META[k].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="loc-chain" className="block text-[11px] font-semibold text-[#475569] mb-1">
                Supermarket chain (optional)
              </label>
              <input
                id="loc-chain"
                list="nbo-chain-list"
                value={form.chain}
                onChange={(e) => setForm((p) => ({ ...p, chain: e.target.value }))}
                placeholder="e.g. Naivas, Quickmart"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
              />
              <datalist id="nbo-chain-list">
                {SUPERMARKET_CHAINS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="loc-zone" className="block text-[11px] font-semibold text-[#475569] mb-1">
                Delivery zone *
              </label>
              <select
                id="loc-zone"
                value={form.zoneId}
                onChange={(e) => setForm((p) => ({ ...p, zoneId: e.target.value }))}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="loc-hood" className="block text-[11px] font-semibold text-[#475569] mb-1">
                Neighbourhood / estate *
              </label>
              <input
                id="loc-hood"
                required
                list="nbo-hood-list"
                value={form.neighbourhood}
                onChange={(e) => setForm((p) => ({ ...p, neighbourhood: e.target.value }))}
                placeholder="e.g. Roysambu"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
              />
              <datalist id="nbo-hood-list">
                {activeZoneNeighbourhoods.map((h) => (
                  <option key={h} value={h} />
                ))}
              </datalist>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="loc-addr" className="block text-[11px] font-semibold text-[#475569] mb-1">
                Verified street address (leave blank if unverified)
              </label>
              <input
                id="loc-addr"
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                placeholder="Do not invent addresses — use Geocode or Google Maps lookup"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
              />
            </div>

            <div>
              <label htmlFor="loc-lat" className="block text-[11px] font-semibold text-[#475569] mb-1">
                Latitude (optional)
              </label>
              <input
                id="loc-lat"
                type="number"
                step="any"
                value={form.lat}
                onChange={(e) => setForm((p) => ({ ...p, lat: e.target.value }))}
                placeholder="-1.286389"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono"
              />
            </div>

            <div>
              <label htmlFor="loc-lng" className="block text-[11px] font-semibold text-[#475569] mb-1">
                Longitude (optional)
              </label>
              <input
                id="loc-lng"
                type="number"
                step="any"
                value={form.lng}
                onChange={(e) => setForm((p) => ({ ...p, lng: e.target.value }))}
                placeholder="36.817223"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono"
              />
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="loc-notes" className="block text-[11px] font-semibold text-[#475569] mb-1">
                Internal notes (optional)
              </label>
              <input
                id="loc-notes"
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Gate guidance, landmark role, or branch status"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={geocoding}
              onClick={handleServerGeocode}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#1D4ED8] text-[#1D4ED8] bg-[#EFF6FF] text-xs font-semibold hover:bg-[#DBEAFE] disabled:opacity-50 cursor-pointer"
            >
              <Globe2 className="w-3.5 h-3.5" />
              {geocoding ? 'Geocoding…' : 'Geocode (Server)'}
            </button>
            <button
              type="button"
              onClick={() => setShowMapPicker((v) => !v)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#059669] text-[#065F46] bg-[#ECFDF5] text-xs font-semibold hover:bg-[#D1FAE5] cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              {showMapPicker ? 'Hide Google Maps Picker' : 'Verify via Google Maps'}
            </button>
            <label className="inline-flex items-center gap-1.5 text-xs text-[#0F172A] ml-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.verified}
                onChange={(e) => setForm((p) => ({ ...p, verified: e.target.checked }))}
                className="accent-[#14452F]"
              />
              Mark verified
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                className="accent-[#14452F]"
              />
              Active for checkout
            </label>
          </div>

          {showMapPicker && (
            <LocationPinPicker
              value={parsedFormCoords}
              onChange={handleMapPick}
              hubAddress={selectedFormBranchAddress}
              initialSearchQuery={form.name}
              heightClass="h-[280px]"
              searchPlaceholder="Search exact branch or mall on Google Maps…"
            />
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="h-9 px-4 rounded-lg border border-slate-300 text-xs font-semibold text-[#334155] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-lg bg-[#14452F] text-white text-xs font-bold hover:bg-[#1A563B] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving…' : form.id ? 'Save Changes' : 'Save Location'}
            </button>
          </div>
        </form>
      )}

      {/* Coverage Map */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#0F172A]">Nairobi Coverage Map (Verified GPS Pins)</h3>
            <p className="text-xs text-[#475569]">
              Showing {verifiedWithCoords.length} active verified location{verifiedWithCoords.length === 1 ? '' : 's'} with GPS coordinates. Unverified seed branches remain off the map until confirmed via Google Maps.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px]">
            {(['supermarket', 'mall', 'shopping_centre', 'residential_estate'] as LocationCategory[]).map((cat) => (
              <span key={cat} className="inline-flex items-center gap-1.5 text-[#334155]">
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{ backgroundColor: LOCATION_CATEGORY_META[cat].pinColor }}
                />
                {LOCATION_CATEGORY_META[cat].shortLabel}
              </span>
            ))}
          </div>
        </div>

        {!MAPS_API_KEY ? (
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 text-xs text-[#475569]">
            Google Maps API key is not detected in this runtime. Set <code>VITE_GOOGLE_MAPS_API_KEY</code> to display the live Nairobi coverage map.
          </div>
        ) : (
          <div className="w-full h-[340px] rounded-xl overflow-hidden border border-slate-200" data-testid="admin-coverage-map">
            <APIProvider apiKey={MAPS_API_KEY} language="en" region="KE">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={NAIROBI_CENTER}
                defaultZoom={11}
                gestureHandling="greedy"
                streetViewControl={false}
                mapTypeControl={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                {verifiedWithCoords.map((loc) => {
                  const meta = LOCATION_CATEGORY_META[loc.category];
                  return (
                    <AdvancedMarker
                      key={loc.id}
                      position={{ lat: loc.lat!, lng: loc.lng! }}
                      title={`${loc.name} (${meta.shortLabel})`}
                      onClick={() => setSelectedPin(loc)}
                    >
                      <Pin background={meta.pinColor} borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={1.05} />
                    </AdvancedMarker>
                  );
                })}
                {selectedPin && typeof selectedPin.lat === 'number' && typeof selectedPin.lng === 'number' && (
                  <InfoWindow
                    position={{ lat: selectedPin.lat, lng: selectedPin.lng }}
                    onCloseClick={() => setSelectedPin(null)}
                  >
                    <div className="p-1 text-xs space-y-1 max-w-[220px]">
                      <p className="font-bold text-[#0F172A]">{selectedPin.name}</p>
                      <p className="text-[#334155]">
                        {LOCATION_CATEGORY_META[selectedPin.category].label}
                        {selectedPin.neighbourhood ? ` · ${selectedPin.neighbourhood}` : ''}
                      </p>
                      {selectedPin.address && <p className="text-[#475569]">{selectedPin.address}</p>}
                      <p className="text-[11px] font-mono text-[#065F46]">
                        {COORD_SOURCE_LABELS[selectedPin.coordSource]}
                      </p>
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            </APIProvider>
          </div>
        )}
        {verifiedWithCoords.length === 0 && MAPS_API_KEY && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            No locations currently carry verified GPS coordinates. Click <strong>Edit / Verify</strong> on any branch below and select <strong>Verify via Google Maps</strong> to pin it.
          </p>
        )}
        <p className="text-[11px] text-[#64748B]">
          Maps data compliance: Google Maps Place IDs may be stored permanently; cached latitude/longitude coordinates should be refreshed within 30 days in accordance with Google Maps Platform terms.
        </p>
      </div>

      {/* Location Directory Filters & Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#0F172A]">
            Directory Entries ({filteredLocations.length} of {locations.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search branch, mall, estate…"
                aria-label="Search Nairobi directory"
                className="h-9 pl-8 pr-3 rounded-lg border border-slate-300 bg-white text-xs w-52"
              />
            </div>
            <select
              value={filterZoneId}
              onChange={(e) => setFilterZoneId(e.target.value)}
              aria-label="Filter by zone"
              className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
            >
              <option value="all">All 15 Zones</option>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              aria-label="Filter by category"
              className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
            >
              <option value="all">All Categories</option>
              {CATEGORY_KEYS.map((k) => (
                <option key={k} value={k}>
                  {LOCATION_CATEGORY_META[k].label}
                </option>
              ))}
            </select>
            <select
              value={filterVerified}
              onChange={(e) => setFilterVerified(e.target.value as 'all' | 'verified' | 'pending')}
              aria-label="Filter by verification status"
              className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
            >
              <option value="all">Any verification</option>
              <option value="verified">Verified only</option>
              <option value="pending">Pending only</option>
            </select>
            <select
              value={filterActive}
              onChange={(e) => setFilterActive(e.target.value as 'all' | 'active' | 'inactive')}
              aria-label="Filter by active status"
              className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
            >
              <option value="all">Active &amp; paused</option>
              <option value="active">Active only</option>
              <option value="inactive">Paused only</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-slate-200 text-[#475569]">
              <tr>
                <th className="p-3 font-semibold">Location / Chain</th>
                <th className="p-3 font-semibold">Category</th>
                <th className="p-3 font-semibold">Zone &amp; Neighbourhood</th>
                <th className="p-3 font-semibold">Address / GPS</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredLocations.map((loc) => {
                const meta = LOCATION_CATEGORY_META[loc.category];
                const zoneName = zoneLookup.get(loc.zoneId)?.name || loc.zoneId;
                const hasCoords = typeof loc.lat === 'number' && typeof loc.lng === 'number';
                return (
                  <tr key={loc.id} className={loc.active ? 'bg-white' : 'bg-slate-50/80 opacity-75'}>
                    <td className="p-3">
                      <p className="font-semibold text-[#0F172A]">{loc.name}</p>
                      {loc.chain && <p className="text-[11px] text-[#475569]">{loc.chain}</p>}
                    </td>
                    <td className="p-3">
                      <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${meta.badgeBg} ${meta.badgeText}`}>
                        {meta.shortLabel}
                      </span>
                    </td>
                    <td className="p-3">
                      <p className="text-[#0F172A] font-medium">{zoneName}</p>
                      <p className="text-[11px] text-[#475569]">{loc.neighbourhood || '—'}</p>
                    </td>
                    <td className="p-3 max-w-[230px]">
                      <p className="text-[#334155] truncate">{loc.address || 'Address pending verification'}</p>
                      <p className="text-[11px] font-mono text-[#64748B]">
                        {hasCoords ? formatCoordPair({ lat: loc.lat!, lng: loc.lng! }) : 'No GPS pinned'}
                      </p>
                    </td>
                    <td className="p-3">
                      <div className="space-y-1">
                        {loc.verified ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#065F46]">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {COORD_SOURCE_LABELS[loc.coordSource]}
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#92400E]">Pending verification</span>
                        )}
                        <p className="text-[11px] text-[#64748B]">{loc.active ? 'Active' : 'Paused'}</p>
                      </div>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(loc)}
                          className="inline-flex items-center gap-1 text-[#14452F] font-semibold hover:underline cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" /> Verify / Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(loc)}
                          className="text-[#475569] hover:text-[#0F172A] cursor-pointer"
                        >
                          {loc.active ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLocation(loc)}
                          className="text-rose-700 hover:underline cursor-pointer inline-flex items-center"
                          aria-label={`Delete ${loc.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredLocations.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-[#64748B]">
                    No directory entries match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Analytics: Sales by Zone & Orders by Neighbourhood */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <h3 className="font-display text-base font-bold text-[#0F172A]">Sales by Delivery Zone (KES)</h3>
          {effectiveAnalytics.byZone.length === 0 ? (
            <p className="text-xs text-[#64748B]">No completed or active orders recorded yet.</p>
          ) : (
            <>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={effectiveAnalytics.byZone.slice(0, 8)} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis type="category" dataKey="zoneName" width={145} tick={{ fontSize: 11, fill: '#0F172A' }} />
                    <Tooltip formatter={(val: unknown) => formatKES(Number(val))} />
                    <Bar dataKey="revenue" fill="#059669" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="bg-[#F8FAFC] border-b border-slate-200 text-[#475569]">
                    <tr>
                      <th className="p-2.5 font-semibold">Zone</th>
                      <th className="p-2.5 font-semibold text-right">Orders</th>
                      <th className="p-2.5 font-semibold text-right">Revenue</th>
                      <th className="p-2.5 font-semibold text-right">Delivery Fees</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {effectiveAnalytics.byZone.map((row) => (
                      <tr key={row.zoneId}>
                        <td className="p-2.5 font-medium text-[#0F172A]">{row.zoneName}</td>
                        <td className="p-2.5 text-right">{row.orderCount}</td>
                        <td className="p-2.5 text-right font-semibold text-[#065F46]">{formatKES(row.revenue)}</td>
                        <td className="p-2.5 text-right text-[#475569]">{formatKES(row.deliveryFees)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <h3 className="font-display text-base font-bold text-[#0F172A]">Orders by Neighbourhood</h3>
          {effectiveAnalytics.byNeighbourhood.length === 0 ? (
            <p className="text-xs text-[#64748B]">Orders will appear here grouped by neighbourhood.</p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-[#F8FAFC] border-b border-slate-200 text-[#475569] sticky top-0">
                  <tr>
                    <th className="p-2.5 font-semibold">Neighbourhood</th>
                    <th className="p-2.5 font-semibold text-right">Orders</th>
                    <th className="p-2.5 font-semibold text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {effectiveAnalytics.byNeighbourhood.map((row) => (
                    <tr key={`${row.neighbourhood}-${row.zoneName}`}>
                      <td className="p-2.5">
                        <p className="font-medium text-[#0F172A]">{row.neighbourhood}</p>
                        <p className="text-[11px] text-[#64748B]">{row.zoneName}</p>
                      </td>
                      <td className="p-2.5 text-right font-semibold">{row.orderCount}</td>
                      <td className="p-2.5 text-right text-[#065F46] font-semibold">{formatKES(row.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Zone Fee & Coverage Management */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-[#0F172A]">
            Delivery Zones &amp; Dynamic Fee Configuration ({zones.length})
          </h3>
          <p className="text-xs text-[#475569]">
            Checkout calculates delivery as: Base Fee + (distance above Included km × Extra km Fee), waived when free-delivery threshold or promo applies.
          </p>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#F8FAFC] border-b border-slate-200 text-[#475569]">
              <tr>
                <th className="p-3 font-semibold">Zone</th>
                <th className="p-3 font-semibold">Base Fee</th>
                <th className="p-3 font-semibold">Incl. km</th>
                <th className="p-3 font-semibold">Extra / km</th>
                <th className="p-3 font-semibold">Free Over</th>
                <th className="p-3 font-semibold">ETA Window</th>
                <th className="p-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {zones.map((z) => {
                const draft = zoneDrafts[z.id] ?? {
                  fee: String(z.fee),
                  baseDistanceKm: String(z.baseDistanceKm ?? 5),
                  perKmFee: String(z.perKmFee ?? 25),
                  freeDeliveryThreshold: String(z.freeDeliveryThreshold),
                  etaWindow: z.etaWindow,
                };
                const setDraft = (patch: Partial<ZoneDraft>) =>
                  setZoneDrafts((prev) => ({
                    ...prev,
                    [z.id]: { ...draft, ...patch },
                  }));
                return (
                  <tr key={z.id} className={z.active ? 'bg-white' : 'bg-slate-50/80 opacity-80'}>
                    <td className="p-2.5">
                      <p className="font-semibold text-[#0F172A]">{z.name}</p>
                      <p className="text-[11px] text-[#64748B]">{z.active ? 'Active' : 'Paused'}</p>
                    </td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        value={draft.fee}
                        onChange={(e) => setDraft({ fee: e.target.value })}
                        aria-label={`Base fee for ${z.name}`}
                        className="w-20 h-8 px-2 rounded border border-slate-300 bg-white text-xs"
                      />
                    </td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        value={draft.baseDistanceKm}
                        onChange={(e) => setDraft({ baseDistanceKm: e.target.value })}
                        aria-label={`Included km for ${z.name}`}
                        className="w-16 h-8 px-2 rounded border border-slate-300 bg-white text-xs"
                      />
                    </td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        value={draft.perKmFee}
                        onChange={(e) => setDraft({ perKmFee: e.target.value })}
                        aria-label={`Per km fee for ${z.name}`}
                        className="w-16 h-8 px-2 rounded border border-slate-300 bg-white text-xs"
                      />
                    </td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        value={draft.freeDeliveryThreshold}
                        onChange={(e) => setDraft({ freeDeliveryThreshold: e.target.value })}
                        aria-label={`Free delivery threshold for ${z.name}`}
                        className="w-24 h-8 px-2 rounded border border-slate-300 bg-white text-xs"
                      />
                    </td>
                    <td className="p-2.5">
                      <input
                        value={draft.etaWindow}
                        onChange={(e) => setDraft({ etaWindow: e.target.value })}
                        aria-label={`ETA window for ${z.name}`}
                        className="w-28 h-8 px-2 rounded border border-slate-300 bg-white text-xs"
                      />
                    </td>
                    <td className="p-2.5 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        disabled={savingZoneId === z.id}
                        onClick={() => handleSaveZone(z)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#14452F] text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {savingZoneId === z.id ? 'Saving…' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleZoneActive(z)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-[#334155] text-[11px] font-semibold cursor-pointer"
                      >
                        {z.active ? 'Pause' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
