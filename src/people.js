import { ICE } from './world.js';
import * as THREE from 'three';
import { rng, lerp, common } from './util.js';
import { Avatar, contactShadow } from './avatar.js';

/* Background crowd. Cut from the same sculpts as the visitors, then frozen into
   one mesh per pose so a hundred people cost about a dozen draw calls. */
const COATS = [0x14151b, 0x1a1c26, 0x101216, 0x3a2f28, 0x4b3b30, 0x1f2a3a, 0x5a1d20, 0x857358, 0xa39a8e, 0x2a3a33, 0x8f5b2c, 0x3a3a42, 0x2c3f63, 0xb9b1a3];
const HATS = [0x1b1b21, 0x9a2226, 0xc9baa0, 0x2f3d58, 0x4a3626, 0x2f5a47, 0xb98a35, 0x6a6a72];
const HAIR = [0x120e0c, 0x2a1a11, 0x4a2d18, 0x8d6a3c, 0x6b6763, 0x1a1412, 0x5e2f1c];
const SKIN = [0xe2b08c, 0xc98d66, 0xa06a46, 0xf0cbb0, 0x74482f, 0x4c2e20];
const L = (coat, hat, hair, scarf = 'none', glasses = 'none') => ({ coat: { style: coat }, hat: { style: hat }, hair: { style: hair }, scarf: { style: scarf }, glasses: { style: glasses }, skin: {} });
const PHONE = { aRx: -0.75, aRz: 0.12, eR: -1.75, eRz: -0.35, wR: 0.5, aLx: -0.7, aLz: 0.1, eL: -1.75, eLz: -0.35, wL: 0.5, headX: -0.12 }, POCKET = { aRz: 0.3, eR: -0.55, eRz: -0.5, aLz: 0.3, eL: -0.55, eLz: -0.5, headY: 0.2 };
const KINDS = [
  { look: L('puffer', 'beanie', 'short'), j: { aRz: 0.2, aLz: 0.2, headX: -0.14 } }, { look: L('wool', 'none', 'long', 'scarf'), j: { ...POCKET, headX: -0.1 } },
  { look: L('parka', 'none', 'part', 'none', 'round'), j: { ...POCKET, headY: -0.25 } }, { look: L('wool', 'beret', 'bob'), j: { aRz: 0.16, aLz: 0.16, eR: -0.4, headY: 0.35, headX: -0.16 } },
  { look: L('puffer', 'none', 'bob', 'scarf'), j: { aRx: -0.5, aRz: 0.14, eR: -1.5, aLz: 0.18, headX: 0.1 }, cup: true }, { look: L('puffer', 'none', 'curly'), j: PHONE, phone: true },
  { look: L('parka', 'beanie', 'long'), j: PHONE, phone: true }, { look: L('puffer', 'santa', 'short'), j: { aRz: 2.2, eR: -0.1, eRz: 0.3, wR: -1.4, aLz: 0.25, headX: -0.1, hR: 1 }, kid: true },
];
const WALKERS = [KINDS[0].look, KINDS[1].look, KINDS[2].look, KINDS[4].look].map(look => ({ look, j: { aRz: 0.13, aLz: 0.13, eR: -0.35, eL: -0.35 }, walk: true }));
const SKATERS = [L('puffer', 'beanie', 'long'), L('parka', 'none', 'fringe', 'scarf'), L('puffer', 'muffs', 'bun'), L('wool', 'santa', 'short')].map((look, i) => ({ look, j: { lean: 0.22, headX: -0.16, aRz: [1, 0.55, 0.8, 1.5][i], aLz: [0.9, 0.7, 0.35, 1.3][i], aRx: [0.1, -0.5, 0.3, -0.2][i], aLx: [0, 0.45, -0.4, 0.2][i], eR: -0.3, eL: -0.3, lRx: -0.32, kR: 0.5, lLx: 0.34, kL: 0.28, hipY: -0.035 }, skates: true }));
const ZONE = { coat: 0, hat: 1, skin: 2, hair: 3, scarf: 4, pants: 5, boot: 6, glove: 7, trim: 8, dark: 9, eye: 10, glow: 11 };

