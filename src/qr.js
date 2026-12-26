/* A small QR code maker (text up to 213 bytes, medium error correction), so invitations never pass through anyone else's service. */
const EC = [, [10, 16], [16, 28], [26, 44], [18, 32, 32], [24, 43, 43], [16, 27, 27, 27, 27], [18, 31, 31, 31, 31], [22, 38, 38, 39, 39], [22, 36, 36, 36, 37, 37], [26, 43, 43, 43, 43, 44]];
const ALIGN = [, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 285; }
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
function remainder(data, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const next = new Array(g.length + 1).fill(0); g.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, EXP[i]); }); g = next; }
  const r = [...data, ...new Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const k = r[i]; if (k) for (let j = 0; j < g.length; j++) r[i + j] ^= mul(g[j], k); }
  return r.slice(data.length);
}
const bch = (v, poly, n) => { let r = v << n; const top = Math.floor(Math.log2(poly)); for (let i = 31 - Math.clz32(r || 1); i >= top; i--) if ((r >> i) & 1) r ^= poly << (i - top); return (v << n) | r; };
const MASKS = [(r, c) => (r + c) % 2, r => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2];

export function qr(text) {
  const bytes = new TextEncoder().encode(text); let v = 1; const room = n => EC[n].slice(1).reduce((a, b) => a + b, 0), head = n => (n > 9 ? 3 : 2);
  while (v < 11 && bytes.length + head(v) > room(v)) v++; if (v > 10) throw new Error('too long for a QR code');
  const bits = [], put = (x, n) => { while (n--) bits.push((x >> n) & 1); }, total = room(v);
  put(4, 4); put(bytes.length, v > 9 ? 16 : 8); for (const b of bytes) put(b, 8); put(0, Math.min(4, total * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 0; data.length < total; p ^= 1) data.push(p ? 17 : 236);
  const [n, ...sizes] = EC[v], blocks = []; let at = 0; for (const s of sizes) blocks.push(data.slice(at, (at += s))); const checks = blocks.map(b => remainder(b, n)), out = [];
  for (let i = 0; i < Math.max(...sizes); i++) for (const b of blocks) if (i < b.length) out.push(b[i]); for (let i = 0; i < n; i++) for (const c of checks) out.push(c[i]);

  const N = v * 4 + 17, m = Array.from({ length: N }, () => new Array(N).fill(null)), set = (r, c, d) => { if (r >= 0 && c >= 0 && r < N && c < N) m[r][c] = d ? 1 : 0; };
  for (const [r0, c0] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) { const d = Math.max(Math.abs(r - 3), Math.abs(c - 3)); set(r0 + r, c0 + c, d < 2 || d === 3); }
  for (const r of ALIGN[v]) for (const c of ALIGN[v]) if (m[r][c] === null) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) set(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  for (let i = 8; i < N - 8; i++) m[6][i] = m[i][6] = 1 - (i % 2);
  if (v > 6) { const x = bch(v, 0x1f25, 12); for (let i = 0; i < 18; i++) { const a = Math.floor(i / 3), b = N - 11 + (i % 3); m[a][b] = m[b][a] = (x >> i) & 1; } }
  const format = k => { // medium correction is 00
    const x = bch(k, 0x537, 10) ^ 0x5412;
    for (let i = 0; i < 15; i++) { const d = (x >> i) & 1; m[i < 6 ? i : i < 8 ? i + 1 : N - 15 + i][8] = d; m[8][i < 8 ? N - 1 - i : i < 9 ? 7 : 14 - i] = d; } m[N - 8][8] = 1;
  };
  format(0); const free = m.map(r => r.map(x => x === null)); let i = 0;
  for (let c = N - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let k = 0; k < N; k++) for (const x of [c, c - 1]) { const r = up ? N - 1 - k : k; if (free[r][x]) { m[r][x] = i < out.length * 8 ? (out[i >> 3] >> (7 - (i % 8))) & 1 : 0; i++; } } }
  const flip = k => { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (free[r][c] && !MASKS[k](r, c)) m[r][c] ^= 1; };
  const cost = () => { // long runs, solid squares and uneven ink are harder to scan
    let s = 0, dark = 0; for (let a = 0; a < N; a++) for (const at of [b => m[a][b], b => m[b][a]]) { let run = 1; for (let b = 1; b <= N; b++) { if (b < N && at(b) === at(b - 1)) run++; else { if (run > 4) s += run - 2; run = 1; } } }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { dark += m[r][c]; if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) s += 3; } return s + Math.abs(dark / N / N - 0.5) * 200;
  };
  let best = 0, low = Infinity; for (let k = 0; k < 8; k++) { flip(k); format(k); const s = cost(); if (s < low) { low = s; best = k; } flip(k); }
  flip(best); format(best); return m;
}
