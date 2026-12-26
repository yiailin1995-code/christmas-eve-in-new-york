import * as THREE from 'three';
import { rng, lerp, common } from './util.js';

/* Fireworks over the plaza. The graphics card works out every spark from the time alone, so
   everyone sees the same display and nothing has to be simulated frame by frame. */
const GOLD = [1, .56, .16], RED = [1, .07, .05], GREEN = [.08, .95, .28], ICE = [.42, .70, 1], PINK = [1, .16, .46], WHITE = [1, .86, .68];
// [seconds after the music comes in, x, height, z, kind, color, second color]: every burst lands on a beat of 0.4 s
export const SHELLS = [
  [4.8, -17, 35, -11, 'willow', GOLD], [4.8, 17, 35, -11, 'willow', GOLD],
  [6.4, -11, 40, -14, 'peony', RED, WHITE], [7.2, 12, 42, -14, 'peony', GREEN, WHITE],
  [8.0, 0, 47, -16, 'peony', ICE, WHITE],
  [9.6, -20, 33, -9, 'ring', PINK], [10.0, 20, 34, -9, 'ring', ICE], [10.4, -6, 44, -15, 'peony', GOLD, RED],
  [11.2, 15, 39, -13, 'willow', GOLD], [12.0, -15, 41, -13, 'peony', GREEN, GOLD], [12.4, 8, 46, -16, 'peony', PINK, WHITE],
  [13.2, -22, 35, -9, 'peony', RED, GOLD], [13.2, 22, 35, -9, 'peony', RED, GOLD],
  [14.4, -8, 43, -14, 'ring', ICE], [14.8, 9, 41, -14, 'peony', GREEN, WHITE], [15.2, 0, 48, -17, 'peony', RED, WHITE],
  [16.0, -18, 38, -11, 'willow', GOLD], [16.4, 18, 38, -11, 'willow', GOLD], [16.8, -9, 46, -15, 'peony', ICE, WHITE], [17.2, 10, 45, -15, 'peony', PINK, GOLD],
  [17.6, -21, 36, -9, 'willow', GOLD], [17.6, 0, 48, -17, 'willow', GOLD], [17.6, 21, 36, -9, 'willow', GOLD], [18.4, -12, 43, -13, 'peony', RED, GOLD], [18.4, 12, 43, -13, 'peony', GREEN, GOLD],
];
const KIND = { // speed, drag, gravity, seconds, trail spacing, flicker at the end
  peony: [27, 1.85, 5.0, 2.7, .034, .35], willow: [22, 1.45, 5.4, 4.6, .070, .9], ring: [25, 1.9, 4.6, 2.5, .030, .2],
};
export const RISE = 1.25;

