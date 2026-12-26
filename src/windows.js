import * as THREE from 'three';
import { composition, picture } from './shopfronts.js';
import { common, GLSL, rng } from './util.js';

// Small stage sets printed on separate transparent planes. Dimensions are design
// units; the high street windows are taller than those in the gardens.
function sceneArt(x, seed, back, tall) {
  const rand = rng(seed * 43), w = tall ? 300 : 640, h = 460;
  const brass = '#efbd69', cream = '#fff2ca', red = '#b91432', ink = '#201c2a';
  const grad = (l, r, ...colors) => {
    const g = x.createLinearGradient(l, 0, r, 0);
    colors.forEach((color, i) => g.addColorStop(i/(colors.length-1), color));
    return g;
  };
  const rect = (a, b, u, v, c) => { x.fillStyle = c; x.fillRect(a, b, u, v); };
  const oval = (a, b, u, v, c) => {
    x.beginPath(); x.ellipse(a, b, u, v, 0, 0, Math.PI*2);
    x.fillStyle = c; x.fill();
  };
  const shape = (color, ...points) => {
    x.beginPath();
    points.forEach(([u,v]) => x.lineTo(u,v));
    x.closePath(); x.fillStyle = color; x.fill();
  };
  const star = (a, b, radius, c) => {
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const t = i*Math.PI/4, r = radius * (i%2 ? .23 : 1);
      pts.push([a+Math.cos(t)*r, b+Math.sin(t)*r]);
    }
    shape(c,...pts);
  };
  const at = (u,v,s,draw) => { x.save(); x.translate(u,v); x.scale(s,s); draw(); x.restore(); };
  function clock() {
    oval(0, 0, 72, 72, grad(-72,72,'#755124',cream,brass,'#906628'));
    oval(0,0,66,66,ink); oval(0,0,61,61,cream);
    for (let j = 0; j < 60; j++) {
      rect(-1,-60,2,j%5 ? 4 : 10, ink); x.rotate(Math.PI/30);
    }
    x.rotate(-.8); rect(-3,-35,6,35,ink);
    x.rotate(.64); rect(-1.7,-47,3.4,47,ink); oval(0,0,5,5,red);
  }
  function soldier() {
    const coat = grad(-34,34,'#810822','#e93331','#a21421','#590f22');
    const trim = grad(-34,34,'#895129',cream,brass,'#99582a');
    for (const s of [-1,1]) {
      rect(s*15-11,-85,22,82,cream); rect(s*15-12,-55,24,52,ink);
      rect(s*15-12,-56,24,5,trim); oval(s*18,-6,18,7,ink);
      rect(s*40-8,-163,16,70,coat); oval(s*40,-89,8.5,10,cream);
      rect(s*40-9,-107,18,9,trim); oval(s*40,-159,14,6,trim);
      for(let i=-2;i<=2;i++) rect(s*40+i*4-1,-159,2,11,brass);
    }
    rect(-32,-169,64,88,coat); rect(-32,-92,64,11,ink);
    rect(-7,-94,14,15,trim); rect(-4,-91,8,9,ink);
    for(let j=0;j<4;j++) {
      rect(-19,-151+j*15,38,2,brass);
      for (const s of [-1,1]) oval(s*19,-150+j*15,3,3,cream);
    }
    oval(0,-195,30,31,grad(-30,30,'#995035','#ffddae','#dc8d66'));
    for(const s of [-1,1]){
      oval(s*11,-199,2.5,4,ink); oval(s*17,-189,5,4,'#e3453f');
      oval(s*7,-186,9,3,ink);
    }
    rect(-31,-264,62,56,grad(-31,31,'#161422','#483645','#151423'));
    rect(-31,-220,62,6,trim); rect(-31,-262,62,4,trim);
    oval(0,-238,11,11,trim); star(0,-238,9,cream);
    oval(0,-271,6,11,red);
  }
  function cab() {
    const ochre = '#ffa912';
    shape(ochre,[-86,-41],[-52,-80],[44,-80],[72,-44]);
    shape(ink,[-71,-46],[-48,-74],[-12,-74],[-12,-46]);
    shape(ink,[-5,-46],[-5,-74],[41,-74],[62,-46]);
    rect(-119,-45,238,34,ochre); rect(-119,-21,238,7,'#e28914');
    rect(-17,-92,35,12,cream); rect(-119,-39,12,9,red); rect(105,-41,17,9,cream);
    for(let j=0;j<29;j++) rect(-102+j*7,-40+3*(j%2),6,3,ink);
    for(const s of [-1,1]) {
      oval(s*75,-16,19,19,ink); oval(s*75,-16,10,10,cream); oval(s*75,-16,7,7,'#a68d71');
    }
    x.fillStyle=ink; x.font='bold 14px Georgia'; x.textAlign='center'; x.fillText('NYC',0,-22);
  }
  function tree() {
    rect(-9,-40,18,40,'#56392a');
    for(let i=0;i<6;i++) {
      const r=106-14*i, y=-22-i*39;
      shape(grad(-r,r,'#0a372d','#167059','#0b3334'),[-r,y],[0,y-95],[r,y]);
      for(let j=0;j<r/4;j++) {
        const a=rand()*2-1;
        oval(a*r*.82,y-6-a*a*9-rand()*9,3,3,j%4?cream:'#ec4253');
      }
    }
    star(0,-306,27,cream);
  }
  function parcel(u, v, size, color) {
    rect(u-size/2,v-size,size,size,color);
    rect(u-size/2,v-size*0.65,size,size*.12,brass);
    rect(u-size*.07,v-size,size*.14,size,cream);
    rect(u-size/2,v-size,size,size,grad(u-size/2,u+size/2,'#0001','#fff2','#0005'));
    for(const s of [-1,1]) oval(u+s*size*.13,v-size*1.04,size*.13,size*.06,brass);
  }

  if (back) {
    const g=x.createLinearGradient(0,0,0,h);
    g.addColorStop(0, '#0a132e'); g.addColorStop(.62,seed%2?'#9a395f':'#496793'); g.addColorStop(1,'#edb06a');
    rect(0,0,w,h,g);
    for(let i=0;i<65;i++) oval(rand()*w,rand()*270,1,1,cream);
    oval(seed%2?72:225,97,34,34,cream);
    for(let k=0;k<2;k++) for(let u=-7;u<w;){
      const width=19+rand()*32,y=127+rand()*121+k*67;
      const c=k?'#121932':'#34345a';
      rect(u,y,width,h-y,c);
      if(rand()<.45){rect(u+width*.2,y-12,width*.6,14,c);rect(u+width*.5,y-37,2,26,c);}
      for(let b=y+7;b<h;b+=12) for(let a=u+4;a<u+width-4;a+=8) {
        if(rand()<.55) rect(a,b,4,6,rand()<.35?'#fdac6d':'#fff5c4');
      }
      u+=width+2;
    }
    rect(0,404,w,56,'#f4d9c1');
    return;
  }
  if (tall) {
    // Six tableaux, seen left to right from the gardens.
    switch(130-seed) {
      case 0: at(150,348,1,cab);break;
      case 1: at(150,243,1.38,clock);break;
      case 2: at(150,427,1.24,tree);break;
      case 3: at(150,420,1.23,soldier);break;
      case 4: for(let i=0;i<4;i++) parcel(150,425-i*78,118-i*13,[red,cream,'#25836a',red][i]);break;
      case 5: at(154,343,1.02,cab);parcel(95,260,53,red);parcel(152,260,45,cream);break;
    }
    if(seed!==125 && seed!==130) for(let i=0;i<5;i++) parcel(52+i*51,429,32+rand()*21,i%2?red:'#157967');
  } else {
    at(150,426,1.18,soldier); at(490,426,1.18,soldier);
    if(seed % 2) at(320,414,.98,tree); else at(320,222,1.14,clock);
    for(let i=0;i<5;i++) parcel(213+52*i,430,32+rand()*35,[red,cream,'#107366'][i%3]);
  }
  for (let u=34;u<w;u+=40+rand()*29) {
    const y=42+rand()*72;
    rect(u,0,1,y,brass); star(u,y,9+rand()*11,cream);
  }
}

