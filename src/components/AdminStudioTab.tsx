import { useEffect, useState } from 'react';
import { Download, ImagePlus, Sparkles } from 'lucide-react';
import { api, type StudioImage, type StudioRequest } from '../lib/api';

const STYLES: { id: StudioRequest['style']; name: string; note: string }[] = [
  { id: '3d', name: '3D render', note: 'Depth, reflections, floating product' },
  { id: 'studio', name: 'Studio photo', note: 'Clean white background' },
  { id: 'lifestyle', name: 'Lifestyle', note: 'In a Kenyan home' },
  { id: 'poster', name: 'Sale poster', note: 'Room for your headline' },
];
const SHAPES: { id: StudioRequest['aspectRatio']; name: string }[] = [
  { id: '1:1', name: 'Square, product' },
  { id: '4:5', name: 'Portrait, Instagram' },
  { id: '9:16', name: 'Tall, WhatsApp status' },
  { id: '16:9', name: 'Wide, banner' },
];

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });

export function AdminStudioTab({
  products,
  onProductImageChanged,
}: {
  products: { id: string; name: string }[];
  onProductImageChanged: () => void;
}) {
  const [images, setImages] = useState<StudioImage[]>([]);
  const [configured, setConfigured] = useState(true);
  const [form, setForm] = useState<StudioRequest>({ prompt: '', style: '3d', aspectRatio: '1:1', quality: 'standard' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = () =>
    api
      .getStudio()
      .then((r) => {
        setImages(r.images);
        setConfigured(r.configured);
      })
      .catch((e: Error) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const set = (patch: Partial<StudioRequest>) => setForm((f) => ({ ...f, ...patch }));

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.generateStudioImage(form);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the image.');
    } finally {
      setBusy(false);
    }
  };

  const attach = async (imageId: string, productId: string) => {
    setError('');
    try {
      await api.useStudioImage(imageId, productId);
      setNotice(`Picture set on ${products.find((p) => p.id === productId)?.name}.`);
      onProductImageChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not set the picture.');
    }
  };

  const field = 'w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white';

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]" data-testid="admin-studio">
      <form onSubmit={generate} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 self-start">
        <h2 className="font-display text-lg font-bold flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#047857]" /> AI &amp; 3D Image Studio
        </h2>
        {!configured && (
          <p className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs">
            Image generation is not set up here. Missing: GEMINI_API_KEY.
          </p>
        )}
        <label className="block text-xs font-semibold">
          What should the picture show?
          <textarea
            required
            minLength={3}
            maxLength={600}
            rows={3}
            value={form.prompt}
            onChange={(e) => set({ prompt: e.target.value })}
            placeholder="A 2kg bag of maize flour with fresh maize cobs"
            className="mt-1 w-full p-3 rounded-lg border border-slate-300 text-sm font-normal"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          {STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={form.style === s.id}
              onClick={() => set({ style: s.id })}
              className={`text-left rounded-xl border p-2.5 cursor-pointer ${
                form.style === s.id ? 'border-[#047857] bg-emerald-50 ring-1 ring-[#047857]' : 'border-slate-200'
              }`}
            >
              <span className="block text-sm font-bold">{s.name}</span>
              <span className="block text-[11px] text-slate-500">{s.note}</span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs font-semibold">
            Shape
            <select className={field} value={form.aspectRatio} onChange={(e) => set({ aspectRatio: e.target.value as StudioRequest['aspectRatio'] })}>
              {SHAPES.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold">
            Quality
            <select className={field} value={form.quality} onChange={(e) => set({ quality: e.target.value as StudioRequest['quality'] })}>
              <option value="standard">Standard, fast</option>
              <option value="pro">Professional</option>
            </select>
          </label>
        </div>
        <label className="block text-xs font-semibold">
          Your own product photo (optional)
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="mt-1 block w-full text-xs font-normal"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file && file.size > 3_000_000) {
                setError('Choose a photo under 3 MB.');
                e.target.value = '';
                return;
              }
              set({ referenceDataUrl: file ? await readAsDataUrl(file) : undefined });
            }}
          />
        </label>
        {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
        <button
          type="submit"
          disabled={busy || !configured}
          className="w-full h-11 rounded-xl bg-[#14452F] text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
        >
          {busy ? 'Creating, about 30 seconds…' : 'Create image'}
        </button>
      </form>

      <div className="space-y-3">
        {notice && <p className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-xs">{notice}</p>}
        {images.length === 0 ? (
          <div className="h-64 rounded-2xl border border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-500 text-sm gap-2">
            <ImagePlus className="w-8 h-8" />
            Your pictures will appear here.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {images.map((img) => (
              <figure key={img.id} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <img src={`/api/media/${img.id}`} alt={img.prompt} className="w-full aspect-square object-contain bg-slate-100" />
                <figcaption className="p-3 space-y-2">
                  <p className="text-xs line-clamp-2">{img.prompt}</p>
                  <select
                    aria-label="Use as picture of product"
                    className={field}
                    value=""
                    onChange={(e) => attach(img.id, e.target.value)}
                  >
                    <option value="" disabled>Use for a product…</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <a href={`/api/media/${img.id}`} download={`doorstep-${img.id}.jpg`} className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
                    <Download className="w-3.5 h-3.5" /> Download
                  </a>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
