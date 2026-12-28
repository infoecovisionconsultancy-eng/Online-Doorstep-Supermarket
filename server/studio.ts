import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import type { GoogleGenAI } from '@google/genai';
import type { Express, Request, RequestHandler } from 'express';
import { z } from 'zod';
import { pool } from './infra';
import { addAuditLog, getStore, persistStore } from './store';
import type { StaffRole } from '../src/shared/types';

const STYLES = {
  '3d': 'Photorealistic 3D product render, soft global illumination, realistic materials and reflections, subtle floating composition, clean gradient backdrop.',
  studio: 'Professional e-commerce studio photograph, seamless white background, softbox lighting, natural shadow, sharp focus.',
  lifestyle: 'Warm lifestyle photograph in a modern Kenyan home, natural window light, shallow depth of field.',
  poster: 'Bold supermarket marketing poster artwork, vibrant green and orange palette, generous empty space for a headline, no text.',
} as const;

const MODELS = { standard: 'gemini-nano-banana-3', pro: 'gemini-3-pro-image' } as const;

interface ImageMeta {
  id: string;
  prompt: string;
  style: string;
  createdAt: string;
}

const DIR = path.resolve(process.cwd(), '.data', 'studio');
const INDEX = path.join(DIR, 'index.json');
const readIndex = (): ImageMeta[] => (fs.existsSync(INDEX) ? JSON.parse(fs.readFileSync(INDEX, 'utf8')) : []);

/** Images live in Postgres when it is configured, otherwise beside the data file. */
async function saveImage(meta: ImageMeta, mime: string, bytes: Buffer) {
  if (pool) {
    await pool.query(
      'insert into studio_images (id, prompt, style, mime, bytes, created_at) values ($1,$2,$3,$4,$5,$6)',
      [meta.id, meta.prompt, meta.style, mime, bytes, meta.createdAt]
    );
    return;
  }
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, meta.id), bytes);
  fs.writeFileSync(INDEX, JSON.stringify([meta, ...readIndex()]));
}

async function listImages(): Promise<ImageMeta[]> {
  if (!pool) return readIndex().slice(0, 24);
  const { rows } = await pool.query(
    'select id, prompt, style, created_at as "createdAt" from studio_images order by created_at desc limit 24'
  );
  return rows;
}

async function loadImage(id: string): Promise<{ mime: string; bytes: Buffer } | null> {
  if (pool) {
    if (!z.uuid().safeParse(id).success) return null;
    const { rows } = await pool.query('select mime, bytes from studio_images where id = $1', [id]);
    return rows[0] ?? null;
  }
  // The file name comes from our own index, never from the request
  const meta = readIndex().find((m) => m.id === id);
  if (!meta) return null;
  const file = path.join(DIR, meta.id);
  if (!fs.existsSync(file)) return null;
  const bytes = fs.readFileSync(file);
  return { mime: bytes[0] === 0x89 ? 'image/png' : 'image/jpeg', bytes };
}

const generateSchema = z.object({
  prompt: z.string().trim().min(3, 'Describe the picture you want.').max(600),
  style: z.enum(['3d', 'studio', 'lifestyle', 'poster']),
  aspectRatio: z.enum(['1:1', '4:5', '16:9', '9:16']),
  quality: z.enum(['standard', 'pro']),
  referenceDataUrl: z.string().max(4_500_000).optional(),
});

export function registerStudioRoutes(
  app: Express,
  opts: { ai: GoogleGenAI; rateLimit: RequestHandler; canManage: (role: StaffRole) => boolean }
) {
  const guard: RequestHandler = (req, res, next) => {
    if (!opts.canManage(req.session!.role as StaffRole)) {
      res.status(403).json({ error: 'Your role cannot manage product images.' });
      return;
    }
    next();
  };

  app.get('/api/media/:id', async (req, res) => {
    const image = await loadImage(req.params.id).catch(() => null);
    if (!image) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(image.mime).send(image.bytes);
  });

  app.get('/api/admin/studio', guard, async (_req, res) => {
    res.json({ configured: Boolean(process.env.GEMINI_API_KEY), images: await listImages() });
  });

  app.post('/api/admin/studio/generate', guard, opts.rateLimit, async (req: Request, res) => {
    const parsed = generateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'Image generation is not set up. Missing: GEMINI_API_KEY.' });
      return;
    }
    const { prompt, style, aspectRatio, quality, referenceDataUrl } = parsed.data;
    const reference = referenceDataUrl
      ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(referenceDataUrl)
      : null;
    if (referenceDataUrl && !reference) {
      res.status(400).json({ error: 'The reference photo must be a JPEG, PNG or WebP.' });
      return;
    }
    const text = `${STYLES[style]} Subject: ${prompt}.${reference ? ' Keep the product in the attached photo accurate.' : ''}`;

    try {
      const interaction = await opts.ai.interactions.create({
        model: MODELS[quality],
        store: false,
        input: reference
          ? [
              { type: 'image', mime_type: reference[1] as 'image/jpeg', data: reference[2] },
              { type: 'text', text },
            ]
          : text,
        response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: aspectRatio },
      });
      const output = interaction.output_image;
      if (!output?.data) {
        res.status(502).json({ error: 'No image came back. Try a different description.' });
        return;
      }
      const meta = { id: crypto.randomUUID(), prompt, style, createdAt: new Date().toISOString() };
      await saveImage(meta, output.mime_type || 'image/jpeg', Buffer.from(output.data, 'base64'));
      addAuditLog(req.session!.fullName, req.session!.role as StaffRole, 'STUDIO_IMAGE_CREATED', 'Image Studio', prompt.slice(0, 80));
      persistStore();
      res.status(201).json({ image: meta });
    } catch (err) {
      console.error('Image generation failed:', err instanceof Error ? err.message : err);
      const noQuota = err instanceof Error && err.message.includes('429');
      res.status(502).json({
        error: noQuota
          ? 'Your Gemini account has no image quota left. Turn on billing in Google AI Studio, or wait and try again.'
          : 'Image generation failed. Check the Gemini key and try again.',
      });
    }
  });

  app.post('/api/admin/studio/:id/use', guard, async (req: Request, res) => {
    const product = getStore().products.find((p) => p.id === req.body?.productId);
    if (!product || !(await loadImage(String(req.params.id)))) {
      res.status(404).json({ error: 'Choose a product and an image.' });
      return;
    }
    product.imageUrl = `/api/media/${req.params.id}`;
    addAuditLog(req.session!.fullName, req.session!.role as StaffRole, 'PRODUCT_IMAGE_CHANGED', product.name, 'Image set from Image Studio.');
    persistStore();
    res.json({ ok: true });
  });
}
