/* node tools/bake.mjs → assets/figures.bin(.gz). Only needed after changing the sculpts. */
import { writeFileSync, existsSync } from 'node:fs'; import { gzipSync } from 'node:zlib';
import { bakeParts } from './figure.mjs';
const say = (n, v, ms) => console.log(n.padEnd(14), String(v).padStart(6), ms + 'ms'), parts = bakeParts(say);
if (existsSync(new URL('./extra.mjs', import.meta.url))) (await import('./extra.mjs')).bakeExtra(parts, say);
const head = { front: parts.front }, chunks = []; delete parts.front; let off = 0;
// each component is delta-coded and split into byte planes, which gzip packs far better
const planes = (a, comps) => { const n = a.length / comps, lo = Buffer.alloc(a.length), hi = Buffer.alloc(a.length); for (let c = 0; c < comps; c++) for (let i = 0, p = 0; i < n; i++) { const d = (a[i * comps + c] - p) & 65535; p = a[i * comps + c]; lo[c * n + i] = d & 255; hi[c * n + i] = d >> 8; } const o = off; chunks.push(lo, hi); off += lo.length * 2; return o; };
const bytes = (a, comps) => { const n = a.length / comps, b = Buffer.alloc(a.length); for (let c = 0; c < comps; c++) for (let i = 0, p = 0; i < n; i++) { b[c * n + i] = (a[i * comps + c] - p) & 255; p = a[i * comps + c]; } const o = off; chunks.push(b); off += b.length; return o; };
const range = (a, c) => { const lo = Array(c).fill(1e9), hi = Array(c).fill(-1e9); for (let i = 0; i < a.length; i++) { lo[i % c] = Math.min(lo[i % c], a[i]); hi[i % c] = Math.max(hi[i % c], a[i]); } return [lo.map(v => +v.toFixed(5)), hi.map((v, i) => +(v - lo[i] + 1e-5).toFixed(5))]; };
const quant = (a, c, [lo, sz], top) => a.map((v, i) => Math.min(top, Math.max(0, Math.round(((v - lo[i % c]) / sz[i % c]) * top))));
for (const [n, m] of Object.entries(parts)) {
  const v = m.pos.length / 3; if (v > 65535) throw new Error(n + ' too dense'); const h = (head[n] = { v, i: m.idx.length });
  h.pr = range(m.pos, 3); h.p = planes(quant(m.pos, 3, h.pr, 65535), 3); h.n = bytes(m.nor.map(a => Math.round(a * 127) & 255), 4); h.x = planes(m.idx, 1);
  if (m.uv) { h.ur = range(m.uv, 2); h.u = planes(quant(m.uv, 2, h.ur, 65535), 2); }
  if (m.si) { h.si = bytes(m.si, 4); h.sw = bytes(m.sw.map(a => Math.round(a * 255)), 4); } if (m.c) h.c = bytes(m.c.map(a => Math.round(a * 255)), 3);
}
const json = Buffer.from(JSON.stringify(head)), len = Buffer.alloc(4); len.writeUInt32LE(json.length);
const out = Buffer.concat([len, json, ...chunks]), dir = new URL('../assets/', import.meta.url), gz = gzipSync(out, { level: 9 }); writeFileSync(new URL('figures.bin', dir), out); writeFileSync(new URL('figures.bin.gz', dir), gz);
console.log('total', (out.length / 1e6).toFixed(2), 'MB, gzip', (gz.length / 1e6).toFixed(2), 'MB');

await import('./pack.mjs');
