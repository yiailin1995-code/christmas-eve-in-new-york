import * as THREE from 'three';
import { GLSL } from './util.js';
import { saksBase } from './saksBase.js';

// Reference for the 14 bays and the three signs:
// https://retailboss.co/saks-fifth-avenue-holiday-windows-striped-light-show-2026/
// The show uses the same clock in the main camera, wet paving and postcards.
// Visitors with synchronised clocks see the same passage when taking a group shot.
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const showTime = { value: 0 };
export function updateSaks() {
  showTime.value = motion.matches ? 0 : (Date.now() % 36000) * .001;
}
const pitch = 64 / 14;
const center = i => (i - 6.5) * pitch;

// Draw the script as custom strokes so the outline stays the same on phones.
// The first loop of the S continues behind the long diagonal and the swash.
function signatures(g) {
  const c = document.createElement('canvas');
  c.width = 1536; c.height = 864;
  const ctx = c.getContext('2d');
  ctx.scale(8,8); ctx.translate(9,4);
  const strokes = [
    ['M79 17 C59 7 36 28 47 40 C60 53 112 25 123 11 C132 -2 113 0 100 18 C76 51 60 94 24 96 C-18 98 14 30 48 34 C81 38 52 70 39 76',2.2],
    ['M119 4 C95 19 76 73 45 89',4.8],
    ['M107 51 C113 30 96 40 85 56 C71 77 89 82 107 51 M112 42 L96 67 C90 78 101 77 112 62',4.8],
    ['M106 72 L140 18',5.6],
    ['M122 50 C143 30 151 45 124 55 C140 51 125 73 135 70 C141 68 152 48 161 38 M161 37 C151 45 168 58 153 68 C142 74 137 63 145 61',3.9],
    ['M74 69 C82 111 134 59 162 74 C180 84 163 94 155 74',2.65]
  ];
  function trace(width,color,blur=0) {
    ctx.lineJoin='round'; ctx.lineCap='round'; ctx.strokeStyle=color;
    ctx.shadowBlur=blur;ctx.shadowColor=color;
    for (const [d,w] of strokes) {ctx.lineWidth=w+width;ctx.stroke(new Path2D(d));}
  }
  trace(2,'#382b31');
  trace(.55,'#fffefe',6);
  trace(-.96,'#655456');
  trace(-2.05,'#fff8f4');
  const tex = new THREE.CanvasTexture(c); tex.anisotropy=8;
  const mat = new THREE.ShaderMaterial({
    uniforms:{ letters:{value:tex},time:showTime }, transparent:true,depthWrite:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:GLSL+`
      varying vec2 st;uniform sampler2D letters;uniform float time;
      void main(){
        vec4 mark=texture2D(letters,st);
        float warm=smoothstep(6.,11.,time)*(1.-smoothstep(21.,27.,time));
        float twinkle=h21(floor(st*vec2(132.,72.))+floor(time*3.));
        vec3 light=mix(vec3(.88,.95,1.),vec3(1.,.64,.31),warm);
        gl_FragColor=vec4(light*pow(mark.r,2.2)*(.97+.14*twinkle),mark.a);
      }`
  });
  for (const [x,y,w,z] of [[0,19.95,16.65,130.52],[-16,7.04,6.5,130.50],[16,7.04,6.5,130.50]]) {
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(w,w*.5625),mat);
    logo.rotation.y=Math.PI;
    logo.position.set(x,y,z);logo.renderOrder=5;g.add(logo);
  }
}

