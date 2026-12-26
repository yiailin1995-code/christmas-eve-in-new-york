import * as THREE from 'three';
import { FIFTH } from './world.js';
import { GLSL, lerp } from './util.js';

// New York hybrid saloon. Dimensions in metres. Front is local +X.
// https://www.nyc.gov/site/tlc/businesses/yellow_cab_hackup.page
// https://www.nyc.gov/site/tlc/passengers/your-ride.page
const V = (x,y,z) => new THREE.Vector3(x,y,z);
const axle = 1.412, radius = .338, signs = [-1,1];
const yellow = 0xffb100, charcoal = 0x161820, silver = 0xafb6c0;
const codes = ['5R18','2W34','8N23','7F49','4H63','6S51','3P72'];
const smooth = (v,a,b) => a<b ? THREE.MathUtils.smoothstep(v,a,b) : 1-THREE.MathUtils.smoothstep(v,b,a);

// One atlas for the painted door lettering, medallion lamps and plates.
// The instanced cars each read their own row. Numbers are illustrative.
function lettering() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  function label(t,x,y,size,col,w) {
    ctx.fillStyle = col; ctx.font = '900 '+size+'px Arial,sans-serif';
    ctx.fillText(t,x,y,w);
  }
  ctx.fillStyle='#0b0c0e'; ctx.beginPath(); ctx.arc(725,265,239,0,2*Math.PI); ctx.fill();
  label('NYC',261,284,192,'#08090b',433);
  label('T',725,296,438,'#ffb100',401);
  // Quarter panel code, lit rooftop identifier and New York plates.
  codes.forEach((text,i)=>{
    const y=524+68*i;
    ctx.fillStyle='#ffe9b8';ctx.fillRect(1,y,349,64);
    label(text,173,y+35,74,'#171418',277);
    for(const x of [26,320]){
      ctx.fillStyle='#ffbe59';ctx.fillRect(x-12,y,24,64);
      ctx.fillStyle='#d88032';ctx.fillRect(x-1,y,2,64);
    }
    label(text,535,y+37,78,'#0e1116',287);
    ctx.save();ctx.translate(694,y);ctx.scale(2.5,1);
    ctx.fillStyle='#f6f3dc';ctx.fillRect(0,0,128,64);
    label('NEW YORK',64,8,10,'#1d416a',94);
    label('T'+text,64,35,40,'#12284c',118);
    ctx.fillStyle='#db9b32';ctx.fillRect(0,58,128,4);
    label('TAXI',64,55,7,'#162c51',30);
    ctx.restore();
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return map;
}

// A shared indexed triangle buffer for panel patches, tubes and fittings.
// Surface parameters encode reflectivity, luminous intensity and decal row.
function model(simple=false) {
  const positions=[],colors=[],surface=[],uvs=[],indices=[];
  const mat = (hex,gloss,emit,tag) => {
    const c = new THREE.Color(hex);
    return (p,u,v) => {
      positions.push(p.x,p.y,p.z);
      colors.push(c.r,c.g,c.b);
      surface.push(gloss,emit,tag);
      uvs.push(u,v);
    };
  };
  function grid(n,m,fn,color=yellow,gloss=.26,emission=0,tag=0) {
    const put=mat(color,gloss,emission,tag);
    if(simple){
      if(n>60)n=30;
      else if(n>8)n=Math.ceil(n*.55);
      if(m>6)m=Math.ceil(m*.56);
    }
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m;
      const k=positions.length/3;
      put(fn(u,v),u,v);
      if(i && j) indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
    }
  }
  function add(g,color,gloss=.1,emission=0) {
    const put=mat(color,gloss,emission,0), p=g.attributes.position, off=positions.length/3;
    for(let i=0;i<p.count;i++) put(V(p.getX(i),p.getY(i),p.getZ(i)),0,0);
    for(const i of g.index.array) indices.push(off+i);
  }
  const box = (x,y,z,w,h,d,c,g,e) => add(new THREE.BoxGeometry(w,h,d).translate(x,y,z),c,g,e);
  const ell = (x,y,z,w,h,d,c,g,e) => add(new THREE.SphereGeometry(1,simple?6:11,simple?4:7).scale(w,h,d).translate(x,y,z),c,g,e);
  function tube(points,r,c,g=.1,e=0) {
    const curve=new THREE.CatmullRomCurve3(points);
    add(new THREE.TubeGeometry(curve,Math.max(2,Math.ceil((points.length-1)*(simple?.44:.8))),r,simple?3:5,false),c,g,e);
  }
  const edge=(fn,r,c,g=.1,e=0,n=16)=>tube(Array.from({length:n+1},(_,i)=>fn(i/n)),r,c,g,e);
  function build(round=false) {
    // Round bumper corners consistently across adjacent panels and lenses.
    if(round)for(let i=0;i<positions.length;i+=3){
      const x=positions[i],y=positions[i+1],z=Math.abs(positions[i+2]);
      const bend=.18*Math.pow(z/.85,3.2)+.073*smooth(y,.485,.233)+.037*smooth(y,.7,.88);
      positions[i]-=Math.sign(x)*smooth(Math.abs(x),1.97,2.42)*bend;
    }
    const out = new THREE.BufferGeometry();
    for(const [name,list,size] of [['position',positions,3],['color',colors,3],['surface',surface,3],['uv',uvs,2]])
      out.setAttribute(name,new THREE.Float32BufferAttribute(list,size));
    out.setIndex(indices); out.computeVertexNormals();
    return out;
  }
  return {grid,box,ell,tube,edge,build};
}

