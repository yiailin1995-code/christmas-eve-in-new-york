import { clamp, mix, smooth, gauss, smin, smax, ell, cap, box, noise, axis, net, merge } from './sdf.mjs';
import { face } from './figure.mjs';

/* Manship's Prometheus, reconstructed from the rink side and from above.
   Local +X is the statue's left, +Z faces the rink. The foot of the mountain
   is the origin. The top of the flame determines the 18-foot height. */
const sub = (a,b) => a.map((x,i)=>x-b[i]);
const add = (a,b) => a.map((x,i)=>x+b[i]);
const mul = (a,k) => a.map(x=>x*k);
const unit = a => mul(a,1/(Math.hypot(...a)||1));
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

// Rotate the thorax towards the ice. Keep the attachment of the cloak and
// the waist behind the front knee, leaving daylight on either side of it.
const pelvis=[.404,2.01,.09], neck=[1.056,2.72,.231];
const up=unit(sub(neck,pelvis)), side=unit(cross(up,[.16,.13,1])), front=cross(side,up);
function torso(x,y,z) {
  const p=sub([x,y,z],pelvis), h=dot(p,up), l=dot(p,side), a=Math.abs(l), r=dot(p,front);
  let d=ell(l,h,r,0,.72,.003,.319,.334,.207);
  d=smin(d,ell(l,h,r,0,.362,.006,.224,.366,.164),.111);
  d=smin(d,ell(l,h,r,0,.064,-.006,.263,.252,.195),.105);
  d=smin(d,cap(l,h,r,-.335,.884,0,.34,.875,-.002,.135,.134),.086);
  d=smin(d,ell(a,h,r,.159,.762,.154,.166,.133,.068),.042);
  // Sternum, clavicle, flanks and the shallow swept arcs of the rib cage.
  d=smin(d,cap(a,h,r,.024,.913,.153,.305,.913,.087,.036,.04),.048);
  d=smin(d,cap(a,h,r,.256,.555,.024,.218,.344,.074,.072,.035),.058);
  const f=smooth(.03,.17,r);
  for(let i=0;i<3;i++){
    d=smin(d,ell(a,h,r,.072,.556-.128*i,.15,.076,.071,.048),.026);
    d+=.005*gauss(h-.547+i*.077+(a-.205)*.645,.022)*gauss(a-.207,.055)*f;
  }
  d+=f*(.0016*gauss(l,.032)*gauss(h-.58,.27)+.01*gauss(l,.021)*gauss(h-.27,.022));
  // The neck joins the chin under a tilted head.
  d=smin(d,cap(x,y,z,...neck,1.16,2.923,.323,.137,.115),.047);
  d=smin(d,cap(x,y,z,.718,2.829,.185,1.026,2.749,.201,.107,.148),.05);
  d=smin(d,cap(x,y,z,1.366,2.587,.174,1.094,2.72,.205,.114,.134),.058);
  return d;
}

