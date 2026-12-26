import { clamp, mix, smooth, gauss, smin, smax, ell, cap, box, poly, noise, axis, net, merge } from './sdf.mjs';

/* ---------- rig, in metres. Bind pose: arms held 1 radian away from the body ---------- */
export const RIG = { hip: 0.95, shoulder: [0.162, 1.392, -0.012], upper: 0.275, fore: 0.245, leg: [0.088, 0.915, 0], thigh: 0.415, shin: 0.4, head: [0, 1.5, 0.004], bind: 1.0 };
const S = RIG.shoulder, A = [Math.sin(RIG.bind), -Math.cos(RIG.bind)], EL = [S[0] + A[0] * RIG.upper, S[1] + A[1] * RIG.upper], WR = [EL[0] + A[0] * RIG.fore, EL[1] + A[1] * RIG.fore];
const along = (x, y) => (x - S[0]) * A[0] + (y - S[1]) * A[1]; // distance down the arm
const ang = (x, y, z) => Math.atan2((x - S[0]) * -A[1] + (y - S[1]) * A[0], z - S[2]);
export const B = { hips: 0, body: 1, aRm: 2, aR: 3, eRm: 4, eR: 5, aLm: 6, aL: 7, eLm: 8, eL: 9, lRm: 10, lR: 11, nRm: 12, nR: 13, lLm: 14, lL: 15, nLm: 16, nL: 17 };
const chain = (s, k, w = 1, o = {}) => { for (let i = 0; i < k.length - 1; i++) if (s <= k[i + 1][0] || i === k.length - 2) { const t = clamp((s - k[i][0]) / (k[i + 1][0] - k[i][0]), 0, 1); o[k[i][1]] = (o[k[i][1]] || 0) + w * (1 - t); o[k[i + 1][1]] = (o[k[i + 1][1]] || 0) + w * t; break; } return o; };

const trunk = (x, y, z) => { // x >= 0
  let d = ell(x, y, z, 0, 1.3, -0.006, 0.158, 0.17, 0.108); d = smin(d, ell(x, y, z, 0, 1.1, 0, 0.142, 0.17, 0.1), 0.1); d = smin(d, ell(x, y, z, 0, 0.95, -0.004, 0.16, 0.13, 0.115), 0.1);
  return smin(d, cap(x, y, z, 0, 1.428, -0.014, 0.135, 1.383, -0.014, 0.058, 0.05), 0.085);
};
const arm = (x, y, z, r0, r1, r2, len = RIG.upper + RIG.fore) => smin(cap(x, y, z, S[0], S[1], S[2], EL[0], EL[1], S[2], r0, r1), cap(x, y, z, EL[0], EL[1], S[2], S[0] + A[0] * len, S[1] + A[1] * len, S[2] + 0.006, r1, r2), 0.02);
const coatSkin = long => (X, y, z) => {
  const x = Math.abs(X), side = X < 0 ? 'R' : 'L', a = smooth(-0.035, 0.03, trunk(x, y, z) - arm(x, y, z, 0.05, 0.045, 0.04)), o = {};
  chain(along(x, y), [[-0.1, B.body], [-0.005, B[`a${side}m`]], [0.09, B[`a${side}`]], [0.2, B[`a${side}`]], [0.275, B[`e${side}m`]], [0.35, B[`e${side}`]]], a, o);
  const b = 1 - a, up = smooth(0.92, 1.12, y), leg = long ? smooth(0.95, 0.55, y) * 0.62 : smooth(0.95, 0.75, y) * 0.35, l = smooth(-0.1, 0.1, X);
  o[B.body] = (o[B.body] || 0) + b * up; o[B.hips] = (o[B.hips] || 0) + b * (1 - up) * (1 - leg); o[B.lR] = b * (1 - up) * leg * (1 - l); o[B.lL] = b * (1 - up) * leg * l; return o;
};
const folds = (s, x, y, z) => 0.0055 * gauss(s - RIG.upper, 0.075) * Math.sin(s * 120 + 3 * noise(x * 14, y * 14, z * 22)) + 0.0035 * noise(x * 16, y * 16, z * 16);

