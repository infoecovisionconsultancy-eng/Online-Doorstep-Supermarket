import { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Bike, Clock, Crosshair, MapPin, Navigation, Route, Store } from 'lucide-react';
import type { GpsCoordinate, Order } from '../shared/types';
import {
  NAIROBI_CENTER,
  calculateHaversineKm,
  estimateEtaMinutes,
  formatCoordPair,
  formatGpsUpdatedAgo,
  isMapsQuotaError,
  isValidCoordinate,
} from '../utils/geo';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

interface RouteMetrics {
  distanceMeters: number;
  durationMillis: number;
  startCoord: GpsCoordinate | null;
  endCoord: GpsCoordinate | null;
}

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

function extractLatLng(value: unknown): GpsCoordinate | null {
  if (!value || typeof value !== 'object') return null;
  const obj = value as { lat?: number | (() => number); lng?: number | (() => number); location?: unknown };
  if (obj.location) return extractLatLng(obj.location);
  const lat = typeof obj.lat === 'function' ? obj.lat() : obj.lat;
  const lng = typeof obj.lng === 'function' ? obj.lng() : obj.lng;
  if (typeof lat === 'number' && typeof lng === 'number' && isValidCoordinate(lat, lng)) {
    return { lat, lng };
  }
  return null;
}

function serializeEndpoint(value: string | GpsCoordinate): string {
  if (typeof value === 'string') return value.trim();
  return `${value.lat.toFixed(6)},${value.lng.toFixed(6)}`;
}

interface DeliveryRouteLayerProps {
  origin: string | GpsCoordinate;
  destination: string | GpsCoordinate;
  onMetrics: (metrics: RouteMetrics | null, status: 'loading' | 'ready' | 'error', errorMsg?: string) => void;
}

