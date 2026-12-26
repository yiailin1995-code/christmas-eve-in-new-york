import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp, common, GLSL, capsule, ellipsoid, blend, meshSDF, bulbs, glowSprite } from './util.js';
import { spruce, foliageMaterial } from './tree.js';
import { buildRink } from './rink.js';
import { obstacles, FIFTH } from './world.js';
import { prometheus, fountain, inscribedWall, chalet, garland } from './details.js';

const PIT = { x: 20, z0: 8.5, z1: 35, y: -5.5 };
export const mirrors = [];
export const rinkOnly = []; // sunk below street level, so out of sight from the gardens
let mirroring = false;

/* Planar mirror with paving, puddles and roughness blur */
function mirror(geo, size, body, name) {
  const shader = {
    name, uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 } },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vR; varying vec3 vP; varying float vD;
      void main(){vR=textureMatrix*vec4(position,1.);vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vec4 mv=viewMatrix*p;vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: GLSL + `uniform sampler2D tDiffuse; varying vec4 vR; varying vec3 vP; varying float vD;
      vec3 blurRefl(vec2 uv,float sp,float jit){vec3 s=vec3(0.);float w=0.;
        for(int i=0;i<9;i++){float o=(float(i)-4.+jit-.5)/4.;float k=exp(-o*o*2.);
          s+=min(texture2D(tDiffuse,uv+vec2(o*sp*.16,o*sp)).rgb,vec3(5.))*k;w+=k;}return s/w;}
      ${body}`,
  };
  const m = new Reflector(geo, { textureWidth: size, textureHeight: size, clipBias: 0.003, multisample: 0, shader });
  m.rotation.x = -Math.PI / 2;
  const render = m.onBeforeRender;
  m.userData.on = true;
  m.onBeforeRender = (...a) => { // a mirror never renders inside another mirror
    if (mirroring || !m.userData.on) return;
    // Reflector clones the main camera, including its layer mask. Keep distant
    // crowds out of the reflection, but show the skating silhouettes in the ice.
    const cam = m.getReflectionCamera(a[2]); cam.layers.set(0);
    if (name === 'Ice') cam.layers.enable(2);
    mirroring = true; const h = (m.userData.skip || []).filter(o => o.visible); for (const o of h) o.visible = false; render.apply(m, a); for (const o of h) o.visible = true; mirroring = false;
  };
  mirrors.push(m);
  return m;
}