// An asymmetric muscle profile is swept along each bone. It swells above
// the elbow/knee and narrows at the ankle. Radii are in local mesh units.
function muscle(a,b,ra,rb,full,peak,[ox,oy,oz]){
  const [dx,dy,dz]=sub(b,a), inv=1/(dx*dx+dy*dy+dz*dz);
  return (x,y,z)=>{
    x-=a[0];y-=a[1];z-=a[2];
    const t=clamp((dx*x+dy*y+dz*z)*inv,0,1);
    const g=Math.sin(Math.PI*t), u=g*(.55+.45*gauss(t-peak,.24));
    return Math.hypot(x-dx*t-ox*u,y-dy*t-oy*u,z-dz*t-oz*u)-mix(ra,rb,t)-full*u;
  };
}
const upper=[
  muscle([.708,2.83,.2],[.236,2.838,.357],.122,.077,.012,.44,[0,-.009,.008]),
  muscle([.236,2.838,.357],[.374,3.258,.469],.078,.041,.029,.348,[-.03,.006,0]),
  muscle([1.373,2.598,.184],[1.86,2.398,.136],.123,.077,.017,.44,[.01,-.012,.01]),
  muscle([1.86,2.398,.136],[2.308,2.514,.263],.079,.049,.03,.344,[.002,-.018,.005])
];
const lower=[
  muscle([.389,2.14,.14],[-.629,2.103,.51],.20,.11,.026,.382,[.027,.034,.058]),
  muscle([-.629,2.103,.51],[-1.381,2.319,.449],.107,.046,.037,.298,[0,.01,.01]),
  muscle([.331,1.955,.05],[-.116,1.422,.601],.188,.115,.035,.38,[.026,-.012,.038]),
  muscle([-.116,1.422,.601],[-.853,1.524,.41],.111,.046,.048,.367,[-.009,.021,.002])
];
function body(x,y,z) {
  let d=1;
  if (x>-.16 && x<1.75 && y>1.54 && y<3.18) d=torso(x,y,z);
  if (y>2.065 && x>-.02) {
    for(const m of upper)d=smin(d,m(x,y,z),.041);
    d=smin(d,ell(x,y,z,.71,2.826,.241,.166,.142,.143),.048);
    d=smin(d,ell(x,y,z,1.364,2.595,.208,.171,.129,.119),.055);
    d=smin(d,cap(x,y,z,.294,2.878,.393,.357,3.183,.454,.046,.039),.019);
  }
  if(y<2.605 && x<.91){
    for(const m of lower)d=smin(d,m(x,y,z),.054);
    d=smin(d,ell(x,y,z,-.67,2.13,.562,.106,.098,.074),.035);
    d=smin(d,ell(x,y,z,-.143,1.414,.657,.103,.085,.067),.045);
    // Rolled edge of the sash over the hips.
    const h=dot([x-pelvis[0],y-pelvis[1],z-pelvis[2]],up);
    d-=.017*gauss(h-.186+(z-.1)*.12,.014)*smooth(.06,.33,x);
  }
  if(x<-.58) d=smin(d,feet(x,y,z),.038);
  return d;
}