export function buildFireworks(q) {
  const many = q.sparks ?? 190, trail = q.trail ?? 7, r = rng(1224), pos = [], dir = [], time = [], body = [], col = [];
  const put = (p, v, born, life, lag, kind, c, size, drag, g) => { pos.push(...p); dir.push(...v); time.push(born, life, lag, kind); body.push(size, drag, g); col.push(...c); };
  for (const [t, x, y, z, name, c, c2] of SHELLS) {
    const [speed, drag, g, life, gap, flick] = KIND[name], at = [x, y - 2.5, z], n = name === 'ring' ? Math.round(many * .6) : many, tilt = r() * 3, lean = r() * .9;
    for (let i = 0; i < n; i++) {
      let d; if (name === 'ring') { const a = (i / n) * 6.2832; d = new THREE.Vector3(Math.cos(a), Math.sin(a), 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), lean).applyAxisAngle(new THREE.Vector3(0, 0, 1), tilt); }
      else { const h = 1 - (2 * (i + .5)) / n, a = i * 2.39996 + tilt, s = Math.sqrt(1 - h * h); d = new THREE.Vector3(Math.cos(a) * s, h, Math.sin(a) * s); }
      const inner = c2 && i % 3 === 0, v = speed * lerp(.93, 1.05, r()) * (inner ? .52 : 1), l = life * lerp(.78, 1.08, r()), tone = inner ? c2 : c, k = lerp(.75, 1.25, r());
      for (let j = 0; j < trail; j++) { const f = 1 - j / trail; put(at, [d.x * v, d.y * v, d.z * v], t, l, j * gap, flick, tone.map(u => u * k * f * f * 3), lerp(.20, .46, f), drag, g); }
    }
    for (let j = 0; j < 14; j++) put(at, [(r() - .5) * 2.4, y - 3, 0], t, 0, j * .022, -1, WHITE.map(u => u * (1 - j / 14) ** 2 * 1.3), lerp(.12, .26, 1 - j / 14), 0, 0); // climbing
    put(at, [0, 0, 0], t, .30, 0, 0, WHITE.map(u => u * 2.6), 2.4, 1, 0); // the flash at the heart
  }
  const geo = new THREE.BufferGeometry(), set = (n, a, k) => geo.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  set('position', pos, 3); set('aDir', dir, 3); set('aTime', time, 4); set('aBody', body, 3); set('color', col, 3);
  // a tall, narrow screen sees a narrower sky: bring the outer ones in
  const uT = { value: -9 }, uSpan = { value: 1 }, span = () => Math.min(1, Math.max(.5, innerWidth / innerHeight / 1.15));
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { uT, uSpan, uResY: common.uResY }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aDir,aBody,color; attribute vec4 aTime; varying vec3 vC; uniform float uT,uSpan,uResY;
      void main(){
        float t=uT-aTime.x, s=t-aTime.z, a=0.; vec3 p=position; p.x*=uSpan;
        if(aTime.w<0.){ float u=(s+${RISE.toFixed(2)})/${RISE.toFixed(2)}; // the climb, slowing towards the top
          if(u>0.&&u<1.&&t<0.){ float e=1.-u; p.y-=aDir.y*e*e; p.x+=aDir.x*e*sin(u*9.)*.3+aDir.x*e*2.; a=.35+.65*e; } }
        else if(s>0.&&t<aTime.y){ float k=aBody.y, w=(1.-exp(-k*s))/k; p+=aDir*w; p.y-=aBody.z/k*(s-w);
          float u=t/aTime.y; a=pow(1.-u,1.35)*(1.+1.6*exp(-t*5.));
          float n=fract(sin(dot(aDir,vec3(12.9,78.2,37.7))+floor(uT*17.))*43758.5); a*=mix(1.,step(.45,n)*1.9,aTime.w*smoothstep(.45,.85,u)); }
        if(a<=0.){ gl_Position=vec4(0.,0.,9.,1.); gl_PointSize=1.; vC=vec3(0.); return; }
        vec4 mv=viewMatrix*vec4(p,1.); float px=aBody.x*projectionMatrix[1][1]*uResY*.5/-mv.z, size=max(px,1.6);
        gl_Position=projectionMatrix*mv; gl_PointSize=min(size,90.); vC=color*a*min(1.,px*px/(size*size)*1.2);
      }`,
    fragmentShader: `varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.)discard; float core=smoothstep(.7,.0,r); gl_FragColor=vec4(vC*(core*1.5+(1.-r)*(1.-r)*.4)+core*core*dot(vC,vec3(.05)),1.); }`,
  }));
  points.frustumCulled = false; points.visible = false; points.name = 'Fireworks';
  // the light they throw on the buildings and the paving
  const sum = new THREE.Vector3(), where = new THREE.Vector3();
  function update(t) {
    uSpan.value = span(); uT.value = t; points.visible = t > SHELLS[0][0] - RISE - .1 && t < SHELLS.at(-1)[0] + 5;
    sum.set(0, 0, 0); where.set(0, 0, 0); let w = 0;
    if (points.visible) for (const [at, x, y, z, name, c] of SHELLS) {
      const a = t - at; if (a < 0 || a > 4) continue; const k = (1 - Math.exp(-a * 26)) * (name === 'willow' ? Math.exp(-a * 1.1) : Math.exp(-a * 1.9));
      sum.x += (c[0] * .75 + .25) * k; sum.y += (c[1] * .75 + .2) * k; sum.z += (c[2] * .75 + .14) * k; where.x += x * uSpan.value * k; where.y += y * k; where.z += z * k; w += k;
    }
    if (w > 0) where.divideScalar(w); else where.set(0, 36, -14);
    const top = Math.max(sum.x, sum.y, sum.z); if (top > 1.6) sum.multiplyScalar((1.6 + .5 * (1 - Math.exp(-(top - 1.6)))) / top); // many at once should not flash the whole picture
    common.uBurst.value.copy(sum).multiplyScalar(.6); common.uBurstAt.value.copy(where); return Math.min(1, w);
  }
  return { points, update };
}