// Curves for the swage line and the rolled edge of the mudguards.
const width = x => .911-.016*Math.cos(x*2.14)-.19*smooth(Math.abs(x),1.85,2.67);
const belt = x => .951-.034*x-.12*smooth(x,1.42,2.50)-.046*smooth(-x,1.84,2.48);
const wheelDistance = x => Math.abs(Math.abs(x)-axle);
function bottom(x){
  const d=wheelDistance(x), r=.383;
  return d>r ? .175+.067*smooth(Math.abs(x),1.85,2.43)
    : radius+Math.sqrt(Math.max(0,r*r-d*d));
}
function flank(x,y,s,out=0){
  const dy=belt(x)-y;
  const flare=.019*Math.exp(-Math.pow((Math.hypot(wheelDistance(x),y-radius)-.40)*37,2));
  const fold=.025*smooth(dy,.17,.075)*smooth(dy,.005,.055);
  const sill=.021*smooth(y,.339,.254)-.012*smooth(y,.225,.185);
  const z=width(x)-.084*smooth(y,.601,.14)-.042*smooth(y,belt(x)-.063,belt(x))+fold+flare+sill;
  return V(x,y,s*(z+out));
}
function deck(x,v){
  const z=flank(x,belt(x),1).z;
  const h=.055*(1-v*v)+.017*Math.exp(-Math.pow((Math.abs(v)-.80)*9,2))*(1-v*v);
  return V(x,belt(x)+h,z*v);
}
function shell({grid,tube,edge,ell,box}) {
  // Dense samples around each wheel arch keep the vertical lips separate.
  const X=[-2.416,-2.39,-2.32,-2.24,-2.13,-2.02,-1.93,-1.84];
  for(const ax of [-axle,axle]){
    X.push(ax-.384);
    for(let i=0;i<=24;i++)X.push(ax-.383*Math.cos(Math.PI*i/24));
    X.push(ax+.384);
    if(ax<0)for(let i=-10;i<=10;i++)X.push(i*.098);
  }
  X.push(1.84,1.93,2.02,2.13,2.24,2.32,2.39,2.416);
  const at=u=>X[Math.round(u*(X.length-1))];
  for(const s of signs) {
    const levels=[.175,.21,.24,.26,.32,.42,.55,.65,.73,.78,.84,.9,.93,.97,1];
    grid(X.length-1,levels.length-1,(u,v)=>{
      const x=at(u), low=bottom(x);
      return flank(x,lerp(low,belt(x),(levels[Math.round(v*(levels.length-1))]-.175)/.825),s);
    });
    for(const ax of [-axle,axle]){
      const rim=(u,r,d)=>{
        const a=Math.PI*u, x=ax+r*Math.cos(a), y=radius+r*Math.sin(a);
        return flank(x,y,s,d);
      };
      grid(28,1,(u,v)=>rim(u,.383,-.24*v),charcoal,.025);
      grid(28,1,(u,v)=>rim(u,.384*v,-.238),charcoal,.015);
      edge(u=>rim(u,.389,.004),.009,0xd78807,.18,0,28);
      edge(u=>rim(u,.408,.002),.006,0xffc12c,.28,0,28);
    }
    // Door seals, rocker and a small bevel on the shoulder.
    // Rear edge sweeps round the wheel opening to the sill.
    edge(t=>{
      const x=-1.32+.354*smooth(t,-.1,.77)-.013*t;
      return flank(x,lerp(belt(-1.32),.246,t),s,.008);
    },.005,0x603c07,.03,0,42);
    for(const [x,dx] of [[-.195,-.06],[.96,-.035]]){
      const y0=.235;
      edge(t=>{
        const a=x+dx*t+.021*Math.sin(t*Math.PI);
        return flank(a,lerp(belt(a),y0,t),s,.004);
      },.005,0x653a03,.03);
    }
    edge(t=>flank(lerp(-1.03,.99,t),.245,s,.003),.012,0x47321b);
    edge(t=>flank(lerp(-1.03,.99,t),.233,s,.006),.009,silver,.52);
    for(const x of [-.98,-.073]){
      const h=belt(x)-.138;
      const lock=flank(x,h,s);
      ell(x,h,lock.z,.11,.035,.016,0x925407);
      ell(x,h+.008,lock.z+s*.019,.103,.022,.026,yellow,.36);
      ell(x,h+.012,lock.z+s*.041,.084,.005,.004,silver,.5);
    }
    // A small marker and painted lip at the bumper corners.
    for(const end of signs){
      edge(t=>flank(end*(1.853+.551*t),.237+.041*t,s,.005),.013,0x322c25,.16,0,10);
      edge(t=>flank(end*(1.934+.14*t),.579+.025*t,s,.004),.011,end>0?0xfc9c2f:0xed3213,.16,.51,5);
    }
    // Curved decal patches follow the stamped metal.
    grid(18,9,(u,v)=>flank(.373+s*(u-.5)*.77,.412+.405*v,s,.008),yellow,.043,0,1);
    grid(8,3,(u,v)=>flank(-1.459+s*(u-.5)*.356,.808+v*.094,s,.01),yellow,.049,0,3);
    edge(t=>deck(1.13+t*1.19,s*(.73-.16*t)).add(V(0,.002,0)),.005,0x58320b,.03);
    edge(t=>deck(-1.76-t*.62,s*(.72-.11*t)).add(V(0,.002,0)),.004,0x56330c);
  }
  grid(X.length-1,26,(u,v)=>deck(at(u),2*v-1));
  box(0,.307,0,4.183,.289,1.327,0x15151a,.03);
  box(0,.342,0,2.05,.365,1.53,0x15151a,.03);
}