function DeliveryRouteLayer({ origin, destination, onMetrics }: DeliveryRouteLayerProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);
  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const onMetricsRef = useRef(onMetrics);

  useEffect(() => {
    originRef.current = origin;
    destinationRef.current = destination;
    onMetricsRef.current = onMetrics;
  });

  const originKey = serializeEndpoint(origin);
  const destinationKey = serializeEndpoint(destination);

  useEffect(() => {
    if (!originKey || !destinationKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onMetricsRef.current(null, 'error', 'Missing dispatch hub or drop-off location.');
      return;
    }

    if (!routesLib || !map) return;

    const requestKey = `${originKey}->${destinationKey}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      activePromise = routesLib.Route.computeRoutes({
        origin: originRef.current,
        destination: destinationRef.current,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
      });
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onMetricsRef.current(null, 'loading');

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          onMetricsRef.current(null, 'error', 'No driving route found between hub and drop-off.');
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#059669',
            strokeOpacity: 0.9,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, { top: 44, bottom: 44, left: 44, right: 44 });
        }

        const firstLeg = primaryRoute.legs?.[0] as { startLocation?: unknown; endLocation?: unknown } | undefined;
        const routePath = primaryRoute.path as unknown[] | undefined;
        const startCoord = extractLatLng(firstLeg?.startLocation) ?? (routePath?.[0] ? extractLatLng(routePath[0]) : null);
        const endCoord =
          extractLatLng(firstLeg?.endLocation) ??
          (routePath && routePath.length > 0 ? extractLatLng(routePath[routePath.length - 1]) : null);

        onMetricsRef.current(
          {
            distanceMeters: primaryRoute.distanceMeters ?? 0,
            durationMillis: primaryRoute.durationMillis ?? 0,
            startCoord,
            endCoord,
          },
          'ready'
        );
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        if (isMapsQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Error computing delivery route:', err);
        onMetricsRef.current(
          null,
          'error',
          err instanceof Error ? err.message : 'Unable to calculate delivery route.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destinationKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

interface LiveDeliveryMarkersProps {
  order: Order;
  hubCoord: GpsCoordinate | null;
  dropOffCoord: GpsCoordinate | null;
}

function LiveDeliveryMarkers({ order, hubCoord, dropOffCoord }: LiveDeliveryMarkersProps) {
  const map = useMap();
  const [openPin, setOpenPin] = useState<'hub' | 'drop' | 'rider' | null>(null);
  const [hubRef, hubMarker] = useAdvancedMarkerRef();
  const [dropRef, dropMarker] = useAdvancedMarkerRef();
  const [riderRef, riderMarker] = useAdvancedMarkerRef();

  const live = order.liveLocation && isValidCoordinate(order.liveLocation.lat, order.liveLocation.lng)
    ? order.liveLocation
    : null;

  useEffect(() => {
    if (map && live && !hubCoord && !dropOffCoord) {
      map.panTo({ lat: live.lat, lng: live.lng });
      map.setZoom(14);
    }
  }, [map, live, hubCoord, dropOffCoord]);

  return (
    <>
      {hubCoord && (
        <>
          <AdvancedMarker
            ref={hubRef}
            position={hubCoord}
            title={order.branchName || 'Dispatch Hub'}
            onClick={() => setOpenPin('hub')}
          >
            <Pin background="#047857" borderColor="#064E3B" glyphColor="#FFFFFF" scale={1.1} />
          </AdvancedMarker>
          {openPin === 'hub' && hubMarker && (
            <InfoWindow anchor={hubMarker} onCloseClick={() => setOpenPin(null)} maxWidth={220}>
              <div className="text-xs text-[#0F172A] space-y-0.5">
                <p className="font-bold text-[#047857]">{order.branchName || 'Nairobi Dispatch Hub'}</p>
                <p>{order.branchAddress || 'Nairobi, Kenya'}</p>
              </div>
            </InfoWindow>
          )}
        </>
      )}

      {dropOffCoord && (
        <>
          <AdvancedMarker
            ref={dropRef}
            position={dropOffCoord}
            title={`Drop-off: ${order.deliveryAddress}`}
            onClick={() => setOpenPin('drop')}
          >
            <Pin background="#E11D48" borderColor="#9F1239" glyphColor="#FFFFFF" scale={1.1} />
          </AdvancedMarker>
          {openPin === 'drop' && dropMarker && (
            <InfoWindow anchor={dropMarker} onCloseClick={() => setOpenPin(null)} maxWidth={240}>
              <div className="text-xs text-[#0F172A] space-y-0.5">
                <p className="font-bold text-[#BE123C]">Customer Drop-off</p>
                <p>{order.deliveryAddress}</p>
                <p className="text-[#475569]">{order.zoneName}</p>
              </div>
            </InfoWindow>
          )}
        </>
      )}

      {live && (
        <>
          <AdvancedMarker
            ref={riderRef}
            position={{ lat: live.lat, lng: live.lng }}
            title={`Rider GPS: ${order.riderName || 'Delivery Rider'}`}
            zIndex={20}
            onClick={() => setOpenPin('rider')}
          >
            <div className="relative flex items-center justify-center">
              <span className="absolute w-10 h-10 rounded-full bg-[#2563EB]/30 animate-ping" />
              <div className="relative w-9 h-9 rounded-full bg-[#1D4ED8] border-2 border-white shadow-lg flex items-center justify-center text-white">
                <Bike className="w-4 h-4" />
              </div>
            </div>
          </AdvancedMarker>
          {openPin === 'rider' && riderMarker && (
            <InfoWindow anchor={riderMarker} onCloseClick={() => setOpenPin(null)} maxWidth={240}>
              <div className="text-xs text-[#0F172A] space-y-1">
                <p className="font-bold text-[#1D4ED8]">
                  {order.riderName || 'Delivery Rider'} · Live GPS
                </p>
                <p className="font-mono text-[11px]">{formatCoordPair({ lat: live.lat, lng: live.lng })}</p>
                {live.speedKmh != null && <p>Speed: {Math.round(live.speedKmh)} km/h</p>}
                {live.accuracyMeters != null && <p>Accuracy: ±{Math.round(live.accuracyMeters)}m</p>}
                <p className="text-[#64748B]">Updated {formatGpsUpdatedAgo(live.updatedAt)}</p>
              </div>
            </InfoWindow>
          )}
        </>
      )}
    </>
  );
}

interface LiveDeliveryMapProps {
  order: Order;
  fallbackHubAddress?: string;
  heightClass?: string;
  compact?: boolean;
}

export function LiveDeliveryMap({
  order,
  fallbackHubAddress,
  heightClass = 'h-[360px]',
  compact = false,
}: LiveDeliveryMapProps) {
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const [routeStatus, setRouteStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [routeError, setRouteError] = useState<string | null>(null);

  const hubAddress =
    order.branchAddress || fallbackHubAddress || 'Argwings Kodhek Rd, Kilimani, Nairobi, Kenya';
  const customerDest: string | GpsCoordinate =
    order.deliveryCoords && isValidCoordinate(order.deliveryCoords.lat, order.deliveryCoords.lng)
      ? order.deliveryCoords
      : `${order.deliveryAddress}, ${order.zoneName}, Nairobi, Kenya`;

  const live = order.liveLocation && isValidCoordinate(order.liveLocation.lat, order.liveLocation.lng)
    ? order.liveLocation
    : null;

  const activeOrigin: string | GpsCoordinate = live ? { lat: live.lat, lng: live.lng } : hubAddress;
  const resolvedDropOff = order.deliveryCoords ?? routeMetrics?.endCoord ?? null;
  const resolvedHub = live ? null : routeMetrics?.startCoord ?? null;

  const straightLineKm =
    live && resolvedDropOff
      ? calculateHaversineKm({ lat: live.lat, lng: live.lng }, resolvedDropOff)
      : null;

  const displayDistanceKm = routeMetrics
    ? routeMetrics.distanceMeters / 1000
    : straightLineKm;

  const displayEtaMin = routeMetrics
    ? Math.max(1, Math.round(routeMetrics.durationMillis / 60000))
    : straightLineKm !== null
      ? estimateEtaMinutes(straightLineKm, live?.speedKmh)
      : null;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
      <div className="h-1 bg-gradient-to-r from-[#059669] via-[#2563EB] to-[#0D9488]" />
      {/* Summary Header */}
      <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] flex items-center justify-center shrink-0">
            <Navigation className="w-4 h-4 text-[#1D4ED8]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#0F172A] flex items-center gap-2">
              <span>Live GPS Delivery Tracking</span>
              {live && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#059669] animate-pulse" />
                  GPS ACTIVE
                </span>
              )}
            </p>
            <p className="text-[11px] text-[#475569] truncate">
              {live
                ? `Rider pin updated ${formatGpsUpdatedAgo(live.updatedAt)} · ${formatCoordPair({ lat: live.lat, lng: live.lng })}`
                : `${order.branchName || 'Nairobi Hub'} → ${order.deliveryAddress}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs tabular-nums">
          {displayDistanceKm !== null && (
            <div className="px-3 py-1.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0]">
              <span className="text-[10px] font-semibold text-[#047857] block">Distance</span>
              <span className="font-bold text-[#065F46] flex items-center gap-1">
                <Route className="w-3 h-3" /> {displayDistanceKm.toFixed(1)} km
              </span>
            </div>
          )}
          {displayEtaMin !== null && (
            <div className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE]">
              <span className="text-[10px] font-semibold text-[#1D4ED8] block">Est. ETA</span>
              <span className="font-bold text-[#1E3A8A] flex items-center gap-1">
                <Clock className="w-3 h-3" /> {displayEtaMin} min
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Map Viewport */}
      {MAPS_API_KEY ? (
        <div className={`w-full relative ${heightClass}`} data-testid="gps-map-container">
          <APIProvider apiKey={MAPS_API_KEY} language="en" region="KE">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={live ? { lat: live.lat, lng: live.lng } : NAIROBI_CENTER}
              defaultZoom={12}
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <DeliveryRouteLayer
                origin={activeOrigin}
                destination={customerDest}
                onMetrics={(metrics, status, msg) => {
                  setRouteMetrics(metrics);
                  setRouteStatus(status);
                  setRouteError(msg ?? null);
                }}
              />
              <LiveDeliveryMarkers
                order={order}
                hubCoord={resolvedHub}
                dropOffCoord={resolvedDropOff}
              />
            </GoogleMap>
          </APIProvider>

          {routeStatus === 'loading' && (
            <div className="absolute top-3 left-3 bg-white/95 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium text-[#1D4ED8] shadow-sm">
              Calculating live Nairobi route…
            </div>
          )}
          {routeStatus === 'error' && routeError && (
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto bg-amber-50/95 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900 shadow-sm">
              Unable to load road route right now. {routeError}
            </div>
          )}
        </div>
      ) : (
        <div className={`${heightClass} bg-[#F1F5F9] flex flex-col items-center justify-center p-6 text-center space-y-2`}>
          <MapPin className="w-8 h-8 text-[#1D4ED8]" />
          <p className="text-sm font-bold text-[#0F172A]">Google Maps API key not configured</p>
          <p className="text-xs text-[#475569] max-w-md">
            Enable Google Maps in settings to view the live Nairobi route map.
          </p>
          {live && (
            <p className="font-mono text-xs bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-[#047857]">
              Current Rider GPS: {formatCoordPair({ lat: live.lat, lng: live.lng })}
            </p>
          )}
        </div>
      )}

      {/* Legend Footer */}
      {!compact && (
        <div className="px-4 py-2.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5 text-[#047857]" /> Hub: {order.branchName || 'Nairobi Hub'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Bike className="w-3.5 h-3.5 text-[#1D4ED8]" /> Rider: {order.riderName || 'Awaiting assignment'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-[#BE123C]" /> Drop-off: {order.zoneName}
            </span>
          </div>
          {order.deliveryCoords && (
            <span className="font-mono text-[#047857]">
              Pinned: {formatCoordPair(order.deliveryCoords)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