const cache = new Map();
function texture(seed, layer, make) {
  const central = seed>=125 && seed<=130;
  // Reuse scenes across the block instead of retaining two large canvases per bay.
  const toy = seed===89 || seed===92 || seed===65 || seed===-17;
  const key = (central ? seed : toy ? 'toy'+seed%2 : Math.abs(seed)%10) + ':' + layer;
  if(cache.has(key)) return cache.get(key);
  let t;
  if(central || (toy && layer==='front')) {
    const canvas = document.createElement('canvas');
    canvas.width=central?300:640;canvas.height=460;
    sceneArt(canvas.getContext('2d'),seed,layer==='back',central);
    t=new THREE.CanvasTexture(canvas); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8;
  } else {
    t=make(Math.abs(seed)%10+30,layer);
    if(layer==='front') {
      // Slender gilt cords and ornaments in the space above the merchandise.
      const c=t.image.getContext('2d'), r=rng(seed);
      for(let j=0;j<8;j++){
        const x=51+j*77, y=84+r()*63, radius=8+r()*10;
        c.fillStyle='#eed198'; c.fillRect(x,0,1,y); c.fillRect(x-4,y-radius-4,8,7);
        const metal=c.createRadialGradient(x-radius*.34,y-radius*.34,1,x,y,radius);
        metal.addColorStop(0,'#fff9ce');
        metal.addColorStop(.32,j%2?'#e9b454':'#ea433f');
        metal.addColorStop(1,j%2?'#7f4a20':'#660e28');
        c.fillStyle=metal;c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill();
      }
    }
  }
  cache.set(key,t);return t;
}

