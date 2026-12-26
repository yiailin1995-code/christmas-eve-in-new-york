import * as THREE from 'three';
import { taxis } from './taxi.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp, common, GLSL, bulbs } from './util.js';
import { part } from './figures.js';
import { fabric, hairMaterial } from './cloth.js';
import { furRibbons } from './hair.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), std = (color, roughness = 0.8, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const tint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); const o = g.index ? g.toNonIndexed() : g; const m = o.attributes.position.count, b = new Float32Array(m * 3); for (let i = 0; i < m; i++) k.toArray(b, i * 3); o.setAttribute('color', new THREE.BufferAttribute(b, 3)); o.deleteAttribute('uv'); return o; };
const boxy = (w, h, d, x, y, z, c) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c), join = (list, rough = 0.75, extra) => new THREE.Mesh(mergeGeometries(list), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, ...extra }));

/* The zodiac is a tilted belt around the mountain. Sculpt the motifs into
   the outside wall so the glints move with the lens even from the side. */
function zodiac() {
  const motifs=[
    'M-32 11 Q-38 -14 -13 -12 L8 -11 Q23 -6 24 4 C41 20 43 -17 24 -15 C5 -14 13 4 25 -2 Q35 -7 27 -10 M-29 5 L-30 18 M-16 3 L-8 19 M5 0 L14 16',
    'M-42 -8 Q-36 -19 -30 -9 Q-26 -2 -36 -1 L-39 12 L-31 15 L-17 6 Q-4 11 16 2 Q39 -5 31 -14 Q23 -20 12 -13 L-10 -11 L-28 -14 M-17 4 L-8 19 M18 1 L30 17 M31 -9 L41 1',
    'M-30 16 L-12 -6 L-31 1 M-13 -7 L0 2 L13 -7 L33 -1 M13 -7 L29 16 M-13 -7 L-9 5 L-1 17 M14 -6 L8 6 L1 17 M-17 -12 a4 4 0 1 1 .1 0 M13 -12 a4 4 0 1 1 .1 0',
    'M-13 0 C-13 -14 13 -14 13 0 C13 12 -13 12 -13 0 M-13 -2 Q-38 4 -30 -12 L-22 -9 M13 -2 Q38 4 30 -12 L22 -9 M-11 5 L-24 9 L-27 15 M12 5 L24 9 L27 15 M-7 7 L-12 17 M7 7 L12 17',
    'M-34 7 Q-30 -19 -14 -13 Q-3 -11 -4 3 C9 26 38 5 21 -6 C11 -15 29 -22 34 -10 Q38 7 45 2 M-27 6 L-35 14 M-16 5 L-5 17 M18 5 L33 17 M-13 -5 Q-18 7 -26 0',
    'M-32 16 L-16 0 L-22 -7 L-10 -14 L2 -11 L10 -3 L28 6 L41 4 M-18 -4 Q0 0 11 13 L-26 17 M-8 -8 L17 -14 L38 -12 M-21 -10 a4 4 0 1 1 .1 0',
    'M-35 -4 L0 -15 L35 -4 M0 -15 V15 H-10 H12 M-35 -4 L-44 9 Q-31 20 -21 9 Z M35 -4 L21 9 Q31 20 44 9 Z',
    'M-39 -13 Q-41 2 -27 -4 L-12 2 M-42 6 Q-37 16 -29 7 L-13 2 Q-2 19 17 4 C36 -8 45 0 39 8 Q30 18 21 10 M-9 -1 L-19 -13 M-2 1 L-7 -15 M7 3 L9 -11 M-6 9 L-13 18',
    'M-42 12 L-17 2 L-14 -7 L-24 -16 M-14 -7 L13 -7 Q33 -16 29 -1 Q25 10 13 1 L-7 8 L-23 16 M-19 -3 L30 -14 L41 -12 L33 -7 M22 0 L32 15 M9 3 L16 17',
    'M-37 3 Q-24 -14 -13 -2 L-11 -14 L-18 -16 Q-3 -21 2 -7 L14 6 C33 19 45 -8 32 -11 Q21 -15 25 0 M-11 -1 Q-15 14 -31 17 M-8 -3 Q-6 14 -21 18',
    'M-43 -4 Q-25 -14 -17 2 C-7 17 5 -7 15 0 Q27 9 42 -2 M-43 8 Q-26 -3 -15 11 C-6 23 7 5 18 10 Q29 18 40 9 M-8 -8 Q-16 -19 3 -16 L15 -11 L7 -5 Z',
    'M-44 -6 L-30 -2 Q-12 -19 15 -7 Q-6 6 -30 -2 L-43 2 Z M43 6 L30 1 Q4 -6 -14 9 Q11 17 30 1 L41 -4 Z'
  ];
  const columns=960, rows=30;
  const height=canvas(columns,rows,(ctx,W,H)=>{
    ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
    ctx.lineCap=ctx.lineJoin='round';
    motifs.forEach((path,i)=>{
      ctx.save();ctx.translate((i+.5)*W/12,H/2);ctx.scale(.79,.64);
      for(const [width,tone] of [[8,'#474747'],[5,'#bcbcbc'],[2,'white']]){
        ctx.lineWidth=width;ctx.strokeStyle=tone;ctx.stroke(new Path2D(path));
      }
      ctx.restore();
    });
  });
  const pixels=height.image.getContext('2d').getImageData(0,0,columns,rows).data;
  const band=new THREE.PlaneGeometry(1,1,columns,rows);
  const pos=band.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=(i%(columns+1))%columns, y=Math.floor(i/(columns+1));
    const a=x/columns*Math.PI*2, r=1.356+(y===rows ? 0 : pixels[4*(y*columns+x)]*.00015);
    pos.setXYZ(i,r*Math.sin(a),.138-y*.276/rows,r*Math.cos(a));
  }
  band.computeVertexNormals();
  const body=new THREE.LatheGeometry([[1.36,.137],[1.32,.142],[1.29,.12],[1.29,-.12],[1.32,-.143],[1.36,-.137]]
    .map(([x,y])=>new THREE.Vector2(x,y)),128);
  const cast=[body];
  for(const s of [-1,1]) {
    cast.push(new THREE.TorusGeometry(1.35,.016,8,128).rotateX(Math.PI/2).translate(0,s*.133,0));
    // Small scrolls brace the belt against the mountain.
    const curl=Array.from({length:32},(_,i)=>{
      const a=i/31*7.3,r=.14*(1-i/40);
      return V(s*(1.05+r*Math.sin(a)),.088+r*Math.cos(a),-.49+.02*Math.sin(a));
    });
    cast.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curl),42,.044,8,false));
  }
  const finish={metalness:.93,envMapIntensity:.66,emissive:0x221307,side:THREE.DoubleSide};
  const ring=new THREE.Group();
  ring.position.set(0,1.46,0);ring.rotation.set(27*Math.PI/180,0,.14,'ZYX');
  ring.add(new THREE.Mesh(band,std(0xcda95f,.37,finish)),
    new THREE.Mesh(mergeGeometries(cast),std(0xe1ba64,.33,finish)));
  return ring;
}

