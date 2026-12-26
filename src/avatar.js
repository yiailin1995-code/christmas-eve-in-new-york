import { L } from './lang.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp } from './util.js';
import { part, FRONT } from './figures.js';
import { fabric, hairMaterial } from './cloth.js';
import { hairRibbons, furRibbons, hairLocks, CROPS } from './hair.js';

/* ---------- wardrobe ---------- */
export const WARDROBE = {
  coat: { label: L('外套', 'Coat'), styles: [['puffer', L('羽绒服', 'Puffer')], ['alpine', L('撞色羽绒', 'Two-tone')], ['wool', L('长大衣', 'Wool coat')], ['parka', L('毛领派克', 'Parka')]], colors: [['#b3262b', L('圣诞红', 'Christmas red')], ['#d9c7a5', L('燕麦', 'Oat')], ['#2c4a3b', L('松针绿', 'Pine green')], ['#26344f', L('深蓝', 'Navy')], ['#c9833a', L('焦糖', 'Caramel')], ['#6d4a6b', L('莓紫', 'Berry')], ['#e9e4da', L('雪白', 'Snow white')], ['#24242b', L('炭黑', 'Charcoal')]] },
  scarf: { label: L('围巾', 'Scarf'), styles: [['scarf', L('纯色', 'Plain')], ['tartan', L('格纹', 'Plaid')], ['stripe', L('条纹', 'Striped')], ['none', L('不围', 'None')]], colors: [['#e8e0cf', L('米白', 'Cream')], ['#a8232a', L('红', 'Red')], ['#2f5a47', L('绿', 'Green')], ['#d8a440', L('芥黄', 'Mustard')], ['#4d6a94', L('雾蓝', 'Dusty blue')], ['#e3a0a0', L('粉', 'Pink')]] },
  glove: { label: L('手套', 'Gloves'), styles: [['glove', L('戴上', 'On')], ['none', L('不戴', 'None')]], colors: [
    ['#ece5d6', L('象牙白', 'Ivory')], ['#e3a0a0', L('粉红', 'Pink')], ['#c12a2c', L('圣诞红', 'Christmas red')], ['#a8232a', L('酒红', 'Burgundy')], ['#c9833a', L('焦糖', 'Caramel')], ['#d8a440', L('芥黄', 'Mustard')],
    ['#e8e0cf', L('米白', 'Cream')], ['#4d6a94', L('雾蓝', 'Dusty blue')], ['#2b3c5e', L('深蓝', 'Navy')], ['#2f5a47', L('松针绿', 'Pine green')], ['#3a3038', L('深棕', 'Dark brown')], ['#2a2a30', L('炭黑', 'Charcoal')]
  ] },
  hat: { label: L('帽子', 'Hat'), styles: [['beanie', L('毛线帽', 'Beanie')], ['nordic', L('雪花帽', 'Nordic')], ['santa', L('圣诞帽', 'Santa hat')], ['muffs', L('耳罩', 'Earmuffs')], ['beret', L('贝雷帽', 'Beret')], ['antlers', L('鹿角', 'Antlers')], ['none', L('不戴', 'None')]], colors: [['#c12a2c', L('红', 'Red')], ['#ece5d6', L('米白', 'Cream')], ['#2f5a47', L('绿', 'Green')], ['#2b3c5e', L('深蓝', 'Navy')], ['#d8a440', L('芥黄', 'Mustard')], ['#3a3038', L('深棕', 'Dark brown')]] },
  hair: { label: L('发型', 'Hair'), styles: [['short', L('短发', 'Short')], ['buzz', L('寸头', 'Buzz cut')], ['part', L('侧分', 'Side part')], ['fringe', L('碎刘海', 'Fringe')], ['slick', L('背头', 'Slick back')], ['curls', L('短卷', 'Short curls')], ['bob', L('波波头', 'Bob')], ['long', L('长发', 'Long')], ['bun', L('丸子头', 'Bun')], ['curly', L('卷发', 'Curly')], ['braids', L('双麻花', 'Braids')], ['pony', L('低马尾', 'Ponytail')]], colors: [['#17120f', L('黑', 'Black')], ['#3d2417', L('深棕', 'Dark brown')], ['#7a4a26', L('栗色', 'Chestnut')], ['#c79a58', L('亚麻', 'Blonde')], ['#a3452a', L('红棕', 'Auburn')], ['#a9a6a3', L('银灰', 'Silver')]] },
  glasses: { label: L('眼镜', 'Glasses'), styles: [['none', L('不戴', 'None')], ['round', L('圆框', 'Round')], ['square', L('方框', 'Square')], ['heart', L('爱心', 'Hearts')]], colors: [['#1b1512', L('黑', 'Black')], ['#7a4320', L('玳瑁', 'Tortoiseshell')], ['#c9a35a', L('金', 'Gold')], ['#b3262b', L('红', 'Red')], ['#e8e2d8', L('白', 'White')]] },
  skin: { label: L('肤色', 'Skin'), styles: null, colors: [['#f3cfb3', L('肤色 1', 'Skin tone 1')], ['#e2b08c', L('肤色 2', 'Skin tone 2')], ['#c98d66', L('肤色 3', 'Skin tone 3')], ['#a06a46', L('肤色 4', 'Skin tone 4')], ['#74482f', L('肤色 5', 'Skin tone 5')], ['#4c2e20', L('肤色 6', 'Skin tone 6')]] },
};
export function randomLook() {
  const o = {}, pick = a => a[Math.floor(Math.random() * a.length)];
  for (const [k, w] of Object.entries(WARDROBE)) o[k] = { style: w.styles ? (k === 'glasses' && Math.random() < 0.65 ? 'none' : pick(w.styles.filter(s => s[0] !== 'none'))[0]) : '', color: pick(w.colors)[0] };
  return o;
}
// Accepts saved or remote data: anything unknown falls back to a valid choice
export function cleanLook(l) {
  const base = randomLook();
  for (const [k, w] of Object.entries(WARDROBE)) {
    if (w.styles?.some(s => s[0] === l?.[k]?.style)) base[k].style = l[k].style;
    if (w.colors.some(c => c[0] === l?.[k]?.color)) base[k].color = l[k].color;
  }
  // R3 stored glove colors with a blank style. Only an explicit opt-out removes gloves.
  base.glove.style = l?.glove?.style === 'none' ? 'none' : 'glove';
  // Older looks derived their gloves from the scarf, then the hat. Capture
  // that shade once so subsequent changes to either item leave gloves alone.
  if (l && !WARDROBE.glove.colors.some(([hex]) => hex === l.glove?.color)) {
    base.glove.color = base.scarf.style !== 'none' ? base.scarf.color
      : base.hat.style !== 'none' ? base.hat.color : '#2a2a30';
  }
  return base;
}


