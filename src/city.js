import { buildTower } from './tower.js';
import { displayWindow } from './windows.js';
import { fitFrames } from './shopfronts.js';
import { saks } from './saks.js';
import { architecture, anniversary } from './season.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, GLSL, glowSprite, bulbs } from './util.js';

/* Procedural limestone façades: every window is computed in the shader */
function facade(o) {
  const u = {
    uBay: o.bay ?? 3, uWin: o.win ?? 0.45, uFloor: o.floor ?? 3.7, uWinH: o.winH ?? 0.6, uLit: o.lit ?? 0.18,
    uPier: o.pier ?? 0, uFlood: new THREE.Color(...(o.flood ?? [0, 0, 0])), uFloodH: o.floodH ?? 60,
    uStone: new THREE.Color(...(o.stone ?? [0.42, 0.39, 0.36])), uWash: o.wash ?? 0, uSeed: o.seed ?? 1, uStart: o.start ?? 0,
  };
  return new THREE.ShaderMaterial({
    uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])),
    vertexShader: `varying vec3 vP,vN; varying float vD; void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=normalize(mat3(modelMatrix)*normal);vec4 mv=viewMatrix*p;vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: GLSL + /* glsl */`
      uniform float uBay,uWin,uFloor,uWinH,uLit,uPier,uFloodH,uWash,uSeed,uStart; uniform vec3 uFlood,uStone;
      varying vec3 vP,vN; varying float vD;
      float band(float x,float w,float aa){return smoothstep(-aa,aa,w*.5-abs(x-.5));}
      void main(){
        vec3 n=normalize(vN); float u=abs(n.x)>.5?vP.z:vP.x, v=vP.y-uStart;
        if(n.y>.5){gl_FragColor=vec4(haze(vec3(.02,.02,.03),vD),1.);return;}
        vec2 g=vec2(u/uBay+.5,v/uFloor), id=floor(g)+uSeed*37., f=fract(g), w=fwidth(g);
        float sx=band(f.x,uWin,max(w.x*.7,.004)), sy=band(f.y,uWinH,max(w.y*.7,.004));
        sx=mix(sx,uWin,smoothstep(.4,1.,w.x)); sy=mix(sy,uWinH,smoothstep(.4,1.,w.y));
        float inW=sx*sy*step(0.,v);
        // stone
        float grain=.82+.22*fbm(vec2(u,vP.y)*.45)+.1*h21(floor(vec2(u*.8,vP.y*1.3)));
        // Ashlar courses with staggered vertical joints and a light lower bevel.
        vec2 block=vec2(u/(uBay*.69),vP.y/.79);
        vec2 aa=max(fwidth(block),vec2(.003));
        block.x+=.5*mod(floor(block.y),2.);
        vec2 join=abs(fract(block+.5)-.5);
        vec2 seam=(1.-smoothstep(vec2(.002),aa+.006,join))*(1.-smoothstep(.012,.11,aa));
        float coursing=.94+.10*h21(floor(block))-.27*max(seam.x,seam.y);
        vec3 stone=uStone*grain*mix(coursing,1.,smoothstep(32.,90.,vD));
        float flut=uPier*(1.-sx)*(.5+.5*cos((f.x)*6.2831*2.));
        stone*=1.-.28*flut;
        float lob=.72+.28*cos(u/uBay*3.1416);
        vec3 E=(vec3(.020,.019,.036)+uFlood*(exp(-max(vP.y-10.,0.)/uFloodH)+.16)*lob)*(1.-.5*uNight)+treeLight(vP,n)*.9;
        E+=vec3(1.,.70,.38)*uWash*exp(-pow((vP.y-5.)/4.5,2.))*(.35+.65*pow(.5+.5*cos(u*.785),3.));
        vec3 c=stone*E;
        // recessed spandrels between piers
        vec3 sp=vec3(.10,.10,.12)*E*(.7+.3*sy);
        c=mix(c,mix(c,sp,uPier),sx);
        // windows
        float h=h21(id), fl=uLit*(.25+1.6*pow(h11(id.y+uSeed*7.),1.6)),on=smoothstep(fl,fl-.02,h), h2=h21(id+9.7);
        vec3 lamp=mix(vec3(1.,.62,.28),vec3(.95,.86,.68),h2)*(.10+.62*pow(h21(id+3.1),1.6));
        float yy=(f.y-.5)/uWinH+.5;
        float inner=.35+.65*smoothstep(.0,1.,yy)+.25*step(.72,yy)*step(.5,h2);
        float blind=mix(1.,.45,step(1.-h21(id+5.)*.7,yy));
        float mull=1.-.7*band(f.x,.035,max(w.x,.004))*step(w.x,.12);
        vec3 glass=vec3(.010,.012,.022)+uFlood*.02;
        vec3 win=mix(glass,lamp*inner*blind*.95,on)*mull;
        // Darken the reveal and add reflected street light to the lower panes.
        float xx=(f.x-.5)/uWin+.5;
        float rim=min(min(yy,1.-yy),min(xx,1.-xx));
        float close=1.-smoothstep(28.,76.,vD);
        win*=1.-.54*smoothstep(.88,1.,yy);
        win*=1.-close*(.64*(1.-smoothstep(.018,.07,rim))+.32*(1.-smoothstep(.0,.025,abs(yy-.67))));
        win+=close*vec3(.028,.019,.018)*pow(max(.0,1.-yy),2.)*smoothstep(.0,.04,rim);
        float sill = 1.-smoothstep(.003,.025+max(w.y,.001),abs(yy+.025));
        c+=vec3(.041,.035,.03)*sx*sill*close*step(0.,v);
        c=mix(c,win*(1.-.4*uNight),inW);
        gl_FragColor=vec4(haze(c,vD),1.);
      }`,
  });
}
const box = (w, h, d, x, y, z, mat) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); return m;
};

/* Lit shop interiors, each with its own trade and a holiday display up front */
export function shopLayers(seed, layer) {
  const R = rng(seed * 7 + 3), W = 640, H = 460, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), kind = Math.abs(seed) % 5, pick = a => a[Math.floor(R() * a.length)];
  const tone = pick([[255, 212, 152], [255, 224, 184], [250, 200, 138], [246, 220, 196]]), k = v => `rgb(${tone.map(t => Math.round(t * v)).join()})`, hue = () => pick(['#8a2a2a', '#2c4f40', '#b08240', '#2e3f5c', '#dccfb8', '#6a4c58', '#6f432a', '#3a3230', '#a89272']);
  const poly = (...p) => { x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); };
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, k(0.5)); g.addColorStop(0.4, k(0.8)); g.addColorStop(1, k(0.4)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (layer !== 'both') { x.save(); x.translate(-W * 0.22, -60); x.scale(1.44, 1.36); }
  x.fillStyle = k(0.46); poly([0, 0], [96, 50], [96, 330], [0, H]); x.fillStyle = k(0.42); poly([W, 0], [W - 96, 50], [W - 96, 330], [W, H]); x.fillStyle = k(0.28); poly([0, H], [96, 330], [W - 96, 330], [W, H]); x.fillStyle = k(0.3); poly([0, 0], [96, 50], [W - 96, 50], [W, 0]);
  x.fillStyle = 'rgba(40,18,6,.12)'; for (let i = 0; i < 12; i++) poly([96 + i * 37, 330], [100 + i * 37, 330], [i * 54 + 8, H], [i * 54, H]);
  const box = (X, Y, w, h, col, rib) => { x.fillStyle = col; x.fillRect(X, Y - h, w, h); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(X + w * 0.72, Y - h, w * 0.28, h); x.fillStyle = rib; x.fillRect(X + w * 0.44, Y - h, w * 0.12, h); x.fillRect(X, Y - h * 0.6, w, h * 0.12); x.beginPath(); x.ellipse(X + w * 0.36, Y - h - h * 0.08, w * 0.17, h * 0.1, 0.4, 0, 7); x.ellipse(X + w * 0.64, Y - h - h * 0.08, w * 0.17, h * 0.1, -0.4, 0, 7); x.fill(); };
  const shelves = draw => { for (let r = 0; r < 4; r++) { const y = 120 + r * 58; x.fillStyle = k(0.36); x.fillRect(118, y, W - 236, 5); x.fillStyle = 'rgba(40,18,6,.22)'; x.fillRect(118, y + 5, W - 236, 9); for (let X = 124; X < W - 150;) X += draw(X, y); } };
  const mannequin = (X, Y, s, coat) => { x.save(); x.translate(X, Y); x.scale(s, s); { const h = x.createRadialGradient(-4, -181, 2, 0, -176, 17); h.addColorStop(0, '#d8c5aa'); h.addColorStop(1, '#8a7258'); x.fillStyle = h; } x.beginPath(); x.ellipse(0, -176, 10.5, 15, 0, 0, 7); x.fill(); x.fillRect(-5, -164, 10, 14); x.fillStyle = '#2a2320'; x.fillRect(-13, -62, 10, 60); x.fillRect(3, -62, 10, 60); x.fillRect(-28, -4, 56, 5); x.fillStyle = coat; x.beginPath(); x.moveTo(-10, -154); x.quadraticCurveTo(-32, -150, -32, -128); x.lineTo(-36, -84); x.lineTo(-25, -84); x.lineTo(-23, -116); x.lineTo(-30, -44); x.lineTo(30, -44); x.lineTo(23, -116); x.lineTo(25, -84); x.lineTo(36, -84); x.lineTo(32, -128); x.quadraticCurveTo(32, -150, 10, -154); x.closePath(); x.fill(); { const s = x.createLinearGradient(-34, 0, 34, 0); s.addColorStop(0, 'rgba(0,0,0,.42)'); s.addColorStop(0.3, 'rgba(255,240,215,.16)'); s.addColorStop(0.55, 'rgba(0,0,0,.05)'); s.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = s; x.fill(); } x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(-1, -104, 2, 60); for (let b = 0; b < 3; b++) { x.beginPath(); x.arc(5, -96 + b * 15, 2, 0, 7); x.fill(); } x.fillRect(-25, -78, 14, 2.5); x.fillRect(12, -78, 14, 2.5); x.fillStyle = 'rgba(0,0,0,.22)'; poly([-13, -156], [-22, -138], [-8, -108]); poly([13, -156], [22, -138], [8, -108]); x.fillStyle = hue(); poly([-13, -158], [13, -158], [10, -144], [5, -100], [-5, -100], [-9, -144]); x.restore(); };
  if (kind === 0) shelves((X, y) => { const n = 3 + Math.floor(R() * 5), h0 = 30 + R() * 14; for (let i = 0; i < n; i++) { const h = h0 - R() * 8; x.fillStyle = hue(); x.fillRect(X + i * 9, y - h, 7.5, h); x.fillStyle = 'rgba(255,230,170,.5)'; x.fillRect(X + i * 9 + 1, y - h * 0.8, 5.5, 2); } return n * 9 + 6 + R() * 18; });
  else if (kind === 1) shelves((X, y) => { const w = 30 + R() * 16, h = 26 + R() * 14; x.strokeStyle = x.fillStyle = hue(); x.lineWidth = 3; x.beginPath(); x.roundRect(X, y - h, w, h, 6); x.fill(); x.beginPath(); x.arc(X + w / 2, y - h, w * 0.26, Math.PI, 0); x.stroke(); x.fillStyle = '#e9c36a'; x.fillRect(X + w / 2 - 3, y - h * 0.6, 6, 5); return w + 16; });
  else if (kind === 2) { x.strokeStyle = k(0.3); x.lineWidth = 4; for (const y of [104, 224]) { x.beginPath(); x.moveTo(124, y); x.lineTo(W - 124, y); x.stroke(); for (let X = 134; X < W - 146; X += 15 + R() * 7) { x.fillStyle = hue(); x.beginPath(); x.moveTo(X + 6, y + 2); x.lineTo(X + 15, y + 16); x.lineTo(X + 14, y + 72 + R() * 18); x.lineTo(X - 1, y + 72); x.lineTo(X - 2, y + 16); x.fill(); } } }
  else if (kind === 3) shelves((X, y) => { const q = 10 + R() * 7; x.fillStyle = hue(); x.beginPath(); x.arc(X + q, y - q, q, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(X + q * 0.65, y - q * 1.35, q * 0.22, 0, 7); x.fill(); x.fillStyle = '#d8ad55'; x.fillRect(X + q - 2.5, y - q * 2 - 4, 5, 5); return q * 2 + 7; });
  else shelves((X, y) => { const w = 24 + R() * 22, h = 20 + R() * 22; box(X, y, w, h, hue(), '#f3dca0'); return w + 9; });
  if (layer !== 'both') x.restore(); if (layer === 'front') x.clearRect(0, 0, W, H);
  // up front: coats, a small tree, presents
  if (layer !== 'back') {
  if (kind === 2 || kind === 1) { mannequin(170, 436, 1.5, hue()); mannequin(320, 442, 1.6, hue()); mannequin(480, 436, 1.5, hue()); }
  else { const X = pick([150, 490]), o = X < 300 ? 470 : 170; for (let i = 5; i >= 0; i--) { x.fillStyle = `hsl(145,38%,${13 + (5 - i) * 2}%)`; const w = 26 + i * 13, y = 208 + i * 32; poly([X, y - 44], [X + w, y + 14], [X - w, y + 14]); } for (let i = 0; i < 64; i++) { const t = R(), w = 14 + t * 74; x.fillStyle = pick(['#ffe2a0', '#ff7a5a', '#ffd27a', '#9ac7ff']); x.beginPath(); x.arc(X + (R() - 0.5) * w * 1.5, 182 + t * 196, 2.6, 0, 7); x.fill(); } x.fillStyle = '#ffe9a8'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 0.628 - 1.57, r = i % 2 ? 6 : 15; x.lineTo(X + Math.cos(a) * r, 162 + Math.sin(a) * r); } x.fill(); for (let i = 0; i < 5; i++) box(X - 90 + i * 38, 436 - (i % 2) * 5, 34 + R() * 12, 28 + R() * 24, hue(), '#f3dca0'); mannequin(o, 440, 1.55, hue()); box(o - 90, 438, 44, 36, hue(), '#f3dca0'); }
  }
  if (layer === 'front') x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 7; i++) { const px = 46 + i * 91; g = x.createRadialGradient(px, 14, 0, px, 50, 120); g.addColorStop(0, 'rgba(255,250,232,.95)'); g.addColorStop(0.16, 'rgba(255,236,196,.4)'); g.addColorStop(1, 'rgba(255,220,160,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 240); }
  g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0.28, 'rgba(120,130,190,0)'); g.addColorStop(0.4, 'rgba(160,170,225,.13)'); g.addColorStop(0.47, 'rgba(120,130,190,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // one warm light over everything, a little soft behind the glass
  if (layer !== 'front') x.globalCompositeOperation = 'multiply'; g = x.createRadialGradient(W / 2, 150, 60, W / 2, 200, 430); for (const [at, c1, c2] of [[0, '#fff0d8', 'rgba(255,214,160,.1)'], [0.6, '#d9b88c', 'rgba(150,90,40,.22)'], [1, '#6e4f38', 'rgba(50,26,12,.6)']]) g.addColorStop(at, layer === 'front' ? c2 : c1); x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
  if (layer !== 'both') { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  const soft = document.createElement('canvas'); soft.width = W * 0.56; soft.height = H * 0.56; soft.getContext('2d').drawImage(c, 0, 0, soft.width, soft.height); x.imageSmoothingQuality = 'high'; x.globalAlpha = 0.8; x.drawImage(soft, 0, 0, W, H); x.globalAlpha = 1;
  x.fillStyle = '#120c09'; x.fillRect(0, 0, W, 11); x.fillRect(0, H - 24, W, 24); x.fillRect(0, 0, 12, H); x.fillRect(W - 12, 0, 12, H); x.fillRect(W / 2 - 3, 0, 6, H); x.fillRect(0, 80, W, 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export const shopTexture = seed => shopLayers(seed, 'both');

// Local +X faces the garden. All 18 windows share one set of pine sprays,
// baubles, and folded velvet ribbon, including the wreath above the awning.
function windowGreenery(group) {
  const r = rng(190), points=[], colors=[], balls=[];
  const tri = (p,q,t,c) => {
    points.push(...p,...q,...t);
    const color=new THREE.Color(c);
    for(const k of [.67,.88,1.1]) colors.push(color.r*k,color.g*k,color.b*k);
  };
  const greens=[0x264a29,0x314f2f,0x1a3626,0x395538,0x122d1f];
  for (const ring of [false,true]) {
    const count=ring ? 79 : 143;
    for(let i=0;i<count;i++) {
      const t=i/count, a=t*2*Math.PI;
      const z=ring ? .42*Math.cos(a):(t-.5)*4.85;
      const y=ring?4.85+.42*Math.sin(a):4.08+.03*Math.cos(4*a);
      for(let j=0;j<9;j++) {
        const b=j*2.4+r(), u=Math.sin(b), v=Math.cos(b);
        const d=.12+r()*.10, x=.05+r()*.064;
        const dy=ring?Math.sin(a)*u*d+.13*Math.cos(a):u*d;
        const dz=ring?Math.cos(a)*u*d-.13*Math.sin(a):.08+r()*.11;
        const c=greens[Math.floor(r()*greens.length)];
        tri([x,y,z],[x+v*.107,y+dy*.56+.041,z+dz*.46],
          [x+v*d,y+dy,z+dz],c);
        tri([x,y,z],[x+v*.107,y+dy*.56-.041,z+dz*.46],
          [x+v*d,y+dy,z+dz],c);
      }
      if(i%7===0)balls.push([.245,y+(r()-.5)*.15,z,.043+r()*.031,i%2?0xe6ad47:0xb82522]);
    }
  }
  for(const s of [-1,1]) {
    const centre=[.32,4.47,0], upper=[.26,4.62,s*.24], fold=[.38,4.49,s*.2], lower=[.24,4.4,s*.22];
    tri(centre,upper,fold,0xd32127);
    tri(centre,fold,lower,0x991822);
    tri(centre,[.295,4.39,s*.12],[.34,4.16,s*.23],0xb7212c);
    tri(centre,[.34,4.21,s*.13],[.34,4.16,s*.23],0xd2212c);
  }
  balls.push([.345,4.47,0,.077,0xbd1423]);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const leaves=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({
    vertexColors:true,side:THREE.DoubleSide
  }),18);
  const ornaments=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshStandardMaterial({metalness:.28,roughness:.28,envMapIntensity:1.7}),18*balls.length);
  group.add(leaves,ornaments);
  return (side,i)=>{
    const n=side<0?i:i+9;
    const m=new THREE.Matrix4().makeRotationY(side>0?Math.PI:0).setPosition(side*11,0,49+i*6.4);
    leaves.setMatrixAt(n,m);
    balls.forEach(([x,y,z,size,tint],k)=>{
      const index=n*balls.length+k;
      ornaments.setMatrixAt(index,new THREE.Matrix4().makeScale(size,size,size).setPosition(x,y,z).premultiply(m));
      ornaments.setColorAt(index,new THREE.Color(tint));
    });
  };
}

// Looking along Fifth from the cab now reveals both ends of the street.
// Keep the distant silhouettes and the street lamps in three batches.
function avenueDistance(g) {
  const walls=[], posts=[], pos=[], color=[], radius=[];
  for(const s of [-1,1]){
    for(const [x,z,w,h,d] of [
      [64,87,30,s>0?45:87,38], [103,90,44,58,32], [158,84,54,112,43],
      [120,151,49,62,39], [170,149,44,91,34], [204,117,28,36,42]
    ]) walls.push(new THREE.BoxGeometry(w,h,d).translate(x*s,h/2,z));
    for(let i=0;i<8;i++)for(const z of [107.65,126.42]){
      const x=s*(26+21*i), direction=z<116 ? 1 : -1;
      posts.push(new THREE.CylinderGeometry(.065,.114,7.4,6).translate(x,3.7,z));
      posts.push(new THREE.BoxGeometry(.12,.11,1.66).translate(x,7.33,z+.82*direction));
      posts.push(new THREE.BoxGeometry(.53,.17,.89).translate(x,7.28,z+1.58*direction));
      pos.push(x,7.175,z+1.58*direction);
      color.push(1,.74,.44);radius.push(.76);
    }
  }
  g.add(new THREE.Mesh(mergeGeometries(walls),facade({bay:2.8,win:.51,lit:.32,start:1,wash:.42,seed:97,stone:[.28,.24,.22]})));
  g.add(new THREE.Mesh(mergeGeometries(posts),new THREE.MeshBasicMaterial({color:0x363542})));
  g.add(bulbs(pos,color,radius,{gain:5,twinkle:0}));
}

export function buildCity() {
  const g = new THREE.Group();
  buildTower(g);
  // --- the two low Channel Gardens buildings
  const gp = [], gc = [], gs = [], gq = rng(61);
  const garland = windowGreenery(g), cases = [];
  function shopWindow(w, h, seed, dim = 1) {
    const pane = displayWindow(w, h, seed, dim, shopLayers);
    cases.push(pane);
    return pane;
  }
  const lights = (x,z) => {
    for (let i = 0; i < 70; i++) {
      gp.push(x - Math.sign(x) * .26, 4.06 + (gq() - .5) * .3, z + (gq() - .5) * 4.9);
      gc.push(1, .72, .36); gs.push(.035);
    }
    for (let i = 0; i < 30; i++) {
      const a = gq() * Math.PI * 2;
      gp.push(x - Math.sign(x) * .23, 4.85 + Math.sin(a) * .42, z + Math.cos(a) * .42);
      gc.push(1, .72, .36); gs.push(.035);
    }
  };
  for (const s of [-1, 1]) {
    g.add(box(20, 27, 62, s * 21.2, 0, 75.5, facade({ bay: 4, win: 0.34, floor: 3.8, winH: 0.56, start: 5.4, lit: 0.3, wash: 1.05, seed: 6 + s, stone: [0.56, 0.49, 0.42] })));
    for (let i = 0; i < 9; i++) {
      const shop = shopWindow(4.6, 3.3, 20 + i + s * 40);
      shop.position.set(s * 11.15, 2.25, 49 + i * 6.4); shop.rotation.y = -s * Math.PI / 2; g.add(shop);
      garland(s,i);
      lights(s*11,49+i*6.4);
    }
    for (let i=0; i<=9; i++) {
      const sconce = glowSprite(0xffc98a, 1.5, .47);
      sconce.position.set(s * 10.65, 2.59, 45.8 + i * 6.4);
      g.add(sconce);
    }
    const awning = box(0.5, 0.22, 60, s * 11.0, 4.15, 75.5, new THREE.MeshBasicMaterial({ color: 0x0b0908 })); g.add(awning);
  }
  g.add(bulbs(gp, gc, gs, { gain: 1 }));
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const w = shopWindow(4.6, 3.3, 90 + i * 3 + s, 0.9); w.position.set(s * 31.94, 2.1, 5 + i * 7.2); w.rotation.y = -s * Math.PI / 2; g.add(w); }

  // --- Fifth Avenue: the department store opposite, dressed for the holidays
  g.add(box(64, 39.9, 26, 0, 0, 145, facade({start:46,stone:[.38,.33,.3],wash:.29})));
  for (const s of [-1, 1]) g.add(box(50, 95, 26, s * 60, 0, 146, facade({ bay: 2.8, win: 0.5, floor: 3.6, lit: 0.3, seed: 33 + s, stone: [0.3, 0.28, 0.28], wash: 0.4 })));
  g.add(box(70, 170, 30, -8, 0, 186, facade({ bay: 2.4, win: 0.58, floor: 3.5, winH: 0.48, lit: 0.34, seed: 37, stone: [0.12, 0.12, 0.15] })));
  architecture(g); saks(g,shopWindow); anniversary(g); avenueDistance(g);
  fitFrames(g, cases);
  // --- neighbours around the rink and the Midtown skyline
  const plain = (w, h, d, x, z, o) => g.add(box(w, h, d, x, 0, z, facade(o)));
  for (const s of [-1, 1]) {
    plain(34, 46, 40, s * 49, 20, { bay: 3.4, win: 0.42, lit: 0.26, seed: 11 + s, stone: [0.27, 0.25, 0.25], wash: 0.5 });
    plain(26, 150, 30, s * 58, 8, { bay: 3, win: 0.46, pier: 1, lit: 0.24, seed: 14 + s, stone: [0.36, 0.34, 0.34] });
    plain(40, 168, 40, s * 82, -70, { bay: 2.3, win: 0.6, floor: 3.4, winH: 0.46, lit: 0.34, seed: 17 + s, stone: [0.12, 0.12, 0.14] });
    plain(46, 205, 40, s * 108, -150, { bay: 2.2, win: 0.62, floor: 3.4, winH: 0.46, lit: 0.36, seed: 20 + s, stone: [0.1, 0.1, 0.13] });
    plain(36, 130, 40, s * 60, -150, { bay: 2.3, win: 0.55, floor: 3.4, lit: 0.36, seed: 23 + s, stone: [0.14, 0.13, 0.15] });
  }
  // sky lit from below by the city
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: GLSL + `varying vec3 vD; void main(){vec3 d=normalize(vD);float h=max(d.y,0.);
      vec3 c=mix(vec3(.036,.030,.056),vec3(.007,.009,.022),smoothstep(0.,.75,h));
      c*=.8+.5*fbm(d.xz/(d.y+.35)*1.8); gl_FragColor=vec4(c,1.);}`,
  }));
  sky.renderOrder = -1; g.add(sky);
  return g;
}