const room = {
  vertexShader: `varying vec2 vUv; varying vec3 vE; varying float vD;
    void main(){
      vUv=uv; vE=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position;
      vec4 m=modelViewMatrix*vec4(position,1.); vD=-m.z;
      gl_Position=projectionMatrix*m;
    }`,
  fragmentShader: GLSL+`
    uniform sampler2D tBack,tFront;
    uniform vec2 uSize;
    uniform vec4 uCrop;
    uniform float uGain;
    uniform float uDim,uTime,uStory,uSeed,uCab;
    varying vec2 vUv; varying vec3 vE; varying float vD;
    float line(float d,float radius){
      float a=max(fwidth(d)*.7,.0001);
      return 1.-smoothstep(radius-a,radius+a,abs(d));
    }
    // Each lamp is recessed into the ceiling. The glass is the front of
    // the box. The display sits behind it and reflects in the polished floor.
    vec3 exhibit(vec2 uv) {
      vec2 st = vec2(uv.x,1.-uv.y)*uCrop.zw+uCrop.xy;
      vec3 c = texture2D(tBack,vec2(st.x,1.-st.y)).rgb;
      vec3 linear = mix(c,vec3(dot(c,vec3(.21,.72,.07))),.09);
      return linear*(.65+.46*linear)*vec3(1.06,.99,.95)*uGain;
    }
    vec3 showcase(vec3 q,vec2 p,vec3 r, float d, float back, float side) {
      vec2 uv=q.xy/uSize+.5;
      vec3 gold=vec3(1.,.65,.3);
      float h=uSize.y;
      vec3 c;
      if(back>.5){
        c=exhibit(uv);
        vec2 rim = min(uv,1.-uv)*uSize;
        c*=.68+.32*smoothstep(0.,.2,min(rim.x,rim.y));
        float light=.5+.5*cos((uv.x*4.+.5)*6.283);
        c+=gold*.095*light*exp(-rim.y*5.);
      }else if(side>.5){
        // Dark lacquer with a repeated gold fillet and reflected spill.
        vec2 edge=vec2(uv.x>.5 ? 1.-.15*(1.-d) : .15*(1.-d),uv.y);
        c=exhibit(edge)*.14+vec3(.047,.019,.011)*(.8+.2*cos(d*49.));
        float trim=min(min(d,1.-d)*.72,min(uv.y,1.-uv.y)*h);
        c+=gold*(.71*line(trim-.05,.005)+.35*line(trim-.076,.003));
      }else if(r.y>0.){
        vec2 bulb=vec2(fract(uv.x*5.)-.5,(d-.49)*.78);
        float dist=length(bulb);
        c=vec3(.051,.036,.028)+gold*(3.*(1.-smoothstep(.049,.085,dist))+.64*exp(-dist*9.));
        c+=gold*.32*line(dist-.092,.007);
      }else{
        c=vec3(.079,.046,.027)+exhibit(vec2(uv.x,(1.-d)*.17))*.36;
        c+=gold*(.5*line(d-.13,.007)+.11*exp(-12.*d));
      }
      vec2 border=min(vUv,1.-vUv)*uSize;
      float edge=min(border.x,border.y);
      c*=.46+.54*smoothstep(.04,.19,edge);
      c+=gold*(.45*line(edge-.068,.006)+.16*line(edge-.09,.003));
      float spots=length(vec2(fract(vUv.x*5.)-.5,(border.y-.112)*1.42));
      c+=step(.5,vUv.y)*gold*(1.21*exp(-spots*27.)+.064*exp(-spots*6.));
      // Moving reflections of the opposite facade and its strings of bulbs.
      vec2 mirror = p + r.xy*(9./-r.z);
      vec2 grid=mirror/vec2(2.5,3.2);
      vec2 win=abs(fract(grid)-.5);
      float lit=step(.54,h21(floor(grid)));
      float mask=(1.-smoothstep(.22,.25,win.x))*(1.-smoothstep(.29,.33,win.y));
      float fresnel=pow(1.-clamp(-r.z,0.,1.),3.);
      vec3 glass=vec3(.043,.055,.089)+gold*lit*mask*.33;
      float x=mirror.x*.9;
      vec2 glint=vec2(fract(x*3.)-.5,(mirror.y-1.6-.53*cos(x))*.76);
      float blink=.69+.25*cos(uTime*1.45+floor(x*3.)*1.26);
      glass+=gold*2.4*blink*(1.-smoothstep(.019,.145,length(glint)));
      return mix(c,glass,.049+.55*fresnel);
    }
    void main(){
      vec3 r=-normalize(vE); r.z=min(r.z,-.035);
      vec2 p=(vUv-.5)*uSize, h=uSize*.5;
      float depth=uCrop.z>0. ? mix(.69,.51,uStory) : mix(1.68,.82,uStory);
      float tz=depth/-r.z;
      vec2 sides=max(h-p*sign(r.xy),0.)/max(abs(r.xy),vec2(.0001));
      float t=min(tz,min(sides.x,sides.y));
      vec3 q=vec3(p,0.)+r*t;
      float dp=-q.z/depth;
      if(uCrop.z>0.){
        vec3 photo=showcase(q,p,r,dp,t==tz ? 1. : 0.,t==sides.x ? 1. : 0.);
        gl_FragColor=vec4(haze(photo*uDim,vD),1.);
        return;
      }
      vec3 warm=vec3(1.,.66,.34),c;
      if(t==tz) c=texture2D(tBack,q.xy/uSize+.5).rgb;
      else if(t==sides.x){
        // Fluted velvet sides and picture-frame mouldings remain visible at a grazing angle.
        float folds=.78+.22*cos(dp*58.);
        vec3 velvet=mix(vec3(.50,.058,.039),vec3(.043,.22,.15),step(.5,uSeed));
        c=velvet*folds*(.4+.6*vUv.y);
        float inset=min(min(dp,1.-dp),.5-abs(q.y/uSize.y));
        c+=warm*(line(inset-.062,.006)*.75+line(inset-.091,.003)*.55);
      } else if(r.y>0.){
        vec2 d=fract(vec2(q.x,-q.z)*vec2(1.1,1.34))-.5;
        c=warm*(.15+2.5*(1.-smoothstep(.05,.13,length(d))));
      } else {
        c=warm*vec3(.53,.4,.28)*(.75+.25*cos(q.x*15.))*(1.-dp*.4);
      }
      vec2 f=p+r.xy*(mix(.39,.24,uStory)/-r.z);
      vec2 uv=f/uSize+.5;
      float motion=uTime*.9+uSeed*7.;
      uv.x+=.058*uCab*sin(motion)*(1.-smoothstep(.59,.70,uv.y));
      vec4 k=texture2D(tFront,uv);
      k.a*=step(max(abs(uv.x-.5),abs(uv.y-.5)),.5);
      float down=.58+.55*pow(.5+.5*cos(f.x*5.2),2.);
      c=mix(c*(.74+.28*down),k.rgb*(.89+down*.37),k.a);
      if(uStory>.5){
        vec2 flakes=vec2(vUv.x*13.,vUv.y*18.+uTime*.73);
        vec2 cell=floor(flakes);
        vec2 dist=fract(flakes)-vec2(.23+.55*h21(cell),.23+.55*h21(cell+23.));
        c+=vec3(1.,.92,.81)*step(.58,h21(cell+9.))*(1.-smoothstep(.04,.13,length(dist)));
      }
      // Recessed spots and a thin band of gilded lettering-height trim.
      float lamp=length(vec2(fract(vUv.x*5.)-.5,(vUv.y-.946)*3.));
      c+=warm*(1.5*exp(-lamp*27.)+.2*exp(-lamp*6.));
      vec2 border=min(vUv,1.-vUv)*uSize;
      float edge=min(border.x,border.y);
      float bar=max(line(edge,.061),line((vUv.y-.856)*uSize.y,.022)*(1.-uStory));
      c=mix(c,vec3(.022,.011,.008),bar);
      c+=warm*(line(edge-.053,.007)*.32+line(edge-.094,.005)*.24);
      float fresnel=pow(1.-clamp(-r.z,0.,1.),3.);
      vec2 reflected=r.xy/(.25-r.z)+p*.11;
      vec2 lights=reflected*vec2(12.,17.);
      float lit=step(.68,h21(floor(lights)+uSeed));
      vec2 shade=smoothstep(vec2(.22),vec2(.31),abs(fract(lights)-.5));
      c=mix(c,vec3(.054,.059,.105)+warm*lit*(1.-shade.x)*(1.-shade.y)*.4,.075+.45*fresnel);
      gl_FragColor=vec4(haze(c*uDim,vD),1.);
    }`
};

