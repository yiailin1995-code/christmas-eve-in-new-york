/* node tools/pack.mjs → makes assets/figures.bin(.gz) smaller to download; bake.mjs runs it last.
   Positions and cloth coordinates keep 12 bits (about 0.3 mm on a coat) and normals 6, which gzip packs far better.
   The format, and so src/figures.js, stays the same. Running it twice changes nothing more. */
import { readFileSync, writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib';
const dir = new URL('../assets/', import.meta.url), file = readFileSync(new URL('figures.bin', dir)), n0 = file.readUInt32LE(0), head = JSON.parse(file.subarray(4, 4 + n0)), U = file.subarray(4 + n0);
const coarse16 = (o, n, c) => { const t = n * c; for (let k = 0; k < c; k++) for (let i = 0, p = 0, q = 0; i < n; i++) { const j = o + k * n + i; p = (p + U[j] + (U[j + t] << 8)) & 65535; const v = Math.min(65535, Math.round(p / 16) * 16), d = (v - q) & 65535; q = v; U[j] = d & 255; U[j + t] = d >> 8; } };
const coarse8 = (o, n, c) => { for (let k = 0; k < c; k++) for (let i = 0, p = 0, q = 0; i < n; i++) { const j = o + k * n + i; p = (p + U[j]) & 255; const v = Math.max(-124, Math.min(124, Math.round(((p << 24) >> 24) / 4) * 4)) & 255; U[j] = (v - q) & 255; q = v; } };
for (const [name, h] of Object.entries(head)) if (name !== 'front') { coarse16(h.p, h.v, 3); coarse8(h.n, h.v, 4); if (h.u !== undefined) coarse16(h.u, h.v, 2); }
const gz = gzipSync(file, { level: 9 }); writeFileSync(new URL('figures.bin', dir), file); writeFileSync(new URL('figures.bin.gz', dir), gz); console.log('packed, gzip', (gz.length / 1e6).toFixed(2), 'MB');