/* ---------- coats ---------- */
const baffle = (t, per) => Math.sqrt(Math.abs(Math.sin((Math.PI * t) / per)));
function puffer(X, y, z) {
  const x = Math.abs(X), s = along(x, y), th = Math.atan2(z, x);
  const hem = smooth(0.93, 0.87, y), n = noise(x * 9, y * 9, z * 9);
  let t = trunk(x, y, z) - 0.03 + hem * 0.016; t = smax(t, 0.862 - y, 0.02);
  const seam = baffle(y + 0.004 * n + 0.004, 0.078); t -= 0.021 * (seam - 0.45) + 0.0032 * Math.sin(th * 34 + 7 * n) * (1 - seam);
  const sv = baffle(s + 0.003 * n + 0.03, 0.074), a = arm(x, y, z, 0.06, 0.057, 0.047, 0.505) - 0.02 * (sv - 0.45) - 0.003 * Math.sin(ang(x, y, z) * 16 + 7 * n) * (1 - sv);
  let d = smin(t, smax(a, s - 0.52, 0.012), 0.035); d = smin(d, arm(x, y, z, 0.03, 0.04, 0.043, 0.535), 0.008); // ribbed cuff peeking out
  const cy = y - z * 0.16, R = Math.hypot(x * 0.97, z + 0.004), ring = Math.hypot(Math.max(Math.abs(R - mix(0.094, 0.09, smooth(1.44, 1.53, y))) - 0.004, 0), Math.max(Math.abs(cy - 1.465) - 0.034, 0)) - 0.0145 - 0.004 * baffle(cy + 0.028, 0.06);
  d = smin(d, ring, 0.022);
  const hx = x / 0.135, hood = ell(x, y, z, 0, 1.452 - 0.03 * hx * hx, -0.128 + 0.07 * hx * hx, 0.125, 0.066, 0.04) - 0.004 * Math.sin(y * 70 + x * 25 + 3 * n); d = smin(d, hood, 0.02);
  if (z > 0) { d = Math.max(d, 0.0075 - Math.hypot(x, d + 0.0005)); const p = Math.abs(poly(x, y, [[0.085, 0.985], [0.13, 1.09], [0.134, 1.088], [0.089, 0.983]])); d += 0.004 * gauss(p, 0.005); }
  return d * 0.8;
}
const LAPEL = [[0.0, 1.155], [0.052, 1.275], [0.1, 1.372], [0.072, 1.392], [0.108, 1.412], [0.082, 1.478], [0.05, 1.5], [0.03, 1.38]];
function wool(X, y, z) {
  const x = Math.abs(X), s = along(x, y), th = Math.atan2(x, z), n = noise(x * 5 + 3, y * 5, z * 5), down = smooth(1.06, 0.55, y);
  let t = trunk(x, y, z) - 0.02;
  const rx = mix(0.148, 0.214, down), rz = mix(0.113, 0.17, down), sk = (Math.hypot(x / rx, z / rz) - 1) * Math.min(rx, rz) - down * 0.011 * Math.sin(th * 6.5 + 2.4 * n) ; t = smin(t, smax(sk, y - 1.08, 0.07), 0.07);
  t = smax(t, 0.515 + 0.004 * n - y, 0.008); t += 0.0025 * n;
  const a = arm(x, y, z, 0.057, 0.052, 0.047, 0.52) - folds(s, x, y, z); let d = smin(t, smax(a, s - 0.53, 0.008), 0.04); const base = d;
  d -= 0.0045 * smooth(0.43, 0.44, s) * smooth(0.475, 0.465, s) * (a < t ? 1 : 0);
  const collar = Math.hypot(Math.max(Math.abs(Math.hypot(x * 0.97, z + 0.006) - mix(0.112, 0.088, smooth(1.43, 1.51, y))) - 0.003, 0), Math.max(Math.abs(y + z * 0.22 - 1.472) - 0.03, 0)) - 0.0085; d = smin(d, smax(collar, z - 0.085, 0.02), 0.014);
  if (z > 0) {
    const lp = poly(x, y, LAPEL), vee = x - mix(0, 0.05, smooth(1.155, 1.5, y) ** 0.9); if (y > 1.155) d += 0.011 * smooth(0.003, -0.006, vee); d -= 0.0085 * smooth(0.005, -0.004, lp) + 0.002 * gauss(lp + 0.004, 0.006); // lapels over a knitted neckline
    if (y < 1.2) d -= 0.0055 * smooth(-0.052, -0.049, X) * smooth(0.12, 0.02, X); // right over left
    d -= 0.006 * smooth(0.005, -0.005, box(x - 0.108, y - 0.985 - (x - 0.108) * 0.14, 0, 0.052, 0.018, 1, 0.005));
  } else if (y < 0.86) d += 0.006 * gauss(X, 0.004); // back vent
  return d * 0.85;
}
function parka(X, y, z) {
  const x = Math.abs(X), s = along(x, y), n = noise(x * 8, y * 8 + 5, z * 8), n2 = noise(x * 18, y * 18, z * 18), waist = gauss(y - 1.075, 0.028);
  let t = trunk(x, y, z) - 0.033 - 0.016 * smooth(1.04, 0.8, y); t = smax(t, 0.725 - y, 0.012); t += waist * (0.014 + 0.004 * Math.sin(Math.atan2(z, x) * 30 + 4 * n)) + 0.005 * n + 0.0025 * n2;
  const a = arm(x, y, z, 0.062, 0.06, 0.051, 0.51) - folds(s, x, y, z) * 1.3; let d = smin(t, smax(a, s - 0.52, 0.012), 0.04); d = smin(d, arm(x, y, z, 0.03, 0.04, 0.043, 0.54), 0.008); const base = d;
  const hx = x / 0.15, hood = ell(x, y, z, 0, 1.462 - 0.035 * hx * hx, -0.12 + 0.1 * hx * hx, 0.15, 0.078, 0.05) - 0.005 * Math.sin(y * 55 + x * 22 + 3 * n); d = smin(d, hood, 0.025);
  const R = Math.hypot(x * 0.97, z), ring = Math.hypot(Math.max(Math.abs(R - 0.095) - 0.004, 0), Math.max(Math.abs(y - z * 0.15 - 1.463) - 0.032, 0)) - 0.0125; d = smin(d, ring, 0.025);
  if (z > 0) {
    d -= 0.007 * smooth(0.0365, 0.0315, Math.abs(X - 0.005)) * smooth(1.47, 1.45, y);
    d -= 0.013 * smooth(0.003, -0.004, box(x - 0.112, y - 0.885, 0, 0.056, 0.072, 1, 0.012)) + 0.006 * smooth(0.005, -0.005, box(x - 0.112, y - 0.94, 0, 0.06, 0.022, 1, 0.006));
  }
  return d * 0.85;
}
const COATS = { puffer, wool, parka };
// fastenings sit on the coat's surface: march in from the front to find it
const front = (f, x, y) => { let z = 0.4; for (let i = 0; i < 90; i++) { const d = f(x, y, z); if (d < 0.0004) break; z -= d * 0.7; } return z; };

