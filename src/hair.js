import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp, clamp } from './util.js';

/* Hair and fur as thin ribbons that follow the skull, then fall */
const C = [0, 0.152, -0.01], R = [0.0755, 0.087, 0.096], V = (x, y, z) => new THREE.Vector3(x, y, z);
const brow = p => 0.02 * clamp((p.z - 0.005) / 0.045, 0, 1), depth = (p, o) => Math.hypot((p.x - C[0]) / (R[0] + o), (p.y - C[1]) / (R[1] + o), (p.z - C[2]) / (R[2] + o + brow(p))); // the forehead stands proud of the skull
const out = p => V((p.x - C[0]) / R[0] ** 2, ((p.y - C[1]) / R[1] ** 2) * clamp((p.y - 0.08) / 0.09, 0, 1), (p.z - C[2]) / R[2] ** 2).normalize();

function ribbons(list) { // [{ pts, w, nrm? }]
  const pos = [], nor = [], uv = [], ao = [], idx = [], t = V(), s = V(), q = V();
  for (const { pts, w, nrm, id } of list) {
    const n = pts.length; pts.forEach((p, i) => {
      t.copy(pts[Math.min(i + 1, n - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize(); q.copy(nrm ? nrm[i] ?? nrm[0] : out(p)); s.crossVectors(t, q).normalize(); if (!Number.isFinite(s.x) || s.lengthSq() < 0.1) s.set(1, 0, 0);
      const v = i / (n - 1), h = w * (0.8 + 0.35 * Math.sin(Math.PI * v)) * (v > 0.55 ? 1 - ((v - 0.55) / 0.45) ** 1.6 * 0.82 : 1) * 0.5, b = pos.length / 3;
      for (const k of [-1, 1]) { pos.push(p.x + s.x * h * k, p.y + s.y * h * k, p.z + s.z * h * k); nor.push(q.x + s.x * k * 0.35, q.y + s.y * k * 0.35, q.z + s.z * k * 0.35); uv.push((k + 1) / 2, v); ao.push(id); }
      if (i < n - 1) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
const STYLE = {
  //        count  seg  length           width   lift
  short: { n: 900, s: 7, len: [0.045, 0.07], w: 0.015, lift: [0.009, 0.019] },
  bob: { n: 560, s: 11, floor: 0.028, w: 0.0135, lift: [0.006, 0.019] },
  long: { n: 620, s: 14, floor: -0.17, w: 0.0145, lift: [0.006, 0.02] },
  bun: { n: 460, s: 9, w: 0.0125, lift: [0.004, 0.008] },
  curly: { n: 950, s: 16, len: [0.045, 0.075], w: 0.006, lift: [0.014, 0.036] },
};
export function hairRibbons(style, lod = 0) {
  const S = STYLE[style], r = rng(21), list = [], n = Math.round(S.n / [1, 2.6, 7][lod]), wide = [1, 1.6, 2.4][lod], seg = lod ? Math.max(4, Math.round(S.s * 0.55)) : S.s;
  for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) {
    const y = lerp(-0.62, 1, Math.pow(r(), 0.8)), a = r() * 6.283, k = Math.sqrt(1 - y * y), p = V(C[0] + Math.sin(a) * k * R[0], C[1] + y * R[1], C[2] + Math.cos(a) * k * R[2]);
    const line = p.z - (p.y - 0.17) * 1.2; if (line > 0.066 - 0.16 * Math.max(0, Math.abs(p.x) - 0.045)) continue; // the hairline
    if (p.y < (style === 'curly' ? 0.06 : 0.085) && p.z > -0.02) continue; if (style === 'short' && p.y < 0.06) continue; i++;
    const id = r(), pts = [], lift = lerp(...S.lift, r()), side = p.x > 0.014 ? 1 : -1, d = V(); let q = p.clone(), L = S.len ? lerp(...S.len, r()) : 0;
    if (style === 'short') L *= p.y > 0.2 ? 1.25 : 0.8;
    const bun = V(0, 0.222, -0.075), curl = r() * 6.28, cr = lerp(0.006, 0.0105, r()), total = S.len ? L : style === 'bun' ? p.distanceTo(bun) * 1.12 : Math.max(0.05, (0.152 - S.floor) + Math.max(0, p.y - 0.152) * 1.5 + r() * 0.018 - 0.152 + Math.min(p.y, 0.152));
    for (let s = 0; s < seg; s++) {
      const v = s / (seg - 1), o = lift * Math.sin(Math.min(v * 2.2, 1) * 1.57), nrm = out(q);
      if (style === 'short') d.set(p.z > 0.0 && p.y > 0.17 ? 0.95 : side * 0.25 + p.x * 4, p.y > 0.2 ? 0 : -0.9, p.z > 0.0 && p.y > 0.17 ? 0.34 : p.z * 2 - 0.3); // swept across from the crown
      else if (style === 'bun') d.copy(bun).sub(q); else if (style === 'curly') d.copy(nrm).multiplyScalar(0.8).add(V(p.x * 5, -0.35, p.z * 3));
      else d.set(side * (q.z > 0.0 && Math.abs(q.x) < 0.074 ? 2.6 : Math.max(0, 1.1 - v * 2.6) * (q.y > 0.15 ? 1 : 0.1)), -1, q.y > 0.13 ? -0.35 + p.z * 1.5 : -0.12 * (p.z > 0 ? 1.8 : 0.2));
      const gap = depth(q, o); if (style !== 'curly' && gap < 1.12) d.addScaledVector(nrm, -d.dot(nrm)); d.normalize();
      const e = q.clone(); if (style === 'curly') { const t = v * 13 + curl, u = V(-d.z, 0, d.x).normalize(), w = d.clone().cross(u); e.addScaledVector(u, Math.cos(t) * cr * Math.min(1, v * 3)).addScaledVector(w, Math.sin(t) * cr * Math.min(1, v * 3)); }
      const f = depth(e, o); if (f < 1 || (style !== 'curly' && e.y > 0.1 && f < 1.15)) e.sub(V(...C)).multiplyScalar(1 / f).add(V(...C));
      if ((style === 'bob' || style === 'long') && e.y < 0.1) { const m = 0.077 + o * 0.7, b = Math.abs(e.x); if (e.z > -0.045 && b < m) e.x = side * m; if (style === 'bob' && e.y < 0.06) e.x -= side * (0.06 - e.y) * 0.28; if (e.z <= -0.045) e.z = Math.min(e.z, -0.075 - o * 0.6 - (style === 'long' ? Math.max(0, 0.06 - e.y) * 0.5 : 0)); }
      pts.push(e); q = (style === 'curly' ? q : e).clone().addScaledVector(d, total / (seg - 1));
    }
    if (pts[0].distanceTo(pts.at(-1)) > 0.004) list.push({ pts, w: S.w * wide * lerp(0.8, 1.2, r()), id });
  }
  return ribbons(list);
}
/* Tufts over a surface: at(u, v) gives [point, normal] */
export function furRibbons(at, count, len, w, lod = 0, droop = 0.4) {
  const r = rng(13), list = [], n = Math.round(count / [1, 3, 9][lod]), k = [1, 1.7, 2.6][lod];
  for (let i = 0; i < n; i++) { const [p, nn] = at(r(), r()), L = len * lerp(0.7, 1.25, r()), d = nn.clone().add(V(r() - 0.5, r() - 0.5 - droop, r() - 0.5).multiplyScalar(0.9)).normalize(); list.push({ pts: [0, 0.5, 1].map(v => p.clone().addScaledVector(d, v * L).add(V(0, -droop * L * 0.35 * v * v, 0))), nrm: [nn.clone().add(V(0, 0.25, 0)).normalize()], w: w * k * lerp(0.7, 1.2, r()), id: r() }); }
  return ribbons(list);
}

/* Barbered cuts. The sides are sculpted close; only the length on top is laid in locks. */
export const CROPS = new Set(['buzz', 'part', 'fringe', 'slick', 'curls']);
function crop(style, lod, lock, taper) {
  const r = rng(47), j = k => (r() - 0.5) * k, even = [10, 7, 5][lod], each = f => { for (let i = 0; i < even; i++) f(i / (even - 1) * 2 - 1, i); };
  const fat = [1, 1.35, 1.8][lod];
  // a point `lift` above the skull, in the direction given
  const on = (x, y, z, lift) => { const k = 1 / Math.hypot(x, y, z); return V(C[0] + x * k * (R[0] + lift), C[1] + y * k * (R[1] + lift), C[2] + z * k * (R[2] + lift)); };
  const strand = (w, t) => w * fat * Math.min(1, 0.35 + t * 4) * taper(t);
  if (style === 'part') for (let row = 0; row < (lod ? 1 : 2); row++) each(u => {
    // combed over from the part, the front lifted clear of the forehead
    const s = (u + 1) / 2 + row * 0.054, f = Math.max(0, 1 - s) ** 1.6, z = 0.86 - 1.5 * s;
    lock([on(0.5, 0.84, z - 0.14 * f, 0.009), on(0.3, 0.86, z, 0.0155 + 0.008 * f), on(-0.04, 0.88, z + 0.04 * f, 0.0175 + 0.013 * f), on(-0.42, 0.78, z - 0.04 * f + j(0.04), 0.017 + 0.008 * f),
      on(-0.76, 0.56, z * 0.86 - 0.1 * f, 0.0145), on(-0.93, 0.34 + j(0.08), z * 0.7 - 0.16 * f, 0.009)], t => strand(0.0094, t), 0.95, 18);
  });
  if (style === 'slick') for (let row = 0; row < (lod ? 1 : 2); row++) each(u => {
    const x = u * 0.62 + row * 0.066, d = 1 - u * u, at = (v, k, lift) => on(x * k, Math.sin(v) * Math.sqrt(1 - x * x * 0.8), Math.cos(v) * Math.sqrt(1 - x * x * 0.8), lift);
    lock([at(0.68 - 0.1 * u * u, 1, 0.008), at(0.86, 1.02, 0.0165 + 0.008 * d), at(1.2, 1.04, 0.0165 + 0.009 * d), at(1.65, 1.04, 0.0155 + 0.003 * d), at(2.15, 0.98, 0.0125), at(2.62 + j(0.1), 0.86, 0.0095), at(2.95 + j(0.2), 0.74, 0.006)],
      t => strand(0.0094, t), 0.95, 22);
  });
  if (style === 'fringe') {
    // brushed forward from the crown into uneven points above the brows
    for (let row = 0; row < (lod ? 1 : 2); row++) each(u => {
      const x = u * 0.06 + j(0.007) + row * 0.006, side = u * u, tip = x * 0.96 - 0.009 + j(0.012);
      lock([V(x * 0.5, 0.246 - 0.004 * side, -0.028), V(x * 0.86, 0.254 - 0.016 * side + j(0.005), 0.016), V(x, 0.234 - 0.015 * side, 0.066 - 0.016 * side),
        V(x * 1.02, 0.205 - 0.006 * side, 0.088 - 0.025 * side), V(tip, 0.181 - 0.012 * side + j(0.008) + row * 0.005, 0.0885 - 0.031 * side)], t => (0.0108 - row * 0.002) * fat * taper(t), 0.72, 14);
    });
    if (!lod) for (let i = 0; i < 9; i++) { const a = 2.2 + i * 0.36 + j(0.2), s = Math.sin(a), c = Math.cos(a); lock([V(0, 0.249, -0.02), V(s * 0.036, 0.244, -0.02 + c * 0.044), V(s * 0.066, 0.217 + j(0.006), -0.014 + c * 0.08), V(s * 0.077, 0.184 + j(0.012), -0.012 + c * 0.096)], t => 0.0105 * taper(t), 0.7, 10); }
  }
  if (style === 'curls') {
    const n = [95, 48, 22][lod], g = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.5) / n * 0.66, k = Math.sqrt(1 - y * y), a = i * g, p = V(C[0] + Math.sin(a) * k * (R[0] + 0.01), C[1] + y * (R[1] + 0.012), C[2] + 0.004 + Math.cos(a) * k * (R[2] + 0.006));
      if (p.z - (0.074 + (p.y - 0.174) * 1.2) > 0.012) continue;
      const q = out(p), u = V(-q.z, 0.3, q.x).normalize(), w = q.clone().cross(u), turn = r() * 6.28, rad = lerp(0.0085, 0.0125, r()) * (lod ? 1.2 : 1), dir = r() > 0.5 ? 1 : -1;
      lock(Array.from({ length: 8 }, (_, s) => { const b = turn + dir * s * 0.95, e = rad * (1 - s * 0.055); return p.clone().addScaledVector(u, Math.cos(b) * e).addScaledVector(w, Math.sin(b) * e).addScaledVector(q, s * 0.0013 - 0.002); }), t => 0.0056 * fat * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1))), 1, 11);
    }
  }
}

/* Tapered locks follow a curved centre line. The cylindrical UVs stay aligned
   with the fibres through bends, including the crossings of a plait. */
export function hairLocks(style, lod) {
  const pos = [], uv = [], ao = [], idx = [], ties = [];
  const radial = [10, 7, 5][lod], detail = [1, .65, .4][lod];
  function lock(points, radius, aspect = 1, length = 12) {
    const path = new THREE.CatmullRomCurve3(points);
    const n = Math.max(5, Math.round(length * detail)), first = pos.length / 3;
    const {normals, binormals} = path.computeFrenetFrames(n, false);
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = path.getPointAt(t), r = radius(t);
      for (let j = 0; j <= radial; j++) {
        const a = 2 * Math.PI * j / radial;
        const q = p.clone().addScaledVector(normals[i], r * Math.cos(a)).addScaledVector(binormals[i], r * aspect * Math.sin(a));
        pos.push(q.x, q.y, q.z); uv.push(1 + j / radial, t); ao.push(.73 + .26 * Math.min(1, 3 * t));
        if (j < radial && i < n) {
          const b = first + i * (radial + 1) + j, c = b + radial + 1;
          idx.push(b, b + 1, c, b + 1, c + 1, c);
        }
      }
    }
  }
  function tie(x, y, z, r, angle) {
    ties.push(new THREE.TorusGeometry(r, .0034, lod ? 4 : 7, lod ? 10 : 20)
      .rotateX(Math.PI / 2).rotateZ(angle).translate(x, y, z));
  }
  const taper = t => .04 + .96 * (1 - Math.pow(t, 2.8));
  const swept = style === 'short';
  if (CROPS.has(style)) crop(style, lod, lock, taper);
  else if (lod < 2) for (const s of [-1, 1]) {
    // A side part with a fine, shorter layer between the main locks.
    const part = swept ? -.024 : style === 'pony' ? -.009 : .013;
    for (let i = 0; i < (lod ? 3 : 5); i++) {
      const v = i * .0028, end = swept ? .151 : style === 'bun' ? .125 : .092;
      lock([V(part, .236, .025), V(part + s * .009, .216 + v, .073 - v),
        V(s * .047, .187 + v, .083 - v), V(s * (.068 + v * .5), .161 + v, .061 - v),
        V(s * (.074 + v * .24), end + v * 1.2, .032 - v)], t => (.0085 - .0007 * i) * taper(t), .74);
    }
    if (style === 'pony') {
      // Loose tendrils frame the face even when the tail is out of view.
      for (let i = 0; i < 3; i++) {
        const x = .071 + .005 * i;
        lock([V(s * .055, .185, .058), V(s * x, .142, .064 - .005 * i),
          V(s * (x + .006), .099, .058), V(s * (x - .004), .076, .069),
          V(s * (x + .005), .034 + .008 * i, .068)], t => .0076 * taper(t), .7);
      }
    }
    if (style === 'long' || style === 'bob') {
      for (let i = 0; i < 4; i++) {
        const x = .08 + .004 * i;
        lock([V(s * .06, .193, .042), V(s * x, .138, .052 - .006 * i),
          V(s * (x + .006), .083, .041 - .005 * i), V(s * (x - .003), .046, .056 - .006 * i),
          V(s * (.07 + .006 * i), (style === 'long' ? -.019 : .014) + i * .006, .061 - .003 * i)],
          t => .008 * taper(t), .78);
      }
    }
  }
  if (style === 'braids') for (const s of [-1, 1]) {
    // The strands alternate over and under in a figure eight.
    const axis = new THREE.CatmullRomCurve3([V(.059, .131, -.036), V(.085, .088, .005),
      V(.093, .05, .053), V(.092, .013, .086), V(.082, -.046, .101), V(.075, -.089, .103)]);
    for (let k = 0; k < 3; k++) {
      const pts = Array.from({length: 55}, (_, i) => {
        const t = i / 54, p = axis.getPointAt(t), a = 5.4 * Math.PI * t + k * 2 * Math.PI / 3;
        const r = .011 * (1 - .48 * t) * Math.min(1, 12 * (1 - t));
        return V(s * (p.x + Math.cos(a) * r), p.y, p.z + Math.sin(2 * a) * r * .71);
      });
      lock(pts, t => .0118 * (1 - .46 * t), .98, 65);
    }
    tie(s * .075, -.087, .103, .0095, -.15 * s);
    for (let i = -1; i <= 1; i++) lock([V(s * .075, -.086, .103), V(s * (.075 + i * .005), -.104, .104),
      V(s * (.071 + i * .009), -.128 - .005 * i, .098)], t => .0074 * taper(t), .85, 7);
  }
  if (style === 'pony') {
    tie(0, .095, -.129, .024, 0);
    for (let i = 0; i < (lod === 2 ? 5 : 9); i++) {
      const a = i * 2.4, x = Math.cos(a), z = Math.sin(a);
      lock([V(.02*x, .157, -.087), V(.009*x, .096, -.127 + .009*z),
        V(.025*x, .057, -.157 + .016*z), V(.025*x, -.023, -.174 + .016*z),
        V(.021*x - .011, -.094, -.155 + .013*z), V(.019*x + .008, -.16 + .022*z, -.146 + .006*z)],
        t => (.013 + .003*x) * taper(t), 1, 19);
    }
  }
  if (!pos.length) return { hair: null, ties: null };
  const hair = new THREE.BufferGeometry();
  hair.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hair.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  hair.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1));
  hair.setIndex(idx); hair.computeVertexNormals();
  const bands = ties.length ? mergeGeometries(ties) : null;
  if (bands) bands.setAttribute('ao', new THREE.Float32BufferAttribute(new Float32Array(bands.attributes.position.count).fill(1), 1));
  return { hair, ties: bands };
}