function feet(x,y,z) {
  const raised=y>1.85;
  const origin=raised?[-1.386,2.319,.449]:[-.853,1.524,.41];
  const along=unit(raised?[-.99,.09,.127]:[-.6,-.788,.132]);
  const width=unit(cross(along,raised?[0,-.18,-1]:[-1,.63,.19]));
  const sole=cross(width,along), p=sub([x,y,z],origin);
  const h=dot(p,along),r=dot(p,width),f=dot(p,sole);
  let d=cap(h,r,f,-.02,0,.0,.225,0,.015,.055,.057);
  d=smin(d,ell(h,r,f,.006,0,.037,.056,.06,.049),.026);
  d=smin(d,ell(h,r,f,.2,.001,.012,.095,.099,.067),.027);
  d=smin(d,cap(h,r,f,-.049,0,-.014,.159,0,-.042,.05,.034),.023);
  for(let k=0;k<5;k++) {
    const t=-.081+.04*k, size=.023-.0017*k;
    d=smin(d,cap(h,r,f,.219,t*.97,.02,.334-.006*k,t,.025,size+.004,size),.006);
  }
  return d;
}
function grasp(x,y,z){
  let d=cap(x,y,z,.367,3.22,.464,.405,3.391,.453,.044,.093);
  d=smin(d,ell(x,y,z,.395,3.362,.439,.104,.086,.062),.028);
  for(let i=0;i<4;i++) {
    const u=.319+i*.042, h=3.444-.009*Math.abs(i-1);
    d=smin(d,cap(x,y,z,u,3.373,.426,u,h,.506,.027,.022),.008);
    d=smin(d,cap(x,y,z,u,h,.506,u-.016,h-.033,.569,.025,.017),.006);
  }
  return smin(d,cap(x,y,z,.474,3.362,.487,.378,3.373,.558,.033,.027),.012);
}
function palm(x,y,z){
  let d=cap(x,y,z,2.269,2.501,.256,2.422,2.595,.303,.047,.053);
  d=smin(d,ell(x,y,z,2.42,2.579,.303,.087,.087,.046),.018);
  for(let i=0;i<4;i++){
    const u=2.448+.012*i, v=2.636-.035*i;
    const t=2.601+.024*Math.sin(i*1.7), w=v+.052-.003*i;
    d=smin(d,cap(x,y,z,u,v,.302,t-.066,w-.015,.304,.022,.019),.009);
    d=smin(d,cap(x,y,z,t-.066,w-.015,.304,t,w,.288,.019,.014),.005);
  }
  return smin(d,cap(x,y,z,2.352,2.569,.322,2.421,2.684,.34,.029,.018),.014);
}
// In the local face frame, add a downcast gaze, high brow, Greek nose and
// swept-back locks. Sampling this region separately keeps the face detailed.
const headUp=unit([.49,.70,.536]), headSide=unit(cross(headUp,[-.345,-.433,.86]));
const headFront=cross(headSide,headUp), headRoot=[1.113,2.815,.278];
function faceFrame(x,y,z) {
  return add(headRoot,mul(add(add(mul(headSide,x),mul(headUp,y)),mul(headFront,z)),2.06));
}
function sculptHead(X,y,z) {
  const x=Math.abs(X);
  let d=face(X,y,z);
  d=smin(d,cap(x,y,z,.006,.136,.085,.049,.147,.069,.008,.006),.006);
  d=smin(d,cap(x,y,z,0,.142,.086,0,.085,.109,.007,.008),.008);
  d=smin(d,ell(x,y,z,.031,.122,.074,.016,.013,.012),.002);
  d=smax(d,-ell(x,y,z,.031,.12,.086,.013,.003,.004),.001);
  d=smax(d,-ell(x,y,z,0,.056,.094,.022,.0038,.008),.001);
  d=smin(d,ell(x,y,z,.026,.036,.058,.019,.017,.021),.013);
  const u=(y-.153)/.106;
  const lat=Math.atan2(X/.089,(z+.018)/.111);
  const w=lat*17+.9*Math.sin(u*7+lat*4)+Math.sin(u*4)*1.7;
  const wave=(.002*Math.cos(w)+.001*Math.cos(2*w)+.001*Math.sin(lat*32+u*5))*smooth(1,.74,u);
  let hair=ell(X,y,z,0,.156,-.015,.095,.102,.121)-wave;
  const edge=.164+.011*Math.sin(3*lat)**2+.002*Math.cos(w)-.081*smooth(.53,1.69,Math.abs(lat));
  hair=smax(hair,edge-y,.007);
  return smin(d,hair,.004);
}
function head() {
  const m=net(sculptHead,axis(-.113,.113,.0044),axis(-.172,.279,v=>v>.025&&v<.162 ? .0036 : .005),axis(-.153,.132,v=>v>.07 ? .0036 : .005),{eps:.0009,aoR:.046});
  for(let i=0;i<m.pos.length/3;i++) {
    const j=i*3, k=i*4;
    const p=faceFrame(...m.pos.slice(j,j+3));
    const n=add(add(mul(headSide,m.nor[k]),mul(headUp,m.nor[k+1])),mul(headFront,m.nor[k+2]));
    for(let c=0;c<3;c++) { m.pos[j+c]=p[c];m.nor[k+c]=n[c]; }
  }
  const curls=[];
  for(let k=-8;k<=8;k++) {
    const a=k*.19, side=Math.sign(k), points=[];
    for(let j=0;j<=8;j++) {
      const t=j/8, angle=a+side*(.109*Math.sin(7*t+k*.42)+.292*t)+.089*Math.sin(t*10+k*.27);
      const lat=.182+.063*Math.abs(Math.sin(4*a))-.493*smooth(.66,1.6,Math.abs(a))
        +(1.405-.056*Math.abs(k))*t;
      const r=Math.cos(lat);
      points.push(faceFrame(.095*r*Math.sin(angle),.155+.101*Math.sin(lat),-.014+.115*r*Math.cos(angle)));
    }
    curls.push(sweep(points,.025,.019,t=>.56*Math.sin(t*5+k*.2),22,12,t=>.36+.81*Math.sin(Math.PI*t)**.45));
  }
  return merge(m,...curls);
}

