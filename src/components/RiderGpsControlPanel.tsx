import { useEffect, useRef, useState } from 'react';
import { Bike, LocateFixed, Navigation, Square, Trash2 } from 'lucide-react';
import type { Branch, Order } from '../shared/types';
import { api } from '../lib/api';
import { formatCoordPair, formatGpsUpdatedAgo, isValidCoordinate } from '../utils/geo';
import { LiveDeliveryMap } from './LiveDeliveryMap';

interface RiderGpsControlPanelProps {
  orders: Order[];
  branches: Branch[];
  onUpdated: () => void;
  onNotify: (msg: string) => void;
}

export function RiderGpsControlPanel({
  orders,
  branches,
  onUpdated,
  onNotify,
}: RiderGpsControlPanelProps) {
  const trackableOrders = orders.filter(
    (o) => !['Delivered', 'Cancelled', 'Returned', 'Refunded'].includes(o.orderStatus)
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    trackableOrders.find((o) => o.riderId)?.id || trackableOrders[0]?.id || ''
  );
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [speedInput, setSpeedInput] = useState('24');
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const selectedOrder =
    orders.find((o) => o.id === selectedOrderId) ||
    trackableOrders.find((o) => o.riderId) ||
    trackableOrders[0] ||
    null;

  useEffect(() => {
    if (!selectedOrder) return;
    if (selectedOrder.liveLocation) {
      setLatInput(selectedOrder.liveLocation.lat.toFixed(5));
      setLngInput(selectedOrder.liveLocation.lng.toFixed(5));
      setSpeedInput(
        selectedOrder.liveLocation.speedKmh != null
          ? String(Math.round(selectedOrder.liveLocation.speedKmh))
          : '24'
      );
    }
  }, [selectedOrder?.id, selectedOrder?.liveLocation?.updatedAt]);

  const stopLiveSharing = () => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSharing(false);
  };

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const handleStartLiveSharing = () => {
    if (!selectedOrder) return;
    if (!('geolocation' in navigator)) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }
    setGpsError(null);
    setSharing(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        try {
          const speedKmh = pos.coords.speed != null && pos.coords.speed >= 0 ? pos.coords.speed * 3.6 : null;
          await api.updateOrderLocation(selectedOrder.id, {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            heading: pos.coords.heading ?? null,
            speedKmh,
            accuracyMeters: pos.coords.accuracy ?? null,
            source: 'device_gps',
          });
          setLatInput(pos.coords.latitude.toFixed(5));
          setLngInput(pos.coords.longitude.toFixed(5));
          onUpdated();
        } catch (err) {
          setGpsError(err instanceof Error ? err.message : 'Could not publish GPS position.');
        }
      },
      (err) => {
        setGpsError(err.message || 'Location permission was declined or unavailable.');
        stopLiveSharing();
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
    onNotify(`Live GPS sharing started for ${selectedOrder.orderNumber}.`);
  };

  const handleManualPing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    const lat = Number(latInput);
    const lng = Number(lngInput);
    const speedKmh = speedInput.trim() ? Number(speedInput) : null;
    if (!isValidCoordinate(lat, lng)) {
      setGpsError('Enter valid GPS latitude (-90 to 90) and longitude (-180 to 180).');
      return;
    }
    setSaving(true);
    setGpsError(null);
    try {
      await api.updateOrderLocation(selectedOrder.id, {
        lat,
        lng,
        speedKmh: speedKmh !== null && Number.isFinite(speedKmh) ? speedKmh : null,
        source: 'rider_update',
      });
      onNotify(`Updated GPS pin for ${selectedOrder.orderNumber}.`);
      onUpdated();
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Failed to update rider GPS.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearPin = async () => {
    if (!selectedOrder) return;
    stopLiveSharing();
    try {
      await api.clearOrderLocation(selectedOrder.id);
      setLatInput('');
      setLngInput('');
      onNotify(`Cleared live GPS pin for ${selectedOrder.orderNumber}.`);
      onUpdated();
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Could not clear GPS pin.');
    }
  };

  if (!selectedOrder) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-[#475569]">
        No active Nairobi delivery orders available for live GPS tracking right now.
      </div>
    );
  }

  const branch = branches.find((b) => b.id === selectedOrder.branchId);
  const fallbackHubAddress = branch?.address ? `${branch.address}, Nairobi, Kenya` : undefined;

  return (
    <div className="grid lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="h-1 bg-gradient-to-r from-[#1D4ED8] to-[#059669]" />
        <div className="p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#0F172A] flex items-center gap-2">
              <Bike className="w-4 h-4 text-[#1D4ED8]" /> Rider GPS Broadcast &amp; Pin
            </h3>
            <p className="text-xs text-[#475569] mt-0.5">
              Share device GPS with explicit consent or post a live rider coordinate update to the customer tracking map.
            </p>
          </div>

          <div>
            <label htmlFor="gps-order-select" className="block text-[11px] font-semibold text-[#334155] mb-1">
              Active Nairobi order
            </label>
            <select
              id="gps-order-select"
              value={selectedOrder.id}
              onChange={(e) => {
                stopLiveSharing();
                setSelectedOrderId(e.target.value);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium"
            >
              {trackableOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderNumber} — {o.customerName} ({o.zoneName})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            {!sharing ? (
              <button
                type="button"
                onClick={handleStartLiveSharing}
                className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg bg-[#1D4ED8] text-white text-xs font-bold hover:bg-[#1E40AF] cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" /> Share My Live GPS
              </button>
            ) : (
              <button
                type="button"
                onClick={stopLiveSharing}
                className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg bg-[#BE123C] text-white text-xs font-bold hover:bg-[#9F1239] cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" /> Stop GPS Sharing
              </button>
            )}
            {selectedOrder.liveLocation && (
              <button
                type="button"
                onClick={handleClearPin}
                aria-label="Clear live GPS pin"
                className="inline-flex items-center justify-center gap-1 h-10 px-3 rounded-lg border border-slate-300 text-xs font-semibold text-[#475569] hover:text-[#BE123C] hover:border-[#BE123C] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            )}
          </div>

          <form onSubmit={handleManualPing} className="pt-3 border-t border-slate-200 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#475569]">
              Post Rider GPS Coordinates
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="gps-lat" className="block text-[11px] text-[#475569] mb-1">Latitude</label>
                <input
                  id="gps-lat"
                  required
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  placeholder="-1.29210"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
              <div>
                <label htmlFor="gps-lng" className="block text-[11px] text-[#475569] mb-1">Longitude</label>
                <input
                  id="gps-lng"
                  required
                  value={lngInput}
                  onChange={(e) => setLngInput(e.target.value)}
                  placeholder="36.82190"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label htmlFor="gps-speed" className="block text-[11px] text-[#475569] mb-1">Speed (km/h, optional)</label>
              <input
                id="gps-speed"
                type="number"
                min="0"
                max="150"
                value={speedInput}
                onChange={(e) => setSpeedInput(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs tabular-nums"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full h-10 rounded-lg bg-[#059669] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" /> {saving ? 'Updating GPS…' : 'Update Rider GPS Pin'}
            </button>
          </form>

          {selectedOrder.liveLocation && (
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3 text-[11px] text-[#065F46] space-y-0.5">
              <p className="font-bold">Live pin stored on server</p>
              <p className="font-mono">{formatCoordPair({ lat: selectedOrder.liveLocation.lat, lng: selectedOrder.liveLocation.lng })}</p>
              <p>Updated {formatGpsUpdatedAgo(selectedOrder.liveLocation.updatedAt)}</p>
            </div>
          )}

          {gpsError && <p className="text-xs font-medium text-[#BE123C]">{gpsError}</p>}
          <p className="text-[10px] text-[#64748B] leading-relaxed">
            Location tracking requires explicit browser consent and can be stopped at any time.
          </p>
        </div>
      </div>

      <div className="lg:col-span-7">
        <LiveDeliveryMap
          order={{
            ...selectedOrder,
            branchName: selectedOrder.branchName || branch?.name,
            branchAddress: selectedOrder.branchAddress || fallbackHubAddress,
          }}
          fallbackHubAddress={fallbackHubAddress}
          heightClass="h-[410px]"
        />
      </div>
    </div>
  );
}