// Pillar, roof, side window, rear glass and windscreen share edge curves.
function cabin({grid,box,ell,tube,edge}){
  const trim=0x14161b, glass=0x121d2e;
  const roof=(u,z)=>V(
    lerp(-.984,.303,u),
    1.395+.057*Math.sin(u*Math.PI)+.036*(1-z*z),
    z*(.615+.039*Math.sin(u*Math.PI)));
  grid(18,12,(u,v)=>roof(u,2*v-1),yellow,.31);
  const beltAt=(u,s)=>{
    const x=lerp(-1.815,1.15,u);
    return deck(x,s);
  };
  const side=(u,v,s,d=0)=>{
    const p=beltAt(u,s),q=roof(u,s);
    const b=p.lerp(q,v);
    b.z+=s*(.044*Math.sin(Math.PI*v)+d);
    return b;
  };
  const wind=(u,v,s,d=0)=>{
    const z=u*2-1;
    const i=s>0 ? 1 : 0;
    const p = deck(beltAt(i,1).x,z).lerp(roof(i,z),v);
    p.z+=z*.044*Math.sin(Math.PI*v);
    p.x+=s*(.071*(1-z*z)*Math.sin(Math.PI*v)+d);
    p.y+=.027*(1-z*z)*Math.sin(Math.PI*v);
    return p;
  };
  for(const s of signs) {
    grid(20,10,(u,v)=>wind(u,v,s),glass,.48,0,s===1?5:6);
    edge(u=>wind(u,0,s,.004),.021,trim);
    edge(u=>wind(u,.97,s,.004),.016,trim);
    edge(u=>wind(u,1,s),.019,yellow,.37);
    edge(u=>wind(u,1,s).add(V(-.021*s,.008,0)),.008,0x6b4007);
    if(s>0){
      // Inspection stickers on the lower driver-side windscreen.
      for(const i of [0,1]){
        grid(2,2,(u,v)=>wind(.029+.066*i+.059*u,.095+.112*v,s,.008),i?0xb6d2e3:0xf7e28e,.18);
        grid(1,1,(u,v)=>wind(.037+.066*i+.043*u,.153+.031*v,s,.012),0x374953,.12);
      }
      for(const start of [.022,.473]){
        edge(t=>wind(start+.391*t,.071+.018*t,s,.006),.008,trim,.11,0,9);
        edge(t=>wind(start+.255*t,.021+t*.058,s,.012),.009,charcoal,.13,0,5);
      }
    }
    // Black window surrounds, tapered A-pillar and a broad painted C-pillar.
    grid(16,10,(u,v)=>side(u,v,s),trim,.15);
    grid(6,12,(u,v)=>side(lerp(.965,1,u),v,s,.004),yellow,.24);
    grid(6,12,(u,v)=>side(u*(.091+.065*(1-v)),v,s,.006),yellow,.24);
    edge(t=>side(1,t,s,.002),.027,yellow,.31);
    edge(t=>side(0,t,s),.039,yellow,.31);
    edge(t=>side(t,1,s),.012,yellow,.3);
    const pane=(u,t,d)=>{
      const boundRight=(.491+.02*t), boundLeft=.141-.024*t;
      return side(d===0 ? lerp(boundLeft,boundRight,u):lerp(boundRight+.035+.027*t,.955-.022*t,u),
        lerp(.047,.941-.153*Math.pow(d===0?1-u:u,4),t),s,.008);
    };
    for(const d of [0,1]){
      grid(14,10,(u,v)=>pane(u,v,d),glass,.389,0,7);
      edge(u=>pane(u,1,d),.009,0xb4b6b2,.52);
    }
    edge(t=>pane(.235-.274*t,t,0),.016,trim,.22);
    edge(t=>side(.508+.03*t,t,s,.005),.004,0x8a8283,.32);
    edge(u=>side(u,.016,s,.006),.009,silver,.57);
    // Mirrors with dark undersides and narrow amber repeaters.
    tube([side(.88,.105,s),V(.78,1.002,s*.947)],.029,trim);
    ell(.753,1.021,s*.981,.09,.063,.106,trim,.22);
    ell(.757,1.044,s*.981,.09,.053,.11,yellow,.37);
    ell(.706,1.035,s*.981,.021,.042,.085,0x3e4a5d,.87);
    edge(u=>V(.797+.043*Math.cos(u*2),1.034,s*(.981+.091*Math.sin(u*1.55))),.006,0xffc25a,.4,.44,6);
    // Seal the small triangular spaces below the pillar roots.
    for(const k of [0,1]){
      const anchor=beltAt(k,s);
      grid(8,1,(u,v)=>deck(lerp(anchor.x,anchor.x+(k?.06:-.06),v),s*(.89+.11*u)),yellow);
    }
  }
  // Roof-light saddle, warm backlit medallion on both faces and smoked caps.
  box(-.235,1.481,0,.248,.063,.704,charcoal,.23);
  box(-.235,1.589,0,.195,.184,.648,0x1a1a20,.23);
  box(-.235,1.678,0,.192,.013,.625,0x88827b,.5);
  for(const s of signs){
    box(-.235,1.588,s*.324,.187,.141,.016,0xffae3b,.12,.33);
    box(-.235,1.464,s*.313,.245,.052,.071,charcoal,.16);
    grid(1,1,(u,v)=>V(-.235+s*.098,1.517+.144*v,s*(.5-u)*.623),0xffffff,.018,.41,2);
  }
}

