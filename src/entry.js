import * as THREE from 'three';
import { GLSL, clamp, lerp } from './util.js';

// GE Building at Rockefeller Center by Tony Hisgett, CC BY 2.0. See credits.html.
// This is a texture atlas for individual pieces, not a billboard: the piers,
// ceiling returns, glass blocks, transoms and revolving doors occupy different planes.
// Pixel landmarks below are measured on a 2338 × 1638 preview of the same frame.
const atlas = new THREE.TextureLoader().load(new URL('../assets/entrance-hisgett.jpg',import.meta.url).href);
atlas.colorSpace=THREE.SRGBColorSpace;
atlas.anisotropy=4;
const vertexShader = `
  varying vec2 st,uvSrc;
  varying vec3 N,P;
  attribute vec2 texel;
  void main(){
    st=uv; uvSrc=texel;
    N=normalize(mat3(modelMatrix)*normal);
    P=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`;
const vary = `
  varying vec2 st,uvSrc;
  varying vec3 N,P;
  uniform sampler2D atlas;
`;
// A continuous stone surface behind the inserted glass, with an uplight at
// each pier and fine recessed joints. World coordinates keep adjacent cuts aligned.
function stoneFinish(){
  return new THREE.ShaderMaterial({
    vertexShader:`varying vec3 P,N;
      void main(){P=(modelMatrix*vec4(position,1.)).xyz;N=mat3(modelMatrix)*normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader:GLSL+`
      varying vec3 P,N;
      void main(){
        vec3 n=normalize(N);
        float x=abs(n.x)>.5?P.z:P.x;
        vec2 p=vec2(x,P.y);
        float base=1.-step(2.56,P.y);
        vec2 slab=p*vec2(.69,1./.89);
        slab.x+=mod(floor(slab.y),2.)*.41;
        vec2 d=abs(fract(slab+.5)-.5);
        vec2 w=max(vec2(.001),fwidth(slab));
        vec2 joint=1.-smoothstep(vec2(.002),.003+w,d);
        float stone=.75+.14*fbm(p*vec2(2.,18.))+.12*h21(floor(slab))+.1*vn(p*94.);
        stone*=1.-.41*max(joint.y,joint.x)*(1.-base);
        float X=abs(P.x);
        float lx=min(abs(X-3.27),abs(X-9.09));
        float fan=exp(-pow(lx/(.52+.10*P.y),2.))*exp(-abs(P.y-2.6)*.097);
        vec3 key=vec3(.21,.155,.102)*(.36+1.44*fan);
        vec3 edgeLight=vec3(.21,.109,.033)*exp(-abs(P.y-5.)*.46);
        vec3 col=stone*(vec3(.060,.055,.082)+key);
        col*=mix(1.,.39+.26*vn(p*125.),base);
        col=mix(.31*col+edgeLight*.5,col,max(n.z,0.));
        col*=.53+.47*smoothstep(-29.25,-27.09,P.z);
        col*=.56+.44*smoothstep(0.,.36,P.y);
        gl_FragColor=vec4(col*(1.-.5*uNight)+stone*.1*burstLight(P,n),1.);
      }`
  });
}

const stoneCarving = new THREE.ShaderMaterial({
  uniforms:{atlas:{value:atlas}},vertexShader,
  fragmentShader:GLSL+vary+`
    void main(){
      vec3 n=normalize(N), v=normalize(cameraPosition-P);
      vec3 raw=texture2D(atlas,uvSrc).rgb;
      float gold=smoothstep(.026,.24,raw.r-raw.b);
      float light=.43+.89*max(0.,dot(n,normalize(vec3(-.41,-.65,.65))));
      float shade=smoothstep(.0,.105,min(st.x,1.-st.x));
      float centre=1.-step(2.2,abs(P.x));
      vec3 lamp=vec3(1.14,.926,.705)*mix(.71,1.86,centre);
      vec3 color=raw*light*lamp*(.6+.4*shade);
      vec3 r=reflect(-v,n);
      color+=.72*raw*gold*pow(max(0.,dot(r,normalize(vec3(-.54,-.11,1.)))),15.);
      color+=vec3(.017,.012,.014);
      gl_FragColor=vec4(color*(1.-.5*uNight),1.);
    }`
});
const glass = new THREE.ShaderMaterial({
  uniforms:{atlas:{value:atlas}},vertexShader,
  fragmentShader:GLSL+vary+`
    void main(){
      vec2 tiles=st*vec2(abs(P.x)>2.2 ? 6. : 12.,10.);
      vec2 f=fract(tiles)-.5, id=floor(tiles);
      vec2 d=.5-abs(f), aa=max(fwidth(tiles),vec2(.0001));
      vec2 line=1.-smoothstep(vec2(.001),.017+aa,d);
      vec3 eye=normalize(cameraPosition-P);
      float wave=sin(tiles.y*2.7+tiles.x*.6+eye.x*5.);
      vec2 refractUV=uvSrc+vec2(eye.x*f.x,.7*eye.y*f.y)*.007;
      vec3 raw=texture2D(atlas,refractUV).rgb;
      float light=(.65+.65*pow(max(0.,sin(st.y*3.14)),.7))*(.88+.26*h21(id));
      vec3 glow=vec3(.144,.061,.019)*light*(.42+.55*abs(wave));
      vec3 c=(raw*vec3(1.1,1.0,.86)+glow)*light;
      float facet=abs(f.x)+.15*f.y+eye.x*.3;
      c+=vec3(.38,.38,.46)*pow(max(0.,cos(facet*13.+2.2*wave)),26.)*.084;
      float join=max(line.x,line.y);
      c*=1.-.62*join;
      c+=vec3(.36,.24,.10)*join*step(.0,f.y);
      c*=.34+.66*smoothstep(0.,.14,min(min(st.x,1.-st.x),1.-st.y));
      gl_FragColor=vec4(c,1.);
    }`
});

// Raised forearms, shoulders, faces, and a projecting compass. Shape in local
// panel coordinates to avoid treating a dark paint pigment as a deep cavity.
function contours(side,x,y){
  function dome(cx,cy,rx,ry){
    return Math.sqrt(Math.max(0,1-((x-cx)/rx)**2-((y-cy)/ry)**2));
  }
  function bar(x1,y1,x2,y2,r){
    const dx=x2-x1,dy=y2-y1;
    const t=clamp(((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy),0,1);
    return dome(x1+t*dx,y1+t*dy,r,r*.82);
  }
  if(side===-1)return .18*dome(.49,.52,.39,.34)+.14*dome(.29,.66,.096,.265)+
    .10*bar(.34,.42,.58,.74,.116)+.08*dome(.88,.72,.2,.25);
  if(side===1)return .16*dome(.42,.58,.46,.34)+.13*dome(.64,.29,.09,.24)+
    .10*bar(.5,.48,.39,.04,.085)+.09*bar(.69,.39,.97,.01,.09);
  const body=.15*dome(.5,.376,.32,.20);
  const head=.26*dome(.482,.116,.085,.164);
  const arms=.20*bar(.49,.38,.20,.28,.082)+.15*bar(.31,.28,.5,.63,.078);
  const compass=.14*Math.max(bar(.49,.68,.01,.994,.015),bar(.51,.68,.99,.994,.015));
  return body+head+arms+compass+.14*dome(.5,.658,.069,.08);
}

function surface(g,x,y,z,w,h,rows,side,glazed=false){
  const geom=new THREE.PlaneGeometry(w,h,glazed?24:side?72:116,glazed?20:side?38:120);
  const {position,uv}=geom.attributes;
  const texels=new Float32Array(position.count*2);
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i), v=1-uv.getY(i);
    let j=1;
    while(j+1<rows.length && v>rows[j][0])j++;
    const a=rows[j-1],b=rows[j], t=(v-a[0])/(b[0]-a[0]);
    const value=k=>lerp(a[k],b[k],t);
    texels[i*2]=lerp(value(1),value(3),u)/2338;
    texels[i*2+1]=1-lerp(value(2),value(4),u)/1638;
    if(!glazed) {
      const rim=clamp(40*Math.min(u,1-u,v,1-v),0,1);
      const slope=side===0 ? 1.33*Math.max(0,1-v/.63) : 0;
      position.setZ(i,slope+contours(side,u,v)*rim);
    }
  }
  geom.setAttribute('texel',new THREE.BufferAttribute(texels,2));
  geom.computeVertexNormals();
  const mesh=new THREE.Mesh(geom,glazed?glass:stoneCarving);
  mesh.position.set(x,y+h/2,z);
  g.add(mesh);
}

function plates(g) {
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=114;
  const ctx=canvas.getContext('2d');
  ctx.font='52px "Gill Sans","Trebuchet MS",sans-serif';
  ctx.letterSpacing='6px';ctx.textAlign='center';
  for(const [offset,col] of [[3,'#231710'],[0,'#f9d98d']]){
    ctx.fillStyle=col;ctx.fillText('COMCAST BUILDING',384,74+offset,725);
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  const name=new THREE.Mesh(new THREE.PlaneGeometry(2.06,.36),
    new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
  for(const s of [-1,1]){
    const label=name.clone();label.position.set(s*3.245,2.28,-26.887);g.add(label);
  }
}

// The two cylindrical door drums sit in shadow, in front of a lit lobby.
// Vary reflected strips across the curved glass as the viewer walks past.
function drums(g,b,centres){
  const profile=new THREE.CylinderGeometry(.838,.838,2.41,42,1,true,-Math.PI/2,Math.PI);
  const mat=new THREE.ShaderMaterial({
    vertexShader:`varying vec3 n,p;varying vec2 st;void main(){
      n=normal;st=uv;p=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:GLSL+`
      varying vec3 n,p;varying vec2 st;
      void main(){
        vec3 eye=normalize(cameraPosition-p);
        vec3 r=reflect(-eye,normalize(n));
        float u=st.x+.11*eye.x,y=st.y;
        float slit=1.-smoothstep(.115,.15,abs(fract(u*3.8+.07)-.5));
        float light=exp(-abs(y-.91)*9.)+.14+exp(-abs(y-.07)*13.)*.3;
        vec3 c=vec3(.232,.118,.036)*light*(1.-.83*slit);
        c*=.3+.7*smoothstep(.29,.36,y);
        c+=vec3(.011,.014,.03)*(.55+.28*cos(r.x*18.));
        vec2 q=vec2(atan(r.x,r.z)*19.,r.y*24.);
        float spark=1.-smoothstep(.025,.22,length(fract(q)-.5));
        c+=vec3(.47,.33,.11)*spark*step(.80,h21(floor(q)));
        c+=vec3(1.,.67,.36)*pow(abs(r.x),87.)*.23;
        c=mix(c,vec3(.22,.20,.166),step(abs(y-.493),.014));
        c=mix(c,vec3(.24,.163,.091),step(y,.08));
        gl_FragColor=vec4(c,1.);
      }`
  });
  for(const cx of centres){
    b(cx,1.37,-29.57,4.29,2.76,.21,0x191615);
    b(cx,1.31,-28.66,.20,2.66,1.55,0x1b1716);
    b(cx,2.64,-28.52,4.25,.24,1.79,0x362b23);
    b(cx,2.735,-27.58,4.25,.035,.09,0xb48852);
    b(cx,.047,-28.18,4.22,.095,2.59,0x53473c);
    b(cx,.095,-26.93,4.15,.021,.06,0xa79072);
    for(let j=0;j<42;j++){
      b(cx-1.95+j*.095,2.632,-27.611,.045,.161,.08,0x171616);
    }
    for(const s of [-1,1]){
      const x=cx+s*.982;
      const door=new THREE.Mesh(profile,mat);
      door.position.set(x,1.319,-28.892);g.add(door);
      b(x,2.516,-27.87,.40,.039,.05,0xffdb94);
      for(const k of [-1,1]){
        b(x+k*.874,1.325,-28.51,.104,2.43,.8,0x342a24);
        b(x+k*.851,1.325,-28.098,.023,2.43,.026,0xbf9864);
      }
      b(x,1.32,-28,.049,2.42,.094,0x7f5b32);
      b(x-.018,1.33,-27.943,.01,2.41,.012,0xffdda1);
      for(const y of [.35,1.31,2.41]) b(x,y,-27.936,.105,.034,.082,0xb48954);
    }
  }
}

// Two slightly recessed sash windows continue above each side carving, and
// two begin a floor higher, over the head of Wisdom.
function sashes(pier,b) {
  function panes(x,y,w,h,z){
    b(x,y+h/2,z-.22,w,h,.17,0x151520);
    const panes=[0x302d36,0x191822,0x222130,0x342e37];
    for(const half of [-1,1]) {
      for(const top of [0,1]) {
        const tint=panes[(top*2+(half>0?1:0)+(x<0?1:0))%4];
        b(x+half*.245*w,y+(top+.5)*h/2,z-.10,w*.468,h*.47,.084,tint);
      }
    }
    for(const t of [0,.5,1]){
      b(x,y+t*h,z,w,.049,.1,0x30292a);
      b(x+(t-.5)*w,y+h/2,z,.046,h,.078,0x292428);
    }
    b(x,y-.031,z,w+.09,.091,.27,0x514640);
    b(x,y+.01,z+.132,w+.07,.016,.018,0xa38b72);
  }
  pier(0,13.08,-26.9,2.01,3.08,3);
  for(const s of [-1,1]){
    pier(s*3.295,13.08,-26.9,2.12,3.08,3);
    panes(s*1.62,13.08,1.23,3.08,-27.1);
    for(const dx of [-1,1]){
      const x=s*6.3+dx*1.01;
      panes(x,9.38,1.29,2.27,-27.42);
      panes(x,13.08,1.29,3.08,-27.42);
      b(x,12.36,-27.63,1.31,1.40,.36,0x282428);
      for(let k=-3;k<=3;k++)b(x+k*.168,12.36,-27.424,.077,1.4,.064,0x36302f);
      pier(s*6.3+dx*1.836,9.38,-27.26,.362,6.78,2.73);
    }
    pier(s*6.3,9.38,-27.26,.73,6.78,2.73);
  }
}

// Project the gold facets above the lintel, following the outline of the crown.
function headdress(g){
  const points=[[1112,311],[1126,309],[1127,297],[1138,300],[1140,289],[1153,295],
    [1160,283],[1168,291],[1178,287],[1181,298],[1194,294],[1195,307],[1206,308],
    [1192,332],[1176,345],[1131,345]];
  const geom=new THREE.BufferGeometry(),p=[],uv=[],texel=[];
  for(const [x,y] of [[1159,316],...points]){
    const top=(345-y)/62;
    p.push((x-1160)*.0078,top*.492,(x===1159?.119:.04)+top*.046);
    uv.push((x-1112)/94,top);
    texel.push(x/2338,1-y/1638);
  }
  const idx=[];
  for(let i=1;i<=points.length;i++)idx.push(0,1+i%points.length,i);
  geom.setIndex(idx);
  geom.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geom.setAttribute('texel',new THREE.Float32BufferAttribute(texel,2));
  geom.computeVertexNormals();
  const mesh=new THREE.Mesh(geom,stoneCarving);mesh.position.set(-.02,11.8,-26.855);g.add(mesh);
}

export function entrance(g,b){
  const material=stoneFinish();
  const pier=(x,y,z,w,h,d)=>{
    const stone=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    stone.position.set(x,y+h/2,z-d/2);
    g.add(stone);
  };
  const w=4.27, span=6.30;
  drums(g,b,[-span,0,span]);plates(g);
  pier(0,11.95,-26.9,8.7,1.13,2.98);
  for(const side of [-1,1]){
    pier(side*3.245,0,-26.90,2.22,11.95,2.98);
    pier(side*9.11,0,-27.21,1.84,16.16,2.64);
    pier(side*span,7.0,-27.26,3.9,1.58,2.63);
    pier(side*span,8.58,-27.26,3.9,.8,2.63);
    const x=side*span;
    b(x,6.94,-28.37,3.93,.11,2.19,0x574333);
    b(x,4.8,-28.68,4.06,4.25,.59,0x201611);
    surface(g,x,7.016,-27.229,3.884,1.57,side<0
      ? [[0,104,717,573,712],[1,136,898,568,897]]
      : [[0,1757,701,2245,698],[1,1762,886,2217,882]],side);
    surface(g,x,2.747,-28.37,3.88,4.19,side<0
      ? [[0,254,979,569,978],[1,246,1478,565,1481]]
      : [[0,1764,969,2106,967],[1,1768,1476,2122,1473]],side,true);
  }
  b(0,7.31,-29.016,4.31,9.27,1.22,0x2f1f17);
  surface(g,0,2.747,-28.37,w,4.19,[[0,906,976,1432,971],[1,904,1483,1436,1481]],0,true);
  surface(g,0,6.937,-28.343,w,5.013,[
    [0,878,334,1441,328],[.63,934,736,1412,732],[1,936,969,1412,966]
  ],0);
  headdress(g);
  sashes(pier,b);
  // Matching low posts on the paved forecourt, behind the walkable boundary.
  const shaft=new THREE.CylinderGeometry(.119,.145,1.02,20);
  const metal=new THREE.MeshStandardMaterial({color:0x302926,roughness:.31,metalness:.82,emissive:0x151316});
  for(const s of [-1,1]){
    const post=new THREE.Mesh(shaft,metal);post.position.set(s*3.19,.51,-24.2);g.add(post);
    b(s*3.19,1.022,-24.2,.18,.043,.18,0x9d805d);
  }
}