// Recessed six-light windows, pilasters and a projecting belt course.
// All the opaque stone, glass and metal share one instanced batch.
function architecture(g) {
  const blocks=[];
  const ashlar=0x715e55, rim=0x9a8272, dark=0x30282c, brass=0x816147;
  const add=(x,y,z,w,h,d,c)=>blocks.push([x,y,z,w,h,d,c]);
  for(const [h,y,w,z] of [
    [.17,8.53,64.2,131.57],[.25,17.63,64,131.46],[.58,18.02,64.4,131.62],
    [.12,18.38,64.6,131.36],[.21,18.57,64.8,131.39],[.12,18.8,64.32,131.6],
    [.21,39.63,64.35,131.49],[.16,39.87,64,131.64]
  ])add(0,y,z,w,h,.5,rim);
  // A dark, set-back parapet behind the light curtain.
  for(const [y,z,w,h] of [[40.57,132.6,62.3,1.37],[42.2,133.4,60.2,1.96],[43.68,134.9,55.4,1.1]]) {
    add(0,y,z+9,w,h,18,ashlar);
    add(0,y+h/2,z,w+.4,.19,.62,rim);
  }
  for(let i=0;i<14;i++) {
    const x=center(i);
    for(let j=0;j<6;j++) {
      const y=j<2 ? 10.75+4.48*j : 20.88+5.15*(j-2);
      const w=j<2 ? 2.87 : 2.58,h=j<2?3.60:3.44;
      const lit=(i*19+j*53+i*j*3)%11<2;
      add(x,y,131.94,w,h,.096,lit?0x977a67:0x413342);
      const steel=lit ? dark : 0x705955;
      for(const s of [-1,1]) {
        add(x+s*(w/2+.066),y,131.77,.142,h+.19,.3,rim);
        add(x,y+s*(h/2+.077),131.77,w+.32,.16,.33,rim);
        add(x+s*w/6,y,131.83,.063,h,.085,steel);
      }
      add(x,y+.41,131.83,w,.078,.1,steel);
      add(x,y+1.15,131.836,w,.053,.081,steel);
      add(x,y-h*.5-.16,131.68,w+.36,.13,.44,ashlar);
    }
    add(x,23.44,131.7,3.08,1.03,.43,ashlar);
    add(x,23.44,131.46,2.54,.69,.071,dark);
    add(x,23.44,131.40,2.03,.29,.08,brass);
    for(let j=-3;j<=3;j++)add(x+j*.37,38.92,131.68,.18,.49,.58,rim);
  }
  for(let i=0;i<=14;i++) {
    const x=(i-7)*pitch;
    add(x,12.94,131.63,1.02,8.58,.61,ashlar);
    add(x,28.98,131.82,.43,20.29,.24,ashlar);
    for(const s of [-1,1])add(x+s*.482,12.98,131.33,.095,8.75,.18,rim);
    for(let k=0;k<4;k++)add(x,16.92+.183*k,131.52,1.08+k*.21,.2,.74+k*.04,rim);
    add(x,35.62,131.49,1.1,1.12,.32,brass);
  }
  const m=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.ShaderMaterial({
    vertexShader:`varying vec3 p,clr; void main(){
      vec4 w=instanceMatrix*vec4(position,1.); p=w.xyz;
      clr=instanceColor*(.42+.58*max(-normal.z,0.)+.52*max(normal.y,0.));
      gl_Position=projectionMatrix*modelViewMatrix*w;
    }`,
    fragmentShader:GLSL+`varying vec3 p,clr;
    void main(){
      float key=.16+.15*pow(.5+.5*cos(p.x*1.37445),4.);
      vec3 c=clr*vec3(1.,.87,.86)*key*(.92+.16*vn(p.xy*40.));
      gl_FragColor=vec4(haze(c,length(p-cameraPosition)*.36),1.);
    }`
  }),blocks.length);
  const mat=new THREE.Matrix4(),col=new THREE.Color();
  blocks.forEach(([x,y,z,w,h,d,c],i)=>{
    m.setMatrixAt(i,mat.makeScale(w,h,d).setPosition(x,y,z));
    m.setColorAt(i,col.set(c));
  });
  m.name='Saks · limestone and steel';g.add(m);
}

export function saks(g,shopWindow) {
  // The centre six retain their original IDs. Four side cases turn the corners.
  const ids=[120,121,122,0,125,126,127,128,129,130,0,133,134,135];
  ids.forEach((id,i)=>{
    if(!id)return;
    const w=shopWindow(3.52,3.98,id,.85);
    w.rotation.y=Math.PI;w.position.set(center(i),2.77,131.9);g.add(w);
  });
  for(const s of [-1,1])for(let i=0;i<2;i++){
    const w=shopWindow(3.52,3.98,(s<0?123:131)+i,.81);
    w.rotation.y=s*Math.PI/2;w.position.set(s*32.1,2.77,135.22+i*pitch);g.add(w);
  }
  saksBase(g);
  architecture(g);
  curtain(g);
  signatures(g);
}