// Poses a stand-in, then writes its skinned shape out as plain vertices
function freeze(kind) {
  const a = new Avatar(kind.look); a.lod = 2; a.dress(); Object.assign(a.j, { aRz: 0.13, aLz: 0.13 }, kind.j); a.hold = true; a.update(0, 0, true); a.root.updateMatrixWorld(true);
  const pos = [], nor = [], data = [], idx = [], p = new THREE.Vector3(), n = new THREE.Vector3(), M = new THREE.Matrix3(), names = new Map(Object.entries(a.m).map(([k, m]) => [m, k.split('-')[0]]));
  const put = (g, zone, mat, skinned, o, skip, swell = 0) => {
    const b = pos.length / 3, P = g.attributes.position, N = g.attributes.normal, A = g.attributes.ao; M.getNormalMatrix(mat); const flip = mat.determinant() < 0;
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); let limb = 0;
      if (skinned) { const e = p.clone().addScaledVector(n, 0.01); o.applyBoneTransform(i, p); o.applyBoneTransform(i, e); n.copy(e.sub(p)).normalize(); const s = g.attributes.skinIndex, w = g.attributes.skinWeight; let arm = 0, leg = 0; for (let c = 0; c < 4; c++) { const k = s.getComponent(i, c), v = w.getComponent(i, c); if (k >= 2 && k < 10) arm += v * (k < 6 ? -1 : 1); if (k >= 10) leg += v * (k < 14 ? -1 : 1); } limb = zone === ZONE.pants || zone === ZONE.boot ? leg * 2 : zone === ZONE.coat && Math.abs(leg) > 0.1 && Math.abs(arm) < 0.1 ? leg : arm; if (Math.abs(limb) > 1.2 || (zone === ZONE.pants && leg)) limb = leg + Math.sign(leg) * 2; else if (zone === ZONE.boot) limb = leg + Math.sign(leg) * 2; }
      else { p.addScaledVector(n, swell).applyMatrix4(mat); n.applyMatrix3(M).normalize(); if (zone === ZONE.glove) limb = p.x < 0 ? -1 : 1;
        if (kind.skates && zone === ZONE.trim && p.y < .32) limb = p.x < 0 ? -3 : 3; }
      
      pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); data.push(zone, A ? A.getX(i) : 1, limb);
    }
    const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) if (!(skip && (skip(ix[i]) || skip(ix[i + 1]) || skip(ix[i + 2])))) flip ? idx.push(b + ix[i], b + ix[i + 2], b + ix[i + 1]) : idx.push(b + ix[i], b + ix[i + 1], b + ix[i + 2]);
  };
  for (const o of a.kit) { if (!o.visible) continue; const k = names.get(o.material), z = { coat: 0, hat: 1, skin: 2, under: 3, hair: 3, beard: 3, scarf: 4, pants: 5, boot: 6, glove: 7, trim: 8, core: 8, ruff: 13, frame: 9, eye: 10, brow: 3, lip: 12, horn: 6 }[k]; if (z === undefined || k === 'trim' || k === 'hair') continue; const P = o.geometry.attributes.position, top = a.m.hair.u.uHat.value, under = z === 3 && k !== 'brow' ? i => P.getY(i) - P.getZ(i) * 0.16 > top + 0.004 : z === 2 ? i => (P.getY(i) + 0.1034) / 1.7 - P.getZ(i) * 0.115 > top + (P.getZ(i) < -0.02 ? -0.025 : 0.012) : null; put(o.geometry, z, o.matrixWorld, o.isSkinnedMesh, o, under || null, k === 'core' ? 0.011 : k === 'ruff' ? 0.012 : k === 'hat' ? 0.004 : k === 'under' && kind.look.hair.style === 'curly' ? 0.012 : 0); }
  const extra = (g, zone, bone, local) => { const o = new THREE.Object3D(); o.position.set(...local); a.b[bone].add(o); o.updateMatrixWorld(true); put(g, zone, o.matrixWorld); };
  if (kind.phone) { const c = new THREE.Vector3().setFromMatrixPosition(a.hand.R.matrixWorld).add(new THREE.Vector3().setFromMatrixPosition(a.hand.L.matrixWorld)).multiplyScalar(0.5), m = new THREE.Matrix4().makeTranslation(c.x, c.y + 0.085, c.z + 0.05).multiply(new THREE.Matrix4().makeRotationX(-0.12)); put(new THREE.BoxGeometry(0.155, 0.076, 0.009), ZONE.dark, m); put(new THREE.PlaneGeometry(0.146, 0.068).rotateY(Math.PI).translate(0, 0, -0.0052), ZONE.glow, m); }
  if (kind.cup) { extra(new THREE.CylinderGeometry(0.041, 0.031, 0.11, 12), ZONE.trim, 'eR', [0.03, -0.33, 0.01]); extra(new THREE.CylinderGeometry(0.043, 0.043, 0.014, 12).translate(0, 0.06, 0), ZONE.dark, 'eR', [0.03, -0.33, 0.01]); }
  if (kind.skates) for (const s of ['R', 'L']) extra(new THREE.BoxGeometry(0.014, 0.054, 0.285), ZONE.trim, 'n' + s, [0, -0.425 - 0.09, 0.03]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(data, 3)); g.setIndex(idx); a.dispose(); return g;
}
const material = far => { // far: the cheaper lighting model, for people more than ten metres away
  const m = far ? new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uTime = common.uTime;
    s.vertexShader = `attribute vec3 aD,iCoat,iHat,iSkin,iHair; attribute vec2 iWalk; uniform float uTime; varying vec3 vTint,vP3; varying vec2 vK; varying float vW;\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float zo=floor(aD.x+.5); vK=vec2(zo,aD.y); vP3=position; vW=instanceMatrix[3].y;
      vTint=zo<.5?iCoat:zo<1.5?iHat:zo<2.5?iSkin:zo<3.5?iHair:zo<4.5?mix(iHat.bgr,vec3(.5,.42,.32),.5):zo<5.5?mix(vec3(.012,.016,.028),iCoat*.5,.2):zo<6.5?vec3(.05,.028,.016):zo<7.5?iHat*.5+.004:zo<8.5?vec3(.62,.58,.52):zo<9.5?vec3(.01):zo<10.5?vec3(.012,.008,.007):zo<11.5?vec3(.9,.62,.42):zo<12.5?mix(iSkin*.35,vec3(.26,.04,.03),.45):vec3(.30,.215,.145);
      if(vW < -1.) {
        // Transfer weight over the gliding foot as the other pushes outwards.
        float phase=uTime*3.6+iWalk.x, sway=sin(phase);
        float weight=clamp(abs(aD.z)-2.,0.,1.);
        float push=max(0.,sign(aD.z)*sway)*weight;
        float low=clamp((.915-position.y)/.87,0.,1.);
        transformed.x-=sway*.067*min(1.,position.y*1.3);
        transformed.x+=sign(aD.z)*push*low*.19;
        transformed.z-=push*low*.105;
        transformed.y+=push*low*.046;
      } else if(iWalk.y>0.){ float li=aD.z, leg=step(1.5,abs(li)), sg=sign(li), w=leg>.5?abs(li)-2.:abs(li); float a=sin(uTime*5.6+iWalk.x)*sg*iWalk.y*(leg>.5?.5:-.38)*w; float py=leg>.5?.915:1.39;
        if(zo<.5&&abs(li)<.99&&position.y<.95){a=sin(uTime*5.6+iWalk.x)*sg*iWalk.y*.3*w;py=.95;}
        vec2 q=vec2(transformed.y-py,transformed.z); float c=cos(a),t=sin(a); transformed.y=py+q.x*c+q.y*t; transformed.z=q.y*c-q.x*t;
        if(leg>.5){ float k=max(0.,cos(uTime*5.6+iWalk.x)*sg)*iWalk.y*w; float dn=max(0.,.5-position.y); transformed.z-=dn*k*.75; transformed.y+=dn*dn*k*.6; } transformed.y+=.02*abs(cos(uTime*5.6+iWalk.x))*iWalk.y-.012*iWalk.y; }`);
    s.fragmentShader = `varying vec3 vTint,vP3; varying vec2 vK; varying float vW;
      float ch(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float cn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z);}\n` + s.fragmentShader
      .replace('#include <color_fragment>', 'float zo=floor(vK.x+.5); diffuseColor.rgb=vTint*(.78+.4*cn(vP3*(zo<.5?vec3(160.):zo>2.5&&zo<3.5?vec3(320.,40.,320.):vec3(230.))));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=zo<.5?.62:zo>1.5&&zo<2.5?.5:zo>9.5&&zo<10.5?.1:.85;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal+vec3(0.,1e-4,0.)); vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n {float rm=pow(1.-min(abs(dot(normal,normalize(vViewPosition))),1.),2.6)*(zo>4.5&&zo<7.5?.25:1.); bool ice=vW<-1.; totalEmissiveRadiance+=diffuseColor.rgb*(${far ? 'vec3(.05,.05,.07)+' : ''}(ice?vec3(.26,.30,.46)*(1.15-.55*normal.y):vec3(.10,.078,.06)*(.7+.5*normal.y)))+rm*(ice?vec3(.045,.055,.10):vec3(.05,.032,.018));}\n if(zo>10.5&&zo<11.5)totalEmissiveRadiance+=vec3(1.,.74,.5)*.9;`)
      .replace('#include <aomap_fragment>', 'float a=vK.y; reflectedLight.indirectDiffuse*=mix(.3,1.,a); reflectedLight.directDiffuse*=mix(.5,1.,a); reflectedLight.directSpecular*=a; reflectedLight.indirectSpecular*=a*a;');
  };
  m.customProgramCacheKey = () => 'crowd' + !!far; return m;
};

