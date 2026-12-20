import { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMapsLibrary,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { LocateFixed, MapPin, Search } from 'lucide-react';
import type { GpsCoordinate } from '../shared/types';
import { NAIROBI_CENTER, formatCoordPair, isMapsQuotaError, isValidCoordinate } from '../utils/geo';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

export interface PlaceLookupResult {
  name: string;
  formattedAddress: string;
  placeId: string | null;
  lat: number;
  lng: number;
}

interface RouteDistanceProbeProps {
  hubAddress?: string;
  destCoord: GpsCoordinate | null;
  onDistanceKm?: (km: number | null) => void;
}

function RouteDistanceProbe({ hubAddress, destCoord, onDistanceKm }: RouteDistanceProbeProps) {
  const routesLib = useMapsLibrary('routes');
  const lastKeyRef = useRef<string>('');
  const onDistRef = useRef(onDistanceKm);

  useEffect(() => {
    onDistRef.current = onDistanceKm;
  });

  useEffect(() => {
    if (!hubAddress || !destCoord || !routesLib || !onDistRef.current) return;
    const key = `${hubAddress}->${destCoord.lat.toFixed(4)},${destCoord.lng.toFixed(4)}`;
    if (lastKeyRef.current === key) return;
    lastKeyRef.current = key;

    let cancelled = false;
    routesLib.Route.computeRoutes({
      origin: `${hubAddress}, Nairobi, Kenya`,
      destination: destCoord,
      travelMode: 'DRIVING',
      fields: ['distanceMeters'],
    })
      .then(({ routes }) => {
        if (cancelled) return;
        const meters = routes?.[0]?.distanceMeters;
        if (typeof meters === 'number' && Number.isFinite(meters)) {
          onDistRef.current?.(Math.round((meters / 1000) * 10) / 10);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (isMapsQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, hubAddress, destCoord]);

  return null;
}

interface PlacesSearchBarProps {
  initialQuery?: string;
  onSelectPlace: (place: PlaceLookupResult) => void;
  placeholder?: string;
}

function PlacesSearchBar({ initialQuery = '', onSelectPlace, placeholder }: PlacesSearchBarProps) {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<PlaceLookupResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const runSearch = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    if (!placesLib) {
      setErr('Google Maps Places library is still loading. Try again in a moment.');
      return;
    }
    setSearching(true);
    setErr(null);
    try {
      const { places } = await placesLib.Place.searchByText({
        textQuery: `${trimmed}, Nairobi, Kenya`,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        region: 'KE',
        language: 'en',
        maxResultCount: 5,
      });
      const mapped: PlaceLookupResult[] = (places ?? [])
        .map((p) => {
          const loc = p.location;
          const lat = typeof loc?.lat === 'function' ? loc.lat() : (loc as unknown as { lat?: number })?.lat;
          const lng = typeof loc?.lng === 'function' ? loc.lng() : (loc as unknown as { lng?: number })?.lng;
          if (typeof lat !== 'number' || typeof lng !== 'number' || !isValidCoordinate(lat, lng)) {
            return null;
          }
          return {
            name: String(p.displayName || trimmed),
            formattedAddress: String(p.formattedAddress || ''),
            placeId: p.id || null,
            lat,
            lng,
          };
        })
        .filter((x): x is PlaceLookupResult => Boolean(x));
      setResults(mapped);
      if (mapped.length === 0) setErr('No matching Nairobi locations found. Try refining your search.');
    } catch (e) {
      if (isMapsQuotaError(e)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setErr(e instanceof Error ? e.message : 'Unable to search Google Maps right now.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                runSearch();
              }
            }}
            placeholder={placeholder || 'Search landmark, mall, estate, or road in Nairobi…'}
            className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F172A]"
          />
        </div>
        <button
          type="button"
          disabled={searching}
          onClick={runSearch}
          className="h-9 px-3 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer shrink-0"
        >
          {searching ? 'Searching…' : 'Find on Map'}
        </button>
      </div>
      {err && <p className="text-[11px] text-amber-800">{err}</p>}
      {results.length > 0 && (
        <ul className="border border-slate-200 rounded-lg bg-white divide-y divide-slate-100 max-h-40 overflow-y-auto shadow-xs">
          {results.map((r, i) => (
            <li key={`${r.placeId || r.name}-${i}`}>
              <button
                type="button"
                onClick={() => {
                  onSelectPlace(r);
                  setResults([]);
                  setQuery(r.name);
                }}
                className="w-full text-left px-3 py-2 hover:bg-[#EFF6FF] transition-colors cursor-pointer"
              >
                <p className="text-xs font-semibold text-[#0F172A]">{r.name}</p>
                <p className="text-[11px] text-[#475569] truncate">
                  {r.formattedAddress || formatCoordPair({ lat: r.lat, lng: r.lng })}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface LocationPinPickerProps {
  value: GpsCoordinate | null;
  onChange: (coords: GpsCoordinate, place?: PlaceLookupResult) => void;
  hubAddress?: string;
  onDistanceKm?: (km: number | null) => void;
  heightClass?: string;
  searchPlaceholder?: string;
  initialSearchQuery?: string;
  showSearch?: boolean;
}

export function LocationPinPicker({
  value,
  onChange,
  hubAddress,
  onDistanceKm,
  heightClass = 'h-[260px]',
  searchPlaceholder,
  initialSearchQuery,
  showSearch = true,
}: LocationPinPickerProps) {
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const handleUseDeviceGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setGpsError('Location permission declined. Tap directly on the map or search above to pin.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const handleMapClick = (ev: MapMouseEvent) => {
    const latLng = ev.detail.latLng;
    if (!latLng) return;
    if (isValidCoordinate(latLng.lat, latLng.lng)) {
      onChange({ lat: latLng.lat, lng: latLng.lng });
      setGpsError(null);
    }
  };

  if (!MAPS_API_KEY) {
    return (
      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs space-y-2">
        <p className="font-semibold text-[#0F172A] flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-[#1D4ED8]" /> Interactive Google Map requires API key configuration
        </p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#475569]">
            {value ? `Pinned: ${formatCoordPair(value)}` : 'Use your device GPS to attach exact coordinates.'}
          </span>
          <button
            type="button"
            disabled={locating}
            onClick={handleUseDeviceGps}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#14452F] text-[#14452F] font-semibold cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5" /> {locating ? 'Locating…' : 'Use Device GPS'}
          </button>
        </div>
        {gpsError && <p className="text-amber-800">{gpsError}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
      <APIProvider apiKey={MAPS_API_KEY} language="en" region="KE">
        {showSearch && (
          <PlacesSearchBar
            initialQuery={initialSearchQuery}
            placeholder={searchPlaceholder}
            onSelectPlace={(place) => {
              onChange({ lat: place.lat, lng: place.lng }, place);
              setGpsError(null);
            }}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-[#334155]">
            {value ? (
              <span className="font-mono font-semibold text-[#047857]">
                Pinned: {formatCoordPair(value)}
              </span>
            ) : (
              'Tap anywhere on the Nairobi map or use your device GPS to pin.'
            )}
          </span>
          <button
            type="button"
            disabled={locating}
            onClick={handleUseDeviceGps}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#059669] text-[#047857] font-semibold hover:bg-[#ECFDF5] disabled:opacity-50 cursor-pointer"
          >
            <LocateFixed className="w-3 h-3" /> {locating ? 'Locating…' : 'Use My GPS'}
          </button>
        </div>

        {gpsError && <p className="text-[11px] text-amber-800">{gpsError}</p>}

        <div className={`w-full rounded-lg overflow-hidden border border-slate-200 ${heightClass}`} data-testid="pin-picker-map">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={value ?? NAIROBI_CENTER}
            defaultZoom={value ? 15 : 12}
            center={value ?? undefined}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onClick={handleMapClick}
            style={{ width: '100%', height: '100%' }}
          >
            {value && (
              <AdvancedMarker
                position={value}
                draggable
                title="Drag to adjust exact gate location"
                onDragEnd={(ev) => {
                  const pos = ev.latLng;
                  if (pos && isValidCoordinate(pos.lat(), pos.lng())) {
                    onChange({ lat: pos.lat(), lng: pos.lng() });
                  }
                }}
              >
                <Pin background="#E11D48" borderColor="#9F1239" glyphColor="#FFFFFF" scale={1.15} />
              </AdvancedMarker>
            )}
            <RouteDistanceProbe
              hubAddress={hubAddress}
              destCoord={value}
              onDistanceKm={onDistanceKm}
            />
          </GoogleMap>
        </div>
      </APIProvider>
    </div>
  );
}