function fascia({grid,box,ell,tube,edge}){
  const ink=0x0b111b;
  const end=(s,u,v,d=0)=>{
    const z=2*u-1;
    const p=deck(2.416*s,z);
    const foot=flank(2.416*s,bottom(2.416*s),1);
    p.lerp(V(2.416*s,foot.y,z*foot.z),1-v);
    const corner=flank(2.416*s,p.y,1).z;
    p.z=lerp(p.z,z*corner,smooth(Math.abs(z),.68,1.));
    p.x+=s*(.054*(1-z*z)*Math.sin(Math.PI*v)+d);
    return p;
  };
  for(const s of signs) {
    grid(20,10,(u,v)=>end(s,u,v));
    const front=s>0;
    const y=front?.407:.633, x=front?2.48:-2.49;
    if(front){
      // Elliptical intake with slats recessed behind a narrow silver rim.
      const grille=(u,v,d=0)=>end(1,.5+(u-.5)*(.857-.189*v),.091+v*.612+.035*(1-4*(u-.5)**2),d);
      grid(16,9,(u,v)=>grille(u,v,.008),ink,.04);
      edge(t=>grille(t,.987,.015),.014,silver,.5);
      for(let i=0;i<6;i++)edge(u=>grille(u,.09+.15*i,.011),.009,0x414149,.36);
      for(const j of signs){
        edge(v=>grille(j===1?1:0,v,.014),.012,0x696871,.45,0,8);
        edge(v=>end(1,.5+j*(.419+.036*v),.204+.282*v,.015),.026,ink,.05,0,5);
        edge(v=>end(1,.5+j*(.398+.038*v),.213+.294*v,.012),.008,0xc2c4c4,.48,0,5);
      }
      edge(u=>end(1,.03+.94*u,.044,.009),.021,ink,.19);
      ell(2.463,.70,0,.016,.048,.057,silver,.56);
      ell(2.476,.70,0,.009,.041,.047,ink,.38);
      edge(u=>V(2.487,.682+.035*Math.abs(u*2-1),u*.069-.0345),.006,silver,.6,0,6);
    }else{
      edge(u=>end(-1,u,.94,.006),.027,charcoal,.17);
      edge(u=>end(-1,u,.939,.035),.006,0xc12320,.28,.66);
      edge(u=>end(-1,u,.4,.009),.014,silver,.59);
      edge(u=>end(-1,u,.05,.012),.039,0x202126,.11);
      box(-2.465,.66,0,.031,.236,.612,0xb57206,.18);
      box(-2.491,.768,0,.046,.018,.62,silver,.57);
      ell(-2.461,.837,0,.017,.031,.054,silver,.52);
      for(const j of signs){
        box(-2.457,.34,j*.585,.022,.032,.217,0xf70e05,.28,.86);
        ell(-2.391,.225,j*.598,.071,.044,.086,0x656470,.54);
        ell(-2.431,.225,j*.598,.049,.032,.068,ink,.22);
      }
    }
    // Plate edge and artwork. Both sides are readable from the street.
    box(x,y,0,.036,.178,.343,0x272734,.22);
    grid(1,1,(u,v)=>V(x+.019*s,y+(v-.5)*.149,-s*(u-.5)*.31),0xffffff,.1,.18,4);
    for(const k of signs) {
      const lightColor=front?0xfff8e4:0xff180b;
      // Head and tail lamp strips wrap from the front to the outer fender.
      const lens=(t,v,d=0)=>{
        if(t<.5) {
          const u=.5+k*((front?.197:.169)+t*2*(front?.303:.331));
          const level=front?.743+.038*t+.217*v:.807+.03*t+.169*v;
          return end(s,u,level,.014+d);
        }
        const f=(t-.5)*2, q=s*(2.416-(front?.506:.426)*f);
        const h=belt(q)-.009-(front?.133:.145)*(1-v)*(1-f*.84);
        return flank(q,h,k,.008+d);
      };
      grid(24,4,(u,v)=>lens(u,v),front?0x252932:0x8c0504,.58,.1);
      edge(t=>lens(t,.94,.006),.012,front?silver:0xea2215,.42,front?.18:1.6,24);
      edge(t=>lens(t,.265,.013),.014,lightColor,.21,front?1.38:1.77,24);
      edge(t=>lens(t,.05),.007,charcoal,.21,.02,24);
      for(const b of [.124,.287]){
        const p=lens(b,.59,.013);
        ell(p.x,p.y,p.z,.022,.037,.078,front?0xb5c5d4:0xff8674,.58,front?.47:.31);
        ell(p.x+.015*s,p.y,p.z,.023,.03,.041,lightColor,.19,front?3.1:1.81);
      }
      if(front)edge(t=>lens(.592+t*.37,.475,.019),.011,0xff8a14,.21,.95,8);
    }
  }
}

