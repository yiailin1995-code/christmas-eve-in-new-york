import * as THREE from 'three';
import { entrance } from './entry.js';
import { towerSkin } from './towerSkin.js';

// 30 Rockefeller Plaza. The address faces +Z. Dimensions and art references:
// https://www.rockefellercenter.com/leasing/30-rockefeller-plaza/
// https://www.rockefellercenter.com/documents/TopoftheRockTeachersGuide.pdf#page=7
// The setbacks, pier spacing, and carvings below are visual approximations.
// One instanced draw for piers, cornices, sills and bronze details. Toning on the
// returns gives the stone side faces a different exposure from the plaza side.
function masonry(g) {
  const rows = [], matrix = new THREE.Matrix4(), color = new THREE.Color();
  function block(x,y,z,w,h,d,tint) { rows.push([x,y,z,w,h,d,tint]); }
  block.finish = () => {
    const geo = new THREE.BoxGeometry(), normals = geo.attributes.normal;
    const shading = new Float32Array(normals.count * 3);
    for (let i=0; i<normals.count; ++i) {
      const k = normals.getZ(i) > .5 ? 1 : normals.getY(i) > .5 ? 1.2 : .46;
      shading.fill(k,i*3,i*3+3);
    }
    geo.setAttribute('color',new THREE.BufferAttribute(shading,3));
    const mesh = new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({vertexColors:true}),rows.length);
    rows.forEach(([x,y,z,w,h,d,tint],i) => {
      mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
      mesh.setColorAt(i,color.set(tint));
    });
    g.add(mesh);
  };
  return block;
}

// The LPC designation report (LP-1446 pp.70–71) describes the central six
// shafts, the paired recessed wings and outer three-bay shoulders. All heights
// except the roof are visual approximations. Datum meets the sashes in entry.js.
const datum=16.16, pitch=3.8, roof=850*.3048;
const level=n=>datum+pitch*n;

// A row of deep openings. The face is built up from the recessed inner wall
// so the jambs and projecting mouldings have real silhouettes at oblique angles.
function arcade(skin, left, right, centers, y, top, face, options={}) {
  const {block,windows}=skin;
  const {w=1.3,step=pitch,key=0,turn=0,cap=false}=options;
  const h=top-y, s=Math.sign(turn);
  function pier(mid,width,out,depth,light,lift=0) {
    const X=s?s*(face+out-depth/2):mid, Z=s?mid:face+out-depth/2;
    block(X,y,Z,s?depth:width,h+lift,s?width:depth,light);
  }
  let edge=left;
  for(let i=0;i<=centers.length;i++) {
    const boundary=i<centers.length ? centers[i]-w*.5 : right;
    const width=boundary-edge, mid=(edge+boundary)/2;
    if(width>.01) {
      pier(mid,width,0,.48,.94);
      if(width>.61) {
        pier(mid,width-.17,.058,.079,1.04,cap?.18:0);
        if(width>1.18) pier(mid,width-.34,.09,.055,1.095,cap?.35:0);
      }
      if(cap && width>.55) {
        // Narrow fluted finials over the entrance axis and the terrace corners.
        for(const k of [-1,0,1]) {
          const u=mid+k*width*.221,lift=k?.34:.61;
          if(s)block(s*(face+.083),top-1.49,u,.115,1.49+lift,.074,1.24);
          else block(u,top-1.49,face+.083,.074,1.49+lift,.115,1.24);
        }
      }
    }
    if(i===centers.length) break;
    const x=centers[i];
    windows(s?s*(face-.304):x,y,s?x:face-.304,w+.025,h,step,key+i,turn);
    edge=x+w*.5;
  }
}

// Long elevations return around the corner in groups of three slender
// windows and broader vertical piers. Leave a blind bay at each end.
function sides(skin,edge,back,front,y,top,key,cap=false) {
  const n=Math.max(1,Math.round((front-back)/6.84));
  const stride=(front-back)/n;
  const centers=[];
  for(let i=0;i<n;i++) {
    const z=back+(i+.5)*stride;
    centers.push(z-stride*.284,z,z+stride*.284);
  }
  for(const s of [-1,1])arcade(skin,back,front,centers,y,top,edge,
    {w:1.21,key:key+(s===1?0:121),turn:s*Math.PI/2,cap});
}

