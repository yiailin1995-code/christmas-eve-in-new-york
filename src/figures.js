import * as THREE from 'three';

/* Sculpts baked by tools/bake.mjs. Loaded once, before the scene is built. */
async function fetchParts() {
  const at = n => new URL(`../assets/${n}`, import.meta.url);
  try { // the .gz is half the size; some servers unpack it on the way, so look at the bytes
    const b = await window.models, h = new Uint8Array(b, 0, 2);
    if (h[0] !== 0x1f || h[1] !== 0x8b) return b; return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  } catch { const r = await fetch(at('figures.bin')); if (!r.ok) throw new Error('models unavailable'); return r.arrayBuffer(); }
}
const buf = await fetchParts(), len = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), U = new Uint8Array(buf, 4 + len);
export const FRONT = head.front;
const planes = (o, n, c, T) => { const t = n * c, a = new T(t); for (let k = 0; k < c; k++) for (let i = 0, p = 0; i < n; i++) { const j = o + k * n + i; p = (p + U[j] + (U[j + t] << 8)) & 65535; a[i * c + k] = p; } return a; };
const bytes = (o, n, c) => { const a = new Uint8Array(n * c); for (let k = 0; k < c; k++) for (let i = 0, p = 0; i < n; i++) { p = (p + U[o + k * n + i]) & 255; a[i * c + k] = p; } return a; };
const unquant = (q, c, [lo, sz]) => Float32Array.from(q, (v, i) => lo[i % c] + (v / 65535) * sz[i % c]);
// A point whose baked normal rounded to zero cannot be normalized: the shader returns NaN there and the glow smears it
// over the whole picture. Such points take the direction of the faces around them instead.
function aimNormals(g, n) {
  const P = g.attributes.position.array, I = g.index.array, flat = new Set(); for (let i = 0; i < n.length; i += 4) if (!n[i] && !n[i + 1] && !n[i + 2]) flat.add(i / 4); if (!flat.size) return;
  const sum = new Map([...flat].map(i => [i, new THREE.Vector3()])), at = i => new THREE.Vector3().fromArray(P, i * 3);
  for (let k = 0; k < I.length; k += 3) { const t = [I[k], I[k + 1], I[k + 2]]; if (!t.some(i => flat.has(i))) continue; const [a, b, c] = t.map(at), f = b.sub(a).cross(c.sub(a)); for (const i of t) sum.get(i)?.add(f); }
  for (const [i, v] of sum) { if (v.lengthSq() < 1e-20) v.set(0, 1, 0); v.normalize().multiplyScalar(127).round(); n[i * 4] = v.x; n[i * 4 + 1] = v.y; n[i * 4 + 2] = v.z; }
}
const cache = {};
export function part(name) {
  if (cache[name]) return cache[name]; const h = head[name]; if (!h) throw new Error(`no part ${name}`);
  const g = new THREE.BufferGeometry(), n4 = new Int8Array(bytes(h.n, h.v, 4).buffer), n = new Int8Array(h.v * 4), ao = new Uint8Array(h.v);
  for (let i = 0; i < h.v; i++) { n[i * 4] = n4[i * 4]; n[i * 4 + 1] = n4[i * 4 + 1]; n[i * 4 + 2] = n4[i * 4 + 2]; ao[i] = Math.max(0, n4[i * 4 + 3]) * 2; }
  g.setAttribute('position', new THREE.BufferAttribute(unquant(planes(h.p, h.v, 3, Uint16Array), 3, h.pr), 3));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(n, 4), 3, 0, true)); g.setAttribute('ao', new THREE.BufferAttribute(ao, 1, true));
  g.setAttribute('uv', new THREE.BufferAttribute(h.u === undefined ? new Float32Array(h.v * 2) : unquant(planes(h.u, h.v, 2, Uint16Array), 2, h.ur), 2));
  if (h.si !== undefined) { g.setAttribute('skinIndex', new THREE.BufferAttribute(bytes(h.si, h.v, 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(bytes(h.sw, h.v, 4), 4, true)); }
  if (h.c !== undefined) g.setAttribute('color', new THREE.BufferAttribute(bytes(h.c, h.v, 3), 3, true));
  g.setIndex(new THREE.BufferAttribute(planes(h.x, h.i, 1, Uint16Array), 1)); aimNormals(g, n); g.computeBoundingSphere(); return (cache[name] = g);
}