// Model one wheel at the origin with the outer face pointing along +Z.
// Instance transforms mirror the near side and roll by distance / tyre radius.
function wheel({grid}) {
  const profile=[
    [.221,-.10],[.292,-.102],[.32,-.092],[radius,-.073],[radius,.067],
    [.332,.084],[.32,.097],[.30,.107],[.265,.113],[.242,.105],[.226,.10]
  ];
  const ring=(profile,color,gloss,n=32)=>grid(n,profile.length-1,(u,v)=>{
    const a=u*Math.PI*2;
    const [r,z]=profile[Math.round((profile.length-1)*v)];
    return V(r*Math.cos(a),r*Math.sin(a),z);
  },color,gloss);
  ring(profile,0x15141a,.037);
  ring([[.224,.099],[.226,.109],[.22,.117],[.211,.117],[.202,.109],[.198,.093]],silver,.55);
  ring([[.289,.107],[.288,.111],[.286,.109]],0x29272a,.065);
  ring([[.21,.078],[.21,.09],[0,.09]],0x292832,.18);
  ring([[.081,.088],[.081,.109],[.067,.12],[0,.12]],0x86858f,.5,20);
  ring([[.04,.125],[.033,.13],[0,.13]],0x2d313d,.4,14);
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4;
    for(const s of signs) {
      grid(2,2,(u,v)=>{
        const angle=a+s*(.097+.186*v)+(.32-.175*v)*(u-.5);
        const r=.059+.155*v;
        return V(Math.sin(angle)*r,Math.cos(angle)*r,.116+.01*Math.sin(Math.PI*v)-.015*Math.abs(u-.5));
      },0xd5d2d1,.57);
    }
    const k=a+.6283;
    grid(6,1,(u,v)=>V(.055*Math.sin(k)+.012*v*Math.cos(Math.PI*2*u),.055*Math.cos(k)+.012*v*Math.sin(Math.PI*2*u),.122),0x2c3036,.31);
  }
}