function skyline(g,skin,b){
  const {block}=skin;
  const central=[-7.31,-5.29,-1.62,1.62,5.29,7.31];
  // Half-width, front plane, depth of the eastern notch and back wall.
  // The middle piers stay on the same axes across the setbacks.
  const tiers=[
    [0,28,15.72,-26.90,6.28,-128.5],
    [28,38,15.05,-30.04,6.28,-128.5],
    [38,50,14.53,-30.04,6.28,-125.5],
    [50,58,12.94,-33.18,6.28,-122.5],
    [58,60,10.02,-33.18,0,-118.5],
    [60,62,9.74,-36.32,0,-114.5],
  ];
  for(const [from,to,outer,face,notch,back] of tiers) {
    const y=level(from), top=level(to), h=top-y;
    const inner=Math.min(outer,10.02), rim=face-notch;
    const mainCap=to===28||to===50||to>=60;
    block(0,y,(rim+back-.44)/2,outer*2-.88,h,rim-back-.44,.62);
    if(notch) {
      block(0,y,(rim+face-.44)/2,2*inner-.88,h,notch-.44,.64);
      const count=outer>13 ? 2 : 1;
      for(const s of [-1,1]) {
        // Short window strips on the returns between the projecting spine and wings.
        const offset=[rim+1.5,rim+3.44,rim+5.18];
        arcade(skin,rim,face-.45,offset,y,top,inner,{turn:s*Math.PI/2,key:s*165,w:1.12,cap:mainCap});
        const lo=s>0?inner-.44:-outer,hi=s>0?outer:-inner+.44;
        const centers=Array.from({length:count},(_,i)=>s*(inner+(i+.5)*(outer-inner)/count)).sort((a,b)=>a-b);
        arcade(skin,lo,hi,centers,y,top,rim,{cap:true,key:s*19});
      }
    }
    arcade(skin,-inner,inner,central,y,top,face,{cap:mainCap,key:10});
    sides(skin,outer,back,rim-.48,y,top,35,true);
    // Shallow coping, drainage channel and terrace edge.
    const deck=(w,z)=>{
      b(0,top-.06,z-.16,w,.12,.49,0x8b785e);
      b(0,top+.022,z-.18,w+.02,.052,.43,0xd2bb92);
    };
    if(notch)deck(outer*2,rim);
    deck(inner*2,face);
    for(const s of [-1,1]){
      const length=rim-back;
      b(s*outer,top-.052,back+length/2,.28,.16,length,0x897762);
      b(s*(outer-.06),top+.049,back+length/2,.33,.05,length,0xc3ac8a);
    }
  }
  crown(g,skin,b);
}

// The two eastern upper windows are framed by the stone crest. The roof sign
// reads from the north and south, never from the Christmas tree axis.
function crown(g,skin,b){
  const {block}=skin, y=level(62), front=-37.3, back=-108.3;
  const upper=roof-1.65;
  block(0,y,(front+back-.46)/2,6.25,upper-y,front-back-.46,.76);
  arcade(skin,-3.58,3.58,[-1.55,1.55],y,upper,front,{key:74,step:(upper-y)/2,cap:true});
  sides(skin,3.55,back,front-.48,y,upper,79,true);
  for(let i=0;i<4;i++){
    const lift=1.03+.20*i;
    block(0,y-.3,front+.10+i*.102,1.34-i*.34,upper-y+lift+.3,.154,1.08+i*.043);
  }
  // Recessed glass wind screens on the outdoor deck, with slender uprights.
  const screen=new THREE.MeshBasicMaterial({color:0x8395b4,transparent:true,opacity:.17,depthWrite:false});
  for(const s of [-1,1]){
    const pane=new THREE.Mesh(new THREE.BoxGeometry(.043,2.27,70),screen);
    pane.position.set(s*8.17,y+1.14,-75);g.add(pane);
    for(let n=0;n<=35;n++)b(s*8.17,y+1.18,-40-n*2,.078,2.36,.059,0xb2b3b9);
    b(s*8.17,y+2.35,-75,.063,.05,70,0xbab9c8);
    for(let i=0;i<25;i++){
      const z=-43-i*2.65;
      b(s*3.667,upper-.32,z,.35,.65,1.42,0x584f48);
      b(s*3.861,upper-.24,z,.055,.43,1.22,0xffe0a4);
    }
  }
  sign(g,b,y);
}