/* ---------- geometry ---------- */
const cache = {}, once = (k, f) => (cache[k] ??= f()), LOD = ['', '~', '^'];
const V = (x, y, z) => new THREE.Vector3(x, y, z), HIP = 0.95, BIND = 1, SH = [0.162, 1.392, -0.012];
const solid = g => { const n = g.attributes.position.count; g.setAttribute('ao', new THREE.Float32BufferAttribute(new Float32Array(n).fill(1), 1)); return g; };
const blob = (c, r) => (u, v) => { const y = 1 - 2 * v, k = Math.sqrt(1 - y * y), n = V(Math.sin(u * 6.283) * k, y, Math.cos(u * 6.283) * k); return [V(c[0] + n.x * r[0], c[1] + n.y * r[1], c[2] + n.z * r[2]), n]; };
const FUR = {
  beanie: l => furRibbons(blob([0, 0.285, -0.022], [0.024, 0.023, 0.024]), 420, 0.02, 0.0055, l, 0.1),
  santa: l => mergeGeometries([furRibbons((u, v) => { const a = u * 6.283, b = v * 6.283, n = V(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)), z = -0.01 + Math.cos(a) * 0.104; return [V(Math.sin(a) * 0.083, 0.186 + z * 0.16, z).addScaledVector(n, 0.013), n]; }, 1700, 0.013, 0.0085, l, 0.2), furRibbons(blob([-0.152, 0.172, -0.08], [0.019, 0.019, 0.019]), 320, 0.015, 0.0055, l, 0.2)]),
  muffs: l => mergeGeometries([-1, 1].map(s => furRibbons(blob([s * 0.087, 0.112, -0.012], [0.015, 0.033, 0.032]), 420, 0.014, 0.0055, l, 0.1))),
  parka: l => furRibbons((u, v) => { const a = (u - 0.5) * 3.7, b = v * 6.283, c = V(Math.sin(a) * 0.146, 1.538 - 0.05 * (1 - Math.cos(a)), -0.022 - Math.cos(a) * 0.118), n = V(Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)); return [c.addScaledVector(n, 0.019), n]; }, 3000, 0.026, 0.0085, l, 0.3).translate(0, -HIP, 0),
};
// the scarf's tails lie on whichever coat is underneath
const scarfOn = (coat, l) => once(`scarf-${coat}${l}`, () => {
  const g = part('scarf' + l).clone(), p = (g.attributes.position = g.attributes.position.clone()), F = FRONT[coat], at = y => { const i = Math.min(22.99, Math.max(0, (y - 1) / 0.02)), k = Math.floor(i); return lerp(F[k], F[k + 1], i - k); };
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); if (z < 0.08) continue; const w = Math.min(1, Math.max(0, (1.46 - y) / 0.06)), flat = 0.152 - 0.14 * (1.4 - y) * (y < 1.4 ? 0.15 : 0); p.setZ(i, z + w * (at(y) + 0.016 - flat)); }
  for (let i = 0; i < p.count; i++) { const w = Math.min(1, Math.max(0, (0.06 - p.getZ(i)) / 0.06)) * 0.09; p.setX(i, p.getX(i) * (1 + w)); p.setZ(i, p.getZ(i) * (1 + w) - w * 0.06); p.setY(i, p.getY(i) + w * 0.12); }
  // The puffer and parka have raised collars. Let the scarf wrap outside them.
  if (coat !== 'wool') {
    for (let i = 0; i < p.count; i++) {
      const front = THREE.MathUtils.smoothstep(p.getZ(i), -.058, .046);
      const t = THREE.MathUtils.smoothstep(p.getY(i), 1.408, 1.467) * front;
      p.setX(i, p.getX(i) * (1 + .17 * t));
      p.setZ(i, p.getZ(i) * (1 + .13 * t - .065 * (1 - front)));
    }
  }
  return g.translate(0, -HIP, 0);
});