const paint = {
  side:THREE.DoubleSide,vertexColors:true,
  vertexShader:`
    attribute vec3 surface;
    varying vec3 vWorld,vN,vColor,vSurface;
    varying vec2 vMap;
    void main(){
      mat4 transform=modelMatrix*instanceMatrix;
      vec4 world=transform*vec4(position,1.);
      vWorld=world.xyz;
      vN=mat3(transform)*normal;
      vColor=color;
      vSurface=surface;
      vec2 range=vec2(0.,1.);
      float tag=surface.z;
      if(tag>1.5) {
        if(tag<2.5)range=vec2(2.,346.);
        else if(tag<3.5)range=vec2(356.,325.);
        else range=vec2(697.,314.);
      }
      vec2 pixel=tag<1.5 ? vec2(uv.x*1023.,(1.-uv.y)*517.)
        : vec2(range.x+uv.x*range.y,525.+(float(gl_InstanceID)+step(112.,transform[3].z))*68.+(1.-uv.y)*62.);
      vMap=tag>4.5 ? uv : vec2(pixel.x/1024.,1.-pixel.y/1024.);
      gl_Position=projectionMatrix*viewMatrix*world;
    }
  `,
  fragmentShader:GLSL+`
    varying vec3 vWorld,vN,vColor,vSurface;
    varying vec2 vMap;
    uniform sampler2D ink;

    // Analytic reflections of lit office windows, the avenue's amber lamps
    // and a band of festive shop fronts. No extra render or environment map.
    vec3 street(vec3 r) {
      vec2 plane=r.xy/max(abs(r.z),.32);
      plane.x+=vWorld.x*.06;
      float high=smoothstep(-.18,.94,r.y);
      vec3 sky=mix(vec3(.057,.04,.056),vec3(.14,.156,.29),high);
      vec2 grid=plane*vec2(6.3,4.7);
      vec2 origin=floor(grid);
      vec2 p=abs(fract(grid)-.5);
      vec2 pane=1.-smoothstep(vec2(.134,.17),vec2(.27,.32),p);
      float fade=1.-smoothstep(.047,.44,max(fwidth(grid.x),fwidth(grid.y)));
      float band=1.-smoothstep(.22,.29,abs(plane.y-.13));
      vec3 sign=mix(vec3(.31,.17,.52),vec3(1.,.49,.22),.5+.5*sin(plane.x*8.));
      sky+=sign*band*(.16+.28*pow(.5+.5*cos(plane.x*44.),6.))*fade;
      sky+=vec3(.88,.55,.28)*step(.68,h21(origin))*pane.x*pane.y*fade*.9;
      float key=max(dot(normalize(vec3(-.28,.46,-.75)),r),0.);
      float rim=max(dot(normalize(vec3(.78,.24,-.44)),r),0.);
      float stripe=exp(-pow(abs(r.y-.38)*24.,2.));
      return sky+vec3(1.,.81,.52)*(3.*pow(key,32.)+2.4*pow(rim,60.))
         + vec3(.77,.84,1.)*stripe*.71;
    }
    void main(){
      vec3 view=normalize(cameraPosition-vWorld);
      vec3 normal=normalize(vN);
      if(dot(normal,view)<0.)normal=-normal;
      float edge=pow(1.-max(0.,dot(normal,view)),4.);
      vec3 r=reflect(-view,normal);
      float light=.353+.334*normal.y-.101*normal.z-.095*normal.x;
      light*=.68+.32*smoothstep(.258,.82,vWorld.y);
      float ao=.33+.67*smoothstep(.041,.575,vWorld.y);
      vec3 tint=vColor;
      if(vSurface.z>.5 && vSurface.z<4.5){
        vec4 coat=texture2D(ink,vMap);
        tint=mix(tint,coat.rgb,coat.a);
      }
      float gloss=vSurface.x;
      vec3 diffuse=tint*vec3(1.04,.96,.96)*(light*ao);
      vec3 bounce=street(r);
      vec3 c=diffuse+bounce*gloss*(.325+.51*edge)*ao;
      c+=vSurface.y*tint;
      // Black enamel lettering stays dark under a lit diffuser.
      if(abs(vSurface.z-2.)<.3)c*=.77;
      if(vSurface.z>4.5){
        // Seat and rear-view-mirror silhouettes behind tinted glazing. Offset
        // with viewing angle so they stay behind the specular window layer.
        vec2 p=vMap;
        p.x+=vSurface.z<6.5 ? .19*view.z : .17*view.x;
        float x=vSurface.z<6.5 ? abs(abs(p.x-.5)-.261) : abs(p.x-.357);
        float seat=length(max(vec2(x,abs(p.y-.46))-vec2(.054,.072),0.));
        float shade=1.-smoothstep(.042,.072,seat);
        shade=max(shade,(1.-smoothstep(.26,.39,p.y))*(1.-smoothstep(.14,.18,x)));
        if(vSurface.z<5.5){
          float mirror=length(max(abs(p-vec2(.51,.852))-vec2(.081,.024),0.));
          shade=max(shade,1.-smoothstep(.013,.025,mirror));
        }
        c*=.76+.24*smoothstep(.08,.88,p.y)-.31*shade;
        c+=vec3(.026,.027,.032)*(1.-shade)*smoothstep(.02,.15,p.y);
        c*=.47+.53*smoothstep(.01,.057,min(min(vMap.x,vMap.y),min(1.-vMap.x,1.-vMap.y)));
      }
      c+=tint*vec3(.28,.24,.36)*smoothstep(.54,.95,normal.y);
      gl_FragColor=vec4(haze(c,length(vWorld-cameraPosition)),1.);
    }
  `
};

