import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { sanitizeScannedBarcode } from '../utils/barcode';

export interface VideoCameraInfo {
  deviceId: string;
  label: string;
}

export interface DecodedBarcodeHit {
  code: string;
  format: string;
  engine: 'native' | 'zxing';
}

interface NativeBarcodeDetectorInstance {
  detect(source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap): Promise<Array<{ rawValue: string; format?: string }>>;
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetectorInstance;
}

declare global {
  interface Window {
    BarcodeDetector?: NativeBarcodeDetectorConstructor;
  }
}

const SUPPORTED_ZXING_FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.ITF,
  BarcodeFormat.QR_CODE,
];

function createConfiguredZxingReader(): BrowserMultiFormatReader {
  const hints = new Map<DecodeHintType, unknown>();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, SUPPORTED_ZXING_FORMATS);
  hints.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(hints, {
    delayBetweenScanAttempts: 180,
    delayBetweenScanSuccess: 700,
  });
}

export function isNativeBarcodeDetectorAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.BarcodeDetector === 'function';
}

export async function listVideoCameras(): Promise<VideoCameraInfo[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return [];
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'videoinput')
      .map((d, i) => ({
        deviceId: d.deviceId,
        label: d.label || `Camera ${i + 1}`,
      }));
  } catch {
    return [];
  }
}

export async function setStreamTorch(stream: MediaStream | null, enabled: boolean): Promise<boolean> {
  if (!stream) return false;
  const track = stream.getVideoTracks()[0];
  if (!track || typeof track.getCapabilities !== 'function') return false;
  try {
    const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
    if (!caps.torch) return false;
    await track.applyConstraints({
      advanced: [{ torch: enabled } as MediaTrackConstraintSet],
    });
    return true;
  } catch {
    return false;
  }
}

export function streamSupportsTorch(stream: MediaStream | null): boolean {
  if (!stream) return false;
  const track = stream.getVideoTracks()[0];
  if (!track || typeof track.getCapabilities !== 'function') return false;
  try {
    const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
    return Boolean(caps.torch);
  } catch {
    return false;
  }
}

/** Decode a single barcode from an uploaded JPEG/PNG/WebP image file using ZXing (+ native fallback). */
export async function decodeBarcodeFromFile(file: File): Promise<DecodedBarcodeHit | null> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not decode uploaded image.'));
      img.src = objectUrl;
    });

    // Try native BarcodeDetector first when supported
    if (isNativeBarcodeDetectorAvailable() && window.BarcodeDetector) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          const detector = new window.BarcodeDetector({
            formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code'],
          });
          const hits = await detector.detect(canvas);
          const first = hits.find((h) => sanitizeScannedBarcode(h.rawValue).length >= 4);
          if (first) {
            return {
              code: sanitizeScannedBarcode(first.rawValue),
              format: (first.format || 'BARCODE').toUpperCase().replace('_', '-'),
              engine: 'native',
            };
          }
        }
      } catch {
        // Fall through to ZXing
      }
    }

    // Universal ZXing multi-format decode from image element
    const reader = createConfiguredZxingReader();
    try {
      const result = await reader.decodeFromImageElement(img);
      const cleaned = sanitizeScannedBarcode(result.getText());
      if (cleaned.length >= 4) {
        return {
          code: cleaned,
          format: BarcodeFormat[result.getBarcodeFormat()] || 'BARCODE',
          engine: 'zxing',
        };
      }
    } catch {
      return null;
    }
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface LiveScannerHandle {
  stop: () => void;
  stream: MediaStream | null;
  engine: 'native' | 'zxing';
}

/**
 * Start a live camera barcode scanner using native BarcodeDetector when available
 * or @zxing/browser multi-format fallback across Safari, Firefox, iOS, and desktop.
 */
export async function startLiveBarcodeScanner(opts: {
  videoEl: HTMLVideoElement;
  deviceId?: string;
  onDetected: (hit: DecodedBarcodeHit) => void;
}): Promise<LiveScannerHandle> {
  const { videoEl, deviceId, onDetected } = opts;

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera access is not available in this browser.');
  }

  let active = true;
  let lastCode = '';
  let lastCodeAt = 0;

  const emitHit = (hit: DecodedBarcodeHit) => {
    const now = Date.now();
    if (hit.code === lastCode && now - lastCodeAt < 1200) return;
    lastCode = hit.code;
    lastCodeAt = now;
    onDetected(hit);
  };

  // Prefer native BarcodeDetector for zero-CPU hardware scanning when available
  if (isNativeBarcodeDetectorAvailable() && window.BarcodeDetector) {
    const constraints: MediaStreamConstraints = {
      video: deviceId
        ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
        : { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    };
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    videoEl.srcObject = stream;
    await videoEl.play();

    const detector = new window.BarcodeDetector({
      formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code'],
    });
    const timer = window.setInterval(async () => {
      if (!active || videoEl.readyState < 2) return;
      try {
        const codes = await detector.detect(videoEl);
        const first = codes.find((c) => sanitizeScannedBarcode(c.rawValue).length >= 4);
        if (first && active) {
          emitHit({
            code: sanitizeScannedBarcode(first.rawValue),
            format: (first.format || 'BARCODE').toUpperCase().replace('_', '-'),
            engine: 'native',
          });
        }
      } catch {
        // Ignore transient frame decode errors
      }
    }, 240);

    return {
      engine: 'native',
      stream,
      stop: () => {
        active = false;
        window.clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
        videoEl.srcObject = null;
      },
    };
  }

  // Universal cross-browser fallback via @zxing/browser
  const reader = createConfiguredZxingReader();
  const controls: IScannerControls = await reader.decodeFromVideoDevice(
    deviceId || undefined,
    videoEl,
    (result) => {
      if (!active || !result) return;
      const cleaned = sanitizeScannedBarcode(result.getText());
      if (cleaned.length >= 4) {
        emitHit({
          code: cleaned,
          format: BarcodeFormat[result.getBarcodeFormat()] || 'BARCODE',
          engine: 'zxing',
        });
      }
    }
  );
  const stream = videoEl.srcObject instanceof MediaStream ? videoEl.srcObject : null;

  return {
    engine: 'zxing',
    stream,
    stop: () => {
      active = false;
      controls.stop();
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      videoEl.srcObject = null;
    },
  };
}

/** Synthesize a crisp retail POS confirmation beep via Web Audio API (+ subtle vibrate). */
export function playScanBeep(kind: 'success' | 'warning' | 'error' = 'success'): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(kind === 'success' ? 45 : kind === 'warning' ? [40, 30, 40] : 110);
    }
  } catch {
    // ignore vibration unsupported
  }
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1046, ctx.currentTime);
      osc.frequency.setValueAtTime(1318, ctx.currentTime + 0.055);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } else if (kind === 'warning') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, ctx.currentTime);
      gain.gain.setValueAtTime(0.07, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
      osc.start();
      osc.stop(ctx.currentTime + 0.17);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      osc.start();
      osc.stop(ctx.currentTime + 0.21);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 300);
  } catch {
    // ignore autoplay / audio errors
  }
}
