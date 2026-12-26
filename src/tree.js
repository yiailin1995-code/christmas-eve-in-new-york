import * as THREE from 'three';
import { rng, lerp, common, GLSL, bulbs, glowSprite } from './util.js';

/* A Norway-spruce spray: stem, side twigs, dense needles */
function sprayTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), R = rng(7);
  const needle = (px, py, ang, len, l) => {
    x.strokeStyle = `hsl(${lerp(118, 150, R())},${lerp(22, 42, R())}%,${l}%)`;
    x.lineWidth = lerp(2.2, 3.6, R());
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len); x.stroke();
  };
  const twig = (x0, y0, ang, len) => {
    const n = len / 3.4;
    for (let i = 0; i < n; i++) {
      const t = i / n, px = x0 + Math.cos(ang) * len * t, py = y0 + Math.sin(ang) * len * t;
      for (const s of [-1, 1]) needle(px, py, ang + s * lerp(0.5, 1.15, R()), lerp(26, 14, t) * lerp(0.7, 1.15, R()), lerp(30, 68, R() * 0.6 + t * 0.4));
    }
    x.strokeStyle = '#6b5134'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + Math.cos(ang) * len * 0.9, y0 + Math.sin(ang) * len * 0.9); x.stroke();
  };
  for (let i = 0; i < 9; i++) {
    const t = i / 9, y = S - 20 - t * 400, l = lerp(225, 70, t);
    twig(S / 2, y, -Math.PI / 2 + 0.95, l); twig(S / 2, y - 14, -Math.PI / 2 - 0.95, l);
  }
  twig(S / 2, S - 4, -Math.PI / 2, S - 30);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let sprayTex;

