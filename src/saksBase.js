import * as THREE from 'three';
import { bulbs, rng, GLSL } from './util.js';

// Fifth Avenue, facing -Z. The parent places the window images and script
// signs. Leave all twelve display surfaces clear, including their corner beads.
const pitch = 64/14;
const bronze=0x79502a, gilt=0xe6ab59, glint=0xffdd98, black=0x2b1b19;
const stone=0x93674d, trim=0xc48e67;

export function saksBase(g) {
  const random=rng(4823), rails=[], ornaments=[], lamps=[], tones=[], sizes=[];
  const beam=(x,y,z,w,h,d,c,gain=1)=>rails.push([x,y,z,w,h,d,c,gain]);

  // A low relief cast-metal lintel, two recessed lights, and a return
  // along each jamb. The store windows themselves sit at z=131.9.
  function display(x) {
    beam(x,.207,131.68,pitch,.414,.56,0x4e3325);
    beam(x,.103,131.65,pitch,.095,.63,black);
    beam(x,.333,131.59,pitch,.023,.56,gilt);
    beam(x,5.17,131.60,pitch,.45,.78,black);
    beam(x,4.963,131.46,pitch,.042,.72,gilt);
    for(const side of [-1,1]) {
      const u=x+side*2.066;
      beam(u,2.61,131.764,.42,4.69,.443,black);
      beam(u-side*.15,2.58,131.564,.057,4.41,.08,bronze);
      beam(x+side*.91,4.934,131.59,.18,.026,.17,glint,1.75);
      evergreen(u,.43,u,4.97,131.48,.296,124);
    }
    evergreen(x-1.965,.525,x+1.965,.525,131.47,.261,119);
    evergreen(x-pitch/2,5.179,x+pitch/2,5.179,131.111,.495,197);
    beam(x,5.466,131.423,pitch,.047,.724,gilt);
    beam(x,5.538,131.427,pitch,.06,.68,black);
  }

  function upper(x) {
    beam(x,6.74,131.886,pitch,3.57,.217,stone);
    // Paired square ventilation lights and a stepped, flush stone course.
    for(const side of [-1,1]){
      const u=x+side*.827;
      beam(u,6.057,131.734,1.348,1.48,.103,trim);
      beam(u,6.037,131.679,1.203,1.375,.079,black);
      for(const a of [-1,1]) for(const b of [-1,1]){
        beam(u+a*.277,6.032+b*.31,131.626,.5,.573,.031,
          random()>.78 ? 0x59322a : 0x301e21);
      }
      beam(u,6.784,131.661,1.408,.078,.284,0xb58967);
      beam(x+side*2.132,6.952,131.727,.241,3.152,.35,0x70463b);
    }
    for (const y of [7.083,7.816,8.349]) {
      beam(x,y,131.755,pitch,.027,.079,0x543834);
      beam(x,y+.023,131.742,pitch,.019,.074,0xbd886a);
    }
    beam(x,8.448,131.621,pitch,.182,.706,trim);
    beam(x,8.379,131.317,pitch,.052,.182,0xeb9958);
  }

  function entrance(x) {
    // Recessed brass double doors. The transom runs behind the glowing
    // script logo and the two broad strands of gold on the outer piers.
    beam(x,4.255,131.884,pitch,8.51,.206,stone);
    beam(x,3.21,131.715,3.88,6.42,.24,black);
    beam(x,7.445,131.679,pitch,2.014,.282,0x775046);
    beam(x,8.452,131.544,pitch,.175,.552,trim);
    beam(x,4.476,131.507,3.077,3.458,.159,bronze);
    for(let k=-5;k<=5;k++){
      const u=x+k*.279;
      beam(u,4.439,131.392,.224,3.254,.081,k%3===0 ? 0xffedbb : 0xf6bd6d,k%3===0?1.35:.85);
      beam(u-.124,4.446,131.315,.036,3.415,.097,black);
      beam(u-.141,4.446,131.256,.009,3.408,.027,gilt);
    }
    for(const y of [2.795,4.375,5.975]){
      beam(x,y,131.307,3.149,.052,.166,bronze);
      beam(x,y+.023,131.212,3.15,.016,.036,glint);
    }
    beam(x,2.625,131.423,3.225,.231,.481,black);
    beam(x,2.71,131.128,3.288,.064,.297,gilt);
    beam(x,2.521,131.195,3.222,.031,.206,glint,1.5);
    beam(x,.033,131.485,3.502,.066,.911,0x86684a);
    for (const s of [-1,1]) {
      const u=x+s*.5;
      beam(x+s*1.291,1.308,131.584,.473,2.415,.073,0x8f5d32);
      beam(x+s*1.286,1.454,131.539,.374,1.94,.046,0xf7cb80,1.33);
      beam(x+s*1.285,1.427,131.507,.021,1.954,.065,bronze);
      beam(x+s*1.533,1.296,131.43,.133,2.464,.281,gilt);
      // Warm interior seen through two layers of dark reflected glass.
      beam(u,1.281,131.628,.999,2.41,.111,0x5c3d2a);
      for(const a of [-1,1]){
        beam(u+a*.221,1.416,131.551,.404,1.98,.073,a===s?0x886047:0xd18e51);
        beam(u+a*.221,2.224,131.494,.402,.287,.046,0xfcd694);
        beam(u+a*.457,1.29,131.443,.075,2.452,.121,bronze);
        beam(u+a*.439,1.286,131.373,.022,2.441,.032,glint);
      }
      for(const y of [.398,1.04,2.064,2.43]) {
        beam(u,y,131.451,.951,.067,.103,bronze);
        beam(u,y+.026,131.386,.958,.018,.044,glint);
      }
      beam(u,.212,131.472,.887,.309,.114,0xb47d36);
      for(const y of [.871,1.516]) beam(x+s*.158,y,131.379,.044,.062,.167,gilt);
      beam(x+s*.158,1.198,131.267,.046,.684,.058,glint);
      beam(x+s*1.891,3.112,131.33,.621,6.223,.594,bronze);
      evergreen(x+s*1.899,.076,x+s*1.899,6.162,131.018,.567,452);
    }
    evergreen(x-2.167,6.131,x+2.167,6.131,131.106,.378,197);
  }

  // Scattered faceted ornaments and warm fairy lights arranged around the
  // curved front of each garland. Three shared batches cover all 14 bays.
  function evergreen(x0,y0,x1,y1,z,width,count) {
    const alongX=y0===y1;
    if(alongX) beam((x0+x1)/2,y0,z,x1-x0,width*.84,.099,0x584323);
    else beam(x0,(y0+y1)/2,z,width*.84,y1-y0,.099,0x584323);
    for(let i=0;i<count;i++) {
      const t=(i+random())/count;
      const a=(random()-.5)*2.47, offset=width*Math.sin(a)*.47;
      const x=x0+(x1-x0)*t+(alongX?0:offset);
      const y=y0+(y1-y0)*t+(alongX?offset:0);
      const b=z-.06-width*.27*Math.cos(a)-.038*random();
      if(i%2===0) {
        const r=.025+.055*random();
        const c=[0x766226,0x312a17,0xab6e24,0x604927,0xd59337,0x433820][Math.floor(random()*6)];
        ornaments.push([x,y,b,r,r*1.05,r,c,1]);
      }
      lamps.push(x,y,b-.059);
      tones.push(1,.47+random()*.39,.122+random()*.31);
      sizes.push(.041+.063*random());
    }
  }

  for(let i=0;i<14;i++){
    const x=(i-6.5)*pitch;
    if(i===3 || i===10) entrance(x);
    else {upper(x);display(x);}
  }
  for(let i=0;i<=14;i++) {
    const x=(i-7)*pitch;
    beam(x,2.65,131.29,.076,5.286,.111,bronze);
    beam(x,2.65,131.211,.026,5.29,.057,0xff4e33,1.5);
    beam(x,6.945,131.506,.031,2.954,.073,0xff342d,1.6);
  }

  const material=new THREE.ShaderMaterial({
    vertexShader:`
      varying vec3 vColor; varying vec3 vP; varying float vD;
      void main(){
        vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
        vec4 mv=viewMatrix*world;
        vColor=instanceColor*(.44+.56*max(0.,-normal.z)+.73*max(0.,normal.y));
        vP=world.xyz; vD=-mv.z; gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:GLSL+`
      varying vec3 vColor; varying vec3 vP; varying float vD;
      void main(){
        float grain=.975+.05*h21(floor(vP.xy*98.));
        float light=.84+.18*cos(vP.x*1.37445);
        vec3 wash=vec3(.028,.003,.014)*smoothstep(6.,8.5,vP.y);
        gl_FragColor=vec4(haze(vColor*grain*light+wash,vD),1.);
      }`
  });
  const matrix=new THREE.Matrix4(), tint=new THREE.Color();
  function batch(geometry,items) {
    const mesh=new THREE.InstancedMesh(geometry,material,items.length);
    items.forEach(([x,y,z,w,h,d,c,intensity],i)=>{
      mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
      mesh.setColorAt(i,tint.set(c).multiplyScalar(intensity));
    });
    g.add(mesh);
  }
  batch(new THREE.BoxGeometry(),rails);
  batch(new THREE.IcosahedronGeometry(1,0),ornaments);
  g.add(bulbs(lamps,tones,sizes,{gain:2.25,twinkle:.075}));
}