export function displayWindow(w,h,seed,dim,make) {
  const central=seed>=125 && seed<=130;
  const time=matchMedia('(prefers-reduced-motion: reduce)').matches ? {value:0} : common.uTime;
  const [key,x,y,width,height,gain]=composition(seed);
  // Two shared illustrated scenes keep the cases lit while images download.
  const pending = seed >= 120 ? 128 : -17;
  const uniforms={
    tBack:{value:texture(pending,'back',make)}, tFront:{value:texture(pending,'front',make)},
    uCrop:{value:new THREE.Vector4()}, uGain:{value:gain},
    uSize:{value:new THREE.Vector2(w,h)}, uTime:time, uStory:{value:central?1:0},
    uCab:{value:seed===125 || seed===130?1:0},
    uSeed:{value:rng(seed)()}, uDim:{value:dim*(central?1.22:.96)}
  };
  // If a particular image is missing, only that set goes back to the
  // illustrated, two-layer display. Other panes keep their own photographs.
  picture(key).then(map=>{
    uniforms.tBack.value=map;
    uniforms.tFront.value=null;
    uniforms.uCrop.value.set(x,y,width,height);
  },()=>{
    uniforms.tBack.value=texture(seed,'back',make);
    uniforms.tFront.value=texture(seed,'front',make);
    uniforms.uCrop.value.set(0,0,0,0);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.ShaderMaterial({...room,uniforms}));
}
