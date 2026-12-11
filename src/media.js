import { UserError } from './errors.js';
import { randomToken } from './crypto.js';

const ascii = (b, s, e) => String.fromCharCode(...b.subarray(s, e));
const starts = (b, sig) => sig.every((v, i) => b[i] === v);

// Formats acceptés, reconnus par leurs premiers octets (on ne fait pas confiance au type annoncé).
const SIGNATURES = [
  { mime: 'image/png', ext: 'png', type: 'image', test: (b) => starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  { mime: 'image/jpeg', ext: 'jpg', type: 'image', test: (b) => starts(b, [0xff, 0xd8, 0xff]) },
  { mime: 'image/gif', ext: 'gif', type: 'image', test: (b) => ascii(b, 0, 4) === 'GIF8' },
  { mime: 'image/webp', ext: 'webp', type: 'image', test: (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP' },
  { mime: 'video/webm', ext: 'webm', type: 'video', test: (b) => starts(b, [0x1a, 0x45, 0xdf, 0xa3]) },
  { mime: 'video/quicktime', ext: 'mov', type: 'video', test: (b) => ascii(b, 4, 12) === 'ftypqt  ' },
  { mime: 'video/mp4', ext: 'mp4', type: 'video', test: (b) => ascii(b, 4, 8) === 'ftyp' },
];

const SVG = { mime: 'image/svg+xml', ext: 'svg', type: 'image' };

/** SVG (éventuellement animé) : le format le plus naturel pour une IA dans un chat. */
export function looksLikeSvg(bytes) {
  const head = new TextDecoder().decode(bytes.subarray(0, 2048)).replace(/^\uFEFF/, '').trimStart();
  return /^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(head);
}

export function sniff(bytes) {
  if (!bytes || bytes.length < 12) return null;
  return SIGNATURES.find((s) => s.test(bytes)) || (looksLikeSvg(bytes) ? SVG : null);
}

/** Valide un média et lui attribue une clé de stockage. */
export function prepareMedia(bytes, maxBytes) {
  if (bytes.length > maxBytes) throw new UserError(`Média trop lourd (max ${Math.round(maxBytes / 1048576)} Mo).`);
  const kind = sniff(bytes);
  if (!kind) throw new UserError('Format non reconnu. Formats acceptés : PNG, JPEG, GIF, WebP, SVG, MP4, WebM, MOV.');
  return { key: `${randomToken(18)}.${kind.ext}`, mime: kind.mime, mediaType: kind.type, bytes };
}

export function decodeBase64(data) {
  const clean = String(data).replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  try {
    const s = atob(clean);
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  } catch {
    throw new UserError('Base64 invalide.');
  }
}

export function encodeBase64(bytes) {
  let s = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(s);
}

/** Télécharge un média depuis une URL publique, avec limite de taille. */
export async function downloadMedia(url, maxBytes, fetchImpl = fetch) {
  let u;
  try { u = new URL(url); } catch { throw new UserError('URL invalide.'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new UserError('Seules les URL http(s) sont acceptées.');
  let res;
  try {
    res = await fetchImpl(u.toString(), { redirect: 'follow', signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new UserError('Impossible de télécharger le média depuis cette URL.');
  }
  if (!res.ok) throw new UserError(`Téléchargement échoué (HTTP ${res.status}).`);
  if (Number(res.headers.get('content-length') || 0) > maxBytes) throw new UserError('Média trop lourd.');
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) { await reader.cancel(); throw new UserError('Média trop lourd.'); }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

/** Stockage R2 (binding Cloudflare). */
export function r2Storage(bucket) {
  return {
    put: (key, bytes, mime) => bucket.put(key, bytes, { httpMetadata: { contentType: mime, cacheControl: 'public, max-age=31536000, immutable' } }),
    get: (key, range) => bucket.get(key, range ? { range } : undefined),
    getBytes: async (key) => {
      const o = await bucket.get(key);
      return o ? new Uint8Array(await o.arrayBuffer()) : null;
    },
    delete: (key) => bucket.delete(key),
  };
}

/** Stockage en mémoire (tests). Même interface que r2Storage. */
export function memoryStorage() {
  const m = new Map();
  return {
    m,
    put: async (key, bytes, mime) => { m.set(key, { bytes, mime }); },
    get: async (key, range) => {
      const o = m.get(key);
      if (!o) return null;
      let body = o.bytes;
      if (range) body = body.subarray(range.offset, range.offset + (range.length ?? body.length - range.offset));
      return { body, size: o.bytes.length, httpMetadata: { contentType: o.mime }, range };
    },
    getBytes: async (key) => m.get(key)?.bytes ?? null,
    delete: async (key) => { m.delete(key); },
  };
}