// Contact shadow, red spill and two low elliptical pools of headlight light
// hug the road. Draw once for all cars and let the pavement mirror the lamps.
function spill(n){
  const geo=new THREE.PlaneGeometry(12.8,4.7).rotateX(-Math.PI/2).translate(2.2,.009,0);
  return new THREE.InstancedMesh(geo,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 local;
      void main(){
        local=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 local;
      void main(){
        vec2 p=vec2(local.x,abs(local.y));
        float d=length(max(abs(p)-vec2(1.88,.46),0.));
        float sh=1.-smoothstep(.38,.89,d);
        float close=length((vec2(abs(p.x),p.y)-vec2(1.412,.807))*vec2(.63,1.));
        sh=max(sh,1.-smoothstep(.1,.28,close));
        vec2 beam=(p-vec2(3.78,.674))/vec2(2.19,.73);
        float f=exp(-dot(beam,beam))*smoothstep(2.12,2.92,p.x);
        float t=max(0.,1.-length((p-vec2(-2.38,.59))/vec2(1.54,.7)));
        vec3 light=f*vec3(.77,.72,.62)+t*t*vec3(1.,.042,.003);
        float a=max(f*.26+t*t*.28,sh*.9);
        gl_FragColor=vec4(light*.19/max(.0001,a),a);
      }`
  }),n);
}

export function taxis() {
  const car=model(), moving=model(true), wheels=model();
  for(const shape of [car,moving]){shell(shape);cabin(shape);fascia(shape);}
  wheel(wheels);
  const finish = new THREE.ShaderMaterial({...paint,uniforms:{ink:{value:lettering()}}});
  const n=codes.length, group=new THREE.Group();
  const hero=new THREE.InstancedMesh(car.build(true),finish,1);
  const fleet=new THREE.InstancedMesh(moving.build(true),finish,n-1);
  const rolling=new THREE.InstancedMesh(wheels.build(),finish,4*n);
  const shadows=spill(n);
  hero.name='Kerbside yellow cab';fleet.name='Fifth Avenue taxis';rolling.name='Cab wheels';
  for(const part of [hero,fleet,rolling])part.userData.reflectTaxi=true;
  group.add(hero,fleet,rolling,shadows);
  for(const item of group.children){
    item.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  const transform=new THREE.Matrix4(), part=new THREE.Matrix4(), opposite=V(1,1,-1);
  const lanes=[115.2,118.6,122];
  const phase=[0,-49,9,38,29,-69,-40];
  const speed=[0,6.45,8.2,7.6,6.45,8.2,7.6];
  function update(dt) {
    for(let i=0;i<n;i++){
      phase[i]+=dt*speed[i];
      // +X points north. Southbound cabs on Fifth Avenue travel towards -X.
      const x=78-((phase[i]+78)%156), z=i===0 ? FIFTH.taxiZ : lanes[(i-1)%3];
      transform.makeRotationY(Math.PI).setPosition(x,0,z);
      if(i===0)hero.setMatrixAt(0,transform);
      else fleet.setMatrixAt(i-1,transform);
      shadows.setMatrixAt(i,transform);
      let j=i*4;
      for(const a of signs)for(const s of signs){
        part.makeRotationZ(-phase[i]/radius);
        if(s<0)part.scale(opposite);
        part.setPosition(a*axle,radius,s*.802);
        rolling.setMatrixAt(j++,part.premultiply(transform));
      }
    }
    for(const item of group.children){
      item.instanceMatrix.needsUpdate=true;
      // Recompute after motion, since Three caches the first matrix bounds.
      item.computeBoundingSphere();
    }
  }
  update(0);
  return {group,update};
}