// Catmull–Rom paths carrying closed, pleated cross-sections. The long edges
// are continuous around each bend and the rippled ends curl back on themselves.
function spline(nodes,t){
  const v=clamp(t,0,1)*(nodes.length-1), k=Math.min(nodes.length-2,Math.floor(v)), s=v-k;
  const a=nodes[Math.max(0,k-1)], b=nodes[k], c=nodes[k+1], d=nodes[Math.min(nodes.length-1,k+2)];
  return b.map((x,i)=> x+.5*s*((c[i]-a[i])+s*((2*a[i]-5*x+4*c[i]-d[i])+s*(-a[i]+3*x-3*c[i]+d[i]))));
}
function sweep(nodes,width,depth,turns,ns=52,nr=24,profile=()=>1) {
  const m={pos:[],nor:[],idx:[]};
  // A shallow returned edge closes each ribbon without an exposed planar cap.
  const rows=[];
  let normal=[0,0,1];
  for(let i=0;i<=ns;i++) {
    const t=i/ns, centre=spline(nodes,t);
    const dir=unit(sub(spline(nodes,t+.001),spline(nodes,t-.001)));
    const tangent=unit(cross(normal,dir));
    normal=cross(dir,tangent);
    const row=[],roll=typeof turns==='function'?turns(t):turns;
    const end=profile(t)*Math.sqrt(Math.max(.00001,1-Math.max(0,1-Math.min(i,ns-i)/2.3)**2));
    for(let j=0;j<nr;j++) {
      const a=j*2*Math.PI/nr, u=Math.sin(a), v=Math.cos(a);
      const w=width*u*end, f=depth*(v+.24*Math.cos(u*8.2+.3))*end;
      row.push(add(centre,add(mul(tangent,w*Math.cos(roll)-f*Math.sin(roll)),mul(normal,f*Math.cos(roll)+w*Math.sin(roll)))));
    }
    rows.push(row);
  }
  for(let i=0;i<=ns;i++)for(let j=0;j<nr;j++) {
    const p=rows[i][j], p1=rows[i][(j+1)%nr], p0=rows[i][(j+nr-1)%nr];
    const d=sub(rows[Math.min(ns,i+1)][j],rows[Math.max(0,i-1)][j]);
    // All samples of a pointed flame meet in a single tip. Use the
    // longitudinal tangent there so the shader never normalizes zero.
    const n=i===ns && !profile(1) ? unit(d) : unit(cross(d,sub(p1,p0)));
    m.pos.push(...p);
    m.nor.push(...n,.82+.16*Math.cos(Math.sin(j*2*Math.PI/nr)*8.2+.3));
    if(i<ns){
      const a=i*nr+j, b=i*nr+(j+1)%nr;
      m.idx.push(a,a+nr,b,b,a+nr,b+nr);
    }
  }
  for(let j=1;j<nr-1;j++){
    const k=ns*nr;m.idx.push(0,j,j+1,k,k+j+1,k+j);
  }
  return m;
}
function drapery() {
  const top=[[.65,2.121,-.024],[.408,2.327,-.124],[.071,2.474,-.092],[-.126,2.309,.012],[-.25,2.338,.039],[-.562,2.635,.041],[-.771,2.656,.035],[-.865,2.538,.118],[-.825,2.49,.227],[-.739,2.546,.25]];
  const bottom=[[.555,2.097,.064],[.487,1.953,.263],[.291,1.987,.385],[.003,1.965,.536],[-.317,1.873,.61],[-.728,1.81,.645],[-1.158,1.927,.596],[-1.252,1.927,.656],[-1.274,1.812,.747],[-1.18,1.809,.767],[-1.172,1.907,.774]];
  // The free ends have deeper folds than the raised border crossing the thigh.
  const ribbon=(path,turn)=>sweep(path,.137,.053,turn,75,32,t=>1-.36*smooth(.79,1,t));
  const sash=[[.534,2.252,-.075],[.457,2.26,.196],[.442,2.22,.345],[.513,2.121,.347],[.624,2.013,.241],[.72,2.064,.136],[.683,2.108,.036]];
  return merge(ribbon(top,t=>-.41-.57*Math.sin(4.71*t)),ribbon(bottom,t=>-.44-.56*Math.sin(4.9*t)),
    sweep(sash,.023,.016,-.1,38,12));
}
function prometheus() {
  const bodyMesh=net(body,axis(-1.87,2.46,x=>x<-.86 ? .014 : .024),
    axis(1.125,3.43,y=>y<1.51||(y>2.216&&y<2.442) ? .015 : .024),
    axis(-.32,.88,z=>z>.415&&z<.557 ? .016 : .024),{eps:.002,aoR:.139});
  const patch=(f,l,h,step)=>net(f,...l.map((v,i)=>axis(v,h[i],step)),{eps:.0016,aoR:.056});
  const parts=[bodyMesh,head(),drapery(),
    patch(grasp,[.22,3.13,.25],[.57,3.57,.66],.012),
    patch(palm,[2.15,2.32,.15],[2.76,2.78,.462],.012)];
  return merge(...parts);
}