// Merges vertices that share a small cell, for people seen from afar
function thin(g, cell) {
  const P = g.attributes.position, N = g.attributes.normal, A = g.attributes.aD, map = new Map(), to = [], s = [];
  for (let i = 0; i < P.count; i++) {
    const z = A.getX(i), c = z === ZONE.eye || z === 12 ? cell * 0.36 : z === ZONE.skin || z === ZONE.glove ? cell * 0.7 : cell, k = `${z}|${Math.round(P.getX(i) / c)}|${Math.round(P.getY(i) / c)}|${Math.round(P.getZ(i) / c)}|${A.getZ(i) > 0.5 ? 1 : A.getZ(i) < -0.5 ? -1 : 0}|${N.getZ(i) > 0 ? 1 : 0}`;
    let j = map.get(k); if (j === undefined) { map.set(k, (j = s.length)); s.push([0, 0, 0, 0, 0, 0, 0, 0, 0, z]); } const v = s[j]; [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), A.getY(i), A.getZ(i), 1].forEach((x, q) => (v[q] += x)); to.push(j);
  }
  const pos = [], nor = [], data = [], idx = [], ix = g.index.array; for (const v of s) { const n = v[8], l = Math.hypot(v[3], v[4], v[5]); pos.push(v[0] / n, v[1] / n, v[2] / n); l > 1e-3 ? nor.push(v[3] / l, v[4] / l, v[5] / l) : nor.push(0, 1, 0); data.push(v[9], v[6] / n, v[7] / n); }
  const seen = new Set(); for (let i = 0; i < ix.length; i += 3) { const a = to[ix[i]], b = to[ix[i + 1]], c = to[ix[i + 2]]; if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); idx.push(a, b, c); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('aD', new THREE.Float32BufferAttribute(data, 3)); o.setIndex(idx); return o;
}

