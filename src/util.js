import * as THREE from 'three';

export function rng(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Shared by every custom shader
export const common = {
  uTime: { value: 0 },
  uResY: { value: 800 },
  // the tree lighting (ceremony.js): how strongly the tree lights the plaza, and the glow of the latest fireworks
  uTreeLit: { value: new THREE.Vector3(1, 1, 1) }, uBurst: { value: new THREE.Vector3() }, uBurstAt: { value: new THREE.Vector3(0, 36, -14) },
  // x: height the trunk is lit to · y: the branches are lit above this height · z: share of bulbs showing their own color · w: gold lanterns
  uShow: { value: new THREE.Vector4(-1, -99, 1, 0) }, uTrunk: { value: 0 },
  uNight: { value: 0 }, // how far the buildings have dimmed for it
};
// every material that draws on GLSL below reads the same live values
export const wire = root => root.traverse(o => { for (const m of [o.material].flat()) if (m?.isShaderMaterial && /uniform vec3 uTreeLit/.test(m.vertexShader + m.fragmentShader)) for (const k of ['uTreeLit', 'uBurst', 'uBurstAt', 'uNight']) m.uniforms[k] = common[k]; });

export const GLSL = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
const vec3 HAZE=vec3(.034,.030,.062);
vec3 haze(vec3 c,float d){return mix(HAZE,c,exp(-d*.0042));}
uniform vec3 uTreeLit,uBurst,uBurstAt; uniform float uNight;
vec3 burstLight(vec3 p,vec3 n){vec3 l=uBurstAt-p;float d2=dot(l,l);return uBurst*(.25+.75*max(dot(n,l/sqrt(d2)),0.))*900./(d2+900.);}
// Light the tree, and any fireworks, throw on their surroundings
vec3 treeLight(vec3 p,vec3 n){vec3 l=vec3(0.,8.,1.)-p;float d2=dot(l,l);
  return uTreeLit*vec3(1.,.58,.27)*max(dot(n,l/sqrt(d2))*.8+.2,0.)*150./(d2+60.)+burstLight(p,n);}
`;

/* ---------- signed-distance modelling → smooth organic meshes ---------- */
export const capsule = (a, b, r1, r2 = r1) => (x, y, z) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1), 0, 1);
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t);
};
export const ellipsoid = (c, r) => (x, y, z) => {
  const X = (x - c[0]) / r[0], Y = (y - c[1]) / r[1], Z = (z - c[2]) / r[2];
  const k = Math.hypot(X, Y, Z);
  return (k - 1) * Math.min(r[0], r[1], r[2]);
};
export const blend = (k, ...fs) => (x, y, z) => {
  let d = fs[0](x, y, z);
  for (let i = 1; i < fs.length; i++) {
    const e = fs[i](x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * k * 0.25;
  }
  return d;
};

// Naive surface nets
export function meshSDF(f, min, max, step) {
  const n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / step) + 1);
  const [nx, ny, nz] = n, at = (i, j, k) => i + nx * (j + ny * k);
  const g = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    g[at(i, j, k)] = f(min[0] + i * step, min[1] + j * step, min[2] + k * step);
  const vid = new Int32Array(g.length).fill(-1), pos = [], nor = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const v = (a, b, d) => g[at(i + a, j + b, k + d)];
    const edge = (a, b) => {
      const p = v(...a), q = v(...b);
      if ((p < 0) === (q < 0)) return;
      const t = p / (p - q);
      sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t; c++;
    };
    for (const E of EDGES) edge(E[0], E[1]);
    if (!c) continue;
    const x = min[0] + (i + sx / c) * step, y = min[1] + (j + sy / c) * step, z = min[2] + (k + sz / c) * step;
    vid[at(i, j, k)] = pos.length / 3;
    pos.push(x, y, z);
    const e = step * 0.5;
    const N = new THREE.Vector3(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
    nor.push(N.x, N.y, N.z);
  }
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[at(i, j, k)] < 0;
    if (s !== g[at(i + 1, j, k)] < 0) quad(vid[at(i, j - 1, k - 1)], vid[at(i, j, k - 1)], vid[at(i, j, k)], vid[at(i, j - 1, k)], !s);
    if (s !== g[at(i, j + 1, k)] < 0) quad(vid[at(i - 1, j, k - 1)], vid[at(i - 1, j, k)], vid[at(i, j, k)], vid[at(i, j, k - 1)], !s);
    if (s !== g[at(i, j, k + 1)] < 0) quad(vid[at(i - 1, j - 1, k)], vid[at(i, j - 1, k)], vid[at(i, j, k)], vid[at(i - 1, j, k)], !s);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}
const EDGES = [
  [[0, 0, 0], [1, 0, 0]], [[0, 1, 0], [1, 1, 0]], [[0, 0, 1], [1, 0, 1]], [[0, 1, 1], [1, 1, 1]],
  [[0, 0, 0], [0, 1, 0]], [[1, 0, 0], [1, 1, 0]], [[0, 0, 1], [0, 1, 1]], [[1, 0, 1], [1, 1, 1]],
  [[0, 0, 0], [0, 0, 1]], [[1, 0, 0], [1, 0, 1]], [[0, 1, 0], [0, 1, 1]], [[1, 1, 0], [1, 1, 1]],
];

/* ---------- glowing bulbs, used for every string of lights ---------- */
export function bulbs(positions, colors, sizes, { gain = 1, twinkle = 0.15, show = '', after = '' } = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uResY: common.uResY, uTime: common.uTime, uGain: { value: gain }, uTw: { value: twinkle }, uShow: common.uShow, uTrunk: common.uTrunk },
    vertexShader: GLSL + /* glsl */`
      attribute float aSize; attribute vec3 color; varying vec3 vC; uniform float uResY,uTime,uGain,uTw,uTrunk; uniform vec4 uShow;
      void main(){
        vec4 wp=modelMatrix*vec4(position,1.); vec4 mv=viewMatrix*wp; float d=-mv.z;
        gl_Position=projectionMatrix*mv;
        gl_Position.z-=.0009*gl_Position.w*step(20.,d);
        float id=h11(dot(position,vec3(12.9,78.2,37.7))),grow=1.; vec3 tint=color;
        ${show}
        float px=aSize*grow*projectionMatrix[1][1]*uResY*.5/d;
        float s=max(px,1.7); gl_PointSize=min(s,40.);
        float tw=1.-uTw+uTw*sin(uTime*(1.+3.*id)+id*60.);
        vC=tint*uGain*tw*min(1.,(px*px)/(s*s)*1.15)*exp(-d*.0105)*1.35;
        ${after}
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC;
      void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2.; if(r>1.)discard;
        float core=smoothstep(.55,.1,r); gl_FragColor=vec4(vC*(core*1.25+(1.-r)*(1.-r)*.35)+core*core*dot(vC,vec3(.05)),1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geo, mat);
}

export function glowSprite(color, size, opacity = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,.42)');
  g.addColorStop(0.5, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c), color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  s.scale.setScalar(size);
  return s;
}