function flame() {
  const parts=[];
  for(let k=0;k<11;k++) {
    const a=k*2.4, u=Math.cos(a), v=Math.sin(a), h=.233+.085*Math.cos(k*2.8);
    const reach=.171+.154*Math.sin(1.135*k)+.076;
    const x=.387+.064*u,z=.478+.059*v;
    const path=[[.381,3.33,.477],[x,3.419,z],[x+.024,3.466+.014*u,z+.031],
      [x-.052,3.402+h*.69,z+.04],[x-reach*.66,3.38+h*.81,z-.052*v],[x-reach,3.383+h,z+.021*v]];
    parts.push(sweep(path,.057,.036,t=>a+1.62*t,24,11,t=>1.14*(1-t)**.61));
  }
  return merge(...parts);
}

// Three intersecting, burnished faces rise from an elliptical foot. One
// continuous central ridge bears the hips, another reaches behind the ring.
function rock(x,y,z){
  const peak=(a,b,h,w,d,lean)=>{
    const k=clamp(y/h,0,1);
    const u=(x-a-lean*k)/w, v=(z-b+.132*k)/d;
    const r=Math.max(Math.hypot(u,v)*.94,.84*Math.abs(u)+.57*Math.abs(v));
    const slope=1-.835*k+.029*Math.cos(5.15*k);
    return smax((r-slope)*.668,y-h+.085*(x-a),.183);
  };
  let h=peak(-.374,-.028,2.032,1.023,.758,.713);
  h=smin(h,peak(.558,.049,1.381,.864,.694,.148),.046);
  h=smin(h,peak(-.011,-.217,1.459,1.163,.765,-.397),.068);
  return smax(h,-y-.097,.071);
}

