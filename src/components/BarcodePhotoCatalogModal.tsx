import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  PencilLine,
  RefreshCw,
  ScanBarcode,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { AdminProduct, Category } from '../shared/types';
import { api } from '../lib/api';
import { formatKES, normalizeBarcode } from '../utils/commerce';
import { calculateDiscountInfo } from '../utils/audiences';

interface BarcodeDetectorInstance {
  detect(source: HTMLVideoElement | HTMLCanvasElement): Promise<Array<{ rawValue: string }>>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
}

declare global {
  interface Window {
    BarcodeDetector?: BarcodeDetectorConstructor;
  }
}

interface BarcodePhotoCatalogModalProps {
  open: boolean;
  categories: Category[];
  existingProducts: AdminProduct[];
  onClose: () => void;
  onProductAdded: (product: AdminProduct, mode: 'created' | 'updated') => void;
}

function compressImageToJpegDataUrl(source: HTMLVideoElement | HTMLImageElement, maxWidth = 800): string {
  const srcW = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcH = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  const scale = srcW > maxWidth ? maxWidth / srcW : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(srcW * scale));
  canvas.height = Math.max(1, Math.round(srcH * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

export function BarcodePhotoCatalogModal({
  open,
  categories,
  existingProducts,
  onClose,
  onProductAdded,
}: BarcodePhotoCatalogModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [mode, setMode] = useState<'create' | 'update'>('create');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [barcode, setBarcode] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detectorSupported] = useState(
    () => typeof window !== 'undefined' && typeof window.BarcodeDetector === 'function'
  );

  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [savedProduct, setSavedProduct] = useState<AdminProduct | null>(null);

  // Editable product details
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat-produce');
  const [unit, setUnit] = useState('1 Unit');
  const [weight, setWeight] = useState('500g');
  const [description, setDescription] = useState('');
  const [buyingPrice, setBuyingPrice] = useState('100');
  const [sellingPrice, setSellingPrice] = useState('160');
  const [discountedPrice, setDiscountedPrice] = useState('');
  const [stock, setStock] = useState('20');
  const [minStock, setMinStock] = useState('5');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [presetMatch, setPresetMatch] = useState<{
    barcode: string;
    name: string;
    brand: string;
    categoryId: string;
    unit: string;
    weight: string;
    sellingPrice: number;
    discountedPrice: number;
    buyingPrice?: number;
    description: string;
    savingsPercent: number;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const populateFromExisting = useCallback((existing: AdminProduct) => {
    setMode('update');
    setEditingProductId(existing.id);
    setBarcode(existing.barcode);
    setName(existing.name);
    setBrand(existing.brand);
    setCategoryId(existing.categoryId);
    setUnit(existing.unit);
    setWeight(existing.weight);
    setDescription(existing.description);
    setBuyingPrice(String(existing.buyingPrice));
    setSellingPrice(String(existing.sellingPrice));
    setDiscountedPrice(existing.discountedPrice ? String(existing.discountedPrice) : '');
    setStock(String(existing.availableQuantity));
    setMinStock(String(existing.minStockLevel));
    setPhotoDataUrl(existing.imageUrl || '');
    setPresetMatch(null);
    setAiNote(`Loaded existing item "${existing.name}" (${existing.sku}) with real selling & discount prices.`);
    setError(null);
  }, []);

  const resetAll = useCallback(() => {
    stopCamera();
    setStep(1);
    setMode('create');
    setEditingProductId(null);
    setBarcode('');
    setPhotoDataUrl('');
    setCameraError(null);
    setError(null);
    setAiNote(null);
    setSavedProduct(null);
    setName('');
    setBrand('');
    setCategoryId(categories[0]?.id || 'cat-produce');
    setUnit('1 Unit');
    setWeight('500g');
    setDescription('');
    setBuyingPrice('100');
    setSellingPrice('160');
    setDiscountedPrice('');
    setPresetMatch(null);
    setStock('20');
    setMinStock('5');
  }, [categories, stopCamera]);

  useEffect(() => {
    if (!open) {
      stopCamera();
    }
    return () => stopCamera();
  }, [open, stopCamera]);

  const normalizedBarcode = normalizeBarcode(barcode);
  const matchingExisting = normalizedBarcode
    ? existingProducts.find((p) => p.barcode.toUpperCase() === normalizedBarcode.toUpperCase())
    : undefined;

  // Auto-load existing commodity details as soon as a scanned/typed barcode matches
  const lastAutoLoadedRef = useRef<string>('');
  useEffect(() => {
    if (!open || step !== 1) return;
    if (matchingExisting && lastAutoLoadedRef.current !== matchingExisting.id) {
      lastAutoLoadedRef.current = matchingExisting.id;
      populateFromExisting(matchingExisting);
    } else if (!matchingExisting && editingProductId) {
      lastAutoLoadedRef.current = '';
      setMode('create');
      setEditingProductId(null);
      setAiNote(null);
    }
  }, [open, step, matchingExisting, editingProductId, populateFromExisting]);

  // Query backend barcode lookup for real-price presets when a new barcode isn't in store yet
  useEffect(() => {
    if (!open || step !== 1 || !normalizedBarcode || normalizedBarcode.length < 6 || matchingExisting) {
      setPresetMatch(null);
      return;
    }
    let cancelled = false;
    setLookupLoading(true);
    const timer = window.setTimeout(() => {
      api
        .lookupProductByBarcode(normalizedBarcode)
        .then((res) => {
          if (cancelled) return;
          if (res.source === 'reference_preset' && res.preset) {
            setPresetMatch({
              ...res.preset,
              savingsPercent: res.pricing.savingsPercent,
            });
          } else {
            setPresetMatch(null);
          }
        })
        .catch(() => {
          if (!cancelled) setPresetMatch(null);
        })
        .finally(() => {
          if (!cancelled) setLookupLoading(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, step, normalizedBarcode, matchingExisting]);

  const runPhotoAnalysis = useCallback(
    async (dataUrl: string, currentBarcode: string) => {
      setAnalyzing(true);
      setError(null);
      setAiNote(null);
      try {
        const { analysis } = await api.analyzeProductImage(dataUrl, currentBarcode || undefined);
        if (analysis.name) setName(analysis.name);
        if (analysis.brand) setBrand(analysis.brand);
        if (analysis.unit) setUnit(analysis.unit);
        if (analysis.weight) setWeight(analysis.weight);
        if (analysis.description) setDescription(analysis.description);
        if (analysis.suggestedBuyingPrice > 0) setBuyingPrice(String(Math.round(analysis.suggestedBuyingPrice)));
        if (analysis.suggestedSellingPrice > 0) setSellingPrice(String(Math.round(analysis.suggestedSellingPrice)));
        if (!currentBarcode && analysis.detectedBarcode) {
          const cleaned = normalizeBarcode(analysis.detectedBarcode);
          if (cleaned) setBarcode(cleaned);
        }
        if (analysis.categorySlug) {
          const matchedCat = categories.find((c) => c.slug === analysis.categorySlug);
          if (matchedCat) setCategoryId(matchedCat.id);
        }
        setAiNote('Photo analysed automatically — review details below and save to catalogue.');
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Automatic photo reading is unavailable right now. Review and enter details manually below.'
        );
      } finally {
        setAnalyzing(false);
        setStep(3);
      }
    },
    [categories]
  );

  const startCamera = useCallback(
    async (modeType: 'barcode' | 'photo') => {
      stopCamera();
      setCameraError(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Camera access is unavailable in this browser. Enter/scan the barcode with a USB reader or upload a commodity photo below.'
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);

        if (modeType === 'barcode' && window.BarcodeDetector) {
          const detector = new window.BarcodeDetector({
            formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'],
          });
          scanTimerRef.current = window.setInterval(async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(videoRef.current);
              const first = codes.find((c) => c.rawValue && c.rawValue.trim().length >= 4);
              if (first) {
                const cleaned = normalizeBarcode(first.rawValue);
                if (cleaned) {
                  stopCamera();
                  setBarcode(cleaned);
                  const found = existingProducts.find((p) => p.barcode.toUpperCase() === cleaned.toUpperCase());
                  if (found) {
                    populateFromExisting(found);
                    setStep(3);
                  } else {
                    setMode('create');
                    setEditingProductId(null);
                    setStep(2);
                  }
                }
              }
            } catch {
              // ignore frame errors
            }
          }, 350);
        }
      } catch {
        setCameraError(
          'Camera permission was denied or no camera was detected. Use a USB barcode scanner / manual entry, or upload a photo.'
        );
      }
    },
    [stopCamera, existingProducts, populateFromExisting]
  );

  const handleCapturePhoto = () => {
    if (!videoRef.current || videoRef.current.readyState < 2) {
      setCameraError('Camera stream is not ready yet. Please try again in a moment.');
      return;
    }
    const dataUrl = compressImageToJpegDataUrl(videoRef.current, 800);
    if (dataUrl) {
      stopCamera();
      setPhotoDataUrl(dataUrl);
      setError(null);
      if (mode === 'create') {
        void runPhotoAnalysis(dataUrl, normalizedBarcode);
      } else {
        setAiNote('New commodity photo captured. Review details or click "Re-read photo" to auto-fill.');
        setStep(3);
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a JPEG, PNG, or WebP image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const compressed = compressImageToJpegDataUrl(img, 800);
        if (compressed) {
          stopCamera();
          setPhotoDataUrl(compressed);
          setError(null);
          if (mode === 'create') {
            void runPhotoAnalysis(compressed, normalizedBarcode);
          } else {
            setAiNote('New commodity photo uploaded. Save to update catalogue image and details.');
            setStep(3);
          }
        }
      };
      img.onerror = () => setError('Could not read the selected image file.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Enter the product name.');
      return;
    }
    const sellNum = Number(sellingPrice);
    if (!Number.isFinite(sellNum) || sellNum <= 0) {
      setError('Enter a valid selling price in KES.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const discVal = discountedPrice.trim() ? Math.round(Number(discountedPrice)) : null;
      const validDiscount = discVal !== null && Number.isFinite(discVal) && discVal > 0 && discVal < Math.round(sellNum) ? discVal : null;
      if (mode === 'update' && editingProductId) {
        const { product } = await api.updateProduct(editingProductId, {
          name: name.trim(),
          brand: brand.trim() || 'Doorstep Select',
          categoryId,
          unit: unit.trim() || '1 Unit',
          weight: weight.trim() || '500g',
          description: description.trim() || 'Quality Nairobi supermarket commodity.',
          buyingPrice: Math.max(0, Number(buyingPrice) || Math.round(sellNum * 0.7)),
          sellingPrice: Math.round(sellNum),
          discountedPrice: validDiscount,
          availableQuantity: Math.max(0, Math.floor(Number(stock) || 0)),
          minStockLevel: Math.max(1, Math.floor(Number(minStock) || 5)),
          imageUrl: photoDataUrl || undefined,
        });
        setSavedProduct(product);
        onProductAdded(product, 'updated');
      } else {
        const { product } = await api.createProduct({
          name: name.trim(),
          brand: brand.trim() || 'Doorstep Select',
          categoryId,
          barcode: normalizedBarcode || undefined,
          unit: unit.trim() || '1 Unit',
          weight: weight.trim() || '500g',
          description: description.trim() || 'Quality Nairobi supermarket commodity.',
          buyingPrice: Math.max(0, Number(buyingPrice) || Math.round(sellNum * 0.7)),
          sellingPrice: Math.round(sellNum),
          discountedPrice: validDiscount,
          availableQuantity: Math.max(0, Math.floor(Number(stock) || 0)),
          minStockLevel: Math.max(1, Math.floor(Number(minStock) || 5)),
          imageUrl: photoDataUrl || undefined,
        });
        setSavedProduct(product);
        onProductAdded(product, 'created');
      }
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product to catalogue.');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const handleClose = () => {
    resetAll();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-catalog-title"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#E0E7E2] rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-gradient-to-r from-[#14452F] to-[#0F766E] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <h2 id="scan-catalog-title" className="font-display text-lg font-bold">
              {mode === 'update' ? 'Update Commodity by Barcode' : 'Scan Barcode & Photo Catalogue Intake'}
            </h2>
            <p className="text-xs text-white/80 mt-0.5">
              {mode === 'update'
                ? 'Existing barcode matched — details loaded automatically for fast update'
                : 'Scan barcode or upload commodity photo to auto-fill and add to catalogue'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close scanner modal"
            className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 inline-flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stepper */}
        {step < 4 && (
          <div className="px-5 pt-4 flex flex-wrap items-center gap-2 text-xs">
            {[
              { n: 1, label: '1. Scan Barcode' },
              { n: 2, label: '2. Photo / Upload' },
              { n: 3, label: mode === 'update' ? '3. Update & Save' : '3. Review & Add' },
            ].map((item) => (
              <button
                key={item.n}
                type="button"
                onClick={() => {
                  stopCamera();
                  setStep(item.n as 1 | 2 | 3);
                }}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                  step === item.n
                    ? 'bg-[#14452F] text-white'
                    : step > item.n
                      ? 'bg-[#DCFCE7] text-[#14532D]'
                      : 'bg-[#F8FAF8] text-[#55635B] border border-[#E0E7E2]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <div className="p-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2 text-xs text-[#9A3412] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {analyzing && (
            <div className="flex items-center gap-3 text-sm font-medium text-[#14452F] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-4 py-3">
              <Loader2 className="w-5 h-5 animate-spin text-[#059669]" />
              <span>Reading commodity photo and filling product details automatically…</span>
            </div>
          )}

          {/* STEP 1: SCAN BARCODE */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="bg-[#F8FAF8] border border-[#E0E7E2] rounded-xl overflow-hidden">
                <div className="aspect-video bg-[#0F291E] relative flex items-center justify-center">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
                  />
                  {cameraActive && (
                    <div className="pointer-events-none absolute inset-x-10 top-1/2 -translate-y-1/2 h-24 border-2 border-[#34D399] rounded-lg" />
                  )}
                  {!cameraActive && (
                    <div className="text-center p-6 text-white/90 space-y-2">
                      <ScanBarcode className="w-10 h-10 mx-auto text-[#34D399]" />
                      <p className="text-sm font-medium">Scan a barcode to update existing details or add a new item</p>
                      <p className="text-xs text-white/70">
                        {detectorSupported
                          ? 'Live EAN/UPC auto-scan is active when you start the camera.'
                          : 'Use a USB barcode scanner, type the barcode, or upload the item photo next.'}
                      </p>
                    </div>
                  )}
                </div>
                <div className="p-3 flex flex-wrap gap-2 items-center justify-between bg-white border-t border-[#E0E7E2]">
                  {cameraActive ? (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-3.5 py-2 rounded-lg border border-[#E0E7E2] text-xs font-medium text-[#17201B] cursor-pointer"
                    >
                      Stop Camera
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startCamera('barcode')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#047857] text-white text-xs font-semibold hover:bg-[#065F46] cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" /> Start Barcode Camera
                    </button>
                  )}
                  <span className="text-[11px] text-[#55635B]">Auto-matches existing Nairobi catalogue items</span>
                </div>
              </div>

              {cameraError && (
                <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3.5 py-2.5">
                  {cameraError}
                </p>
              )}

              <div>
                <label htmlFor="scan-barcode-input" className="block text-xs font-medium text-[#55635B] mb-1">
                  Scanned or manual barcode
                </label>
                <div className="flex gap-2">
                  <input
                    id="scan-barcode-input"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder="e.g. 6161100100003 (updates existing) or new barcode"
                    className="flex-1 h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm font-mono focus:border-[#047857]"
                  />
                  {barcode && (
                    <button
                      type="button"
                      onClick={() => {
                        setBarcode('');
                        setMode('create');
                        setEditingProductId(null);
                        setAiNote(null);
                      }}
                      className="px-3 rounded-lg border border-[#E0E7E2] text-xs text-[#55635B] cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {lookupLoading && !matchingExisting && (
                <p className="text-xs text-[#55635B] flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#047857]" />
                  Checking barcode against real-price registry…
                </p>
              )}

              {presetMatch && !matchingExisting && (
                <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#93C5FD] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs min-w-0 space-y-0.5">
                    <p className="font-semibold text-[#1E3A8A]">
                      Verified Market Preset Found: {presetMatch.name}
                    </p>
                    <p className="text-[#1D4ED8] tabular-nums">
                      {presetMatch.brand} · {presetMatch.unit} · Retail {formatKES(presetMatch.sellingPrice)} → Discount{' '}
                      <strong>{formatKES(presetMatch.discountedPrice)}</strong> (Save {presetMatch.savingsPercent}%)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('create');
                      setEditingProductId(null);
                      setName(presetMatch.name);
                      setBrand(presetMatch.brand);
                      setCategoryId(presetMatch.categoryId);
                      setUnit(presetMatch.unit);
                      setWeight(presetMatch.weight);
                      setDescription(presetMatch.description);
                      setBuyingPrice(String(presetMatch.buyingPrice ?? Math.round(presetMatch.discountedPrice * 0.78)));
                      setSellingPrice(String(presetMatch.sellingPrice));
                      setDiscountedPrice(String(presetMatch.discountedPrice));
                      setAiNote(`Installed real-price details for "${presetMatch.name}" from barcode registry. Review and save.`);
                      setStep(3);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#1E3A8A] text-white text-xs font-semibold hover:opacity-95 cursor-pointer"
                  >
                    Install item details
                  </button>
                </div>
              )}

              {matchingExisting && (() => {
                const disc = calculateDiscountInfo(matchingExisting.sellingPrice, matchingExisting.discountedPrice);
                return (
                <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#6EE7B7] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={matchingExisting.imageUrl}
                      alt={matchingExisting.name}
                      className="w-12 h-12 rounded-lg object-cover border border-[#A7F3D0] bg-white shrink-0"
                    />
                    <div className="text-xs min-w-0">
                      <p className="font-semibold text-[#065F46] truncate">
                        Matched existing item: {matchingExisting.name}
                      </p>
                      <p className="text-[#047857] tabular-nums">
                        SKU {matchingExisting.sku} · {formatKES(disc.finalPrice)}
                        {disc.hasDiscount ? ` (was ${formatKES(disc.originalPrice)}, Save ${disc.savingsPercent}%)` : ''} · Stock {matchingExisting.availableQuantity}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      populateFromExisting(matchingExisting);
                      setStep(3);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#047857] text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <PencilLine className="w-3.5 h-3.5" /> Update Commodity Details
                  </button>
                </div>
                );
              })()}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 rounded-lg border border-[#E0E7E2] text-sm text-[#55635B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setError(null);
                    setStep(2);
                  }}
                  className="px-5 py-2.5 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer"
                >
                  {matchingExisting ? 'Replace Photo & Update' : 'Next: Upload / Snap Photo'}
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: TAKE OR UPLOAD COMMODITY PHOTO (AUTO-ANALYSES) */}
          {step === 2 && (
            <div className="space-y-4">
              {normalizedBarcode && (
                <div className="text-xs text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-3.5 py-2 flex items-center justify-between">
                  <span>
                    Linked barcode: <span className="font-mono font-semibold">{normalizedBarcode}</span>
                    {mode === 'update' ? ' (Updating existing item)' : ' (New item)'}
                  </span>
                  <button type="button" onClick={() => setStep(1)} className="underline cursor-pointer">
                    Change
                  </button>
                </div>
              )}

              <div className="bg-[#F8FAF8] border border-[#E0E7E2] rounded-xl overflow-hidden">
                <div className="aspect-video bg-[#0F291E] relative flex items-center justify-center">
                  {photoDataUrl ? (
                    <img
                      src={photoDataUrl}
                      alt="Captured commodity preview"
                      className="w-full h-full object-contain bg-[#F2F7F4]"
                    />
                  ) : (
                    <>
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
                      />
                      {!cameraActive && (
                        <div className="text-center p-6 text-white/90 space-y-2">
                          <Camera className="w-10 h-10 mx-auto text-[#34D399]" />
                          <p className="text-sm font-medium">Upload or take a picture of the commodity</p>
                          <p className="text-xs text-white/70">
                            Details are extracted automatically right after you capture or upload the image.
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="p-3 flex flex-wrap gap-2 items-center justify-between bg-white border-t border-[#E0E7E2]">
                  <div className="flex flex-wrap gap-2">
                    {!cameraActive && (
                      <button
                        type="button"
                        onClick={() => startCamera('photo')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#047857] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" /> {photoDataUrl ? 'Retake with Camera' : 'Open Camera'}
                      </button>
                    )}
                    {cameraActive && (
                      <button
                        type="button"
                        onClick={handleCapturePhoto}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#047857] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" /> Capture &amp; Auto-Fill
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF] cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" /> Upload Photo
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </div>
                </div>
              </div>

              {cameraError && (
                <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3.5 py-2.5">
                  {cameraError}
                </p>
              )}

              <div className="flex flex-wrap justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setStep(1);
                  }}
                  className="px-4 py-2.5 rounded-lg border border-[#E0E7E2] text-sm cursor-pointer"
                >
                  Back
                </button>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      setStep(3);
                    }}
                    className="px-4 py-2.5 rounded-lg border border-[#E0E7E2] text-sm text-[#55635B] cursor-pointer"
                  >
                    Enter Details Manually
                  </button>
                  {photoDataUrl && (
                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={() => void runPhotoAnalysis(photoDataUrl, normalizedBarcode)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#14452F] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" /> Auto-Fill from Photo
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: REVIEW DETAILS & SAVE (CREATE OR UPDATE) */}
          {step === 3 && (
            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="flex items-start gap-4 p-3.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0]">
                <div className="w-20 h-20 rounded-lg bg-white border border-[#BBF7D0] overflow-hidden shrink-0 flex items-center justify-center">
                  {photoDataUrl ? (
                    <img src={photoDataUrl} alt="Product" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-6 h-6 text-[#047857]" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-semibold text-[#17201B]">
                    {mode === 'update' ? 'Updating existing barcode: ' : 'New barcode: '}
                    <span className="font-mono text-[#047857]">{normalizedBarcode || 'Auto-generate on save'}</span>
                  </p>
                  {aiNote && <p className="text-xs text-[#047857]">{aiNote}</p>}
                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="text-xs font-medium text-[#1D4ED8] underline cursor-pointer"
                    >
                      Change / Upload photo
                    </button>
                    {photoDataUrl && (
                      <button
                        type="button"
                        disabled={analyzing}
                        onClick={() => void runPhotoAnalysis(photoDataUrl, normalizedBarcode)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#047857] underline cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className="w-3 h-3" /> {analyzing ? 'Re-reading…' : 'Re-read photo'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="cat-name" className="block text-xs font-medium text-[#55635B] mb-1">Product name *</label>
                  <input id="cat-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Brookside Fresh Whole Milk 500ml" className="w-full h-10 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                </div>
                <div>
                  <label htmlFor="cat-brand" className="block text-xs font-medium text-[#55635B] mb-1">Brand</label>
                  <input id="cat-brand" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="e.g. Brookside" className="w-full h-10 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                </div>
                <div>
                  <label htmlFor="cat-category" className="block text-xs font-medium text-[#55635B] mb-1">Category</label>
                  <select id="cat-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E0E7E2] text-sm bg-white">
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="cat-unit" className="block text-xs font-medium text-[#55635B] mb-1">Unit / Pack size</label>
                  <input id="cat-unit" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="e.g. 500ml Carton" className="w-full h-10 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                </div>
                <div>
                  <label htmlFor="cat-weight" className="block text-xs font-medium text-[#55635B] mb-1">Weight / Volume</label>
                  <input id="cat-weight" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="e.g. 500ml" className="w-full h-10 px-3 rounded-lg border border-[#E0E7E2] text-sm" />
                </div>
                <div>
                  <label htmlFor="cat-barcode-edit" className="block text-xs font-medium text-[#55635B] mb-1">Barcode</label>
                  <input
                    id="cat-barcode-edit"
                    value={barcode}
                    disabled={mode === 'update'}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder="Auto-generated if blank"
                    className="w-full h-10 px-3 rounded-lg border border-[#E0E7E2] text-sm font-mono disabled:bg-[#F8FAF8]"
                  />
                </div>
                <div>
                  <label htmlFor="cat-stock" className="block text-xs font-medium text-[#55635B] mb-1">Stock quantity</label>
                  <input id="cat-stock" type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E0E7E2] text-sm tabular-nums" />
                </div>
                <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label htmlFor="cat-buy" className="block text-xs font-medium text-[#55635B] mb-1">Buying (KES)</label>
                    <input id="cat-buy" type="number" min={0} value={buyingPrice} onChange={(e) => setBuyingPrice(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E0E7E2] text-sm tabular-nums" />
                  </div>
                  <div>
                    <label htmlFor="cat-sell" className="block text-xs font-medium text-[#55635B] mb-1">Retail (KES) *</label>
                    <input id="cat-sell" type="number" min={1} required value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E0E7E2] text-sm tabular-nums" />
                  </div>
                  <div>
                    <label htmlFor="cat-discount" className="block text-xs font-medium text-[#047857] mb-1">Discount (KES)</label>
                    <input id="cat-discount" type="number" min={0} placeholder="Fair price" value={discountedPrice} onChange={(e) => setDiscountedPrice(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#A7F3D0] text-sm tabular-nums" />
                  </div>
                  <div>
                    <label htmlFor="cat-min-stock" className="block text-xs font-medium text-[#55635B] mb-1">Low-stock alert</label>
                    <input id="cat-min-stock" type="number" min={1} value={minStock} onChange={(e) => setMinStock(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E0E7E2] text-sm tabular-nums" />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="cat-desc" className="block text-xs font-medium text-[#55635B] mb-1">Description</label>
                  <textarea id="cat-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short customer-facing product description..." className="w-full p-2.5 rounded-lg border border-[#E0E7E2] text-sm" />
                </div>
              </div>

              <div className="flex justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2.5 rounded-lg border border-[#E0E7E2] text-sm cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-lg bg-[#047857] text-white text-sm font-semibold hover:bg-[#065F46] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving…' : mode === 'update' ? 'Update Commodity' : 'Add to Catalogue'}
                </button>
              </div>
            </form>
          )}

          {/* STEP 4: SUCCESS */}
          {step === 4 && savedProduct && (
            <div className="py-6 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-[#059669] mx-auto" />
              <h3 className="font-display text-xl font-bold text-[#14452F]">
                {mode === 'update' ? 'Commodity Updated in Catalogue' : 'New Item Added to Catalogue'}
              </h3>
              <div className="max-w-sm mx-auto bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl p-4 flex items-center gap-4 text-left">
                <img
                  src={savedProduct.imageUrl}
                  alt={savedProduct.name}
                  className="w-16 h-16 rounded-lg object-cover border border-[#BBF7D0] bg-white shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#17201B] truncate">{savedProduct.name}</p>
                  <p className="text-xs font-mono text-[#047857]">{savedProduct.barcode}</p>
                  <p className="text-xs font-semibold text-[#14452F] tabular-nums mt-0.5">
                    {formatKES(savedProduct.sellingPrice)} · Stock {savedProduct.availableQuantity}
                  </p>
                </div>
              </div>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetAll}
                  className="px-4 py-2.5 rounded-lg border border-[#047857] text-[#047857] text-sm font-semibold cursor-pointer"
                >
                  Scan Another Item
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2.5 rounded-lg bg-[#14452F] text-white text-sm font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