// Each tassel starts inside its knitted hem and clears the quilting below it.
function fringe(coat, lod) {
  const L = [], count = lod ? 9 : 14, front = FRONT[coat];
  for (const [cx, y, offset] of [[.0675, 1.075, 0], [-.0424, 1.19, -.008]]) {
    const i = (y - 1) / .02, j = Math.floor(i), z = lerp(front[j], front[j + 1], i - j) + .016 + offset;
    for (let k = 0; k < count; k++) {
      const x = cx + .074 * (k / (count - 1) - .5), end = y - .036 - .009 * Math.sin(13.7 * k);
      const wave = Math.sin(cx > 0 ? 24 * y + 30 * x : 20 * y - 34 * x);
      const root = z + .004 * wave;
      const path = new THREE.CatmullRomCurve3([V(x, y + .018, root), V(x, y - .005, root + .004),
        V(x + .002 * wave, y - .016, root + .01), V(x + .005 * Math.sin(k), end, root + .014)]);
      const g = new THREE.TubeGeometry(path, lod ? 3 : 6, lod ? .0034 : .00245, lod ? 4 : 6);
      const {position, uv} = g.attributes;
      for (let v = 0; v < position.count; v++) uv.setXY(v, position.getX(v) * 150, position.getY(v) * 110);
      L.push(g);
    }
  }
  return solid(mergeGeometries(L).translate(0, -HIP, 0));
}
// long hair is sculpted hanging straight, then laid over the collar and scarf it meets
const hairOn = (coat, scarf, l) => once(`long-${coat}${scarf}${l}`, () => {
  const g = part('hair-long' + l).clone(), p = (g.attributes.position = g.attributes.position.clone()), F0 = FRONT['back-' + coat], F = F0.map((_, i) => { let a = 0, n = 0; for (let k = -5; k <= 5; k++) { const w = 6 - Math.abs(k); a += w * F0[Math.min(35, Math.max(0, i + k))]; n += w; } return a / n; }), S = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), z = p.getZ(i), w = S(0.16, 0.085, y) * S(-0.035, -0.08, z); if (!w) continue;
    const Y = y * 1.7 + 1.3746, q = Math.min(34.99, Math.max(0, (Y - 0.94) / 0.02)), k = Math.floor(q); let b = lerp(F[k], F[k + 1], q - k); if (coat === 'parka') b = Math.min(b, -0.16 + Math.max(0, 1.46 - Y) * 0.2); if (scarf) b = Math.min(b, -0.152 + Math.max(0, 1.42 - Y) * 0.25);
    p.setZ(i, z + w * (Math.min(-0.118, (b - 0.03 - 0.013) / 1.39) + 0.1));
  }
  g.deleteAttribute('normal'); g.computeVertexNormals(); return g;
});
// the scalp sits a little inside the hair so it never shows through a hat
const scalp = l => once('scalp' + l, () => { const q = l === '^' ? 0.17 : 0.09, g = part('head' + l).clone(), p = (g.attributes.position = g.attributes.position.clone()); for (let i = 0; i < p.count; i++) { const w = Math.min(1, Math.max(0, (p.getY(i) - 0.19 + 0.08 * Math.min(1, Math.max(0, -p.getZ(i) / 0.08))) / 0.04)) * Math.min(1, Math.max(0, (0.05 - p.getZ(i)) / 0.05)); if (w) p.setXYZ(i, p.getX(i) * (1 - q * w), p.getY(i) - q * 0.16 * w, p.getZ(i) * (1 - q * w)); } return g; });
const ring = (pts, t, s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 48, t, 7, true).rotateY(s * 0.3).translate(s * 0.05, 0.16, 0.139);
const RIM = {
  round: () => Array.from({ length: 24 }, (_, i) => V(Math.cos(i * 0.2618) * 0.035, Math.sin(i * 0.2618) * 0.033, 0)),
  square: () => Array.from({ length: 32 }, (_, i) => { const a = i * 0.19635, c = Math.cos(a), q = Math.sin(a), k = (Math.abs(c) ** 4 + Math.abs(q) ** 4) ** -0.25; return V(c * k * 0.036, q * k * 0.027, 0); }),
  heart: () => Array.from({ length: 36 }, (_, i) => { const a = i * 0.174533; return V(0.0023 * 16 * Math.sin(a) ** 3, 0.0023 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 0.003, 0); }),
};
const glasses = k => once('glasses-' + k, () => { const L = []; for (const s of [-1, 1]) L.push(ring(RIM[k](), k === 'round' ? 0.0024 : 0.0034, s), new THREE.CylinderGeometry(0.0021, 0.0021, 0.125, 6).rotateX(Math.PI / 2).rotateY(-s * 0.3).translate(s * 0.104, 0.167, 0.066).scale(1.02, 1, 1)); L.push(new THREE.TorusGeometry(0.0155, 0.0023, 6, 14, Math.PI).translate(0, 0.163, 0.148)); for (const g of L) g.deleteAttribute('uv'); return solid(mergeGeometries(L.map(g => g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))))); });
const lenses = k => once('lenses-' + k, () => mergeGeometries([-1, 1].map(s => new THREE.ShapeGeometry(new THREE.Shape(RIM[k]().map(p => new THREE.Vector2(p.x, p.y)))).rotateY(s * 0.3).translate(s * 0.05, 0.16, 0.1385))));
const tube = (pts, r) => solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 12, r, 8));
// felt antlers on a headband, with two ears and a bell
const antlers = () => once('antlers', () => mergeGeometries([-1, 1].flatMap(s => [tube([[s * 0.04, 0.24, 0], [s * 0.052, 0.285, -0.004], [s * 0.078, 0.32, -0.006], [s * 0.085, 0.365, -0.002]], 0.0072), tube([[s * 0.056, 0.29, -0.004], [s * 0.044, 0.315, 0.004], [s * 0.046, 0.342, 0.008]], 0.0062), tube([[s * 0.076, 0.316, -0.006], [s * 0.098, 0.325, -0.002], [s * 0.112, 0.348, 0]], 0.0062), solid(new THREE.SphereGeometry(0.0074, 10, 8).translate(s * 0.085, 0.366, -0.002)), solid(new THREE.SphereGeometry(0.0064, 10, 8).translate(s * 0.046, 0.343, 0.008)), solid(new THREE.SphereGeometry(0.0064, 10, 8).translate(s * 0.1125, 0.349, 0))])));
// the sculpted earmuff band is too thin to sample cleanly, so a whole one is laid over it
const muffBand = () => once('muff-band', () => solid(new THREE.TorusGeometry(1, 0.07, 8, 44, Math.PI).scale(0.087, 0.112, 0.18).translate(0, 0.135, -0.012)));
const band = () => once('band', () => mergeGeometries([solid(new THREE.TorusGeometry(1, 0.045, 8, 40, Math.PI).scale(0.087, 0.094, 0.12).translate(0, 0.152, -0.004)), ...[-1, 1].map(s => solid(new THREE.SphereGeometry(1, 14, 10).scale(0.021, 0.011, 0.007).rotateZ(s * 0.45).translate(s * 0.076, 0.238, 0.002)))]));
// Folded holly leaves and three enamel berries pinned to the fur band.
function holly() {
  const pieces = [];
  const tint = (g, color) => {
    const c = new THREE.Color(color), count = g.attributes.position.count;
    const rgb = new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3);
    for (let i = 0; i < count; i++) rgb.setXYZ(i, c.r, c.g, c.b);
    g.deleteAttribute('uv'); pieces.push(g.setAttribute('color', rgb));
  };
  for (const [angle, shade] of [[1.17, 0x24643d], [-.8, 0x225338]]) {
    const leaf = new THREE.BufferGeometry(), pos = [], ids = [];
    const widths = [.0004, .0065, .0045, .0095, .006, .008, .004, .0002];
    widths.forEach((w, i) => {
      const t = i / 7, z = .003 * Math.sin(t * Math.PI);
      for (const k of [-1, 0, 1]) pos.push(w * k, t * .035, z + (k ? 0 : .003));
      if (i) for (const j of [0, 1]) {
        const a = (i - 1) * 3 + j;
        ids.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
      }
    });
    leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    leaf.setIndex(ids); leaf.computeVertexNormals();
    tint(leaf.rotateZ(angle), shade);
  }
  for (const [x, y] of [[-.005, .002], [.005, .004], [.001, -.006]]) {
    tint(new THREE.SphereGeometry(.0059, 12, 8).translate(x, y, .006), 0xb71124);
  }
  return mergeGeometries(pieces).rotateY(.67).translate(.052, .199, .092);
}
// what the fur grows from
const CORE = { santa: () => mergeGeometries([new THREE.TorusGeometry(1, 0.14, 10, 40).rotateX(Math.PI / 2).scale(0.085, 0.11, 0.106).rotateX(-0.16).translate(0, 0.185, -0.01), new THREE.SphereGeometry(0.02, 12, 10).translate(-0.152, 0.172, -0.08)]), beanie: () => new THREE.SphereGeometry(0.024, 12, 10).translate(0, 0.285, -0.022) };
const ruff = () => once('ruff', () => solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => { const a = (i / 13 - 0.5) * 3.7; return V(Math.sin(a) * 0.146, 1.538 - 0.05 * (1 - Math.cos(a)) - HIP, -0.022 - Math.cos(a) * 0.118); })), 26, 0.018, 8)));
const BRIM = { beanie: 0.184, santa: 0.2, beret: 0.207, muffs: 9, antlers: 9, none: 9 };
const FACE = { eye: () => new THREE.SphereGeometry(1, 16, 12).scale(0.0135, 0.0195, 0.009), glint: () => new THREE.SphereGeometry(0.0038, 8, 6), blush: () => new THREE.CircleGeometry(0.021, 18), brow: () => new THREE.CapsuleGeometry(0.0034, 0.024, 3, 6).rotateZ(Math.PI / 2), smile: () => new THREE.TorusGeometry(0.031, 0.005, 6, 18, Math.PI * 0.72).rotateZ(Math.PI * 1.14).translate(0, 0.105, 0.123) };