// Local reflection of the rink, dark skyline and long rectangular floodlights.
// Model the light sources in reflection space to keep a sharp edge on gold
// without extra shadow maps or lights affecting the skin of nearby avatars.
function leafMaterial(color,roughness,brushed=false) {
  const m=fabric('gilt',{color,metalness:.96,roughness,envMapIntensity:.46,emissive:0x0c0701});
  const compile=m.onBeforeCompile;
  m.onBeforeCompile=shader=>{
    compile(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 r=inverseTransformDirection(reflect(normalize(-vViewPosition),normal),viewMatrix);
      vec3 N=inverseTransformDirection(normal,viewMatrix);
      float soft=${brushed ? '.26':'.08'};
      float strip=(1.-smoothstep(.028,soft+.05,abs(r.y-.42)))*smoothstep(-.18,.27,r.z);
      float dusk=1.-smoothstep(-.4,.13,r.y);
      vec3 bank=vec3(.19,.20,.26)*dusk;
      float buildings=sin(r.x*28.+r.z*13.)+sin(r.x*7.+r.z*23.);
      float window=smoothstep(.34,.96,buildings)*smoothstep(.13,.44,r.z);
      bank+=.28*vec3(1.,.87,.68)*window*(1.-smoothstep(.11,.35,abs(r.y+.13)));
      bank+=vec3(1.,.91,.74)*(strip*1.05+.016+.096*smoothstep(.12,.58,N.y));
      bank+=vec3(1.,.91,.78)*2.66*pow(max(0.,dot(r,normalize(vec3(-1.3,.8,.62)))),${brushed ? '4.':'17.'});
      bank+=vec3(1.,.89,.72)*1.25*pow(max(0.,dot(r,normalize(vec3(1.,.24,.1)))),8.);
      bank+=vec3(1.,.82,.57)*.31*pow(max(0.,dot(N,normalize(vec3(-.48,.68,.84)))),4.);
      float face=1.-smoothstep(.192,.335,length(vO-vec3(1.198,3.01,.447)));
      bank+=face*vec3(.36,.298,.204)*(.42+.58*max(N.z,0.));
      float occlusion=mix(.14+.17*face,1.,vAo*vAo);
      float shadow=${brushed ? '(.43+.57*smoothstep(.0,.54,vO.y))*(1.-.56*smoothstep(.87,1.69,vO.y))' : '1.'};
      vec3 light=outgoingLight*${brushed ? '.19':'.27'}+diffuseColor.rgb*bank*
        ${brushed ? '.37':'.50'}*occlusion;
      // Avoid propagating singular specular samples through the bloom passes.
      outgoingLight=any(isnan(light)) ? vec3(.12,.067,.016) : clamp(light*shadow,0.,4.);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>brushed?'leaf-satin':'leaf-polished';
  return m;
}

export function prometheus() {
  const s=new THREE.Group();
  s.name='Prometheus';
  s.scale.setScalar((18*.3048)/3.71);
  s.add(new THREE.Mesh(part('prometheus'),leafMaterial(0xfed88a,.29)),
    new THREE.Mesh(part('flame'),leafMaterial(0xffcd66,.27)),
    new THREE.Mesh(part('rock'),leafMaterial(0xc39a5c,.57,true)),zodiac());
  return s;
}

function ripples() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: common.uTime },
    vertexShader: `varying vec2 p;
      void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: GLSL + `
      varying vec2 p; uniform float uTime;
      void main(){
        float t=uTime*1.2;
        vec2 u=vec2(abs(p.x),p.y);
        vec2 jet=vec2(mod(u.x-.086,.172)-.086,u.y+1.94);
        float r=length(jet);
        float ring=sin(r*28.-t*6.)*exp(-r*2.)*(1.-smoothstep(4.4,4.8,u.x));
        vec2 f=p*vec2(2.1,10.);
        float n=.68*vn(f+vec2(0.,t))+.32*vn(f*2.6-t)+ring*.42;
        float gold=exp(-pow(max(.01,u.x-2.35+(n-.5)*1.5)*.83,2.));
        vec3 light=mix(vec3(.39,.49,.59),vec3(.82,.57,.26),gold);
        vec3 col=light*(.034+.19*smoothstep(.48,.84,n)+.43*smoothstep(.79,.94,n));
        gl_FragColor=vec4(col,1.);
      }`
  });
}

export function fountain(y0) {
  const g = new THREE.Group(), r = rng(4);
  // Roughly 60 by 16 feet. Coordinates local to the statue and basin centre.
  g.position.set(0,y0,11.2);
  const w = 60 * .3048, d = 16 * .3048, h = .44;
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(w,d).rotateX(-Math.PI / 2), ripples());
  surface.position.y = h; g.add(surface);
  const rim = [];
  for (const side of [-1,1]) {
    rim.push(boxy(w+.42,h,.18,0,h/2,side*(d/2+.075),0x543539),
      boxy(.18,h,d,side*(w/2+.075),h/2,0,0x543539),
      boxy(w+.48,.095,.25,0,h,side*(d/2+.075),0xb6a38c),
      boxy(.25,.095,d,side*(w/2+.075),h,0,0xb6a38c));
  }
  g.add(join(rim,.43));
  // A continuous thin waterfall over the front coping. Each streak follows
  // the outward momentum of the sheet and falls under gravity.
  const sheet=new THREE.PlaneGeometry(w,.56,1,16);
  const sp=sheet.attributes.position;
  for(let i=0;i<sp.count;i++){
    const t=1-sheet.attributes.uv.getY(i);
    sp.setY(i,h+.082-.52*t*t);sp.setZ(i,d/2+.06+.31*t);
  }
  const spill=new THREE.Mesh(sheet,new THREE.ShaderMaterial({
    uniforms:{uTime:common.uTime},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 st;void main(){
      st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:GLSL+`
      uniform float uTime;varying vec2 st;
      void main(){
        float v=1.-st.y,t=uTime*4.3;
        vec2 f=vec2(st.x*943.,v*2.1);
        float n=.54*vn(f-vec2(0.,t))+.46*vn(f*vec2(.26,1.3)-vec2(0.,t));
        float sparkle=smoothstep(.53,.83,n);
        float foam=smoothstep(.82,1.,v)+.44*(1.-smoothstep(.05,.35,v));
        vec3 c=vec3(.23,.26,.34)*(foam+n)+vec3(.81,.80,.73)*sparkle;
        gl_FragColor=vec4(c,.55+.43*n);
      }`
  }));
  g.add(spill);
  const pos = [], vel = [], ph = [];
  function jet(x,z,vx,vy,vz) {
    for (let i=0;i<112;i++) {
      const scatter=.037+.23*r()**3;
      pos.push(x,h,z);
      vel.push(vx+(r()-.5)*scatter,vy*lerp(.86,1.02,r()),vz+(r()-.5)*scatter);
      ph.push((i+r())/112);
    }
  }
  for(const side of [-1,1]) {
    // Closely spaced rear nozzles, larger arcing jets at the two ends.
    for(let i=0;i<28;i++) jet(side*(.085+i*.172),-2.19,0,4.31+.23*r(),.35);
    for(let i=0;i<8;i++) jet(side*(5.42+i*.382),-.15+i*.15,-side*(2.75+i*.16),5.23-.095*i,.78);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('vel',new THREE.Float32BufferAttribute(vel,3));
  geo.setAttribute('ph',new THREE.Float32BufferAttribute(ph,1));
  const spray = new THREE.Points(geo,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms: {uTime:common.uTime,uResY:common.uResY},
    vertexShader: `
      attribute vec3 vel; attribute float ph;
      uniform float uTime,uResY; varying vec3 vLight;
      void main(){
        float flight=vel.y/4.905;
        float f=fract(uTime/flight+ph),t=f*flight;
        vec3 p=position+vel*t-vec3(0.,4.905*t*t,0.);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float px=(.038+.032*f)*projectionMatrix[1][1]*uResY*.5/max(.1,-mv.z);
        gl_PointSize=clamp(px,1.5,18.);
        vec3 lamp=mix(vec3(1.,.78,.5),vec3(.58,.76,1.),smoothstep(2.,5.,abs(p.x)));
        vLight=lamp*(.154-.09*f)*min(1.,px/gl_PointSize);
      }`,
    fragmentShader: `
      varying vec3 vLight;
      void main(){
        float d=length((gl_PointCoord-.5)*vec2(3.,2.));
        gl_FragColor=vec4(vLight*(1.-smoothstep(.04,1.,d)),1.);
      }`
  }));
  spray.frustumCulled=false; g.add(spray);
  return g;
}

export function inscribedWall() {
  const r = rng(77);
  const stone=canvas(4096,564,(x,W,H)=>{
    x.fillStyle='#281715'; x.fillRect(0,0,W,H);
    const breaks=[0,20,41,207,372,H];
    for(let i=0;i<19;i++) for(let j=0;j<breaks.length-1;j++){
      const x0=i*W/19,y0=breaks[j];
      x.fillStyle='hsl('+(8+r()*3)+','+(21+r()*5)+'%,'+(21+r()*2.5)+'%)';
      x.fillRect(x0,y0,W/19-1,breaks[j+1]-y0-1);
      x.fillStyle='rgba(255,215,175,.06)'; x.fillRect(x0,y0,W/19,1);
    }
    for(let i=0;i<95000;i++) {
      x.fillStyle=r()<.5?'rgba(28,9,13,.18)':'rgba(244,202,168,.09)';
      x.fillRect(r()*W,r()*H,1+r(),1);
    }
    const wash=x.createLinearGradient(0,0,0,H);
    wash.addColorStop(0,'rgba(15,6,4,.34)');wash.addColorStop(.19,'rgba(172,108,70,.033)');
    wash.addColorStop(.62,'rgba(21,7,6,.25)');wash.addColorStop(1,'rgba(7,6,13,.70)');
    x.fillStyle=wash;x.fillRect(0,0,W,H);
    x.textAlign='center';x.textBaseline='middle';
    x.font='14px "Avenir Next", "Trebuchet MS",sans-serif';
    const rows=['PROMETHEUS TEACHER IN EVERY ART BROUGHT THE FIRE',
      'THAT HATH PROVED TO MORTALS A MEANS TO MIGHTY ENDS'];
    rows.forEach((line,j)=>{
      const step=1560/(line.length-1);
      for(const [i,letter] of [...line].entries()){
        const u=W*.5-780+i*step;
        x.fillStyle='#180703';x.fillText(letter,u,13+j*20);
        x.fillStyle='#d7b676';x.fillText(letter,u,12+j*20);
      }
    });
  });
  return std(0xd0aaa0,.45,{map:stone,emissiveMap:stone,emissive:0xffedda,emissiveIntensity:.51});
}

/* ---------- evergreen garland for the rails: one two-metre swag, repeated ---------- */
export function garland(spans, y = 1, flat = 0) {
  const at = (u, v) => { const a = v * 6.283, n = V(Math.cos(a), Math.sin(a), 0), z = (u - 0.5) * 2; return [V(n.x * (flat || 0.075), n.y * (flat ? 0.05 : 0.075) - (flat ? 0 : 0.13 * Math.abs(Math.sin(u * Math.PI))), z), n]; };
  const g = furRibbons(at, flat ? 260 : 230, flat ? 0.15 : 0.118, flat ? 0.05 : 0.036, 0, 0.15), m = hairMaterial(true, { uHat: { value: 99 } }); m.color.set(flat ? '#2a7038' : '#3f7a45'); if (flat) { m.roughness = 1; m.envMapIntensity = 0.3; m.emissive.set('#0a2410'); } const im = new THREE.InstancedMesh(g, m, spans.length), M = new THREE.Matrix4(); spans.forEach(([x, z, a], i) => im.setMatrixAt(i, M.makeRotationY(a).setPosition(x, y, z))); im.frustumCulled = false; return im;
}

/* ---------- the holiday chalet ---------- */
export function chalet() {
  const g = new THREE.Group(), r = rng(15); g.position.set(16.5, 0, 2.5);
  const plank = canvas(512, 256, (x, W, H) => { for (let i = 0; i < 12; i++) { const l = 25 + r() * 9; x.fillStyle = `hsl(${22 + r() * 6},46%,${l}%)`; x.fillRect(0, (i * H) / 12, W, H / 12); for (let k = 0; k < 16; k++) { x.strokeStyle = `rgba(30,14,6,${r() * 0.3})`; x.beginPath(); const y = ((i + r()) * H) / 12; x.moveTo(0, y); x.bezierCurveTo(W / 3, y + r() * 5 - 2, (W * 2) / 3, y + r() * 5 - 2, W, y); x.stroke(); } x.fillStyle = 'rgba(12,6,3,.75)'; x.fillRect(0, (i * H) / 12, W, 2); } }), wood = new THREE.MeshStandardMaterial({ map: plank, roughness: 0.85 });
  const wall = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood); m.position.set(x, y, z); g.add(m); };
  wall(4.6, 2.7, 0.12, 0, 1.35, -1.24); wall(0.12, 2.7, 2.6, -2.24, 1.35, 0); wall(0.12, 2.7, 2.6, 2.24, 1.35, 0); wall(4.6, 1.05, 0.12, 0, 0.525, 1.24); wall(0.45, 1.65, 0.12, -2.07, 1.87, 1.24); wall(0.45, 1.65, 0.12, 2.07, 1.87, 1.24); wall(4.6, 0.28, 0.12, 0, 2.56, 1.24);
  // goods on the back wall
  const stock = canvas(768, 320, (x, W, H) => { const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#e8ab5e'); bg.addColorStop(1, '#8d5524'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    for (let s = 0; s < 3; s++) { const y = 98 + s * 98; x.fillStyle = '#4a2812'; x.fillRect(0, y, W, 9); x.fillStyle = 'rgba(40,16,4,.35)'; x.fillRect(0, y + 9, W, 12);
      for (let X = 14; X < W - 30;) { const k = Math.floor(r() * 5), c = ['#b3262b', '#f0e6d2', '#2f6b4a', '#d9a441', '#34508a'][Math.floor(r() * 5)]; x.fillStyle = c; if (k === 0) { x.beginPath(); x.arc(X + 19, y - 21, 19, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.65)'; x.beginPath(); x.arc(X + 13, y - 28, 4.5, 0, 7); x.fill(); x.fillStyle = '#caa04a'; x.fillRect(X + 16, y - 46, 6, 7); X += 45; } else if (k === 1) { x.fillRect(X, y - 46, 46, 46); x.fillStyle = '#f7e3a8'; x.fillRect(X + 19, y - 46, 8, 46); x.fillRect(X, y - 28, 46, 7); x.beginPath(); x.ellipse(X + 14, y - 52, 10, 6, 0.4, 0, 7); x.ellipse(X + 32, y - 52, 10, 6, -0.4, 0, 7); x.fill(); X += 56; } else if (k === 2) { x.fillStyle = '#b3262b'; x.fillRect(X + 3, y - 46, 24, 30); x.fillStyle = '#15151a'; x.fillRect(X + 3, y - 18, 24, 18); x.fillRect(X + 4, y - 78, 22, 17); x.fillStyle = '#f0c9a0'; x.fillRect(X + 6, y - 61, 18, 15); x.fillStyle = '#f7f3ea'; x.fillRect(X + 7, y - 52, 16, 7); x.fillStyle = '#e8bf57'; x.fillRect(X + 3, y - 24, 24, 3); X += 40; } else if (k === 3) { x.fillStyle = '#2f6b4a'; for (let q = 0; q < 3; q++) { x.beginPath(); x.moveTo(X + 20, y - 72 + q * 17); x.lineTo(X + 38 - (2 - q) * 4, y - 40 + q * 17); x.lineTo(X + 2 + (2 - q) * 4, y - 40 + q * 17); x.fill(); } x.fillStyle = '#f7df9a'; x.beginPath(); x.arc(X + 20, y - 74, 5, 0, 7); x.fill(); X += 48; } else { x.beginPath(); x.roundRect(X, y - 32, 27, 32, 4); x.fill(); x.lineWidth = 5; x.strokeStyle = c; x.beginPath(); x.arc(X + 30, y - 17, 8, -1.5, 1.5); x.stroke(); x.fillStyle = '#fff6e2'; x.fillRect(X + 3, y - 36, 21, 6); X += 48; } } } });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.75), new THREE.MeshBasicMaterial({ map: stock, color: new THREE.Color(0.85, 0.72, 0.58) })); back.position.set(0, 1.92, -1.16); g.add(back);
  const L = []; L.push(boxy(4.4, 0.07, 0.6, 0, 1.08, 1.28, 0x6b4022)); // counter
  for (const s of [-1, 1]) L.push(tint(new THREE.BoxGeometry(5.3, 0.1, 1.95).rotateX(s * 0.62).translate(0, 3.2, s * 0.78), 0x2b3a33), tint(new THREE.BoxGeometry(5.34, 0.075, 1.8).rotateX(s * 0.62).translate(0, 3.29, s * 0.77), 0xdfe4ee)); // roof under snow
  const gable = new THREE.Shape([[-1.3, 2.68], [1.3, 2.68], [0, 3.62]].map(p => new THREE.Vector2(...p))); for (const s of [-1, 1]) L.push(tint(new THREE.ExtrudeGeometry(gable, { depth: 0.1, bevelEnabled: false }).rotateY(Math.PI / 2).translate(s * 2.2 - 0.05, 0, 0), 0x5a361d));
  for (let i = 0; i < 16; i++) L.push(tint(new THREE.BoxGeometry(0.285, 0.03, 0.95).rotateX(0.36).translate(-2.14 + i * 0.285, 2.55, 1.72), i % 2 ? 0xf0e8da : 0xa8232a), tint(new THREE.CylinderGeometry(0.142, 0.142, 0.03, 12, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(-2.14 + i * 0.285, 2.4, 2.16), i % 2 ? 0xf0e8da : 0xa8232a)); // awning
  for (let i = 0; i < 18; i++) { const x = -1.95 + i * 0.16 + r() * 0.05, c = [0xb3262b, 0xd9a441, 0x2f6b4a, 0xe9e2d2][Math.floor(r() * 4)]; if (Math.abs(x) < 0.3) continue; L.push(tint(new THREE.SphereGeometry(0.065, 14, 10).translate(x, 1.175, 1.4 + r() * 0.08), c), tint(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8).translate(x, 1.245, 1.43), 0xc9a35a)); }
  for (let i = 0; i < 4; i++) L.push(tint(new THREE.CylinderGeometry(0.045, 0.034, 0.12, 12).translate(1.25 + i * 0.15, 1.175, 1.42), 0xf2ece0), tint(new THREE.CylinderGeometry(0.036, 0.036, 0.01, 12).translate(1.25 + i * 0.15, 1.233, 1.42), 0x3a1c0e)); g.add(join(L, 0.7));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.46), new THREE.MeshBasicMaterial({ map: canvas(640, 118, (x, W, H) => { x.fillStyle = '#3a2012'; x.fillRect(0, 0, W, H); x.strokeStyle = '#d9a95a'; x.lineWidth = 5; x.strokeRect(8, 8, W - 16, H - 16); x.fillStyle = '#ffe3ab'; x.font = '600 48px Georgia,"Times New Roman",serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Hot Cocoa & Gifts', W / 2, H / 2 + 3); }), color: new THREE.Color(0.8, 0.72, 0.6) })); sign.position.set(0, 2.93, 1.62); g.add(sign);
  const lamp = new THREE.PointLight(0xffb468, 9, 8); lamp.position.set(0, 2.42, 1.15); g.add(lamp);
  const p = [], c = [], s = []; for (let i = 0; i < 150; i++) { const u = r(); p.push(-2.6 + u * 5.2, 2.72 - 0.1 * Math.abs(Math.sin(u * 18)), 1.7 + r() * 0.04); c.push(...[[1, 0.72, 0.38], [1, 0.14, 0.06], [0.1, 0.7, 0.2]][i % 5 < 3 ? 0 : i % 5 - 2]); s.push(0.05); } g.add(bulbs(p, c, s, { gain: 1 })); return g;
}

/* ---------- soft steam ---------- */
function steam(at, n, size, rise) {
  const r = rng(n), p = [], h = []; for (let i = 0; i < n; i++) { p.push(...at); h.push(r()); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('ph', new THREE.Float32BufferAttribute(h, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: common.uTime, uResY: common.uResY }, vertexShader: `attribute float ph; uniform float uTime,uResY; varying float a; void main(){float t=fract(uTime*.16+ph);vec3 p=position+vec3(sin(ph*40.+uTime*.6)*.18*t+.35*t*t,t*${rise.toFixed(2)},cos(ph*70.+uTime*.5)*.16*t);vec4 mv=viewMatrix*modelMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min((.2+t)*${size.toFixed(2)}*projectionMatrix[1][1]*uResY*.5/-mv.z,220.);a=smoothstep(0.,.12,t)*(1.-t)*.1;}`, fragmentShader: 'varying float a; void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.95,.82,.72,a*smoothstep(1.,0.,r));}' })); m.frustumCulled = false; return m;
}
/* ---------- roasted-chestnut cart ---------- */
function cart() {
  const g = new THREE.Group(), L = [], r = rng(6); g.position.set(-14, 0, 4.2); g.rotation.y = 0.18;
  L.push(boxy(1.7, 0.62, 0.85, 0, 0.72, 0, 0x8f1f22), boxy(1.78, 0.05, 0.93, 0, 1.05, 0, 0xb9bcc4), boxy(1.5, 0.4, 0.02, 0, 0.72, 0.435, 0xf0e2c4)); for (const s of [-1, 1]) L.push(tint(new THREE.TorusGeometry(0.3, 0.035, 8, 28).translate(-0.4, 0.33, s * 0.47), 0x1b1b20), ...[0, 1, 2, 3].map(i => tint(new THREE.CylinderGeometry(0.014, 0.014, 0.6, 6).rotateZ(i * 0.785).translate(-0.4, 0.33, s * 0.47), 0xb08a4a)), tint(new THREE.CylinderGeometry(0.02, 0.02, 1.25, 8).translate(-0.78, 1.67, s * 0.38), 0xb9bcc4), tint(new THREE.CylinderGeometry(0.02, 0.02, 1.25, 8).translate(0.78, 1.67, s * 0.38), 0xb9bcc4), boxy(0.05, 0.72, 0.05, 0.7, 0.36, s * 0.36, 0x2a2a30));
  for (let i = 0; i < 12; i++) L.push(tint(new THREE.BoxGeometry(0.17, 0.03, 1.15).translate(-0.935 + i * 0.17, 2.32, 0), i % 2 ? 0xf0e8da : 0xa8232a), tint(new THREE.BoxGeometry(0.17, 0.16, 0.02).translate(-0.935 + i * 0.17, 2.24, 0.575), i % 2 ? 0xf0e8da : 0xa8232a));
  L.push(tint(new THREE.CylinderGeometry(0.3, 0.27, 0.12, 24).translate(-0.35, 1.13, 0.05), 0x24242a)); for (let i = 0; i < 60; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 0.25; L.push(tint(new THREE.SphereGeometry(0.032, 7, 5).scale(1, 0.75, 0.9).translate(-0.35 + Math.cos(a) * q, 1.2 + r() * 0.03, 0.05 + Math.sin(a) * q), [0x5a2c12, 0x6e3918, 0x44200c][i % 3])); } for (let i = 0; i < 5; i++) L.push(tint(new THREE.ConeGeometry(0.05, 0.18, 12, 1, true).rotateX(Math.PI).translate(0.2 + i * 0.12, 1.17, 0.2), 0xe9dcc0));
  g.add(join(L, 0.6, { side: THREE.DoubleSide, emissive: 0x1c0c04 })); const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.36), new THREE.MeshBasicMaterial({ map: canvas(512, 126, (x, W, H) => { x.fillStyle = '#f4e6c8'; x.fillRect(0, 0, W, H); x.fillStyle = '#8f1f22'; x.font = '700 50px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Roasted Chestnuts', W / 2, H / 2); }), color: new THREE.Color(0.55, 0.46, 0.36) })); sign.position.set(0, 0.72, 0.448); g.add(sign);
  g.add(steam([-0.35, 1.22, 0.05], 26, 0.5, 1.7)); return g;
}
/* Everything that moves or waits to be found */
export function buildLife(q) {
  const g = new THREE.Group(), M = new THREE.Matrix4(), D = new THREE.Object3D(), r = rng(31); g.add(cart());
  const cars = taxis(); g.add(cars.group);
  // a golden retriever in a red scarf, waiting by the gardens
  const dog = new THREE.Group(), fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), body = new THREE.Mesh(part('dog'), fur), tail = new THREE.Mesh(part('dog-tail'), fur); tail.position.set(0, 0.02, -0.27); const wet = std(0x0c0807, 0.12, { envMapIntensity: 2 }), bead = (r, sc, x, y, z) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10).scale(...sc), wet); o.position.set(x, y, z); body.add(o); }; for (const k of [-1, 1]) bead(0.0135, [1, 1.05, 0.8], k * 0.037, 0.768, 0.213); bead(0.019, [1.05, 0.75, 0.7], 0, 0.728, 0.306);
  const heart = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * 6.283; return new THREE.Vector2(0.0085 * 16 * Math.sin(a) ** 3, 0.0085 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))); }))), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.16, 0.2), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); heart.position.y = 1.1; dog.add(body, tail, heart); dog.position.set(...DOG); dog.rotation.y = -0.5; dog.scale.setScalar(0.92); g.add(dog);
  // pigeons pecking about; they scatter when someone comes close
  const homes = [[-19, -9], [9, 84]], birds = homes.flatMap((h, k) => Array.from({ length: 8 }, () => ({ k, hx: h[0] + (r() - 0.5) * 4, hz: h[1] + (r() - 0.5) * 4, a: r() * 6.28, p: r() * 9, f: 0, dx: r() - 0.5, dz: r() - 0.5 }))), away = homes.map(() => -99), bird = new THREE.InstancedMesh(part('pigeon'), fur, birds.length), wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.06, 0.27, 0, 0.02, 0, 0, -0.1, 0.27, 0, 0.02, 0.2, 0, -0.1, 0, 0, -0.1], 3)); wing.computeVertexNormals(); const wings = new THREE.InstancedMesh(wing, std(0x7d8594, 0.8, { side: THREE.DoubleSide }), birds.length * 2); bird.frustumCulled = wings.frustumCulled = false; g.add(bird, wings);
  g.add(steam([-25.5, 0.02, -12], 30, 1.5, 3.4), steam([13, 0.02, 112.5], 34, 2, 4.5)); // Manhattan breathes through its manholes
  const X = V(0, 0, 0), update = (dt, T, me) => {
    cars.update(dt);
    const dd = Math.hypot(me.x - DOG[0], me.z - DOG[2]), near = dd < 2.4; tail.rotation.y = Math.sin(T * (near ? 17 : 5)) * (near ? 0.6 : 0.22); body.rotation.x = near ? -0.03 + 0.012 * Math.sin(T * 6) : 0; if (near && dd > 0.3) { const a = Math.atan2(me.x - DOG[0], me.z - DOG[2]); dog.rotation.y += Math.atan2(Math.sin(a - dog.rotation.y), Math.cos(a - dog.rotation.y)) * Math.min(1, dt * 2.5); } heart.material.opacity = lerp(heart.material.opacity, dd < 1.6 ? 1 : 0, Math.min(1, dt * 5)); heart.visible = heart.material.opacity > 0.02; heart.position.y = 1.08 + 0.05 * Math.sin(T * 3); heart.rotation.y = -dog.rotation.y + Math.atan2(me.cx - DOG[0], me.cz - DOG[2]);
    homes.forEach((h, k) => { if (Math.hypot(me.x - h[0], me.z - h[1]) < 3.4 && T - away[k] > 16) away[k] = T; });
    birds.forEach((b, i) => {
      const t = T - away[b.k], fly = t < 16, u = fly ? (t < 8 ? Math.min(1, Math.max(0, t - b.p * 0.06) / 7) : Math.max(0, 1 - (t - 8) / 7.4)) : 0, e = u * u * (3 - 2 * u), air = u > 0.004 && fly, st = Math.floor(T * 0.5 + b.p), peck = air ? 0 : Math.max(0, Math.sin(T * 7 + b.p * 5)) * (Math.sin(T * 0.7 + b.p * 3) > 0.2 ? 0.5 : 0), ang = air ? Math.atan2(b.dx, b.dz) + (t > 8 ? Math.PI : 0) : b.a + Math.sin(st * 12.9) * 1.6;
      X.set(b.hx + b.dx * 46 * e + (air ? 0 : 0.25 * Math.sin(st * 3.1)), e * 13 + (air ? 0.1 * Math.sin(T * 22 + b.p) : 0), b.hz + b.dz * 46 * e); D.position.copy(X); D.rotation.set(air ? -0.25 : peck, ang, 0, 'YXZ'); D.scale.setScalar(1.15); D.updateMatrix(); bird.setMatrixAt(i, D.matrix);
      for (const s of [0, 1]) { const f = Math.sin(T * 24 + b.p) * 0.95; M.makeRotationZ((s ? -1 : 1) * f); if (s) M.premultiply(new THREE.Matrix4().makeScale(-1, 1, 1)); M.setPosition((s ? -1 : 1) * 0.03, 0.15, 0); if (!air) M.makeScale(0, 0, 0); wings.setMatrixAt(i * 2 + s, M.premultiply(D.matrix)); }
    }); bird.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
  };
  update(0, 0, { x: 0, z: 80, cx: 0, cz: 84 }); return { group: g, update };
}
export const DOG = [-5.7, 0, 43.1];
