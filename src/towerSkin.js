import * as THREE from 'three';
import { GLSL } from './util.js';

// One batch for relief stonework, one for the window ribbons on all four sides.
// The latter carry their physical height and width, storey pitch and bay ID.
function batch(parent, geometry, name, shader) {
  const matrices=[], data=[];
  function add(x,y,z,w,h,d,turn,info) {
    const m=new THREE.Matrix4().makeRotationY(turn);
    m.scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z);
    matrices.push(m);
    data.push(...info);
  }
  add.finish=()=>{
    geometry.setAttribute('dims',new THREE.InstancedBufferAttribute(new Float32Array(data),4));
    const mesh=new THREE.InstancedMesh(geometry,new THREE.ShaderMaterial({
      vertexShader:`attribute vec4 dims;
        varying vec4 info;
        varying vec3 P,N;
        varying vec2 st;
        varying float dist;
        void main(){
          vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
          P=world.xyz; N=normalize(mat3(modelMatrix*instanceMatrix)*normal);
          info=dims;st=uv;
          vec4 v=viewMatrix*world;dist=-v.z;
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:GLSL+`
        varying vec4 info;
        varying vec3 P,N;
        varying vec2 st;
        varying float dist;
        float stripe(float x,float w) {
          float aa=max(.001,fwidth(x)*.55);
          return (1.-smoothstep(w-aa,w+aa,abs(x)))*min(1.,w*1.8/aa);
        }
        vec3 air(vec3 c){
          return mix(HAZE,c,exp(-.00143*dist));
        }
      `+shader
    }),matrices.length);
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
    mesh.name=name;
    parent.add(mesh);
  };
  return add;
}

const stoneShader=`
void main(){
  float h=P.y;
  vec2 p=abs(N.y)>.5?P.xz:vec2(abs(N.x)>.5?P.z:P.x,h);
  // Indiana limestone courses, a narrow recessed joint and a staggered bond.
  vec2 course=p*vec2(.54,1.05263);
  course.x+=.5*mod(floor(course.y),2.);
  vec2 joint=fract(course+.5)-.5;
  vec2 aa=clamp(fwidth(p*vec2(.54,1.05263))*.53,.001,.47);
  vec2 line=(1.-smoothstep(vec2(.004),.011+aa,abs(joint)))*(1.-smoothstep(.08,.39,aa));
  float seam=max(line.x,line.y);
  float fleck=vn(p*vec2(5.,18.));
  float limestone=.82+.14*h21(floor(course))+.085*fleck+.075*vn(p*71.);
  limestone*=1.-.33*seam;
  float front=max(N.z,0.), side=abs(N.x);
  float u=front>.5 ? P.x : P.z;
  float lobe=.5+.5*cos(.68*u+.38*sign(P.x));
  float rise=max(0.,h-info.z);
  float beam=.5+.5*cos(1.51*u);
  float uplight=.69+.31*lobe+(.23+.48*beam)*exp(-rise*.12);
  float crown=smoothstep(203.,256.,h);
  float low=exp(-abs(h-12.)*.026);
  vec3 tungsten=vec3(.275,.179,.097);
  vec3 wash=mix(vec3(.123,.108,.102),vec3(.362,.264,.152),crown);
  wash+=tungsten*low*(.27+lobe*.58);
  wash*=uplight*(.80+.19*front+.11*N.y);
  if(side>.5) wash*=mix(.71,.56,step(.0,N.x));
  float reveal=info.y;
  vec3 c=limestone*reveal*(wash+vec3(.031,.035,.066));
  c*=mix(.355,.73,smoothstep(14.,103.,h));
  // Raking light catches the outside edges of the dressed piers.
  c*=.91+.115*smoothstep(.88,1.07,reveal);
  if(info.w>.5){
    // Granite at street level, with a faint pointillist mica sheen.
    c=vec3(.056,.043,.039)*(.41+.9*h21(floor(p*124.)))*(1.-.6*seam);
    c+=vec3(.033,.018,.008)*exp(-abs(h-1.14)*.95);
  }
  c*=.5+.5*smoothstep(.0,.42,h);
  c*=1.-.58*uNight;
  c+=limestone*reveal*.30*burstLight(P,N);
  gl_FragColor=vec4(air(c),1.);
}`;

const glassShader=`
void main(){
  float pitch=info.z, id=info.w;
  float T=st.y*info.y/pitch;
  float floorID=floor(T)+floor((P.y-st.y*info.y)/pitch+.5);
  float y=fract(T), x=st.x;
  vec2 cell=vec2(id,floorID);
  float seed=h21(cell);
  bool shop=pitch>4.8;
  float low=shop?.086:.072,high=shop?.91:.665;
  float a=max(fwidth(T)*.5,.0008);
  float opening=smoothstep(low-a,low+a,y)-smoothstep(high-a,high+a,y);
  float px=abs(x-.5);
  float u=(y-low)/(high-low);
  float pane=step(.5,u);
  float ox=(x-.5)*info.x;
  // The two upper lights share a vertical meeting rail above a single lower sash.
  float rails=max(stripe((u-.49)*pitch*.62,.037),stripe(ox,.029)*pane);
  if(shop)rails=max(stripe((u-.735)*pitch,.061),stripe((px-.1667)*info.x,.035));
  float trim=stripe((.5-px)*info.x,.05);
  float edge=clamp(min(u,1.-u)*12.,0.,1.);
  float glow=h21(vec2(floor(id/3.),floorID));
  float inside=smoothstep(.52,.64,.49*seed+.51*glow);
  float warmth=h21(vec2(floor(id*.34),floorID+42.));
  vec3 lamp=mix(vec3(1.,.62,.285),vec3(.82,.87,1.),.66*smoothstep(.42,.91,warmth));
  float variation=.36+.73*h21(cell+5.);
  vec3 V=normalize(cameraPosition-P);
  float tilt=clamp(V.y/max(abs(dot(V,N)),.28),-1.8,1.8);
  float skew=dot(vec2(N.z,-N.x),V.xz);
  float ceiling=stripe(u-.83-.15*tilt,.028)*step(.19,fract(x+skew*.3));
  float shade=step(.50,seed)*smoothstep(.9-.68*h21(cell+13.),.96-.68*h21(cell+13.),u);
  float slats=1.-.27*shade*stripe(fract(u*24.)-.5,.096);
  float curtain=step(.67,h21(cell+19.))*(1.-smoothstep(.07,.11,abs(x-.78+.26*skew)));
  vec3 room=lamp*variation*(.49+.48*u+.55*ceiling)*(1.-.53*shade)*slats*(1.-.71*curtain);
  vec3 night=vec3(.009,.012,.024)+vec3(.015,.017,.025)*(.4+.6*seed+.34*pane);
  vec3 glass=mix(night,room,inside);
  if(shop){
    // Back wall, pendant lamps and the reflected street use separate parallax.
    float upper=step(6.7,P.y);
    float rearX=(x-.5)*2.5-1.35*skew+seed;
    float v=u-.27*tilt;
    float column=stripe(fract(rearX)-.5,.055);
    float ceilingLight=smoothstep(.55,.84,v);
    vec3 brass=vec3(.28,.13,.047);
    glass=brass*(.19+.32*seed+.48*ceilingLight)*(1.-.82*column);
    glass+=brass*(.7*stripe(v-.78,.012)+.35*stripe(v-.715,.006));
    if(upper<.5){
      float shelf=stripe(fract(v*9.)-.5,.086);
      float silhouette=step(v,.11+.26*h21(floor(vec2(rearX*5.,id))));
      glass*=1.-.72*silhouette;
      glass+=brass*shelf*(1.-smoothstep(.32,.5,v))*.68;
      glass+=brass*.35*stripe(v-.38,.009);
    }else glass*=.72+.23*ceilingLight;
    vec2 lampUV=vec2(fract(2.*x-.67*skew)-.5,(u-.62-.17*tilt)*2.85);
    float pendant=length(lampUV);
    glass*=1.-stripe(lampUV.x,.009)*smoothstep(.0,.05,lampUV.y)*.8;
    glass+=vec3(1.2,.74,.30)*(.081/(.032+pendant*7.)+1.-smoothstep(.035,.066,pendant));
    vec2 ref=vec2(P.x+27.*skew,P.y-18.*tilt);
    vec2 lights=ref*vec2(.37,.29);
    float city=step(.58,h21(floor(lights)))*step(.22,fract(lights.x))*step(.31,fract(lights.y));
    glass+=vec3(.111,.097,.084)*city*(1.-.48*upper)+vec3(.016,.021,.04)*(.45+.8*pane);
  }
  float facade=step(.72,h21(floor(vec2(P.x-P.z,P.y)*.56+vec2(skew,tilt)*4.)));
  glass+=vec3(.038,.029,.018)*facade*pow(1.-abs(dot(V,N)),2.);
  glass*=.67+.33*edge;
  glass=mix(glass,vec3(.017,.015,.018),max(trim,rails)*.96);
  // Fluted, recessed aluminum panels with a quatrefoil below the parapet.
  float ribs=stripe(fract(ox*8.)-.5,.11);
  vec3 panel=mix(vec3(.045,.04,.041),vec3(.11,.083,.059),smoothstep(164.,252.,P.y));
  panel*=.72+.59*ribs;
  panel+=vec3(.086,.072,.052)*stripe(y-high-.027,.007);
  if(!shop && info.y*(1.-st.y)<pitch*.37){
    vec2 p=vec2(ox,(y-.836)*pitch);
    vec2 v=abs(p);
    float flower=min(length(v-vec2(.17,0.)),length(v-vec2(0.,.17)));
    panel+=vec3(.185,.146,.081)*stripe(flower-.16,.031);
  }
  vec3 c=mix(panel,glass,opening);
  c*=1.-.42*uNight;
  c+=mix(vec3(.16),vec3(.05),opening)*burstLight(P,N);
  c+=vec3(.125,.106,.082)*stripe(y-low,.008);
  gl_FragColor=vec4(air(max(c,vec3(0.))),1.);
}`;

export function towerSkin(g) {
  const stone=batch(g,new THREE.BoxGeometry(),'30 Rock · limestone piers',stoneShader);
  const ribbon=batch(g,new THREE.PlaneGeometry(),'30 Rock · steel sashes',glassShader);
  const block=(x,y,z,w,h,d,light=1,granite=0)=>stone(x,y+h/2,z,w,h,d,0,[w,light,y,granite]);
  const windows=(x,y,z,w,h,step,key,turn=0)=>ribbon(x,y+h/2,z,w,h,1,turn,[w,h,step,key]);
  return {block,windows,finish(){stone.finish();ribbon.finish();}};
}