let blobTex;
export function contactShadow(size = 0.95) {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(0.45, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); blobTex = new THREE.CanvasTexture(c);
  }
  return { geo: new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2).translate(0, 0.018, 0), mat: new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) };
}

/* ---------- poses: each returns joint targets. R is the avatar's right arm ---------- */
const REST = { hipY: 0, lean: 0, twist: 0, headX: 0, headY: 0, headZ: 0, aRx: 0, aRz: 0.13, eR: -0.18, eRz: 0, aLx: 0, aLz: 0.13, eL: -0.18, eLz: 0, wR: 0, wL: 0, hR: 0, hL: 0, lRx: 0, kR: 0, lLx: 0, kL: 0, lz: 0.02, v: 0 };
export const POSES = {
  idle: { label: L('站好', 'Stand'), f: t => ({ hipY: -0.004 + 0.004 * Math.sin(t * 1.8), headY: 0.12 * Math.sin(t * 0.43), headX: 0.02 * Math.sin(t * 0.7), aRz: 0.14 + 0.015 * Math.sin(t * 1.8), aLz: 0.14 + 0.015 * Math.sin(t * 1.8) }) },
  wave: { label: L('挥手', 'Wave'), f: t => ({ wR: -1.45, hR: 1, aRz: 2.45, eR: 0, eRz: 0.28 + 0.42 * Math.sin(t * 7.5), headZ: 0.09, twist: 0.06, hipY: 0.006 * Math.sin(t * 3.7) }) },
  peace: { label: L('比耶', 'Peace sign'), f: t => ({ wR: 1.2, aRx: -0.8, aRz: 1.0, eR: -2.05, eRz: -0.12, v: 1, headZ: 0.14 + 0.02 * Math.sin(t * 2), twist: -0.12, lLx: -0.08 }) },
  open: { label: L('张开手', 'Arms out'), f: t => ({ wR: -1.4, wL: -1.4, hR: 1, hL: 1, aRz: 1.92 + 0.05 * Math.sin(t * 2.2), aLz: 1.92 + 0.05 * Math.sin(t * 2.2), eR: -0.12, eL: -0.12, eRz: 0.2, eLz: 0.2, headX: -0.1, lz: 0.1 }) },
  jump: { label: L('跳起来', 'Jump'), f: t => { const p = (t * 0.95) % 1, u = p < 0.18 ? 0 : Math.sin(((p - 0.18) / 0.82) * Math.PI), c = p < 0.18 ? Math.sin((p / 0.18) * Math.PI) : 0; return { wR: -1.4 * u, wL: -1.4 * u, hR: 1, hL: 1, hipY: u * 0.44 - c * 0.1, aRz: lerp(0.5, 2.55, u), aLz: lerp(0.5, 2.55, u), eR: -0.15, eL: -0.15, lRx: u * 0.35 - c * 0.5, kR: u * 1.35 + c * 0.95, lLx: -0.2 * u - c * 0.5, kL: u * 0.8 + c * 0.95, headX: -0.08 * u }; } },
  gaze: { label: L('看树', 'Look up'), back: true, f: t => ({ headX: -0.36, headY: 0.05 * Math.sin(t * 0.5), aRz: 0.2, aLz: 0.2, hipY: 0.003 * Math.sin(t * 1.8) }) },
};
const walkPose = (ph, run) => { const s = Math.sin(ph), c = Math.cos(ph), k = run ? 1.35 : 1; return { hipY: -0.018 + 0.022 * Math.abs(c) * k, lean: run ? 0.15 : 0.045, twist: 0.07 * s, headX: run ? -0.09 : -0.02, aRx: 0.5 * s * k, aLx: -0.5 * s * k, eR: run ? -1.35 : -0.42, eL: run ? -1.35 : -0.42, lRx: -0.52 * s * k, lLx: 0.52 * s * k, kR: (0.14 + 0.75 * Math.max(0, c)) * k, kL: (0.14 + 0.75 * Math.max(0, -c)) * k }; };