/* ---------- a golden retriever sitting by the rail, and a pigeon ---------- */
function dog(X, y, z) {
  const x = Math.abs(X), n = noise(x * 24, y * 24, z * 24), fur = 0.0045 * noise(x * 42, y * 13, z * 42) + 0.003 * noise(x * 90, y * 30, z * 90); let d = ell(x, y, z, 0, 0.23, -0.14, 0.15, 0.19, 0.18); d = smin(d, cap(x, y, z, 0, 0.3, -0.06, 0, 0.5, 0.08, 0.145, 0.115), 0.1); d = smin(d, ell(x, y, z, 0, 0.44, 0.13, 0.1, 0.15, 0.08), 0.06); d = smin(d, cap(x, y, z, 0, 0.52, 0.07, 0, 0.66, 0.12, 0.1, 0.085), 0.06);
  d = smin(d, cap(x, y, z, 0.075, 0.36, 0.12, 0.078, 0.06, 0.16, 0.052, 0.036), 0.04); d = smin(d, ell(x, y, z, 0.078, 0.032, 0.19, 0.042, 0.032, 0.06), 0.02); d = smin(d, ell(x, y, z, 0.135, 0.15, -0.06, 0.07, 0.135, 0.15), 0.04); d = smin(d, ell(x, y, z, 0.15, 0.035, 0.08, 0.042, 0.035, 0.085), 0.03); d -= fur;
  let h = ell(x, y, z, 0, 0.755, 0.13, 0.095, 0.088, 0.1); h = smin(h, ell(x, y, z, 0, 0.72, 0.235, 0.05, 0.042, 0.075), 0.035); h = smin(h, ell(x, y, z, 0.018, 0.712, 0.262, 0.033, 0.032, 0.045), 0.015); h = smin(h, cap(x, y, z, 0.0, 0.672, 0.16, 0, 0.678, 0.265, 0.035, 0.022), 0.015); h = smin(h, cap(x, y, z, 0.085, 0.8, 0.1, 0.118, 0.68, 0.12, 0.026, 0.034), 0.014); h = smax(h, -ell(x, y, z, 0.036, 0.765, 0.222, 0.016, 0.016, 0.014), 0.008); h -= fur * 0.4; d = smin(d, h, 0.03);
  return Math.min(d, scarfD(x, y, z)) * 0.8;
}
const scarfD = (x, y, z) => { const h = (y - 0.6) * 0.94 + (z - 0.1) * 0.34, n = cap(x, y, z, 0, 0.52, 0.07, 0, 0.66, 0.12, 0.112, 0.1); return Math.min(smax(n - 0.012 - 0.003 * Math.sin(h * 260), Math.abs(h) - 0.026, 0.012), smax(box(x - 0.035, y - 0.5, z - 0.195 - (0.56 - y) * 0.12, 0.028, 0.085, 0.012, 0.008), -1, 0.001)); };
const tail = (x, y, z) => { let d = 1e9; for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, P = t => [0.0, 0.07 + 0.12 * t * t, -0.36 * t]; d = smin(d, cap(x, y, z, ...P(a), ...P(b), 0.035 + 0.03 * Math.sin(a * 3), 0.035 + 0.03 * Math.sin(b * 3)), 0.02); } return (d - 0.005 * noise(x * 60, y * 40, z * 20)) * 0.8; };
function pigeon(X, y, z) { const x = Math.abs(X); let d = ell(x, y, z + (y - 0.12) * 0.5, 0, 0.12, 0, 0.055, 0.056, 0.095); d = smin(d, cap(x, y, z, 0, 0.14, 0.07, 0, 0.215, 0.095, 0.036, 0.024), 0.03); d = smin(d, ell(x, y, z, 0, 0.232, 0.102, 0.023, 0.023, 0.028), 0.01); d = smin(d, cap(x, y, z, 0, 0.228, 0.125, 0, 0.222, 0.148, 0.007, 0.003), 0.004); d = smin(d, box(x, y - 0.095 + (z + 0.15) * 0.15, z + 0.155, 0.03, 0.006, 0.065, 0.005), 0.02); d = smin(d, ell(x, y - 0.01 + z * 0.28, z, 0.047, 0.12, -0.03, 0.013, 0.037, 0.1), 0.006); return Math.min(d, cap(x, y, z, 0.02, 0.08, 0.01, 0.022, 0.004, 0.02, 0.006, 0.006)) * 0.85; }
const dogCol = (x, y, z) => { const a = Math.abs(x); if (scarfD(a, y, z) < 0.004 || scarfD(x, y, z) < 0.004) return [0.42, 0.025, 0.03]; const l = smooth(0.1, 0.2, z) * smooth(0.75, 0.4, y); return [mix(0.62, 0.8, l), mix(0.38, 0.6, l), mix(0.16, 0.36, l)]; };
const pigCol = (x, y, z) => { if (y < 0.06) return [0.55, 0.2, 0.18]; if (z > 0.128) return [0.12, 0.11, 0.1]; if (y > 0.16 && z > 0.04) return y < 0.205 ? [0.12, 0.28, 0.25] : [0.17, 0.2, 0.26]; const b = Math.abs(z + 0.07) < 0.012 || Math.abs(z + 0.11) < 0.012; return b && y > 0.08 ? [0.06, 0.06, 0.08] : [0.34, 0.37, 0.43]; };
const paint = (m, f) => { m.c = []; for (let i = 0; i < m.pos.length; i += 3) m.c.push(...f(m.pos[i], m.pos[i + 1], m.pos[i + 2])); return m; };

export function bakeExtra(P, say) {
  const add = (n, f) => { const t = Date.now(); P[n] = f(); say(n, P[n].pos.length / 3, Date.now() - t); };
  const fine = (lo, hi, a, b) => v => (v > lo && v < hi ? a : b);
  add('prometheus',prometheus);
  add('flame',flame);
  add('rock', () => net(rock,axis(-1.71,1.71,.045),axis(-.23,2.23,.048),axis(-1.17,1.14,.05),{eps:.003,aoR:.145}));
  add('dog', () => paint(net(dog, axis(-0.26, 0.26, 0.015), axis(-0.01, 0.88, fine(0.64, 0.86, 0.0105, 0.016)), axis(-0.36, 0.34, 0.015), { eps: 0.002, aoR: 0.06 }), dogCol)); add('dog-tail', () => paint(net(tail, axis(-0.09, 0.09, 0.013), axis(-0.02, 0.28, 0.013), axis(-0.44, 0.08, 0.013), { eps: 0.002, aoR: 0.03 }), () => [0.7, 0.46, 0.2]));
  add('pigeon', () => paint(net(pigeon, axis(-0.08, 0.08, 0.011), axis(-0.01, 0.27, 0.0125), axis(-0.24, 0.17, 0.015), { eps: 0.0012, aoR: 0.03 }), pigCol));
}