function flags() {
  const spots = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) spots.push([s * (10.5 + i * 2.5), 6.6]);
    for (let i = 0; i < 11; i++) spots.push([s * 22.2, 9.5 + i * 2.6]);
  }
  const g = new THREE.Group(), m = new THREE.Matrix4();
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.05, 7.4, 6).translate(0, 3.7, 0), new THREE.MeshStandardMaterial({ color: 0xb9b9c4, metalness: 0.8, roughness: 0.35 }), spots.length);
  const cloth = new THREE.PlaneGeometry(1.5, 2.5, 8, 10).translate(0.75, -1.25, 0);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime: common.uTime },
    vertexShader: GLSL + `varying vec2 vUv; varying float vF,vD,vI; varying vec3 vP; uniform float uTime;
      void main(){vUv=uv;vec3 p=position;vec4 o=instanceMatrix*vec4(0,0,0,1);float id=h11(o.x*3.1+o.z*1.7);vI=id;
        float w=p.x/1.5; float a=uTime*(1.1+id*.5)+id*40.;
        float gust=.5+.5*sin(uTime*.35+o.x*.1+id*2.);
        p.x*=.42+.22*gust; p.y-=w*(.75-.4*gust);
        float ph=w*7.+p.y*1.2-a*1.6; p.z+=sin(ph)*.17*w; vF=cos(ph);
        vec4 q=modelMatrix*instanceMatrix*vec4(p,1.);vP=q.xyz;vec4 mv=viewMatrix*q;vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: GLSL + `varying vec2 vUv; varying float vF,vD,vI; varying vec3 vP;
      void main(){vec3 base=mix(vec3(.72,.75,.82),vec3(.74,.60,.36),step(.5,vI));
        vec3 l=vec3(.10,.10,.24)+treeLight(vP,vec3(0.,0.,1.))*.5+treeLight(vP,normalize(vec3(-vP.x,4.,-vP.z)))*.6;
        gl_FragColor=vec4(haze(base*l*(.68+.32*vF),vD),1.);}`,
  });
  const f = new THREE.InstancedMesh(cloth, mat, spots.length);
  spots.forEach(([x, z], i) => {
    poles.setMatrixAt(i, m.makeTranslation(x, 0, z));
    f.setMatrixAt(i, m.makeTranslation(x, 7.2, z));
  });
  f.frustumCulled = poles.frustumCulled = false; g.add(poles, f); return g;
}

export function buildPlaza(q) {
  const g = new THREE.Group(), r = rng(5);
  // ---------- wet paving at street level, with the rink cut out
  const s = new THREE.Shape();
  s.moveTo(-192, -134).lineTo(192, -134).lineTo(192, -84).lineTo(70, -84)
    .lineTo(70, 40).lineTo(-70, 40).lineTo(-70, -84).lineTo(-192, -84).closePath();
  const hole = new THREE.Path(); hole.moveTo(-PIT.x, -PIT.z1).lineTo(PIT.x, -PIT.z1).lineTo(PIT.x, -PIT.z0).lineTo(-PIT.x, -PIT.z0).closePath(); s.holes.push(hole);
  g.add(mirror(new THREE.ShapeGeometry(s), q.mirror, `
    // Keep a single reflection for sidewalk, curb and asphalt so reflections
    // from the cars and store lights meet at the gutter without a seam.
    const float curb = ${FIFTH.curbZ}, farCurb = ${FIFTH.farCurbZ};
    float stripe(float distanceToLine, float halfWidth, float aa) {
      return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(distanceToLine));
    }
    vec3 avenue(vec2 p,vec2 aa,vec3 pavement,vec3 reflected,float fr,float wet,float fine) {
      float d=min(p.y-curb,farCurb-p.y);
      float grain=h21(floor(p*116.))-.5;
      grain*=1.-smoothstep(.007,.055,max(aa.x,aa.y));
      if(d<-.27) {
        vec3 wash=vec3(.035,.025,.017)*smoothstep(0.,7.,p.y-98.);
        return pavement+wash*(.74+.35*fine+.18*grain);
      }
      if(d<0.) {
        // Granite blocks with a light-catching top edge and darker mortar.
        float seam=stripe(mod(p.x+1.,1.85)-.925,.007,aa.x);
        float edge=stripe(d+.034,.012,aa.y);
        vec3 stone=vec3(.205,.178,.158)*(.65+.4*fine+.23*grain+.48*edge);
        stone*=.54+.46*smoothstep(.005,.035,-d);
        return stone*(1.-.62*seam)+reflected*fr*.26;
      }
      float puddle=max(wet,1.-smoothstep(.03,.55,d));
      float gutter=1.-smoothstep(.04,.34,d);
      vec3 asphalt=vec3(.014,.013,.017)*(.69+.59*fine+.46*grain)*(1.-.48*puddle);
      // Three travel lanes, with dashed paint aligned to the wheel tracks.
      float marks=min(abs(p.y-113.5),min(abs(p.y-116.9),abs(p.y-120.3)));
      float dash=stripe(mod(p.x+3.9,9.)-4.5,1.41,aa.x);
      float paint=dash*stripe(marks,.065,aa.y);
      asphalt+=vec3(.19,.17,.15)*paint*(.55+.5*fine+.44*grain);
      vec3 road=asphalt+reflected*(.07+.93*fr)*mix(.35,.84,puddle);
      road*=1.-gutter*.34;
      // Cast-iron storm drain set flush against the curb.
      vec2 box=abs(vec2(mod(p.x+12.,16.)-8.,d-.29));
      if(box.x<.49 && box.y<.26) {
        float inset=max(box.x-.402,box.y-.195);
        float slots=stripe(mod(box.x+.03,.06)-.03,.014,aa.x);
        slots*=smoothstep(.012,.026,box.y)*(1.-smoothstep(-.05,-.025,inset));
        vec3 iron=vec3(.032,.029,.027)*(1.+grain)+reflected*fr*.22;
        iron*=1.-.95*slots;
        iron+=vec3(.081,.069,.065)*stripe(inset+.012,.005,aa.y);
        road=mix(road,iron,1.-smoothstep(-aa.y,aa.y,inset));
      }
      return road;
    }
    void main(){
      vec2 p=vP.xz; vec2 gs=vec2(1.25,.8); vec2 c=p/gs; c.x+=.5*mod(floor(c.y),2.);
      vec2 f=abs(fract(c)-.5), w=max(fwidth(c),vec2(.001)); float j=max(smoothstep(.5-.018-w.x,.5-.004,f.x),smoothstep(.5-.028-w.y,.5-.006,f.y));
      j*=1.-smoothstep(.25,.8,max(w.x,w.y));
      float tone=.75+.5*h21(floor(c)); float big=fbm(p*.33), fine=vn(p*9.);
      float wet=smoothstep(.36,.62,big+.1*vn(p*1.7));
      vec3 V=normalize(cameraPosition-vP); float cs=max(V.y,.001);
      float fr=.04+.96*pow(1.-cs,5.);
      vec2 nrm=(vec2(vn(p*3.1),vn(p*3.1+40.))-.5)*mix(.030,.006,wet)+(h21(floor(c)+3.)-.5)*vec2(.010,.006);
      bool road=p.y>=curb && p.y<=farCurb;
      if(road) nrm=(vec2(vn(p*vec2(4.,13.)),vn(p*vec2(6.,9.)+7.))-.5)*mix(.019,.004,wet);
      vec3 R=blurRefl(vR.xy/vR.w+nrm,road ? mix(.051,.008,wet) : mix(.085,.018,wet),h21(gl_FragCoord.xy));
      vec3 alb=vec3(.115,.108,.112)*tone*(.8+.4*fine)*mix(1.,.5,wet)*(1.-.55*j);
      vec3 E=vec3(.05,.047,.085)+treeLight(vP,vec3(0.,1.,0.))*1.4;
      if(vP.z>44.&&vP.z<108.){float a=abs(p.x);E+=vec3(1.,.72,.42)*1.15*exp(-(11.-a)*(11.-a)/14.)*(.55+.45*cos((p.y-49.)*.98));}
      vec3 col=alb*E+R*fr*mix(.62,1.15,wet)*(1.-.6*j);
      vec2 aa=max(.001*gs,fwidth(p));
      if(p.y>98.) col=avenue(p,aa,col,R,fr,wet,fine);
      gl_FragColor=vec4(haze(col,vD),1.);
    }`, 'WetPaving'));

  // ---------- sunken rink
  const lime = new THREE.MeshStandardMaterial({ color: 0x5d5853, roughness: 0.9 });
  const wall = (w, x, z, ry, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 5.5), mat); m.position.set(x, PIT.y / 2, z); m.rotation.y = ry; g.add(m); };
  wall(40, 0, PIT.z0, 0, inscribedWall());
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(40, 26.5), new THREE.MeshStandardMaterial({ color: 0x2b2a33, roughness: 0.75 }));
  deck.rotation.x = -Math.PI / 2; deck.position.set(0, PIT.y, 21.75); g.add(deck);
  const rink = buildRink(q, mirror); g.add(rink); rinkOnly.push(rink);
  const lp = [], lc = [], ls = [];
  const dot = (x, y, z, c = [1, 0.72, 0.36], s = 0.11, k = 1) => { lp.push(x, y, z); lc.push(c[0] * k, c[1] * k, c[2] * k); ls.push(s); };
  const pro = prometheus(); pro.position.set(0, PIT.y + 0.5, 11.2); const jets = fountain(PIT.y); g.add(pro, jets); rinkOnly.push(pro, jets);
  const key = new THREE.SpotLight(0xffe2b4, 46, 26, 0.42, 0.8); key.position.set(-3, 1.2, 22); key.target = pro; g.add(key);
  const up = new THREE.PointLight(0xc2d3ef, 7, 14); up.position.set(-2.5, -2.8, 17.5); g.add(up);

  // ---------- tree terrace
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(13, 1.2, 9), lime); terrace.position.set(0, 0.6, 1.6); g.add(terrace);
  const hedge = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.8, 0.9), new THREE.MeshStandardMaterial({ color: 0x14231a, roughness: 1 })); hedge.position.set(0, 1.3, 6.2); g.add(hedge);
  hedge.scale.y = 0.4; hedge.position.y = 1.2;
  { const small = spruce({ H: 1.5, R: 0.62, branches: 60, seed: 9, card: 0.4, perBranch: 5 }).geo, at = [];
    for (let i = 0; i <= 15; i++) at.push([-6.75 + i * 0.9, 6.55], [-6.75 + i * 0.9, -3.3]); for (let i = 1; i < 11; i++) at.push([-6.85, -3.3 + i * 0.9], [6.85, -3.3 + i * 0.9]);
    const im = new THREE.InstancedMesh(small, foliageMaterial({ glow: [0.34, 0.16, 0.06], ambient: [0.05, 0.05, 0.07] }), at.length), M = new THREE.Matrix4(); im.frustumCulled = false;
    at.forEach(([x, z], i) => { const k = 0.8 + r() * 0.35; M.makeRotationY(r() * 6).scale(new THREE.Vector3(k, k, k)).setPosition(x, 0.02, z); im.setMatrixAt(i, M); for (let d = 0; d < 26; d++) { const y = r(), a = r() * 6.28, q = 0.6 * (1 - y) * k + 0.04; dot(x + Math.cos(a) * q, 0.15 + y * 1.35 * k, z + Math.sin(a) * q, [1, 0.7, 0.34], 0.035, 0.9); } }); g.add(im); }
  // steel barriers close off the streets around the plaza
  { const bars = new THREE.MeshStandardMaterial({ color: 0x8d929c, metalness: 0.85, roughness: 0.4 }), parts = [new THREE.CylinderGeometry(0.02, 0.02, 2.2, 6).rotateZ(Math.PI / 2).translate(0, 1.08, 0), new THREE.CylinderGeometry(0.02, 0.02, 2.2, 6).rotateZ(Math.PI / 2).translate(0, 0.22, 0)];
    for (let i = 0; i <= 14; i++) parts.push(new THREE.CylinderGeometry(i % 14 ? 0.009 : 0.022, i % 14 ? 0.009 : 0.022, i % 14 ? 0.86 : 1.1, 5).translate(-1.1 + i * 0.157, i % 14 ? 0.65 : 0.55, 0));
    const at = [];
    for (const direction of [-1, 1]) {
      for (let i = 0; i < 4; i++) at.push([direction * (FIFTH.opening / 2 + 1.1 + i * 2.22), FIFTH.gateZ, 0]);
    }
    for (let z = -22; z < 1; z += 2.3) at.push([-31.2, z, 1.571], [31.2, z, 1.571]);
    const im = new THREE.InstancedMesh(mergeGeometries(parts), bars, at.length), M = new THREE.Matrix4(); im.frustumCulled = false; at.forEach(([x, z, a], i) => im.setMatrixAt(i, M.makeRotationY(a).setPosition(x, 0, z))); g.add(im); }
  // rails round the rink, dressed in garland
  const rail = new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: 0.9, roughness: 0.35 }), gar = new THREE.MeshStandardMaterial({ color: 0x12261a, roughness: 1 });
  const swags = [], run = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.55, L), lime); base.position.set(cx, 0.27, cz); base.rotation.y = a;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, L, 8).rotateX(Math.PI / 2), rail); top.position.set(cx, 1.12, cz); top.rotation.y = a;
    const gg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, L, 7, Math.ceil(L * 5)).rotateX(Math.PI / 2), gar); gg.position.set(cx, 1.0, cz); gg.rotation.y = a;
    const P = gg.geometry.attributes.position; for (let i = 0; i < P.count; i++) { P.setX(i, P.getX(i) * (0.7 + r() * 0.8)); P.setY(i, P.getY(i) * (0.7 + r() * 0.8) - 0.13 * Math.abs(Math.sin(P.getZ(i) * 1.57))); }
    gg.geometry.computeVertexNormals(); g.add(base, top, gg);
    for (let i = 0; i < L * 13; i++) { const t = r(), z = (t - 0.5) * L; dot(x0 + (x1 - x0) * t + (r() - 0.5) * 0.26, 1.0 - 0.13 * Math.abs(Math.sin(z * 1.57)) + (r() - 0.5) * 0.22, z0 + (z1 - z0) * t + (r() - 0.5) * 0.26, [1, 0.74, 0.4], 0.035, 0.9); }
    for (let d = -L / 2 + (L / 2) % 2 - 1; d < L / 2; d += 2) { const c = Math.round((d + 1) / 2) * 2 + 1; if (Math.abs(c) <= L / 2 - 0.6) swags.push([cx + ((x1 - x0) / L) * c, cz + ((z1 - z0) / L) * c, a]); }
    for (let d = 0; d <= L; d += 2) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.7, 0.05), rail); p.position.set(x0 + (x1 - x0) * d / L, 0.8, z0 + (z1 - z0) * d / L); g.add(p); }
  };
  run(-20.3, 35.4, 20.3, 35.4); run(-20.3, 8.5, -20.3, 35.4); run(20.3, 8.5, 20.3, 35.4); run(-20.3, 8.2, -6.8, 8.2); run(6.8, 8.2, 20.3, 8.2);

  const green = garland(swags); green.layers.set(1); g.add(chalet(), green);

  g.add(flags(), bulbs(lp, lc, ls, { gain: 0.9, twinkle: 0.1 }));
  return g;
}

/* ---------- Channel Gardens: wire angels, starbursts, small firs ---------- */
export function buildGardens(q) {
  const g = new THREE.Group(), r = rng(12), m = new THREE.Matrix4(), e = new THREE.Euler(), qt = new THREE.Quaternion();
  const body = blend(0.14,
    capsule([0, -0.1, 0], [0, 1.12, 0], 0.47, 0.135), capsule([0, 1.1, 0], [0, 1.42, 0.01], 0.15, 0.17), capsule([-0.15, 1.46, 0], [0.15, 1.46, 0], 0.07),
    capsule([0, 1.5, 0], [0, 1.64, 0.03], 0.05),
    capsule([0.18, 1.45, 0.02], [0.2, 1.42, 0.32], 0.06, 0.05), capsule([0.2, 1.42, 0.32], [0.03, 1.78, 0.5], 0.05, 0.035),
    capsule([-0.18, 1.45, 0.02], [-0.22, 1.5, 0.36], 0.06, 0.05), capsule([-0.22, 1.5, 0.36], [-0.02, 1.95, 0.82], 0.05, 0.035));
  const head = ellipsoid([0, 1.74, 0.05], [0.1, 0.135, 0.12]);
  const fig = meshSDF((x, y, z) => Math.min(Math.max(body(x, y, z) + 0.035 * Math.sin(Math.atan2(x, z) * 9) * Math.max(0, 1 - y / 1.1), -0.3 - y), head(x, y, z)), [-0.7, -0.45, -0.65], [0.7, 2.1, 1.05], 0.055);
  fig.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(fig.attributes.position.count * 2).fill(-9), 2));
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.PlaneGeometry(1, 1, 14, 10), P = w.attributes.position, U = w.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      const u = U.getX(i), v = U.getY(i), len = lerp(0.75, 1.35, Math.sin(u * 2.6)) * (1 - 0.1 * Math.abs(Math.sin(u * 22)) * v);
      P.setXYZ(i, s * (0.07 + 0.72 * Math.sin(u * 1.5) + v * 0.16 * u), 1.42 + 0.85 * Math.pow(u, 0.7) - v * len, -0.12 - 0.34 * u - 0.1 * Math.sin(v * 3));
    }
    w.computeVertexNormals(); wings.push(w);
  }
  const wire = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vO,vN,vV; varying vec2 vUv; varying float vD; void main(){vO=position;vUv=uv;vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);vD=-mv.z;vN=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: GLSL + `varying vec3 vO,vN,vV; varying vec2 vUv; varying float vD;
      float ln(float x,float t){float w=fwidth(x);float f=abs(fract(x)-.5);return smoothstep(.5-t-w,.5-t*.3,f)*(1.-smoothstep(.5,1.4,w))+t*2.*smoothstep(.5,1.4,w);}
      float spark(vec2 p){vec2 i=floor(p);float h=h21(i);vec2 o=fract(p)-.5-(vec2(h21(i+3.),h21(i+8.))-.5)*.5;return smoothstep(.26,.05,length(o))*step(.72,h);}
      void main(){float wing=step(-1.,vUv.x),k,sp;
        if(wing>.5){k=max(ln(vUv.x*15.,.10),ln(vUv.y*9.+sin(vUv.x*47.)*.35,.05)*.6);sp=spark(vUv*vec2(26.,40.));}
        else{float a=atan(vO.x,vO.z);float n=vn(vO.xy*6.)*.9;k=max(ln(a*4.4+vO.y*1.6+n,.10),ln(vO.y*13.+sin(a*5.)*.6+n,.09));k=max(k,ln(a*4.4-vO.y*3.+n,.07)*.8);sp=spark(vec2(a*7.,vO.y*24.));}
        float rim=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.);
        vec3 c=mix(vec3(1.,.60,.22),vec3(1.,.86,.66),wing*.75)*(.20+.50*rim); c+=sp*vec3(1.9,1.2,.6);
        float al=clamp(k*.8+rim*.35+sp*.8+.07,0.,1.);
        gl_FragColor=vec4(haze(c,vD),al);}`,
  });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb98a42, metalness: 1, roughness: 0.46, envMapIntensity: 0.9, emissive: 0x4a3210, emissiveIntensity: 0.25 });
  const horn = new THREE.LatheGeometry([[0.012, 0], [0.016, 1.15], [0.03, 1.45], [0.075, 1.62], [0.17, 1.72], [0.165, 1.72], [0.06, 1.6]].map(p => new THREE.Vector2(...p)), 20);
  horn.scale(1, 1.8288 / (1.28 * 1.72), 1); horn.rotateX(1.08); horn.translate(0, 1.71, 0.17);

  const spots = [];
  for (const s of [-1, 1]) for (const z of [45.2, 50.4, 55.6, 60.8, 71.2, 76]) spots.push([s, z + (s > 0 ? 0.3 : 0)]); // gap keeps the main camera clear
  const A = new THREE.InstancedMesh(mergeGeometries([fig, ...wings]), wire, spots.length), H = new THREE.InstancedMesh(horn, brass, spots.length);
  spots.forEach(([s, z], i) => {
    // three-quarter turn: horns cross over the central path, towards the rink
    m.compose(new THREE.Vector3(s * 3.15, 0.98, z), qt.setFromEuler(e.set(0, -s * 2.05, 0)), new THREE.Vector3(1.28, 1.28, 1.28)); A.setMatrixAt(i, m); H.setMatrixAt(i, m); obstacles.push([s * 3.15, z, 0.75]);
  });
  A.frustumCulled = H.frustumCulled = false; g.add(A, H);

  // planters
  const stone = new THREE.MeshStandardMaterial({ color: 0x6d6259, roughness: 0.8 }), soil = new THREE.MeshStandardMaterial({ color: 0x12301b, roughness: 1 });
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 34), stone); p.position.set(s * 3.2, 0.225, 59.5); g.add(p);
    const h = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.24, 33.7), soil); h.position.set(s * 3.2, 0.5, 59.5); g.add(h);
  }
  { const beds = []; for (const s of [-1, 1]) for (let z = 43.6; z < 76; z += 2) beds.push([s * 3.2, z, 0]); const low = garland(beds, 0.64, 0.95); low.layers.set(1); g.add(low); } // low evergreens in the beds
  // firs (unlit, as they are this year)
  const fir = spruce({ H: 3.5, R: 1.15, branches: 110, seed: 3, card: 0.62, perBranch: 5 }).geo;
  const N = 12, firs = new THREE.InstancedMesh(fir, foliageMaterial({ glow: [0.16, 0.12, 0.06], ambient: [0.1, 0.11, 0.15] }), N);
  for (let i = 0; i < N; i++) { const s = i % 2 ? 1 : -1, k = lerp(0.62, 0.86, r()); m.compose(new THREE.Vector3(s * 3.75, 0.5, 42.9 + Math.floor(i / 2) * 5.2), qt.setFromEuler(e.set(0, r() * 6, 0)), new THREE.Vector3(k, k, k)); firs.setMatrixAt(i, m); obstacles.push([m.elements[12], m.elements[14], 0.85]); }
  firs.frustumCulled = false; g.add(firs);

  // golden starbursts
  const L = [], LC = [], bp = [], bc = [], bs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
    const R = lerp(0.36, 0.72, r()), c = [s * lerp(2.45, 3.0, r()), 0.62 + R * 0.75, 43.6 + i * 2.6 + r() * 0.5];
    for (let k = 0; k < 70; k++) {
      const y = 1 - (2 * (k + 0.5)) / 70, a = k * 2.39996, q2 = Math.sqrt(1 - y * y), l = R * lerp(0.75, 1.05, r());
      const t = [c[0] + Math.cos(a) * q2 * l, c[1] + y * l, c[2] + Math.sin(a) * q2 * l];
      L.push(...c, ...t); LC.push(0.42, 0.24, 0.08, 0.2, 0.13, 0.055); bp.push(...t); bc.push(1, 0.78, 0.45); bs.push(0.03);
    }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(LC, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })));
  // tiny lights scattered through the beds
  for (let i = 0; i < 1500; i++) { bp.push((r() < 0.5 ? -1 : 1) * (2.2 + r() * 2), 0.62 + r() * 0.14, 42.6 + r() * 33.6); bc.push(1, 0.72, 0.36); bs.push(0.03); }
  g.add(bulbs(bp, bc, bs, { gain: 0.8 }));
  return g;
}
