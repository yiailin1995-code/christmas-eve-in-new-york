import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, bulbs } from './util.js';
import { ICE } from './world.js';

// The blades cut pairs of fine arcs. Bake their paths once in ice coordinates,
// so they keep their scale through a lens change or a high-resolution capture.
function bladeMarks(width) {
  const c = document.createElement('canvas'), r = rng(1936);
  c.width = width; c.height = width / 2;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, width, width / 2);
  x.scale(width / ICE.width, width / (2 * ICE.depth));
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 1600; i++) {
    const X = r() * ICE.width, Z = r() * ICE.depth;
    const rad = 1.4 + r() * 17, a = r() * 6.283, len = (.3 + r() * 4) / rad;
    const cx = X - Math.cos(a) * rad, cz = Z - Math.sin(a) * rad;
    x.lineWidth = .007 + r() * .019;
    x.strokeStyle = 'rgba(255,255,255,' + (.1 + r() * .34) + ')';
    for (const d of [0, .065]) {
      x.beginPath(); x.arc(cx, cz, rad + d, a - len, a + len); x.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
  return tex;
}

function frozenSurface(mirror, q) {
  const a = ICE.width / 2, b = ICE.depth / 2, r = ICE.radius;
  const edge = new THREE.Shape();
  edge.moveTo(-a+r, -b).lineTo(a-r, -b).absarc(a-r, -b+r, r, -Math.PI/2, 0)
    .lineTo(a,b-r).absarc(a-r,b-r,r,0,Math.PI/2)
    .lineTo(-a+r,b).absarc(-a+r,b-r,r,Math.PI/2,Math.PI)
    .lineTo(-a,-b+r).absarc(-a+r,-b+r,r,Math.PI,Math.PI*1.5).closePath();
  const sheet = mirror(new THREE.ShapeGeometry(edge, 10), q.mirror, `
    uniform sampler2D tracks;
    uniform vec2 size;
    uniform float centerZ;
    void main(){
      vec2 p = vP.xz - vec2(0.,centerZ);
      vec2 uv = p/size + .5;
      vec2 side = size*.5 - abs(p);
      float edge = min(side.x, side.y);
      vec3 V = normalize(cameraPosition-vP);
      float grazing = pow(1. - clamp(V.y,0.,1.), 4.);
      float lines = texture2D(tracks,uv).r;
      float cloudy = fbm(p*.52);
      float fine = vn(p*23.);
      vec2 n = vec2(vn(p*4.1),vn(p*4.1+31.))-.5;
      vec3 R = blurRefl(vR.xy/vR.w+n*(.004+.011*lines), .018+.037*cloudy, h21(gl_FragCoord.xy));
      vec3 pearl = mix(vec3(.088,.13,.25),vec3(.23,.35,.51),cloudy);
      vec3 lamp = treeLight(vP,vec3(0.,1.,0.))*.25;
      lamp += vec3(.10,.16,.21)*exp(-edge*1.55);
      vec3 col = (pearl+lamp)*(.78+fine*.095+lines*.64);
      float shafts = .5 + .5*cos(p.x*1.55+fine*.4);
      col += vec3(.15,.09,.025)*exp(-.42*edge)*shafts;
      col += R * (.19+.49*grazing) * (1.-.54*lines);
      col *= mix(.55,1.,smoothstep(0.,.34,edge));
      gl_FragColor = vec4(haze(col,vD),1.);
    }`, 'Ice');
  Object.assign(sheet.material.uniforms, {
    tracks: {value:bladeMarks(q.mirror < 512 ? 1024 : 2048)},
    size: {value:new THREE.Vector2(ICE.width,ICE.depth)}, centerZ:{value:ICE.z}
  });
  sheet.position.set(0,ICE.y,ICE.z);
  return sheet;
}

// An interior seen through the concourse glazing. Keep it separate from the
// holiday window textures upstairs: wooden lockers, benches, rental skates.
function lounge(style) {
  const skateHouse = style === 0;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const x = c.getContext('2d'), r = rng(skateHouse ? 49 : 50);
  const light = x.createLinearGradient(0,0,0,512);
  light.addColorStop(0,'#352220'); light.addColorStop(.25,'#ffd698'); light.addColorStop(1,'#5d3520');
  x.fillStyle = light; x.fillRect(0,0,1024,512);
  for(let j=0;j<6;j++) for(let k=0;k<14;k++){
    const u=12+k*72,v=110+j*48;
    x.fillStyle='hsl(25,47%,'+(24+r()*17)+'%)'; x.fillRect(u,v,69,45);
    if (style >= 2) continue;
    if (skateHouse) {
      x.fillStyle = r()>.34 ? '#ebe0ce':'#352e2b';
      x.fillRect(u+18,v+7,16,24); x.fillRect(u+18,v+22,34,10);
      x.fillStyle='#f2d098'; x.fillRect(u+15,v+35,42,2);
    } else {
      x.fillStyle='#352119'; x.fillRect(u+8,v+9,53,27);
      x.fillStyle='#c7995a'; x.fillRect(u+29,v+18,10,6);
    }
  }
  if (style >= 2) {
    x.fillStyle=style===2 ? '#3f271c' : '#253731'; x.fillRect(0,80,1024,300);
    // Backlit arched mirrors and a line of brass lamps in the lounge.
    for (let i=0;i<7;i++) {
      const u=76+145*i;
      x.fillStyle='#ac8456'; x.beginPath(); x.roundRect(u-62,104,124,248,[62,62,0,0]); x.fill();
      const gloss=x.createLinearGradient(u-60,0,u+60,0);
      gloss.addColorStop(0,'#201f25'); gloss.addColorStop(.35,'#856959');
      gloss.addColorStop(.43,'#40343b'); gloss.addColorStop(1,'#342424');
      x.fillStyle=gloss; x.beginPath(); x.roundRect(u-57,109,114,243,[57,57,0,0]); x.fill();
      for(let j=0;j<6;j++) {
        const v=290+r()*45;
        x.fillStyle=['#ca7c33','#a99a71','#613c23','#284737'][j%4];
        x.fillRect(u-50+j*17,v,13,348-v); x.fillRect(u-47+j*17,v-9,7,10);
      }
    }
    x.fillStyle='#d4b881'; x.fillRect(0,345,1024,6);
  }
  x.fillStyle='#15342e'; x.fillRect(0,28,1024,68);
  x.font='bold 39px Georgia,serif'; x.textAlign='center'; x.fillStyle='#ffdfad';
  if (style < 2) x.fillText(skateHouse ? 'S K A T E   H O U S E' : 'T H E   R I N K     •     1 9 3 6',512,77);
  else {
    x.fillStyle='#ac8456'; x.fillRect(0,43,1024,3); x.fillRect(0,82,1024,2);
    for(let i=0;i<16;i++) x.fillRect(i*64+30,60,5,5);
  }
  for(const u of [100,305,509,714,918]) {
    x.fillStyle='#211b1b'; x.fillRect(u-2,0,4,164);
    x.beginPath(); x.arc(u,168,22,0,7); x.fillStyle='#fff3c6'; x.fill();
    const glow=x.createRadialGradient(u,168,18,u,168,140);
    glow.addColorStop(0,'rgba(255,203,124,.64)'); glow.addColorStop(1,'rgba(255,200,120,0)');
    x.fillStyle=glow; x.fillRect(u-141,27,282,282);
    x.fillStyle=style===3?'#672227':'#143831'; x.fillRect(u-84,356,168,80);
    x.fillStyle='#996649'; x.fillRect(u-93,421,186,19);
    for (const j of [-75,75]) { x.fillStyle='#33211e'; x.fillRect(u+j,440,12,72); }
  }
  const map=new THREE.CanvasTexture(c); map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
  return new THREE.MeshBasicMaterial({map, color:new THREE.Color(.46,.39,.33)});
}

export function buildRink(q, mirror) {
  const g = new THREE.Group(), a=ICE.width/2, b=ICE.depth/2, R=ICE.radius;
  const metal=[], base=[], glass=[], stone=[], inlay=[], lights=[], colors=[], sizes=[];
  function bar(batch,w,h,d,x,y,z,angle=0) {
    batch.push(new THREE.BoxGeometry(w,h,d).rotateY(angle).translate(x,y,z));
  }
  function dot(x,y,z,sz=.06) {
    lights.push(x,y,z); colors.push(1,.74,.4); sizes.push(sz);
  }
  // A continuous perimeter in local rink coordinates, with curved corner posts.
  const points=[];
  for (const [sx,sz,angle] of [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]]) {
    for(let i=0;i<=8;i++) {
      const phi=(angle+i/8)*Math.PI/2;
      points.push([sx*(a-R)+(R+.025)*Math.cos(phi),sz*(b-R)+(R+.025)*Math.sin(phi)]);
    }
  }
  for (let i=0;i<points.length;i++){
    const [x,z]=points[i], [x2,z2]=points[(i+1)%points.length];
    const dx=x2-x, dz=z2-z, L=Math.hypot(dx,dz), yaw=Math.atan2(-dz,dx);
    const midX=x+dx/2, midZ=ICE.z+z+dz/2;
    const n=Math.ceil(L/1.85);
    for(const [parts,y,h,d] of [[base,.115,.25,.12],[metal,.25,.035,.135],[glass,.62,.72,.028],[base,1,.075,.14],[metal,1.055,.035,.15]]){
      bar(parts,L+.012,h,d,midX,ICE.y+y,midZ,yaw);
    }
    if(L>1 || i%2===0) for(let j=0;j<n;j++) {
      bar(base,.065,.81,.095,x+dx*j/n,ICE.y+.61,ICE.z+z+dz*j/n,yaw);
    }
  }

  // Four walls at rink level, with the tree-side wall reserved for Prometheus.
  const rooms = [0,1,2,3].map(lounge);
  function windows(x,z,yaw,pitch,sequence){
    const count = sequence.length;
    const cs=Math.cos(yaw), sn=Math.sin(yaw);
    for(let i=0;i<count;i++){
      const cx=x+(i-(count-1)/2)*pitch*cs, cz=z-(i-(count-1)/2)*pitch*sn;
      const room=new THREE.Mesh(new THREE.PlaneGeometry(pitch-.15,3.7),rooms[sequence[i]]);
      room.position.set(cx,ICE.y+1.96,cz); room.rotation.y=yaw; g.add(room);
      for(let j=-3;j<=3;j++){
        bar(metal,Math.abs(j)===3?.19:.067,3.95,.15,cx+cs*j*pitch/6,ICE.y+1.93,cz-sn*j*pitch/6,yaw);
      }
      for(const y of [.1,2.95,3.8]) bar(metal,pitch,.1,.19,cx,ICE.y+y,cz,yaw);
      bar(stone,pitch,1.64,.36,cx,ICE.y+4.62,cz,yaw);
      bar(inlay,pitch,.048,.4,cx,ICE.y+3.92,cz,yaw);
      for(let j=0;j<32;j++) {
        const d=pitch*(j/32-.5);
        dot(cx+d*cs+.24*sn,ICE.y+4.29-.23*Math.cos(d*6.283/pitch),cz-d*sn+.24*cs);
      }
    }
  }
  windows(-19.95,21.75,Math.PI/2,6.625,[2,0,3,2]);
  windows(19.95,21.75,-Math.PI/2,6.625,[2,3,1,2]);
  windows(0,34.96,Math.PI,40/6,[3,2,1,2,3,2]);

  // Glazed sloping roofs on the two corner pavilions by the fountain.
  for (const side of [-1,1]) {
    const x=side*15.7, z=11.54, slope=.415;
    const pane=new THREE.Mesh(new THREE.PlaneGeometry(7.75,3.12),rooms[side<0?2:3]);
    pane.position.set(x,ICE.y+1.5,14.39); g.add(pane);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(7.82,.09,6.26),
      new THREE.MeshStandardMaterial({color:0x37475b,emissive:0x12182c,roughness:.26,metalness:.46}));
    roof.rotation.x=slope;roof.position.set(x,-1.68,z);g.add(roof);
    for (let i=-5;i<=5;i++) {
      const px=x+i*.776;
      bar(metal,.069,3.1,.12,px,ICE.y+1.45,14.42);
      metal.push(new THREE.BoxGeometry(.062,.13,6.27).rotateX(slope).translate(px,-1.63,z));
      for (let k=-6;k<=6;k++) dot(px,-1.53-k*.44*Math.tan(slope),z+k*.44,.085);
    }
    for (let k=-3;k<=3;k++) bar(metal,7.85,.09,.088,x,-1.61-k*.94*Math.tan(slope),z+k*.94);
    bar(stone,.08,3.06,5.74,x-side*3.87,ICE.y+1.45,z);
    // The inner cheek is visible in the oblique view of the skaters.
    const inner=x-side*3.925;
    for (let j=-3;j<=3;j++) {
      const ht=3.76-j*.85*Math.tan(slope);
      bar(metal,.13,ht,.072,inner,ICE.y+ht/2,z+j*.85);
    }
    for (const h of [.44,2.44]) bar(inlay,.12,.056,5.76,inner,ICE.y+h,z);
    const end = new THREE.Shape().moveTo(-2.88,0).lineTo(-2.88,2.54).lineTo(2.88,0).closePath();
    const cap = new THREE.Mesh(new THREE.ShapeGeometry(end),new THREE.MeshBasicMaterial({color:0x383540,side:THREE.DoubleSide}));
    cap.rotation.y=-Math.PI/2; cap.position.set(x-side*3.87,-2.91,z);g.add(cap);
  }
  const batch=(parts,params)=>g.add(new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial(params)));
  batch(metal,{color:0x655647,roughness:.32,metalness:.65,emissive:0x171213});
  batch(base,{color:0xe8edf2,roughness:.38,emissive:0x7c8590});
  batch(stone,{color:0x887567,roughness:.8,emissive:0x282129});
  batch(inlay,{color:0xf6ce8d,emissive:0xffbd61,emissiveIntensity:.78});
  batch(glass,{color:0xabc9e6,roughness:.15,metalness:.36,emissive:0x657690,transparent:true,opacity:.21,depthWrite:false});
  g.add(bulbs(lights,colors,sizes,{gain:1.28}), frozenSurface(mirror,q));
  return g;
}
