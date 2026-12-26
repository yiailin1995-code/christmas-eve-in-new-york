/* Signed-distance sculpting helpers, used only when baking (node tools/bake.mjs) */
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const gauss = (x, s) => Math.exp(-(x * x) / (s * s));
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x -= cx; y -= cy; z -= cz; const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1; };
export const cap = (x, y, z, ax, ay, az, bx, by, bz, r1, r2 = r1) => { const ux = bx - ax, uy = by - ay, uz = bz - az, px = x - ax, py = y - ay, pz = z - az, t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz || 1), 0, 1); return Math.hypot(px - ux * t, py - uy * t, pz - uz * t) - mix(r1, r2, t); };
export const box = (x, y, z, hx, hy, hz, r) => { const a = Math.abs(x) - hx + r, b = Math.abs(y) - hy + r, c = Math.abs(z) - hz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; };
export const poly = (x, y, v) => { // signed distance to a 2-D polygon
  let d = 1e9, s = 1; for (let i = 0, j = v.length - 1; i < v.length; j = i++) { const ex = v[j][0] - v[i][0], ey = v[j][1] - v[i][1], wx = x - v[i][0], wy = y - v[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1); d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); const c1 = y >= v[i][1], c2 = y < v[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * Math.sqrt(d);
};
const hash = (i, j, k) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const L = (a, b, t) => a + (b - a) * t; return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w) * 2 - 1; };
export const axis = (a, b, step) => { const o = [a]; while (o.at(-1) < b) o.push(o.at(-1) + (typeof step === 'function' ? step(o.at(-1)) : step)); return o; };

// Surface nets on a grid whose spacing may vary along each axis
export function net(f, X, Y, Z, { eps = 0.0015, uv, skin, ao = f, aoR = 0.06, project = 2 } = {}) {
  const nx = X.length, ny = Y.length, nz = Z.length, at = (i, j, k) => i + nx * (j + ny * k), g = new Float32Array(nx * ny * nz), vid = new Int32Array(g.length).fill(-1);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[at(i, j, k)] = f(X[i], Y[j], Z[k]);
  const raw = [], pos = [], nor = [], uvs = [], si = [], sw = [], idx = [];
  const grad = (x, y, z) => { const a = f(x + eps, y, z) - f(x - eps, y, z), b = f(x, y + eps, z) - f(x, y - eps, z), c = f(x, y, z + eps) - f(x, y, z - eps), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * eps)]; };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0; const v = [];
    for (let q = 0; q < 8; q++) v.push(g[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
    for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); sx += mix(a & 1, b & 1, t); sy += mix((a >> 1) & 1, (b >> 1) & 1, t); sz += mix(a >> 2, b >> 2, t); c++; }
    if (!c) continue;
    let x = mix(X[i], X[i + 1], sx / c), y = mix(Y[j], Y[j + 1], sy / c), z = mix(Z[k], Z[k + 1], sz / c);
    raw.push(x, y, z); const lim = 0.45 * Math.min(X[i + 1] - X[i], Y[j + 1] - Y[j], Z[k + 1] - Z[k]);
    for (let q = 0; q < project; q++) { const n = grad(x, y, z), d = clamp(f(x, y, z) / Math.max(n[3], 0.4), -lim, lim) * 0.8; x -= n[0] * d; y -= n[1] * d; z -= n[2] * d; } // settle onto the true surface
    const n = grad(x, y, z); vid[at(i, j, k)] = pos.length / 3; pos.push(x, y, z);
    let o = 0; for (let q = 1; q <= 5; q++) { const h = (aoR * q) / 5; o += Math.max(0, h - ao(x + n[0] * h, y + n[1] * h, z + n[2] * h)) / h / q; } nor.push(n[0], n[1], n[2], clamp(1 - o * 0.62, 0, 1));
    if (uv) uvs.push(...uv(x, y, z, n)); if (skin) { const w = Object.entries(skin(x, y, z)).filter(e => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), t = w.reduce((s, e) => s + e[1], 0); for (let q = 0; q < 4; q++) { si.push(w[q] ? +w[q][0] : 0); sw.push(w[q] ? w[q][1] / t : 0); } }
  }
  const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[at(i, j, k)] < 0;
    if (s !== g[at(i + 1, j, k)] < 0) quad(vid[at(i, j - 1, k - 1)], vid[at(i, j, k - 1)], vid[at(i, j, k)], vid[at(i, j - 1, k)], !s);
    if (s !== g[at(i, j + 1, k)] < 0) quad(vid[at(i - 1, j, k - 1)], vid[at(i - 1, j, k)], vid[at(i, j, k)], vid[at(i, j, k - 1)], !s);
    if (s !== g[at(i, j, k + 1)] < 0) quad(vid[at(i - 1, j - 1, k)], vid[at(i, j - 1, k)], vid[at(i, j, k)], vid[at(i - 1, j, k)], !s);
  }
  // undo the settling wherever it folded the surface over itself, then even out normals and shading there
  const near = Array.from({ length: pos.length / 3 }, () => new Set()), bad = new Set(); for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]]; near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b); }
  const faceN = t => { const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], u = [0, 1, 2].map(i => pos[b + i] - pos[a + i]), v = [0, 1, 2].map(i => pos[c + i] - pos[a + i]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
  for (let pass = 0; pass < 4; pass++) { let n = 0; for (let t = 0; t < idx.length; t += 3) { const g = faceN(t), k = [idx[t], idx[t + 1], idx[t + 2]]; if (k.some(i => g[0] * nor[i * 4] + g[1] * nor[i * 4 + 1] + g[2] * nor[i * 4 + 2] < 0)) { n++; for (const i of k) { bad.add(i); for (let q = 0; q < 3; q++) pos[i * 3 + q] = mix(pos[i * 3 + q], raw[i * 3 + q], 0.6); } } } if (!n) break; }
  for (let pass = 0; pass < 3; pass++) { const snap = [...bad].map(i => { const q = [0, 0, 0, 0, 0, 0, 0]; for (const j of near[i]) { for (let c = 0; c < 3; c++) q[c] += pos[j * 3 + c]; for (let c = 0; c < 4; c++) q[3 + c] += nor[j * 4 + c]; } return [i, q.map(v => v / near[i].size)]; }); for (const [i, q] of snap) { const l = Math.hypot(q[3], q[4], q[5]) || 1; for (let c = 0; c < 3; c++) { pos[i * 3 + c] = mix(pos[i * 3 + c], q[c], 0.5); nor[i * 4 + c] = q[3 + c] / l; } nor[i * 4 + 3] = q[6]; } }
  const soft = near.map((s, i) => { let t = nor[i * 4 + 3] * 2, n = 2; for (const j of s) { t += nor[j * 4 + 3]; n++; } return t / n; }); soft.forEach((v, i) => { nor[i * 4 + 3] = v; });
  return { pos, nor, uv: uv && uvs, si: skin && si, sw: skin && sw, idx };
}
const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
export function merge(...ms) { const o = { pos: [], nor: [], uv: ms[0].uv && [], si: ms[0].si && [], sw: ms[0].sw && [], idx: [] }; for (const m of ms) { const b = o.pos.length / 3; for (const k of ['pos', 'nor', 'uv', 'si', 'sw']) if (o[k]) for (const v of m[k]) o[k].push(v); for (const v of m.idx) o.idx.push(v + b); } return o; }