class Crowd {
  constructor(group, kind, mat, max, blob) {
    this.kind = kind; this.people = []; this.blob = blob; const full = freeze(kind);
    this.levels = [full, thin(full, 0.034), thin(full, 0.07), thin(full, 0.13)].map((g, i) => { const at = {}; for (const [k, c] of [['iCoat', 3], ['iHat', 3], ['iSkin', 3], ['iHair', 3], ['iWalk', 2]]) { at[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * c), c); g.setAttribute(k, at[k]); } const mesh = new THREE.InstancedMesh(g, mat[i >> 1], max); mesh.count = 0; mesh.frustumCulled = false; group.add(mesh); return { mesh, at, list: [], next: [] }; });
  }
  add(r, x, y, z, ry, walking = 0) {
    const tint = {}, pick = a => new THREE.Color(a[Math.floor(r() * a.length)]), k = this.kind.kid ? lerp(0.6, 0.74, r()) : lerp(0.92, 1.06, r());
    for (const [n, a] of [['iCoat', this.kind.look.hat.style === 'santa' && this.kind.skates ? [0xb01c22] : this.kind.kid ? [0xb02a30, 0x2c4f86, 0xd09a2e, 0x2f6b4f] : COATS], ['iHat', this.kind.look.hat.style === 'santa' ? [0xb01c22] : HATS], ['iSkin', SKIN], ['iHair', HAIR]]) tint[n] = pick(a).toArray();
    tint.iWalk = [r() * 6.28, walking]; const p = { c: this, tint, m: new Float32Array(16), b: this.blob.count++, x, y, z, ry, k, ox: 0, oz: 0, hide: false }; this.people.push(p); this.put(p); return p;
  }
  put(p) {
    D.position.set(p.x + p.ox, p.y, p.z + p.oz); D.rotation.set(p.lean || 0, p.ry, p.bank || 0, 'YXZ'); D.scale.setScalar(p.hide ? 0 : p.k); D.updateMatrix();
    D.matrix.toArray(p.m); this.moved = true; this.blob.setMatrixAt(p.b, D.matrix); blobMoved = true;
  }
}
let blobMoved = false;
const D = new THREE.Object3D(), F = new THREE.Vector3();

