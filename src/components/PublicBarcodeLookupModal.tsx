import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Flashlight,
  ImageUp,
  Loader2,
  ScanBarcode,
  ShoppingCart,
  SwitchCamera,
  X,
} from 'lucide-react';
import type { PublicProduct } from '../shared/types';
import { api } from '../lib/api';
import { formatKES, normalizeBarcode } from '../utils/commerce';
import { calculateDiscountInfo } from '../utils/audiences';
import { getEffectiveMarketTier, MARKET_TIER_MAP } from '../utils/marketTiers';
import { analyzeBarcode, createWedgeBuffer, processWedgeKey, sanitizeScannedBarcode } from '../utils/barcode';
import {
  decodeBarcodeFromFile,
  listVideoCameras,
  playScanBeep,
  setStreamTorch,
  startLiveBarcodeScanner,
  streamSupportsTorch,
  type LiveScannerHandle,
  type VideoCameraInfo,
} from '../lib/barcodeScanner';

interface PublicBarcodeLookupModalProps {
  open: boolean;
  onClose: () => void;
  onAddToCart: (product: PublicProduct) => void;
  onOpenDetail: (product: PublicProduct) => void;
}

export function PublicBarcodeLookupModal({
  open,
  onClose,
  onAddToCart,
  onOpenDetail,
}: PublicBarcodeLookupModalProps) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [matchedProduct, setMatchedProduct] = useState<PublicProduct | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameras, setCameras] = useState<VideoCameraInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [decodingImage, setDecodingImage] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scannerHandleRef = useRef<LiveScannerHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const wedgeRef = useRef(createWedgeBuffer());

  const stopCamera = useCallback(() => {
    if (scannerHandleRef.current) {
      scannerHandleRef.current.stop();
      scannerHandleRef.current = null;
    }
    setCameraActive(false);
    setTorchSupported(false);
    setTorchOn(false);
  }, []);

  const lookupCode = useCallback(async (raw: string) => {
    const cleaned = normalizeBarcode(sanitizeScannedBarcode(raw));
    if (!cleaned) {
      setError('Enter or scan a valid barcode (at least 4 characters).');
      return;
    }
    setCode(cleaned);
    setLoading(true);
    setError(null);
    setMatchedProduct(null);
    try {
      const res = await api.lookupProductByBarcode(cleaned);
      if (res.source === 'store' && res.product) {
        playScanBeep('success');
        setMatchedProduct(res.product as PublicProduct);
      } else if (res.source === 'reference_preset' && res.preset) {
        playScanBeep('warning');
        setError(
          `Found verified reference item "${res.preset.name}" (${formatKES(res.preset.discountedPrice)}), not stocked in this branch yet. Admins can install it from the Admin Dashboard.`
        );
      } else {
        playScanBeep('error');
        setError('This barcode was not found in our catalogue yet.');
      }
    } catch (err) {
      playScanBeep('error');
      setError(err instanceof Error ? err.message : 'Barcode not found in catalogue.');
    } finally {
      setLoading(false);
    }
  }, []);

  const startScanner = useCallback(
    async (deviceOverride?: string) => {
      stopCamera();
      setError(null);
      try {
        if (!videoRef.current) return;
        const handle = await startLiveBarcodeScanner({
          videoEl: videoRef.current,
          deviceId: deviceOverride ?? (selectedDeviceId || undefined),
          onDetected: (hit) => {
            stopCamera();
            void lookupCode(hit.code);
          },
        });
        scannerHandleRef.current = handle;
        setCameraActive(true);
        setTorchSupported(streamSupportsTorch(handle.stream));
        void listVideoCameras().then(setCameras);
      } catch {
        setError('Camera unavailable or permission denied. Upload a barcode photo or enter the digits below.');
      }
    },
    [stopCamera, selectedDeviceId, lookupCode]
  );

  useEffect(() => {
    if (!open) {
      stopCamera();
      setCode('');
      setMatchedProduct(null);
      setError(null);
    } else {
      void listVideoCameras().then((cams) => {
        setCameras(cams);
        if (cams.length > 0 && !selectedDeviceId) {
          const rear = cams.find((c) => /back|rear|environment/i.test(c.label));
          setSelectedDeviceId(rear?.deviceId ?? cams[0].deviceId);
        }
      });
    }
    return () => stopCamera();
  }, [open, stopCamera, selectedDeviceId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const res = processWedgeKey(wedgeRef.current, e.key, performance.now());
      wedgeRef.current = res.state;
      if (res.scannedCode) {
        e.preventDefault();
        stopCamera();
        void lookupCode(res.scannedCode);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, stopCamera, lookupCode]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDecodingImage(true);
    setError(null);
    try {
      const hit = await decodeBarcodeFromFile(file);
      if (hit) {
        await lookupCode(hit.code);
      } else {
        setError('No clear barcode found in that photo. Try a sharper image or type the digits.');
      }
    } catch {
      setError('Could not read the uploaded image.');
    } finally {
      setDecodingImage(false);
    }
  };

  if (!open) return null;

  const analysis = analyzeBarcode(code);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scan Commodity Barcode for Real Prices"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#E0E7E2] rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="bg-[#14452F] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ScanBarcode className="w-5 h-5 text-[#34D399]" />
            <div>
              <h2 className="font-display text-base font-bold">Instant Barcode Price Check</h2>
              <p className="text-[11px] text-white/80">
                Scan any item to check its name, description &amp; real discounted price
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close barcode price check"
            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 inline-flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl overflow-hidden border border-[#E0E7E2] bg-[#0B2218]">
            <div className="aspect-[16/9] relative flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              />
              {cameraActive && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative w-3/4 h-28">
                    <span className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-[#34D399] rounded-tl-md" />
                    <span className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-[#34D399] rounded-tr-md" />
                    <span className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-[#34D399] rounded-bl-md" />
                    <span className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-[#34D399] rounded-br-md" />
                    <span className="barcode-laser-line absolute inset-x-2 h-0.5 bg-[#34D399] shadow-[0_0_12px_#34D399]" />
                  </div>
                </div>
              )}
              {!cameraActive && (
                <div className="text-center p-5 text-white/90 space-y-1.5">
                  <ScanBarcode className="w-9 h-9 mx-auto text-[#34D399]" />
                  <p className="text-xs font-medium">Supports EAN-13, EAN-8, UPC, Code 128 &amp; QR</p>
                </div>
              )}
            </div>
            <div className="bg-white p-2.5 flex flex-wrap items-center gap-2 border-t border-[#E0E7E2]">
              {cameraActive ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-3 py-1.5 rounded-lg border border-[#E0E7E2] text-xs font-semibold text-[#17201B] cursor-pointer"
                >
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startScanner()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#047857] text-white text-xs font-semibold cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" /> Start Camera
                </button>
              )}
              <button
                type="button"
                disabled={decodingImage}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#047857] text-[#047857] bg-[#ECFDF5] text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {decodingImage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageUp className="w-3.5 h-3.5" />}
                <span>Upload Barcode</span>
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              {cameraActive && torchSupported && (
                <button
                  type="button"
                  onClick={async () => {
                    const next = !torchOn;
                    if (await setStreamTorch(scannerHandleRef.current?.stream ?? null, next)) setTorchOn(next);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E0E7E2] text-xs cursor-pointer"
                >
                  <Flashlight className="w-3.5 h-3.5" />
                </button>
              )}
              {cameras.length > 1 && (
                <button
                  type="button"
                  onClick={async () => {
                    const idx = cameras.findIndex((c) => c.deviceId === selectedDeviceId);
                    const nextCam = cameras[(idx + 1) % cameras.length];
                    setSelectedDeviceId(nextCam.deviceId);
                    if (cameraActive) await startScanner(nextCam.deviceId);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E0E7E2] text-xs cursor-pointer"
                >
                  <SwitchCamera className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void lookupCode(code);
            }}
            className="flex gap-2"
          >
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter barcode or SKU (e.g. 6161100100003)"
              aria-label="Enter barcode or SKU"
              className="flex-1 h-10 px-3 rounded-lg border border-[#E0E7E2] text-sm font-mono focus:border-[#14452F]"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 h-10 rounded-lg bg-[#14452F] text-white text-xs font-semibold hover:bg-[#1A563B] disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Checking…' : 'Lookup'}
            </button>
          </form>

          {code.trim() && (
            <p className="text-[11px] text-[#55635B]">
              Detected format: <strong className="text-[#17201B]">{analysis.symbology}</strong>
              {analysis.originHint ? ` · ${analysis.originHint}` : ''}
            </p>
          )}

          {error && (
            <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}

          {matchedProduct && (() => {
            const disc = calculateDiscountInfo(matchedProduct.sellingPrice, matchedProduct.discountedPrice);
            const tier = MARKET_TIER_MAP[getEffectiveMarketTier(matchedProduct)];
            return (
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <img
                    src={matchedProduct.imageUrl}
                    alt={matchedProduct.name}
                    className="w-20 h-20 rounded-lg object-cover border border-[#A7F3D0] bg-white shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#047857]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{matchedProduct.categoryName} · {tier.shortLabel}</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#14452F] mt-0.5 leading-snug">
                      {matchedProduct.name}
                    </h3>
                    <p className="text-xs text-[#475569] mt-1 line-clamp-2">{matchedProduct.description}</p>
                    <div className="mt-2 flex flex-wrap items-baseline gap-2 tabular-nums">
                      <span className="font-display text-lg font-bold text-[#14452F]">{formatKES(disc.finalPrice)}</span>
                      {disc.hasDiscount && (
                        <>
                          <span className="text-xs text-[#64748B] line-through">{formatKES(disc.originalPrice)}</span>
                          <span className="text-xs font-semibold text-[#047857]">Save {disc.savingsPercent}%</span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-[#55635B] mt-0.5">
                      Barcode: {matchedProduct.barcode} · {matchedProduct.availableQuantity > 0 ? `In stock (${matchedProduct.availableQuantity})` : 'Out of stock'}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={matchedProduct.availableQuantity <= 0}
                    onClick={() => {
                      onAddToCart(matchedProduct);
                      onClose();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 rounded-lg bg-[#14452F] text-white text-xs font-semibold hover:bg-[#1A563B] disabled:opacity-50 cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" /> Add to Cart
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenDetail(matchedProduct);
                      onClose();
                    }}
                    className="px-4 h-10 rounded-lg border border-[#14452F] bg-white text-[#14452F] text-xs font-semibold hover:bg-[#F2F7F4] cursor-pointer"
                  >
                    View Details
                  </button>
                </div>
              </div>
            );
          })()}

          <p className="text-[11px] text-[#64748B] text-center">
            Read-only price check · Editing names, descriptions &amp; prices requires Admin access.
          </p>
        </div>
      </div>
    </div>
  );
}