/* Returns merged foliage plus the branch curves, so lights can follow them */
export function spruce({ H, R, branches, seed, card, perBranch, baseY = 0 }) {
  const r = rng(seed), pos = [], uv = [], shade = [], idx = [], curves = [];
  const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), side = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
  const profile = t => R * Math.pow(1 - t, 0.86) * (0.86 + 0.14 * Math.min(1, t / 0.07)) + R * 0.02;
  const addCard = (o, dir, w, l, roll, sh) => {
    side.crossVectors(dir, up); if (side.lengthSq() < 0.01) side.set(Math.cos(roll), 0, Math.sin(roll));
    side.normalize().applyAxisAngle(dir, roll);
    const b = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      q.copy(o).addScaledVector(dir, (v - 0.08) * l).addScaledVector(side, (u - 0.5) * w);
      pos.push(q.x, q.y, q.z); uv.push(u, v); shade.push(sh * (0.8 + 0.2 * v));
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (let i = 0; i < branches; i++) {
    const t = 1 - Math.sqrt(1 - ((i + r() * 0.8) / branches) * 0.998);
    const a = i * 2.39996 + r() * 0.5, y0 = baseY + t * H * 0.975;
    const len = profile(t) * lerp(0.84, 1.1, r() * r() + r() * 0.4) * (1 + 0.05 * Math.sin(a * 3 + t * 9));
    const pitch = lerp(-0.18, 0.75, Math.pow(t, 1.5)) + (r() - 0.5) * 0.16, sag = lerp(0.2, 0.04, t) * len, lift = lerp(0.14, 0.06, t) * len;
    const at = s => new THREE.Vector3(Math.cos(a) * s * len, y0 + Math.sin(pitch) * s * len - sag * Math.sin(s * 2.2) + lift * s * s * s, Math.sin(a) * s * len);
    curves.push({ at, t, len, a });
    const m = Math.max(3, Math.round(perBranch * (0.35 + 0.65 * len / R)));
    for (let j = 0; j < m; j++) {
      const s = lerp(0.3, 1, Math.pow((j + r() * 0.7) / m, 0.75));
      p.copy(at(s)); d.copy(at(Math.min(1.02, s + 0.06))).sub(p).normalize();
      const k = card * lerp(0.75, 1.15, r()) * lerp(1, 0.55, t) * (t > 0.86 ? lerp(1, 0.5, (t - 0.86) / 0.14) : 1);
      const sgn = j % 2 ? 1 : -1;
      n.copy(d).applyAxisAngle(up, sgn * lerp(0.1, 0.95, r()) * (s > 0.92 ? 0.25 : 1));
      addCard(p, n.normalize(), k, k * 1.15, (r() - 0.5) * 1.1, lerp(0.12, 1, Math.pow(s, 2.2)));
      if (r() < 0.62 && p.y - k * 0.9 > baseY - 0.35) { // hanging branchlets, typical of old Norway spruce
        n.set(d.x * 0.35 + (r() - 0.5) * 0.4, -1, d.z * 0.35 + (r() - 0.5) * 0.4).normalize();
        addCard(p, n, k * 0.75, k * 0.95, r() * 6.28, lerp(0.08, 0.7, Math.pow(s, 2.2)));
      }
    }
  }
  for (let i = 0; i < 10; i++) { // pointed leader
    p.set(0, baseY + H * (0.93 + 0.007 * i), 0); n.set((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3).normalize();
    addCard(p, n, card * 0.42, card * 0.72, i * 0.9, 0.8);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aShade', new THREE.Float32BufferAttribute(shade, 1));
  geo.setIndex(idx);
  return { geo, curves };
}

export function foliageMaterial({ glow, ambient, show = false }) {
  sprayTex ??= sprayTexture();
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: sprayTex }, uGlow: { value: new THREE.Color(...glow) }, uAmb: { value: new THREE.Color(...ambient) }, uTime: common.uTime, uShow: common.uShow, uTrunk: common.uTrunk },
    vertexShader: /* glsl */`
      attribute float aShade; varying vec2 vUv; varying float vS,vD; varying vec3 vP; uniform float uTime;
      void main(){ vUv=uv; vS=aShade; vec4 p=vec4(position,1.);
        p.xyz+=.018*uv.y*sin(uTime*1.3+position.yzx*1.7);
        #ifdef USE_INSTANCING
        p=instanceMatrix*p;
        #endif
        p=modelMatrix*p; vP=p.xyz; vec4 mv=viewMatrix*p; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: GLSL + /* glsl */`
      uniform sampler2D map; uniform vec3 uGlow,uAmb; uniform vec4 uShow; uniform float uTrunk; varying vec2 vUv; varying float vS,vD; varying vec3 vP;
      void main(){ vec4 t=texture2D(map,vUv); vec2 px=fwidth(vUv)*512.; float lod=max(0.,log2(max(px.x,px.y)));
        if(t.a*(1.+lod*.3)<.42)discard;
        float pool=.45+1.1*smoothstep(.25,.75,vn(vP.xy*1.7+vP.zz*1.3));
        vec3 glow=uGlow*vS*pool;
        ${show ? `float lit=smoothstep(-.5,1.5,vP.y-uShow.y); // cool while the bulbs are white, amber once they take their colors
        glow*=lit*mix(vec3(.42,1.6,4.2),vec3(1.),uShow.z);
        glow+=vec3(.060,.056,.050)*vS*(1.-lit); // street light, so the sleeping tree still has a shape
        glow+=vec3(.62,.80,1.10)*uTrunk*smoothstep(1.2,-.4,vP.y-uShow.x)*exp(-length(vP.xz)*.42)*(.25+.75*pool);
        glow+=burstLight(vP,vec3(0.,0.,1.))*.10*vS;` : ''}
        vec3 c=t.rgb*(uAmb*vS+glow);
        gl_FragColor=vec4(haze(c,vD),1.); }`,
    side: THREE.DoubleSide,
  });
}

// Separate saturated LEDs from the amber light reflected by the needles
const PALETTE = [
  [[1, .46, .045], 24], [[1, .72, .38], 12], [[1, .018, .008], 23], [[.018, .14, 1], 18], [[.008, .82, .13], 15], [[1, .035, .36], 8],
];
// How each bulb behaves while the tree is being lit. With uShow at rest (-1,-99,1,0) it leaves the colors alone.
const LIGHTING = `float k=h21(vec2(id*91.7,id*37.1)),h=position.y;
        float lit=smoothstep(0.,1.1,h-uShow.y+(k-.5)*2.4), own=step(k,uShow.z), full=max(color.r,max(color.g,color.b));
        float front=exp(-abs(h-uShow.y)*.8)*(1.-uShow.z); // the edge of the falling light burns brightest
        tint=mix(vec3(.50,.74,1.)*full*(.58+.38*k)*(1.+2.4*front),color,own)*lit; // a cool white, uneven enough to tell bulb from bulb
        float lantern=step(.9962,h11(id*517.3))*uShow.w; grow+=lantern*2.8; tint=mix(tint,vec3(1.,.50,.10)*2.6,lantern);`;
// strings wound around the trunk: drawn where the trunk is, but not hidden by the branches in front of it
const TRUNK = `float up=smoothstep(.5,-.3,position.y-uShow.x)*uTrunk; tint*=up*(1.+3.*exp(-max(uShow.x-position.y,0.)*.7));`;
const TRUNK_DEPTH = `{ vec4 w=modelMatrix*vec4(0.,position.y,0.,1.); vec3 to=cameraPosition-w.xyz; to.y=0.; float L=length(to);
          vec4 f=projectionMatrix*viewMatrix*vec4(w.xyz+to/L*min(L-.5,(25.-position.y)*.36+.6),1.); gl_Position.z=f.z/f.w*gl_Position.w; }`;
export function buildTree(q) {
  const group = new THREE.Group(), baseY = 2.2, H = 1.2 + 76 * 0.3048 - baseY, R = 25 * 0.3048, r = rng(2026);
  const { geo, curves } = spruce({ H, R, branches: q.branches, seed: 26, card: 1.55, perBranch: 11, baseY });
  // Fit the actual generated tips, including needle cards, to the 50 ft envelope.
  geo.computeBoundingBox();
  const bounds = geo.boundingBox, scale = 2 * R / Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z);
  geo.scale(scale, 1, scale);
  group.add(new THREE.Mesh(geo, foliageMaterial({ glow: [0.30, 0.10, 0.045], ambient: [0.018, 0.022, 0.034], show: true })));

  // dark heart, so the far side never shows through
  const core = new THREE.Mesh(new THREE.ConeGeometry(R * 0.5, H * 0.86, 20), new THREE.MeshBasicMaterial({ color: 0x050604 }));
  core.position.y = baseY + H * 0.45; group.add(core);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 4, 12), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 }));
  trunk.position.y = 1.6; group.add(trunk);

  const pos = [], col = [], size = [], total = curves.reduce((s, c) => s + c.len + 0.35, 0);
  for (const c of curves) {
    const n = Math.round((q.lights * (c.len + 0.35)) / total);
    for (let i = 0; i < n; i++) {
      const s = lerp(0.42, 1.03, Math.pow((i + r()) / n, 0.62)), p = c.at(s), spread = lerp(0.3, 0.14, s) + c.len * 0.055;
      pos.push(p.x + (r() - 0.5) * spread * 2, p.y + (r() - 0.62) * spread * 2.1, p.z + (r() - 0.5) * spread * 2);
      if (pos.at(-2) < baseY - 0.3) { pos.length -= 3; continue; }
      let w = r() * 100, k = 0; while (w > PALETTE[k][1]) w -= PALETTE[k++][1];
      const g = 0.28 + 2.6 * Math.pow(r(), 3.2);
      col.push(...PALETTE[k][0].map(v => v * g)); size.push(lerp(0.11, 0.18, r()));
    }
  }
  const lights = bulbs(pos, col, size, { gain: 1.62 * Math.sqrt(36000 / q.lights), twinkle: 0.13, show: LIGHTING }); lights.scale.set(scale, 1, scale); group.add(lights);

  const tp = [], tc = [], ts = [];
  for (let i = 0; i < 1500; i++) { const t = r(), y = 1.5 + t * (baseY + H - 2.2), a = r() * 6.283, w = lerp(0.46, 0.1, t); if (r() < 0.3 + 0.2 * Math.sin(y * 2.1)) continue; tp.push(Math.cos(a) * w, y, Math.sin(a) * w); tc.push(0.62, 0.8, 1); ts.push(lerp(0.12, 0.2, r())); }
  const strings = bulbs(tp, tc, ts, { gain: 2.6, twinkle: 0.2, show: TRUNK, after: TRUNK_DEPTH }); strings.visible = false; group.add(strings);

  // crystal star: 70 spikes
  const star = new THREE.Group(); star.position.y = baseY + H + 0.45;
  const spike = new THREE.ConeGeometry(0.085, 1, 4); spike.translate(0, 0.5, 0);
  const shine = { value: 1 }, spikes = new THREE.InstancedMesh(spike, new THREE.ShaderMaterial({
    uniforms: { uShine: shine },
    vertexShader: `varying float vY; varying vec3 vN; void main(){vY=position.y;vN=normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float vY; varying vec3 vN; uniform float uShine; void main(){float f=.55+.45*abs(dot(vN,normalize(vec3(.3,.5,.8))));gl_FragColor=vec4(uShine*vec3(.86,.93,1.)*f*mix(1.7,.75,vY)*(.55+.9*step(.5,fract(sin(dot(floor(vN*3.1),vec3(12.9,78.2,37.7)))*43758.5))),1.);}`,
  }), 70);
  const m = new THREE.Matrix4(), qt = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 70; i++) {
    const y = 1 - (2 * (i + 0.5)) / 70, a = i * 2.39996, s = Math.sqrt(1 - y * y), dir = new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s);
    const l = [1.42, 0.95, 1.15, 0.8][i % 4];
    m.compose(new THREE.Vector3(), qt.setFromUnitVectors(Y, dir), new THREE.Vector3(1, l, 1)); spikes.setMatrixAt(i, m);
  }
  const aura = glowSprite(0xcfe2ff, 5.5, 0.2); star.add(spikes, aura); group.add(star);

  const halo = glowSprite(0xff9a4a, 46, 0.075); halo.position.set(0, 10, -3); group.add(halo);
  return { group, lights, strings, shine, aura, halo };
}