export function buildPeople(q) {
  const g = new THREE.Group(), r = rng(99), n = q.crowd, mat = [material(), material(true)], sh = contactShadow(0.9), blob = new THREE.InstancedMesh(sh.geo, sh.mat, n * 2 + 60); blob.count = 0; blob.frustumCulled = false; g.add(blob);
  const make = (k, max) => new Crowd(g, k, mat, max, blob), crowds = KINDS.map(k => make(k, n + 20)), walkers = WALKERS.map(k => make(k, Math.ceil(n * 0.08) + 4)), gliders = SKATERS.map(k => make(k, 14));
  const ODDS = [0, 0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7], fixed = [], any = (...a) => { const p = crowds[ODDS[Math.floor(r() * ODDS.length)]].add(r, ...a); fixed.push(p); return p; };
  const taken = [[-5.7, 43.1], [-14, 4.2], [16.5, 2.5], [-13.3, 5.6], [16.5, 4.8]], free = (x, z, d = 0.55) => { if (taken.some(t => Math.hypot(t[0] - x, t[1] - z) < d)) return false; taken.push([x, z]); return true; };
  const scatter = (count, x0, x1, z0, z1, face, y = 0) => {
    for (let i = 0, t = 0; i < count && t < count * 12; t++) { const x = lerp(x0, x1, r()), z = lerp(z0, z1, r()); if (!free(x, z)) continue; any(x, y, z, face(x, z) + (r() - 0.5) * 0.7); i++; }
  };
  const toTree = (x, z) => Math.atan2(-x, -z);
  // rows pressed against the rink rail (middle kept clear for the photo spot), then the garden aisles
  for (const s of [-1, 1]) {
    scatter(n * 0.16, s * 2.7, s * 19, 36.0, 38.6, toTree);
    scatter(n * 0.13, s * 4.9, s * 10.2, 40, 57, toTree);
    scatter(n * 0.05, s * 4.9, s * 10.2, 57, 74, toTree);
    scatter(n * 0.17, s * 8, s * 32, -3, 7.2, (x, z) => (r() < 0.6 ? toTree(x, z) : r() * 6.28));
  }
  scatter(n * 0.1, -6.5, 6.5, 38.9, 42, toTree); // silhouettes between the gardens and the rink
  scatter(n * 0.12, -24, 24, 100, 108, () => r() * 6.28); // Fifth Avenue, beyond the barriers
  for (const [x, y, z, a] of [[16.2, 0.12, 2.6, 0.1], [-14.2, 0, 3.3, 0.2]]) crowds[0].add(r, x, y, z, a); // the stallholders
  const movers = [];
  for (let i = 0; i < n * 0.16; i++) {
    const s = i % 2 ? 1 : -1, dir = r() < 0.5 ? 1 : -1, p = walkers[i % 4].add(r, s * lerp(5, 10, r()), 0, lerp(40, 96, r()), dir > 0 ? 0 : Math.PI, 1);
    p.v = dir * lerp(0.95, 1.35, r()); movers.push(p);
  }
  const skaters = [];
  // Skaters share nested lanes. Equally spaced phases avoid overtaking on
  // the tighter turns, where they lean towards the centre of the arc.
  for (let i = 0; i < q.skaters; i++) {
    const p = gliders[i ? (i - 1) % 3 : 3].add(r, 0, ICE.y + .045, ICE.z, 0, .26);
    const lane = i % 4, order = Math.floor(i / 4), count = Math.ceil((q.skaters - lane) / 4);
    p.a = (order + lane*.27 + r()*.21) * Math.PI * 2 / count;
    p.rx = ICE.width / 2 - 1.55 - lane*2.25;
    p.rz = ICE.depth / 2 - 1.25 - lane*1.42;
    p.speed = [3.1, 2.45, 2.8, 1.85][lane];
    skaters.push(p);
  }
  // `me` pushes bystanders gently aside; anyone blocking the lens is hidden
  const hidden = (p, cam, me) => {
    const x = p.x + p.ox, z = p.z + p.oz; if (Math.hypot(x - cam.x, z - cam.z) < 1.25) return true; if (!me) return false;
    if ((me.view === 'taxi' || me.taxi) && z > 99 && Math.abs(x) < 7) return true;
    if (me.watch && z > me.z + 0.35 && z < cam.z + 1 && Math.abs(x - cam.x) < 2.6) return true; // nobody strolls through the tree lighting
    if (me.view === 'toy' && z > 64 && z < 72 && x < 0) return true;
    const ax = me.x - cam.x, az = me.z - cam.z, L = ax * ax + az * az || 1, t = ((x - cam.x) * ax + (z - cam.z) * az) / L;
    return t > 0 && t < (me.photo ? 1.12 : 0.9) && Math.hypot(x - cam.x - ax * t, z - cam.z - az * t) < (me.photo ? 3.25 + me.spread : 0.5);
  };
  const aside = (dt, cam, me) => {
    const e = 1 - Math.exp(-dt * 7);
    for (const p of fixed) {
      let tx = 0, tz = 0; if (me && !me.view) { const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz) || 0.01, R = me.photo ? 1.25 + me.spread : 0.85; if (d < R) { tx = (dx / d) * (R - d); tz = (dz / d) * (R - d); } }
      const h = hidden(p, cam, me), mv = Math.abs(tx - p.ox) + Math.abs(tz - p.oz) > 0.004; if (!mv && h === p.hide) continue;
      p.ox = lerp(p.ox, tx, e); p.oz = lerp(p.oz, tz, e); if (h !== p.hide) due = 0; p.hide = h; p.c.put(p);
    }
  };
  const update = (dt, cam, me) => {
    if (cam) aside(dt, cam, me);
    for (const p of movers) { p.z += p.v * dt; if (p.z > 97) p.z = 40; if (p.z < 40) p.z = 97; if (cam) { const h = hidden(p, cam, me); if (h !== p.hide) due = 0; p.hide = h; } p.c.put(p); }
    for (const p of skaters) {
      const tangent = Math.hypot(Math.sin(p.a)*p.rx, Math.cos(p.a)*p.rz);
      p.a -= p.speed * dt / tangent;
      p.x = Math.cos(p.a) * p.rx; p.z = ICE.z + Math.sin(p.a) * p.rz;
      p.ry = Math.atan2(Math.sin(p.a) * p.rx, -Math.cos(p.a) * p.rz);
      const curvature = p.rx * p.rz / (tangent ** 3);
      p.bank = -Math.min(.24, Math.atan(p.speed ** 2 * curvature / 9.81));
      const mask = cam && cam.y < 0 && (me?.photo || me?.view === 'gold')
        ? Math.abs(p.x) < 4 && p.z <= cam.z + 1.3
        : cam && cam.y < 0 && Math.hypot(p.x-cam.x,p.z-cam.z) < 1.4;
      if (p.hide !== !!mask) { p.hide = !!mask; due = 0; }
      p.c.put(p);
    }
  };
  // Only those roughly in view are drawn, with detail by distance. Lists are rebuilt a few times a second and
  // sent to the GPU only when they differ: re-sending everything each frame costs more than drawing it.
  const all = [...crowds, ...walkers, ...gliders], E0 = new THREE.Vector3(1e6, 0, 0), F0 = new THREE.Vector3(); let due = 0;
  const send = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; };
  const sort = (camera, near = 4.6, now = true) => {
    camera.getWorldDirection(F); const e = camera.position, again = now || performance.now() > due || e.distanceToSquared(E0) > 1 || F.dot(F0) < 0.985;
    if (again) { due = performance.now() + 250; E0.copy(e); F0.copy(F); }
    const wide = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.hypot(1, camera.aspect) * (1 + Math.abs(camera.projectionMatrix.elements[8]))), cs = Math.cos(Math.min(wide + (now ? 0.06 : 0.22), 3));
    for (const c of all) {
      if (again) {
        for (const l of c.levels) l.next = [];
        for (const p of c.people) {
          if (p.hide) continue; const x = p.x + p.ox - e.x, y = p.y + 0.95 - e.y, z = p.z + p.oz - e.z, d = Math.hypot(x, y, z); if (d > 4.5 && x * F.x + y * F.y + z * F.z < d * cs - 1.2) continue;
          c.levels[d < near ? 0 : d < near + 6 ? 1 : d < near + 17 ? 2 : 3].next.push(p);
        }
      }
      for (const l of c.levels) {
        const fresh = again && (l.next.length !== l.list.length || l.next.some((p, i) => p !== l.list[i])); if (fresh) l.list = l.next;
        const n = l.list.length; l.mesh.count = n; l.mesh.visible = n > 0; if (!n || !(fresh || c.moved)) continue;
        const M = l.mesh.instanceMatrix; l.list.forEach((p, i) => M.array.set(p.m, i * 16)); send(M, n);
        if (fresh) for (const k in l.at) { const a = l.at[k]; l.list.forEach((p, i) => a.array.set(p.tint[k], i * a.itemSize)); send(a, n); }
      }
      c.moved = false;
    }
    if (blobMoved) { blob.instanceMatrix.needsUpdate = true; blobMoved = false; }
  };
  update(0);
  return { group: g, update, sort, skaterMeshes: gliders.flatMap(c => c.levels.map(l => l.mesh)) };
}