/* ---------- trousers, boots, hands ---------- */
const LX = RIG.leg[0], KY = RIG.leg[1] - RIG.thigh;
function jeans(X, y, z) {
  const x = Math.abs(X), n = noise(x * 12, y * 12, z * 12), kz = 0.012;
  let d = smin(cap(x, y, z, LX, 0.9, -0.004, LX + 0.004, KY, kz, 0.089, 0.062), cap(x, y, z, LX + 0.004, KY, kz, LX + 0.006, 0.12, -0.01, 0.064, 0.0745), 0.03); d = smin(d, ell(x, y, z, 0, 0.95, -0.004, 0.155, 0.12, 0.11), 0.05);
  d -= 0.0045 * gauss(y - KY, 0.07) * Math.sin(y * 115 + 4 * n + z * 20) + 0.005 * gauss(y - 0.22, 0.06) * Math.sin(y * 105 + x * 30 + 3 * n) + 0.0035 * gauss(y - 0.86, 0.06) * Math.sin((y + x * 0.7) * 100 + 3 * n) + 0.002 * n;
  d -= 0.0018 * gauss(x - LX - 0.066 - 0.0 * y, 0.004); return smax(d, 0.148 - 0.12 * z - y, 0.006) * 0.85;
}
const legSkin = (X, y, z) => { const o = {}, l = smooth(-0.03, 0.03, X); for (const [side, w] of [['R', 1 - l], ['L', l]]) chain(0.915 - y, [[-0.05, B.hips], [0.03, B[`l${side}m`]], [0.12, B[`l${side}`]], [0.33, B[`l${side}`]], [0.415, B[`n${side}m`]], [0.5, B[`n${side}`]]], w, o); return o; };
function boot(X, y, z) {
  const x = Math.abs(X) - LX - 0.006, n = noise(x * 20, y * 20, z * 20), zz = z + 0.012, w = mix(0.85, 1, smooth(0.0, 0.1, zz));
  let d = cap(x, y, zz, 0, 0.23, 0, 0, 0.1, 0.0, 0.06, 0.053); d = smin(d, cap(x / w, y, zz, 0, 0.056, -0.015, 0.002, 0.048, 0.135, 0.046, 0.043), 0.06); d -= 0.0025 * gauss(y - 0.115, 0.03) * Math.sin(y * 160 + zz * 60 + 3 * n);
  d = smax(d, y - 0.232, 0.006); d = Math.max(d, 0.022 - y); d = Math.min(d, Math.max(Math.abs(d - 0.002) - 0.002, Math.abs(zz - 0.118 + 0.4 * (y - 0.05)) - 0.0025)); // toe cap
  for (let i = 0; i < 6; i++) { const yy = 0.098 + i * 0.023, f = 0.092 - i * 0.0085 + (i < 2 ? (2 - i) * 0.02 : 0), k = i % 2 ? 1 : -1; d = smin(d, cap(x, y, zz, -0.019, yy - 0.006 * k, f - 0.008 - (i > 2 ? 0.02 : 0.018), 0.019, yy + 0.006 * k, f - 0.008 - (i > 2 ? 0.02 : 0.018), 0.0042), 0.002); }
  const pl = Math.hypot(x / 0.052, (zz - 0.06) / 0.128), sole = Math.max((pl - 1) * 0.052 - 0.002 * Math.abs(Math.sin(zz * 190)) * (y < 0.016 ? 1 : 0), Math.abs(y - 0.0125) - 0.0125, (zz > 0.035 && zz < 0.06 ? 0.006 : 0) - y); return Math.min(d, sole) * 0.85;
}
const FINGERS = [[0.029, 0.072], [0.0095, 0.08], [-0.0105, 0.074], [-0.029, 0.058]];
// wrist at the origin, fingers down −y, palm toward +x, thumb toward +z
const POSES = {
  rest: [[0.55, 0.62, 0.68, 0.75], 0.2, [[0.014, -0.062, 0.046], [0.022, -0.09, 0.05]]],
  open: [[0.06, 0.04, 0.06, 0.1], 1, [[0.004, -0.058, 0.062], [0.004, -0.084, 0.083]]],
  vee: [[0.03, 0.02, 1.72, 1.78], 1.55, [[0.03, -0.068, 0.022], [0.036, -0.088, -0.004]]],
};