function sign(g,b,top){
  const c=document.createElement('canvas');
  c.width=1536;c.height=432;
  const ctx=c.getContext('2d');
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff9ec';
  ctx.font='200 238px "Helvetica Neue",Arial,sans-serif';ctx.letterSpacing='23px';
  ctx.fillText('COMCAST',780,304,1410);
  const palette=['#ffaf18','#ff4426','#bc52d8','#2499fd','#21d599','#74bf34'];
  for(let i=0;i<6;i++){
    ctx.save();ctx.translate(768,195);ctx.rotate((i-2.5)*.49);
    ctx.beginPath();ctx.moveTo(-4,-10);ctx.lineTo(-34,-129);
    ctx.bezierCurveTo(-44,-194,44,-194,34,-129);ctx.lineTo(4,-10);
    ctx.closePath();ctx.fillStyle=palette[i];ctx.fill();ctx.restore();
  }
  const map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  const mat=new THREE.MeshBasicMaterial({map,color:new THREE.Color(1.62,1.55,1.46),transparent:true,depthWrite:false});
  for(const s of [-1,1]){
    const ad=new THREE.Mesh(new THREE.PlaneGeometry(28.8,8.1),mat);
    ad.position.set(s*10.14,top-2.85,-77.25);
    ad.rotation.y=s*Math.PI/2;
    g.add(ad);
    b(s*9.99,top-2.85,-77.25,.095,8.42,29.12,0x262321);
    for(let i=-6;i<=6;i++)b(s*9.88,top-2.85,-77.25+i*2.22,.095,8.45,.085,0x453932);
  }
}

function podium(skin,b){
  const {block}=skin;
  // The entrance and two-storey storefronts share a single plinth.
  block(0,0,-79.6,59.64,12.4,98.8,.57);
  block(0,12.4,-78.4,19.98,datum-12.4,96.84,.67);
  for(const s of [-1,1]){
    const face=-27.94, width=4.04;
    const centers=Array.from({length:5},(_,k)=>s*(12.06+width*k)).sort((a,b)=>a-b);
    const left=s>0?10.02:-30.24,right=s>0?30.24:-10.02;
    block(s*20.13,0,-29.27,20.22,12.4,1.75,.78);
    arcade(skin,left,right,centers,1.17,12.29,face,{w:2.94,step:5.56,key:s*250});
    block(s*20.13,0,face-.21,20.22,1.17,.67,.86,1);
    b(s*20.13,12.36,face-.13,20.34,.22,.76,0xb59e81);
    b(s*20.13,1.17,face-.11,20.18,.064,.66,0xb09a76);
    for(const x of centers){
      b(x,6.4,face-.09,3.04,.42,.54,0x292427);
      b(x,6.52,face+.18,3.09,.034,.055,0xcbad72);
      b(x,6.24,face+.18,3.09,.028,.067,0x9f7546);
      for(const height of [1.60,5.02,6.93,10.58,11.81])b(x,height,face-.21,2.94,.062,.15,0x382a21);
      for(const k of [-1,1])b(x+k*.50,6.55,face-.195,.062,10.69,.18,0x45372e);
    }
    // Three bays step back five bays from the front, before the upper
    // terraces of the low wings turn the corner onto 49th and 50th Streets.
    for(const [y,top,edge,z] of [[12.4,level(5),29.6,-42.6],[level(5),level(8),26.6,-45.8]]){
      const rear=-125.4;
      block(s*(edge+14.8)*.5,y,(z+rear-.48)*.5,edge-15.68,top-y,z-rear-.48,.75);
      const centers=Array.from({length:3},(_,k)=>s*(15.22+(k+.5)*(edge-15.22)/3)).sort((a,b)=>a-b);
      arcade(skin,s>0?15.22:-edge,s>0?edge:-15.22,centers,y,top,z,{key:270*s,cap:true});
      sidesSingle(skin,edge,rear,z-.48,y,top,s);
    }
    sidesSingle(skin,30.23,-128.8,face-.48,1.17,12.29,s,5.56);
    block(s*29.97,0,-78.6,.66,1.17,100.2,1,1);
  }
}

function sidesSingle(skin,edge,back,front,y,top,s,step=pitch){
  const n=Math.round((front-back)/(step>5?4:2.65));
  const centers=Array.from({length:n},(_,i)=>back+(i+.5)*(front-back)/n);
  arcade(skin,back,front,centers,y,top,edge,{key:s*310,step,w:step>5?2.86:1.23,turn:s*Math.PI/2});
}

export function buildTower(g) {
  const b=masonry(g),skin=towerSkin(g);
  skyline(g,skin,b);
  podium(skin,b);
  entrance(g,b);
  skin.finish();
  b.finish();
}