const BONES = ['hips', 'body', 'aRm', 'aR', 'eRm', 'eR', 'aLm', 'aL', 'eLm', 'eL', 'lRm', 'lR', 'nRm', 'nR', 'lLm', 'lL', 'nLm', 'nL'], Q = new THREE.Quaternion(), E = new THREE.Euler(), M4 = new THREE.Matrix4();
const COATM = { puffer: 'nylon', alpine: 'nylon', wool: 'wool', parka: 'canvas' }, HATM = { beanie: 'knit', nordic: 'knit', santa: 'velvet', beret: 'felt', muffs: 'felt', antlers: 'felt' };

export class Avatar {
  constructor(look) {
    this.root = new THREE.Group(); this.j = { ...REST }; this.action = 'idle'; this.speed = 0; this.phase = Math.random() * 6; this.t = Math.random() * 9; this.lod = 0;
    // skeleton; the *m bones turn half as far, which keeps shoulders, elbows and knees full
    const B = (this.b = {}), add = (n, p, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); p?.add(b); return (B[n] = b); };
    add('hips', this.root, 0, HIP, 0); add('body', B.hips, 0, 0, 0);
    for (const [k, s] of [['R', -1], ['L', 1]]) {
      for (const m of ['m', '']) { add(`a${k}${m}`, B.body, s * SH[0], SH[1] - HIP, SH[2]).rotation.z = s * BIND; add(`l${k}${m}`, B.hips, s * 0.088, 0.915 - HIP, 0); }
      for (const m of ['m', '']) { add(`e${k}${m}`, B[`a${k}`], 0, -0.275, 0); add(`n${k}${m}`, B[`l${k}`], 0, -0.415, 0); }
    }
    this.root.updateMatrixWorld(true); this.skel = new THREE.Skeleton(BONES.map(n => B[n])); this.root.position.set(0, 0, 0);
    this.head = new THREE.Group(); this.head.position.set(0, 1.478 - HIP, 0.004);
    // hair and hats are sculpted on a small skull and fitted to the round head here
    this.crown = new THREE.Group(); this.crown.scale.set(1.695, 1.7, 1.39); this.crown.position.set(0, 0.155 - 0.152 * 1.7, 0.014); this.cap = new THREE.Group(); this.cap.position.y = 0.012; this.crown.add(this.cap); this.head.add(this.crown); B.body.add(this.head);
    this.hand = {}; for (const [k, s] of [['R', 1], ['L', -1]]) { const h = new THREE.Group(); h.position.set(0, -0.252, 0.004); h.scale.x = s; B[`e${k}`].add(h); this.hand[k] = h; }
    const sh = contactShadow(); this.shadow = new THREE.Mesh(sh.geo, sh.mat); this.root.add(this.shadow);
    const std = (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }), hu = { uHat: { value: 9 }, uBun: { value: 0 }, uCrop: { value: 0 }, uSkin: { value: new THREE.Color() } };
    this.m = { skin: std(0xffffff, 0.62), eye: std(0x1a1110, 0.25), lip: std(0xffffff, 0.7), glint: new THREE.MeshBasicMaterial({ color: 0xfff3df }), blush: new THREE.MeshBasicMaterial({ color: 0xd8574a, transparent: true, opacity: 0.16, depthWrite: false }), brow: std(0xffffff, 0.7), hair: hairMaterial(true, hu), under: hairMaterial(false, hu), fur: hairMaterial(true, { uHat: { value: 9 } }), trim: hairMaterial(true, { uHat: { value: 9 } }), pants: fabric('denim'), boot: fabric('boot'), glove: fabric('glove'), scarf: fabric('knit'), core: fabric('felt', { color: 0xe9e3d8 }), ruff: fabric('felt', { color: 0x6b5641 }), metal: fabric('metal', { metalness: 0.8 }), frame: fabric('metal', { metalness: 0.1 }), horn: fabric('felt', { color: 0x7a5232 }), lens: new THREE.MeshStandardMaterial({ color: 0xaab4c8, roughness: 0.04, transparent: true, opacity: 0.09, depthWrite: false, envMapIntensity: 2 }) };
    this.m.trim.color.set('#f4efe6'); this.m.fur.color.set('#a58a6b');
    this.kit = []; this.setLook(look);
  }
  setLook(look) {
    const l = (this.look = cleanLook(look)), m = this.m, hat = l.hat.style;
    m.coat = m[`coat-${l.coat.style}`] ??= fabric(COATM[l.coat.style]); if (hat !== 'none') m.hat = m[`hat-${hat}`] ??= fabric(HATM[hat]);
    m.coat.color.set(l.coat.color); m.scarf.color.set(l.scarf.color); m.hat?.color.set(l.hat.color); m.hair.color.set(l.hair.color); m.under.color.set(l.hair.color); m.skin.color.set(l.skin.color); m.brow.color.set(l.hair.color); m.frame.color.set(l.glasses.color); m.frame.metalness = l.glasses.color === '#c9a35a' ? 0.85 : 0.1;
    const deep = m.skin.color.r < 0.36; if (deep) m.lip.color.set('#d98673'); else m.lip.color.set(l.skin.color).multiplyScalar(0.42).lerp(new THREE.Color('#8c2f2a'), 0.45); m.blush.opacity = deep ? 0.1 : 0.16; // readable on every skin tone
    m.glove.color.set(l.glove.color).multiplyScalar(0.7);
    const dark = ['#24242b', '#26344f', '#6d4a6b'].includes(l.coat.color); m.pants.color.set(dark ? '#3c4a63' : '#1f2a3e'); m.boot.color.set(l.coat.style === 'wool' ? '#2a1a12' : '#6b4426'); m.metal.color.set(l.coat.style === 'wool' ? '#2b1a12' : '#b9a27a'); m.metal.metalness = l.coat.style === 'wool' ? 0 : 0.85;
    m.coat.pattern.value = l.coat.style === 'alpine' ? 1 : 0;
    m.scarf.pattern.value = { tartan: 1, stripe: 2 }[l.scarf.style] ?? 0;
    if (m.hat) m.hat.pattern.value = hat === 'nordic' ? 4 : 3;
    m.hair.u.uHat.value = BRIM[hat === 'nordic' ? 'beanie' : hat]; m.hair.u.uBun.value = l.hair.style === 'bun' ? 1 : 0; m.hair.u.uCrop.value = l.hair.style === 'buzz' ? 2 : CROPS.has(l.hair.style) ? 1 : 0; m.hair.u.uSkin.value.copy(m.skin.color); this.dress();
  }
  setLod(n) { if (n !== this.lod) { this.lod = n; this.dress(); } }
  // puts the right meshes on for the current look and level of detail
  dress() {
    for (const o of this.kit) o.removeFromParent(); this.kit = []; const l = this.look, m = this.m, n = this.lod, s = LOD[n], H = this.head, layers = this.shadow.layers.mask;
    const put = (g, mat, p) => { const o = new THREE.Mesh(g, mat); p.add(o); this.kit.push(o); o.layers.mask = layers; return o; };
    const wear = (g, mat) => { const o = new THREE.SkinnedMesh(g, mat); o.bind(this.skel, M4.identity()); o.bindMode = 'attached'; o.frustumCulled = false; this.root.add(o); this.kit.push(o); o.layers.mask = layers; return o; };
    const coat = l.coat.style === 'alpine' ? 'puffer' : l.coat.style, scarf = l.scarf.style !== 'none';
    wear(part(coat + s), m.coat); wear(part('jeans' + s), m.pants); wear(part('boots' + s), m.boot);
    if (n < 2) wear(part('fit-' + coat), m.metal);
    if (coat === 'parka') {
      put(ruff(), m.ruff, this.b.body);
      put(once('fur-parka' + s, () => FUR.parka(n)), m.fur, this.b.body);
    }
    if (scarf) {
      put(scarfOn(coat, s), m.scarf, this.b.body);
      if (n < 2) put(once('fringe-' + coat + s, () => fringe(coat, n)), m.scarf, this.b.body);
    }
    const f = k => once('face-' + k, FACE[k]), C = this.crown, K = this.cap; put(scalp(s), m.skin, H); this.eyes = [];
    for (const k of [-1, 1]) {
      const e = put(f('eye'), m.eye, H); e.position.set(k * 0.047, 0.163, 0.1225); this.eyes.push(e); const w = put(f('brow'), m.brow, H); w.position.set(k * 0.048, 0.198, 0.122); w.rotation.z = -k * 0.1;
      if (n < 2) { put(f('glint'), m.glint, H).position.set(k * 0.047 + 0.004, 0.17, 0.1315); const b = put(f('blush'), m.blush, H); b.position.set(k * 0.076, 0.117, 0.1135); b.rotation.y = k * 0.62; }
    }
    put(f('smile'), m.lip, H); const g = l.glasses.style; if (g !== 'none') { put(glasses(g), m.frame, H); if (n < 2) put(lenses(g), m.lens, H); }
    const hair = l.hair.style, tied = hair === 'braids' || hair === 'pony';
    const hat = l.hat.style === 'nordic' ? 'beanie' : l.hat.style;
    put(hair === 'long' ? hairOn(coat, scarf ? 1 : 0, s) : part(`hair-${tied ? 'short' : hair}${s}`), m.under, C);
    if (hair === 'curly') put(once(`locks-curly${s}`, () => hairRibbons('curly', n)), m.hair, C);
    else if (n < 2 || tied || CROPS.has(hair)) {
      const locks = once(`locks-${hair}${s}`, () => hairLocks(hair, n));
      if (locks.hair) put(locks.hair, m.under, C);
      if (locks.ties) put(locks.ties, m.core, C);
    }
    const banded = hat === 'muffs' || hat === 'antlers';
    const big = !banded ? 1 : hair === 'curly' ? 1.2 : hair === 'buzz' ? 0.945 : hair === 'curls' ? 1.085 : ['long', 'bob', 'braids', 'fringe', 'part', 'slick'].includes(hair) ? 1.035 : 1;
    K.scale.set(big * (CROPS.has(hair) ? 1 : big > 1.1 ? 1.04 : big > 1 ? 1.1 : 1), big, big);
    K.position.y = 0.012 + 0.152 * (1 - big);
    if (hat === 'antlers') { put(band(), m.hat, K); put(antlers(), m.horn, K); }
    else if (hat !== 'none') {
      put(part(hat + s), m.hat, K);
      if (hat === 'muffs') put(muffBand(), m.hat, K);
      if (hat === 'santa' && n < 2) {
        m.pin ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .33, side: THREE.DoubleSide });
        put(once('holly', holly), m.pin, K);
      }
      if (FUR[hat]) put(once(`fur-${hat}${s}`, () => FUR[hat](n)), m.trim, K);
      if (CORE[hat]) put(once(`core-${hat}`, () => solid(CORE[hat]())), m.core, K);
    }
    const bare = l.glove.style === 'none';
    this.hands = {};
    for (const k of ['R', 'L']) {
      this.hands[k] = {};
      for (const h of k === 'R' ? ['rest', 'open', 'vee'] : ['rest', 'open']) {
        this.hands[k][h] = bare
          ? put(part(`bare-${h}${s}`), m.skin, this.hand[k])
          : put(part(`hand-${h}${s}`), m.glove, this.hand[k]);
      }
    }
    this.grip();
  }
  grip() { const j = this.j, r = j.v > 0.5 && this.speed < 0.45 ? 'vee' : j.hR > 0.5 ? 'open' : 'rest', l = j.hL > 0.5 ? 'open' : 'rest'; for (const h in this.hands.R) this.hands.R[h].visible = h === r; for (const h in this.hands.L) this.hands.L[h].visible = h === l; }
  // speed in m/s drives the walk cycle; otherwise the current action plays
  update(dt, speed = 0, snap = false) {
    this.t += dt; this.speed = lerp(this.speed, speed, 1 - Math.exp(-dt * 10)); const run = this.speed > 2.9;
    this.phase += dt * this.speed * (run ? 2.9 : 3.9);
    const w = Math.min(1, this.speed / 0.9), act = { ...REST, ...POSES[this.action].f(this.t) }, wk = { ...REST, ...walkPose(this.phase, run) }, k = snap ? 1 : 1 - Math.exp(-dt * 14), j = this.j, B = this.b;
    if (!this.hold) for (const n in REST) j[n] = lerp(j[n], lerp(act[n], wk[n], w), n === 'hipY' && this.action === 'jump' ? 1 : k);
    B.hips.position.y = HIP + j.hipY; B.body.rotation.set(j.lean, j.twist, 0); this.head.rotation.set(j.headX, j.headY - j.twist, j.headZ, 'YXZ');
    const turn = (n, x, z, bz = 0) => { B[n].quaternion.setFromEuler(E.set(x, 0, z)); B[n + 'm'].quaternion.setFromEuler(E.set(0, 0, bz)).slerp(Q.copy(B[n].quaternion), 0.5); };
    turn('aR', j.aRx, -j.aRz, -BIND); turn('aL', j.aLx, j.aLz, BIND); turn('eR', j.eR, -j.eRz); turn('eL', j.eL, j.eLz); turn('lR', j.lRx, -j.lz); turn('lL', j.lLx, j.lz); turn('nR', j.kR, 0); turn('nL', j.kL, 0);
    this.hand.R.rotation.y = j.wR; this.hand.L.rotation.y = -j.wL; this.grip();
    const up = Math.max(0, j.hipY); this.shadow.scale.setScalar(1 - up * 0.6); this.shadow.material.opacity = 1 - up;
    const b = this.t % 4.1 < 0.12 && !snap ? 0.12 : 1; for (const e of this.eyes) e.scale.y = b;
  }
  dispose() { for (const m of Object.values(this.m)) m.dispose(); this.skel.dispose(); this.shadow.material.dispose(); }
}