// Both silhouettes follow the same finger joints. The bare model has a
// narrower wrist, distinct knuckles, a fleshy thumb pad and tapered digits.
const hand = ([curls, spread, thumb], bare) => {
  const bones = [];
  FINGERS.forEach(([fz, len], i) => {
    let p = [.001, -.1, fz], a = curls[i] * .55;
    const sp = spread * (1.5 - i) * .12;
    const radii = i === 3 ? [.009, .0078, .007, .0063] : [.0098, .0086, .0076, .007];
    [.45, .3, .25].forEach((fraction, k) => {
      const l = len * fraction, q = [p[0] + Math.sin(a) * l, p[1] - Math.cos(a) * l, p[2] + sp * l * 1.6];
      bones.push({ p, q, a:bare ? radii[k] : .0112 - k*.0007, b:bare ? radii[k+1] : .0105 - k*.0007, blend:k ? .003 : .007 });
      p = q;
      a += curls[i] * .85;
    });
  });
  return (x, y, z) => {
    let d;
    if (bare) {
      d = box(x-.001, y+.064, z, .013, .037, .038, .012);
      d = smin(d, cap(x, y, z, 0,.03,0, 0,-.037,0, .025,.018), .018);
      d = smin(d, ell(x, y, z, .009,-.052,.019, .013,.031,.017), .007);
      for (const [fz] of FINGERS) d = smin(d, ell(x,y,z, -.008,-.091,fz, .006,.011,.008), .004);
    } else {
      d = box(x-.002,y+.056,z,.0165,.05,.0415,.0155);
      d = smin(d, cap(x,y,z, 0,.03,0, 0,-.02,0, .031,.028), .02);
    }
    for (const bone of bones) d = smin(d, cap(x,y,z, ...bone.p, ...bone.q, bone.a, bone.b), bone.blend);
    d = smin(d, cap(x,y,z, .004,-.028,.026, ...thumb[0], bare ? .012 : .0165, bare ? .0105 : .0125), .014);
    d = smin(d, cap(x,y,z, ...thumb[0], ...thumb[1], bare ? .0102 : .0122, bare ? .008 : .0098), .004);
    return (bare ? d : d - .0012 * Math.abs(Math.sin(y*260)) * smooth(-.005,.01,y)) * .9;
  };
};
const hands = bare => Object.fromEntries(Object.entries(POSES).map(([name, pose]) => [name, hand(pose, bare)]));
const HANDS = hands(false), BARE = hands(true);

/* ---------- head. Origin at the top of the neck, +z forward, chin at y .012, crown at .238 ---------- */
export const EYE = [0.0312, 0.1225, 0.0728, 0.0122];
export const face = (X, y, z) => {
  const x = Math.abs(X);
  let d = ell(x, y, z, 0, 0.152, -0.01, 0.0755, 0.087, 0.096);
  d = smin(d, ell(x, y, z, 0, 0.15, 0.04, 0.059, 0.055, 0.0485), 0.05); // forehead
  d = smin(d, ell(x, y, z, 0, 0.083, 0.032, 0.0545, 0.07, 0.0525), 0.045); // mid face
  d = smin(d, cap(x, y, z, 0.05, 0.062, 0.0, 0.015, 0.0235, 0.063, 0.0165, 0.0125), 0.032); // jaw
  d = smin(d, ell(x, y, z, 0, 0.0225, 0.0705, 0.0175, 0.0125, 0.0135), 0.022); // chin
  d = smin(d, ell(x, y, z, 0.044, 0.096, 0.053, 0.0205, 0.015, 0.0205), 0.03); // cheekbones
  d = smin(d, ell(x, y, z, 0.03, 0.074, 0.06, 0.02, 0.022, 0.0215), 0.025); // cheeks
  d = smin(d, cap(x, y, z, 0.01, 0.1415, 0.0835, 0.045, 0.1425, 0.068, 0.0065, 0.0065), 0.022); // brow
  d = smax(d, -ell(x, y, z, 0.0315, 0.1235, 0.0975, 0.0185, 0.0125, 0.0165), 0.016); // sockets
  const nb = cap(x, y, z, 0, 0.131, 0.0835, 0, 0.0895, 0.1025, 0.0062, 0.0082); d = smin(d, nb, 0.016);
  let nose = ell(x, y, z, 0, 0.0845, 0.1065, 0.0098, 0.0088, 0.0098); nose = smin(nose, ell(x, y, z, 0.0108, 0.0815, 0.0955, 0.0065, 0.0068, 0.0098), 0.007); d = smin(d, nose, 0.0095);
  d = smax(d, -ell(x, y, z, 0.0062, 0.0743, 0.1005, 0.0034, 0.0032, 0.0052), 0.003);
  d = smin(d, ell(x, y, z, 0, 0.0565, 0.0795, 0.0265, 0.0195, 0.0155), 0.016); // muzzle
  d = smax(d, -cap(x, y, z, 0, 0.0725, 0.1015, 0, 0.0655, 0.1015, 0.002), 0.004); // philtrum
  const up = smin(cap(x, y, z, 0.0035, 0.0607, 0.0926, 0.012, 0.0597, 0.0899, 0.0037, 0.0034), cap(x, y, z, 0.012, 0.0597, 0.0899, 0.0262, 0.0576, 0.0796, 0.0034, 0.0014), 0.003);
  const lo = smin(cap(x, y, z, 0, 0.0525, 0.0908, 0.0105, 0.0529, 0.0884, 0.0044, 0.004), cap(x, y, z, 0.0105, 0.0529, 0.0884, 0.0246, 0.0567, 0.08, 0.004, 0.0014), 0.003);
  d = smin(d, up, 0.0045); d = smin(d, lo, 0.005); d = smax(d, -ell(x, y, z, 0, 0.0405, 0.0915, 0.014, 0.004, 0.0035), 0.009);
  d = smax(d, -Math.min(cap(x, y, z, 0, 0.0567, 0.0985, 0.012, 0.0564, 0.0952, 0.0011), cap(x, y, z, 0.012, 0.0564, 0.0952, 0.0252, 0.0578, 0.083, 0.0011)), 0.0026); // lip line
  d += 0.0011 * gauss(cap(x, y, z, 0.021, 0.08, 0.086, 0.033, 0.056, 0.076, 0.001), 0.0045); // smile fold
  // lids wrap the eyeball, opened by an almond
  const ex = x - EYE[0], ey = y - EYE[1], ez = z - EYE[2], ball = Math.hypot(ex * 0.97, ey, ez) - 0.01405; d = smin(d, smax(ball, -(z - 0.068), 0.004), 0.0048);
  const tilt = ey - ex * 0.07, al = Math.max(Math.hypot(ex, tilt + 0.0176) - 0.0232, Math.hypot(ex, tilt - 0.0232) - 0.0272); d = smax(d, -Math.max(al, 0.074 - z), 0.0009);
  d = smax(d, -Math.max(Math.abs(Math.hypot(ex, tilt + 0.0158) - 0.0243) - 0.0002, 0.078 - z, Math.abs(ex) - 0.0135, -ey), 0.0022); // lid crease
  // ears
  const eX = x - 0.0765 - (0.02 - z) * 0.0 , ea = y - 0.113 - (z + 0.013) * 0.22, er = z + 0.016 + 0.1 * (y - 0.11); let e = ell(eX - 0.18 * Math.max(0, -er), ea, er, 0, 0, 0, 0.0062, 0.0315, 0.0178); e = smax(e, -ell(eX - 0.0068 - 0.18 * Math.max(0, -er), ea - 0.002, er, 0, 0, 0, 0.0046, 0.0235, 0.0118), 0.004); e = smin(e, ell(eX, ea, er, 0.001, -0.002, 0.0075, 0.004, 0.009, 0.004), 0.004); d = smin(d, e, 0.006);
  d = smin(d, cap(x, y, z, 0, -0.1, -0.022, 0, 0.06, -0.018, 0.054, 0.051), 0.022); return d * 0.92;
};
// the visitors' own head: round and simple, as they have always been
const round = (X, y, z) => { const x = Math.abs(X); let d = smin(ell(x, y, z, 0, 0.155, 0, 0.128, 0.148, 0.132), ell(x, y, z, 0, 0.095, 0.025, 0.094, 0.088, 0.1), 0.035); d = smin(d, ell(x, y, z, 0, 0.135, 0.132, 0.014, 0.017, 0.018), 0.02); d = smin(d, ell(x, y, z, 0.127, 0.145, -0.005, 0.018, 0.034, 0.024), 0.02); return smin(d, cap(x, y, z, 0, -0.08, -0.01, 0, 0.06, -0.005, 0.055), 0.03); };
const headAxes = k => [axis(-0.094, 0.094, x => (Math.abs(x) < 0.05 ? 0.0021 : 0.0036) * k), axis(-0.09, 0.248, y => (y > 0.108 && y < 0.138 ? 0.0015 : y > 0.046 && y < 0.1 ? 0.0021 : y > 0.01 && y < 0.15 ? 0.003 : 0.0055) * k), axis(-0.118, 0.126, z => (z > 0.066 ? 0.0021 : z > -0.04 && z < 0.02 ? 0.0038 : 0.0052) * k)];
const skull = (x, y, z) => ell(Math.abs(x), y, z, 0, 0.152, -0.01, 0.0755, 0.087, 0.096);