// Each lamp samples the choreography at the centre of its cell. At a distance
// the cores converge to their integrated energy instead of producing moiré.
// Colours and motifs follow the opening-night coverage. Timing is original.
function curtain(g) {
  const mat=new THREE.ShaderMaterial({
    uniforms:{time:showTime},transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 face;
      void main(){face=vec2(uv.x*64.,uv.y*33.82+5.98);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:GLSL+`
    varying vec2 face;
    uniform float time;
    const float bay=64./14.;
    float line(float d,float w) {
      float aa=clamp(.58*fwidth(d),.003,.48);
      return (1.-smoothstep(w-aa,w+aa,abs(d)))*min(1.,1.32*w/aa);
    }
    float edge(vec2 p,vec2 sz){vec2 q=abs(p)-sz;return max(q.x,q.y);}
    float bell(float d,float s){return exp(-abs(d)*s);}
    float segment(vec2 p,vec2 a,vec2 b) {
      vec2 axis=b-a;
      return length(p-a-axis*clamp(dot(p-a,axis)/dot(axis,axis),0.,1.));
    }
    float snow(vec2 p){
      // Fold six identical branches around a centre of ice.
      p.y=abs(p.y);
      float a=mod(atan(p.y,p.x)+.523599,1.047198)-.523599;
      p=length(p)*vec2(cos(a),abs(sin(a)));
      float b=segment(p,vec2(.69,0.),vec2(.89,.187));
      b=min(b,segment(p,vec2(.44,0.),vec2(.65,.19)));
      b=min(b,segment(p,vec2(.16,0.),vec2(.23,.134)));
      b=min(b,max(p.y,p.x-1.));
      return (1.-smoothstep(.014,.056,b))+.4*bell(b,14.);
    }
    float arc(float t,float a,float b) {return smoothstep(a,a+2.,t)*(1.-smoothstep(b,b+2.,t));}
    void main(){
      float x=face.x, y=face.y,t=time;
      float cell=floor(x/bay),odd=mod(cell,2.);
      float phase=t*.174532925;
      vec2 p=vec2(x-32.,y);
      float u=mod(x,bay)-bay*.5, e=bay*.5-abs(u);
      float upper=step(18.81,y), low=step(y,17.5)*step(8.58,y);

      float stepY=mix(4.48,5.15,upper);
      float wy=mod(y-mix(10.75,20.88,upper)+stepY*.5,stepY)-stepY*.5;
      float frame=edge(vec2(u,wy),mix(vec2(1.46,1.84),vec2(1.32,1.76),upper));
      float inside=1.-smoothstep(-.045,.04,frame);

      // Individual filaments and suspended strings. Luminous cores have an
      // independent, broader halo, including when bloom is off.
      vec2 count=vec2(36./bay,9.1), grid=face*count;
      vec2 dotPos=fract(grid)-.5;
      vec2 lp=(floor(grid)+.5)/count;
      float bulbID=h21(floor(grid));
      float dist=length(dotPos), res=max(fwidth(grid.x),fwidth(grid.y));
      float pixel=1.-smoothstep(.095,.255,dist);
      float led=mix(.13+pixel*2.95+.38*bell(dist,4.8),.46,smoothstep(.14,.72,res));
      led*=.60+.61*bulbID+.72*pow(.5+.5*cos(18.*phase+bulbID*178.),14.);
      // Stripes rise and fall like the tiers of the holiday shopping bag.
      float icicle=arc(t,6.,22.);
      float flake=arc(t,12.,20.);
      float diamond=arc(t,21.,28.);
      float scatter=arc(t,27.,34.);
      float stripeTop=32.2+3.4*sin(5.*phase+.51*cell)+1.85*sin(lp.x*4.1+12.*phase);
      float waterfall=smoothstep(stripeTop-7.,stripeTop+5.,lp.y);
      float run=.5+.5*cos(9.*phase-lp.y*.43+cell*1.46);
      vec3 rose=mix(vec3(1.,.29,.68),vec3(1.,.014,.056),odd);
      vec3 frost=vec3(.016,.156,1.);
      vec3 base=mix(rose,frost,icicle);
      base=mix(base,mix(vec3(.63,.065,1.),rose,.5+.5*sin(cell*.78+t)),diamond+scatter*.62);
      vec3 trim=mix(base,mix(vec3(1.,.69,.89),vec3(.61,.93,1.),icicle),.14+.35*run);
      float hang=mod(lp.y+t*3.7+11.*h11(floor(grid.x)),19.);
      float fall=bell(hang, .78)*step(.47,h11(floor(grid.x)));
      float pattern=mix((.073+.93*waterfall)*mix(1.,.29,odd),.04+fall*2.2+.11*run,icicle);
      float diamonds=abs(fract((lp.x-32.)/13.+.5)-.5)+abs(fract((lp.y-20.)/13.+t*.21)-.5);
      pattern+=diamond*(2.1*bell(diamonds-.49,35.)+.7*bell(diamonds-.37,64.));
      float crystal=0.;
      if(flake>.001) {
        vec2 f=vec2(mod(lp.x+1.5*sin(.53*t),22.)-11.,lp.y-30.-2.*cos(t*.87+floor(lp.x/22.)));
        float a=t*.095;
        crystal=flake*snow(mat2(cos(a),-sin(a),sin(a),cos(a))*f/8.45);
      }
      float lamp=pattern*(1.-inside*.92)+crystal*1.92;
      float jamb=1.-smoothstep(.39,.52,e);
      float pillar=low*step(y,16.94)*jamb;
      vec3 c=base*led*(upper*lamp+pillar*(.65+.56*run));
      // Spill on the masonry and small pools of colour under each sill.
      c+=base*(.012+.017*run+.056*bell(e,1.75))*(1.-.81*inside)*(low+upper);
      c+=base*(.077+.089*run)*bell(y-18.97,1.83);
      float reveal=line(frame,.024)*(.14+.66*run)*(upper+low);
      // Metal outlines, raised ornamental panels and splayed column capitals.
      float panel=edge(vec2(u,y-23.44),vec2(1.48+.14*abs(y-23.44),.53));
      float tab=edge(vec2(u,y-23.44),vec2(1.01,.19));
      float crown=edge(vec2(e,y-17.22),vec2(.73+.35*(y-17.22),.36));
      float decor=line(panel,.033)+line(tab,.045)+.42*bell(tab,3.5)
                 +line(crown,.042)+line(abs(crown+.15),.019);
      float edgeLight=line(e,.037)*(upper+step(y,8.55)) + line(e-.49,.036)*low;
      float rail=line(y-39.49,.048)+line(y-33.76,.025)+line(y-18.76,.041)
               +line(y-17.58,.039)+line(y-8.58,.032);
      float rr=length(vec2(e,y-35.62));
      float disc=line(rr-.702,.032)+line(rr-.455,.021)+line(rr-.21,.057);
      disc*=step(1.,x)*step(x,63.);
      float head=mod(t*4.6+cell*2.93+y,12.);
      float beams=.73+.84*run+1.72*icicle*bell(head,1.9);
      c+=trim*(reveal+(edgeLight+rail*.75+decor+disc)*beams);
      c+=base*(.145*bell(e,5.)+.074*bell(y-8.58,6.)+.062*bell(y-17.58,6.)+.17*bell(rr-.55,4.));
      // Scattered stars slide along the curtain, separate from the window glass.
      vec2 starGrid=vec2(x/2.5,(y+t*(1.12+.96*h11(floor(x/2.5))))/3.1);
      vec2 id=floor(starGrid);
      vec2 offset=(fract(starGrid)-.27-.46*vec2(h21(id),h21(id+9.)))*vec2(2.5,3.1);
      float radius=length(offset);
      float shine=pow(.5+.5*cos(2.92*t+43.*h21(id)),5.)*smoothstep(0.,1.4,min(t,36.-t));
      float spark=bell(radius,12.)+bell(min(abs(offset.x),abs(offset.y)),45.)*bell(radius,4.);
      c+=mix(vec3(1.,.67,.89),vec3(.5,.83,1.),icicle)*shine*spark*(.22+scatter*4.+icicle*.57);
      gl_FragColor=vec4(c,1.);
    }`
  });
  const lights=new THREE.Mesh(new THREE.PlaneGeometry(64,33.82),mat);
  lights.rotation.y=Math.PI;
  lights.position.set(0,22.89,131.01);lights.name='Saks · light curtains';
  lights.renderOrder=4;g.add(lights);
}