/* ---------- hats, earmuffs, scarf ---------- */
const brim = (y, z, y0 = 0.178) => y - (y0 + z * 0.16); // hats sit a little higher in front
const HATS = {
  beanie: [(x, y, z) => { const th = Math.atan2(x, z), b = brim(y, z, 0.168), rib = 0.0014 * Math.sin(th * 44) * smooth(0.275, 0.23, y); let d = ell(x, y, z, 0, 0.164, -0.01, 0.084, 0.1, 0.104) - rib - 0.002 * noise(x * 25, y * 25, z * 25); d = smax(d - 0.003, -b, 0.004); const c = Math.max(Math.abs(b - 0.022) - 0.0215, Math.abs(ell(x, y, z, 0, 0.164, -0.01, 0.0885, 0.106, 0.1085) - rib * 1.3) - 0.0035); return Math.min(d, smax(c - 0.003, -1, 0.003)) * 0.85; }, (x, y, z) => [Math.atan2(x, z) * 22, y * 190]],
  santa: [(x, y, z) => { let d = smin(ell(x, y, z, 0, 0.172, -0.01, 0.083, 0.088, 0.103), cap(x, y, z, 0, 0.215, -0.02, -0.035, 0.315, -0.055, 0.066, 0.042), 0.05); d = smin(d, cap(x, y, z, -0.035, 0.315, -0.055, -0.115, 0.285, -0.085, 0.041, 0.023), 0.03); d = smin(d, cap(x, y, z, -0.115, 0.285, -0.085, -0.15, 0.185, -0.08, 0.023, 0.012), 0.02); d -= 0.0035 * Math.sin((y + x * 0.8) * 95 + 4 * noise(x * 12, y * 12, z * 12)) * smooth(0.21, 0.28, y); return smax(d, -brim(y, z, 0.185), 0.004) * 0.85; }, null],
  beret: [(x, y, z) => { const X = x * 0.965 - (y - 0.212) * 0.26, Y = (y - 0.212) * 0.965 + x * 0.26; let d = ell(X, Y, z, 0.012, 0.008, -0.014, 0.122, 0.043, 0.12) - 0.002 * noise(x * 14, y * 14, z * 14); d = smin(d, smax(ell(x, y, z, 0, 0.165, -0.01, 0.082, 0.094, 0.102), Math.abs(brim(y, z, 0.2)) - 0.011, 0.004), 0.012); return smin(d, cap(X, Y, z, 0.012, 0.045, -0.014, 0.014, 0.064, -0.012, 0.003), 0.004) * 0.85; }, null],
  muffs: [(x, y, z) => { const a = Math.abs(x), band = Math.hypot(Math.max(Math.abs(Math.hypot(x / 0.087, (y - 0.135) / 0.112) - 1) * 0.095 - 0.0016, 0), Math.max(Math.abs(z + 0.012) - 0.009, 0), Math.max(0.125 - y, 0)) - 0.0022, cup = ell(a, y, z, 0.083, 0.112, -0.012, 0.015, 0.037, 0.036); return Math.min(band, cup) * 0.85; }, null],
};
const scarf = (x, y, z) => { // three uneven loops and two tails
  const th = Math.atan2(x, z), n = noise(x * 22, y * 22, z * 22); let d = 1e9;
  for (const [r, yy, t, p, h] of [[0.089, 1.474, 0.022, 0.4, 0.03], [0.103, 1.442, 0.023, 2.1, 0.032], [0.086, 1.502, 0.017, 3.9, 0.022]]) { const R = Math.hypot(x * 0.96, (z + 0.004) * (z > 0 ? 0.93 : 1.02)), Y = y - yy - 0.012 * Math.sin(th + p) - z * 0.16; const q = Math.hypot((R - r - 0.004 * Math.sin(th * 2 + p)) / t, Y / h); d = smin(d, (q - 1) * t - 0.0032 * Math.sin(Y * 150 + th * 2.5 + 2 * n), 0.007); }
  const f = z - 0.152 + 0.14 * (1.4 - y) * (y < 1.4 ? 0.15 : 0), t1 = box(x - 0.045 - (1.45 - y) * 0.06, y - 1.275, f - 0.004 * Math.sin(y * 24 + x * 30), 0.043, 0.2, 0.0085, 0.0075), t2 = box(x + 0.032 + (1.45 - y) * 0.04, y - 1.335, f - 0.002 + 0.01 - 0.004 * Math.sin(y * 20 - x * 34), 0.041, 0.145, 0.0085, 0.0075);
  return smin(smin(d, t1, 0.012), t2, 0.01) * 0.75;
};
/* hair: sculpted volumes; the strands themselves are drawn by the shader */
const lockN = (x, y, z, f = 1) => noise(Math.atan2(x, z + 0.012) * 5.5 * f, y * 9, 2 + Math.hypot(x, z) * 6), line = (x, y, z, t = 0.34) => z - (0.066 + (y - 0.174) * 1.2) + t * Math.max(0, Math.abs(x) - 0.046) - 0.005 * gauss(Math.abs(x) - 0.03, 0.014); // > 0 in front of the hairline
const shell = (x, y, z, t) => Math.min(skull(x, y, z), ell(Math.abs(x), y, z, 0, 0.152, 0.02, 0.066, 0.07, 0.068)) - t;
// barbered cuts: close at the sides and nape, with the length kept on top
const cropped = (x, y, z, t, recede = 0.2) => { const a = Math.abs(x), d = smax(shell(x, y, z, t), line(x, y, z, recede), 0.006); return smax(d, Math.max(0.066 + 0.75 * Math.max(0, z + 0.03) - y, (a > 0.06 ? smooth(-0.03, 0, z) * 0.02 * smooth(0.15, 0.11, y) : 0) + d), 0.005); };
const HAIR = {
  buzz: (x, y, z) => cropped(x, y, z, 0.0052, 0.26),
  part: (x, y, z) => { const l = lockN(x, y, z, 1.5), top = smooth(0.168, 0.212, y); const d = cropped(x, y, z, 0.0055 + 0.012 * top + 0.002 * l * top); return d + 0.004 * gauss(x - 0.043, 0.005) * top; },
  fringe: (x, y, z) => { const l = lockN(x, y, z, 1.8), top = smooth(0.16, 0.205, y); return cropped(x, y, z, 0.0055 + 0.0125 * top + 0.005 * l * top, 0.1); },
  slick: (x, y, z) => { const l = Math.sin(x * 210 + 2 * noise(x * 20, y * 12, z * 12)), top = smooth(0.165, 0.21, y); return cropped(x, y, z, 0.0055 + 0.0115 * top + 0.0012 * l * top, 0.4); },
  curls: (x, y, z) => { const top = smooth(0.16, 0.2, y), n = noise(x * 75, y * 75, z * 75); return cropped(x, y, z, 0.0055 + 0.016 * top + 0.007 * n * top, 0.12); },
  short: (x, y, z) => { const l = lockN(x, y, z, 1.5), top = smooth(0.15, 0.22, y); let d = shell(x, y, z, 0.0065 + 0.009 * top + 0.005 * l * (0.4 + top)); d = smin(d, ell(x + 0.008, y, z, 0, 0.236, 0.034, 0.052, 0.018, 0.04) - 0.004 * Math.sin(x * 150 + z * 60 + 3 * l), 0.022); d = smax(d, line(x, y, z) + 0.004 * l, 0.009); const a = Math.abs(x); return smax(d, Math.max(0.05 + 0.6 * Math.max(0, z + 0.02) - y, (a > 0.06 ? smooth(-0.03, 0.0, z) * 0.02 * smooth(0.15, 0.11, y) : 0) + d), 0.006); },
  bob: (x, y, z) => { const a = Math.abs(x), l = lockN(x, y, z), part = 0.004 * gauss(x - 0.02, 0.005) * smooth(0.18, 0.22, y); let d = smax(shell(x, y, z, 0.0125 + 0.004 * l) + part, line(x, y, z, 0.12), 0.01); const s = ell(a, y, z, 0.07, 0.1, -0.012, 0.026, 0.082, 0.066), bk = ell(x, y, z, 0, 0.092, -0.066, 0.086, 0.082, 0.05); d = smin(d, s - 0.004 * l, 0.02); d = smin(d, bk - 0.004 * l, 0.025); d = smin(d, cap(a, y, z, 0.038, 0.208, 0.062, 0.081, 0.115, 0.032, 0.011, 0.012) - 0.002 * l, 0.014); return smax(d, 0.024 - 0.1 * z + 0.004 * l - y, 0.012); },
  long: (x, y, z) => { const a = Math.abs(x), l = lockN(x, y, z), part = 0.004 * gauss(x - 0.012, 0.005) * smooth(0.18, 0.22, y); let d = smax(shell(x, y, z, 0.0125 + 0.004 * l) + part, line(x, y, z, 0.12), 0.01); d = smin(d, cap(a, y, z, 0.038, 0.208, 0.062, 0.085, 0.1, 0.028, 0.012, 0.017) - 0.002 * l, 0.026); d = smin(d, cap(a, y, z, 0.079, 0.14, 0.004, 0.083, 0.0, 0.034, 0.02, 0.013) - 0.004 * l, 0.035); d = smin(d, ell(x, y, z, 0, 0.09, -0.062, 0.088, 0.09, 0.052) - 0.004 * l, 0.025); const k = clamp((0.12 - y) / 0.3, 0, 1), w = mix(0.09, 0.052, k ** 1.6), t = mix(0.026, 0.011, k), zz = -0.1 + 0.022 * (x / 0.08) ** 2; d = smin(d, smax((Math.hypot(x / w, (z - zz) / t) - 1) * t * 0.9 - 0.0035 * l - 0.0015 * Math.sin(x * 190 + y * 14 + 2 * l), Math.max(y - 0.13, -0.18 + 0.022 * l + 0.012 * Math.sin(x * 90) + 11 * a * a - y), 0.012), 0.035); return d; },
  bun: (x, y, z) => { const l = lockN(x, y, z, 1.4); const d = smax(shell(x, y, z, 0.0065 + 0.0012 * l), line(x, y, z) - 0.003, 0.006), th = Math.atan2(y - 0.238, x), bn = ell(x, y, z, 0, 0.238, -0.066, 0.038, 0.034, 0.036) + 0.0028 * Math.sin(th * 2 + (z + 0.066) * 110) + 0.001 * l; return smin(smax(d, 0.045 - y, 0.01), bn, 0.006); },
  curly: (x, y, z) => smax(shell(x, y, z, 0.02) + 0.007 * noise(x * 60, y * 60, z * 60), Math.max(line(x, y, z), 0.035 - y), 0.018),
};

/* ---------- baking ---------- */
const meshCoat = (name, step) => { const f = COATS[name], long = name === 'wool', y0 = { puffer: 0.83, wool: 0.49, parka: 0.69 }[name]; return net(f, axis(-0.72, 0.72, step), axis(y0 - 0.05, 1.67, step), axis(-0.3, 0.31, step * 0.9), { eps: 0.0022, skin: coatSkin(long), aoR: 0.07, uv: (x, y, z) => { const a = Math.abs(x), s = along(a, y), on = arm(a, y, z, 0.05, 0.045, 0.04) < trunk(a, y, z); return on ? [ang(a, y, z) * 0.06, s] : [Math.atan2(x, z) * 0.15, y]; } }); };
function fittings(name) { // buttons, zip, snaps
  const f = COATS[name], o = [], put = (g, x, y, axes) => o.push(net(g, ...axes, { eps: 0.0008, skin: coatSkin(name === 'wool'), uv: () => [0, 0], aoR: 0.01 }));
  const disc = (x, y, r, t) => { const z = front(f, x, y), e = 0.004, nx = f(x + e, y, z) - f(x - e, y, z), nz = f(x, y, z + e) - f(x, y, z - e), a = Math.atan2(nx, nz); put((X, Y, Z) => { const px = (X - x) * Math.cos(a) - (Z - z) * Math.sin(a), pz = (X - x) * Math.sin(a) + (Z - z) * Math.cos(a), R = Math.hypot(px, Y - y); let d = Math.max(R - r, Math.abs(pz - t) - t) - 0.0012; d = Math.max(d, -(Math.hypot(Math.abs(px) - 0.0026, Math.abs(Y - y) - 0.0026) - 0.0011)); return Math.min(d, Math.hypot(R - r, pz - 2 * t) - 0.0016); }, x, y, [axis(x - r - 0.005, x + r + 0.005, 0.0016), axis(y - r - 0.005, y + r + 0.005, 0.0016), axis(z - 0.01, z + 0.012, 0.0016)]); };
  if (name === 'wool') for (const y of [1.14, 1.01, 0.88]) disc(-0.02, y, 0.0125, 0.0022); if (name === 'parka') for (const y of [1.4, 1.27, 1.14, 1.0, 0.87]) disc(0.005, y, 0.0075, 0.0018);
  if (name === 'puffer') { const zs = y => Math.max(front(f, 0, y), front(f, 0.009, y) - 0.004) + 0.002; const T = new Map(), Z = y => { const k = Math.round(y / 0.004); if (!T.has(k)) T.set(k, zs(k * 0.004)); return T.get(k); }; put((x, y, z) => Math.max(Math.hypot(x, (z - Z(y)) * 1.2) - 0.0042 - 0.0008 * Math.sin(y * 1400), 0.88 - y, y - 1.5) * 0.7, 0, 0, [axis(-0.008, 0.008, 0.0025), axis(0.87, 1.51, 0.006), axis(0.08, 0.2, 0.003)]); put((x, y, z) => box(x, y - 1.466, z - Z(1.482) - 0.006, 0.0035, 0.016, 0.0018, 0.0015), 0, 0, [axis(-0.008, 0.008, 0.0016), axis(1.444, 1.488, 0.003), axis(Z(1.482) - 0.004, Z(1.482) + 0.014, 0.0016)]); }
  return merge(...o);
}
export function bakeParts(say = () => {}) {
  const P = {}, add = (n, f) => { const t = Date.now(); P[n] = f(); say(n, P[n].pos.length / 3, Date.now() - t); };
  for (const [l, k] of [['', 1.12], ['~', 2.2], ['^', 4]]) {
    add('head' + l, () => net(round, axis(-0.16, 0.16, 0.0075 * k), axis(-0.09, 0.32, 0.0078 * k), axis(-0.15, 0.17, 0.0072 * k), { eps: 0.001, aoR: 0.025 }));
    for (const c in COATS) add(c + l, () => meshCoat(c, 0.0112 * k));
    add('jeans' + l, () => net(jeans, axis(-0.2, 0.2, 0.0105 * k), axis(0.1, 1.06, 0.012 * k), axis(-0.15, 0.15, 0.0105 * k), { eps: 0.002, skin: legSkin, uv: (x, y, z) => [Math.atan2(Math.abs(x) - LX, z) * 0.07, y] }));
    add('boots' + l, () => net(boot, axis(-0.21, 0.21, 0.0058 * k), axis(-0.04, 0.245, 0.0058 * k), axis(-0.14, 0.25, 0.0062 * k), { eps: 0.0012, skin: x => ({ [x < 0 ? B.nR : B.nL]: 1 }), uv: (x, y, z) => [y < 0.0265 ? 1 : 0, y], aoR: 0.03 }));
    for (const h in HANDS) add('hand-' + h + l, () => net(HANDS[h], axis(-0.05, 0.11, 0.0038 * k), axis(-0.2, 0.036, 0.0042 * k), axis(-0.06, 0.1, 0.0038 * k), { eps: 0.001, aoR: 0.02 }));
    for (const h in BARE) add('bare-' + h + l, () => net(BARE[h], axis(-0.05, 0.11, 0.0033 * k), axis(-0.2, 0.064, 0.0036 * k), axis(-0.06, 0.1, 0.0033 * k), { eps: 0.001, aoR: 0.02 }));
    add('scarf' + l, () => net(scarf, axis(-0.2, 0.2, 0.0062 * k), axis(1.0, 1.62, 0.0068 * k), axis(-0.2, 0.25, 0.0062 * k), { eps: 0.0012, aoR: 0.03, uv: (x, y, z) => (y < 1.42 && z > 0.09 ? [x * 150, y * 110] : [Math.atan2(x, z) * 16, y * 150]) }));
    for (const h in HATS) add(h + l, () => net(HATS[h][0], axis(-0.23, 0.19, 0.0058 * k), axis(0.03, 0.4, 0.0052 * k), axis(-0.2, 0.19, 0.0058 * k), { eps: 0.0011, uv: HATS[h][1] || ((x, y, z) => [x * 60, z * 60 + y * 60]), aoR: 0.02 }));
    for (const h in HAIR) add('hair-' + h + l, () => { const q = l || !['buzz', 'part', 'fringe', 'slick', 'curls'].includes(h) ? k : 1.55; return net(HAIR[h], axis(-0.13, 0.13, 0.0056 * q), axis(-0.22, 0.29, 0.006 * q), axis(-0.21, 0.12, 0.0056 * q), { eps: 0.0014, aoR: 0.02 }); });
  }
  P.front = Object.fromEntries(Object.entries(COATS).map(([c, f]) => [c, Array.from({ length: 24 }, (_, i) => +Math.max(front(f, 0.06, 1 + i * 0.02), front(f, -0.04, 1 + i * 0.02)).toFixed(4))]));
  // how far hair must hang from the neck to lie on each coat: out over the collar, then easing back in
  const back = (f, x, y) => { let z = -0.3; while (z < 0 && f(x, y, z) > 0) z += 0.002; return z; };
  for (const c in COATS) { const b = Array.from({ length: 36 }, (_, i) => Math.min(...[-0.07, -0.035, 0, 0.035, 0.07].map(x => back(COATS[c], x, 0.94 + i * 0.02)))); for (let i = 34; i >= 0; i--) b[i] = Math.min(b[i], b[i + 1] + 0.005); P.front['back-' + c] = b.map(v => +v.toFixed(4)); }
  for (const c in COATS) add('fit-' + c, () => fittings(c));
  return P;
}
export { COATS, jeans, boot, HANDS, HATS, HAIR, scarf, along, coatSkin, legSkin };
