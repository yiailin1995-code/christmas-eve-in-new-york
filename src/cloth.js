import * as THREE from 'three';

/* Fabric and hair, layered onto three's standard lighting */
const LIB = /* glsl */`
float fh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float fn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bumpN(vec3 N,vec3 P,float h){vec3 a=dFdx(P),b=dFdy(P),r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-g);}
`;
// Work in the unposed garment's coordinates, so seams and yarn follow the
// skinned cloth. Use a screen-space footprint to soften trim at a distance.
const KNIT = /* glsl */`
  vec3 ivory=vec3(.94,.83,.66), ink=vec3(.022,.035,.067);
  vec3 contrast=dot(diffuseColor.rgb,vec3(.3,.58,.12))>.46 ? ink : ivory;
  if(uPattern>2.5){
    float band=vO.y-.16*vO.z-.168;
    float a=atan(vO.x,vO.z+.01);
    float rib=cos(a*44.);
    float roll=1.-smoothstep(.038,.044,band);
    diffuseColor.rgb*=1.+roll*(.09*rib-.08);
    if(uPattern>3.5){
      // Eight-point Scandinavian star repeat, framed by two rows of yarn.
      vec2 p=vec2(fract(a*1.591549+.5)-.5,(band-.021)*16.);
      vec2 d=abs(p);
      float arm=max(d.x,d.y), notch=min(d.x,d.y);
      float axial=max(arm-.249,notch-.028);
      float diagonal=max(arm-.17,arm-notch-.045);
      float sprig=max(abs(arm-.148)-.047,abs(arm-notch-.10)-.023);
      float dotStitch=length(d-vec2(.5,0.))-.053;
      float star=min(min(axial,diagonal),min(dotStitch,sprig));
      float edge=max(.007,min(.085,fwidth(band)*10.));
      float motif=1.-smoothstep(-edge,edge,min(star,abs(d.y-.306)-.021));
      diffuseColor.rgb=mix(diffuseColor.rgb,contrast,.95*motif);
      float diamond=abs(fract(a*3.183099+.5)-.5)+abs((band-.058)*34.);
      diffuseColor.rgb=mix(diffuseColor.rgb,contrast,.85*(1.-smoothstep(.12,.24,diamond)));
    }
  }else{
    // Map the hanging ends separately from the slanted loops around the neck.
    bool tail=vO.y<.465 && vO.z>.08;
    float a=atan(vO.x,vO.z);
    vec2 st=tail ? vec2(vO.x+(vO.y-.5)*(vO.x>0. ? .06 : -.04),vO.y+(vO.x>0. ? 0. : .018))
      : vec2(.119*a,vO.y-.16*vO.z-.011*sin(a+1.3));
    float aa=clamp(fwidth(vO.y)*.56,.0004,.008);
    if(uPattern>.5 && uPattern<1.5){
      vec2 stripe=abs(fract(st/.089+.17)-.5)*.089;
      vec2 check=1.-smoothstep(vec2(.014-aa),vec2(.014+aa),stripe);
      float crossweave=check.x+check.y;
      diffuseColor.rgb=mix(diffuseColor.rgb,ink,crossweave*.36);
      float fine=min(abs(stripe.x-.021),abs(stripe.y-.021));
      float line=1.-smoothstep(.0014-aa,.0014+aa,fine);
      diffuseColor.rgb=mix(diffuseColor.rgb,contrast,.84*line);
      float gold=1.-smoothstep(.0012-aa,.0012+aa,min(stripe.x,stripe.y));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.55,.17),.85*gold);
    }else if(uPattern>1.5){
      float repeatY=abs(fract(st.y/.102)-.5)*.102;
      float line=min(repeatY-.012,abs(repeatY-.024)-.003);
      diffuseColor.rgb=mix(diffuseColor.rgb,contrast,.9*(1.-smoothstep(-aa,aa,line)));
    }
    if(tail){
      float border=vO.y-(vO.x>0. ? .125 : .24);
      diffuseColor.rgb*=1.-.31*(1.-smoothstep(.0005,.003,abs(border-.012)));
    }
  }
`;
const NYLON = /* glsl */`
  float x=abs(vO.x), y=vO.y;
  float sleeve=smoothstep(.204,.246,x);
  float edge=clamp(fwidth(y)*.65,.00065,.008);
  float cuff=step(.51,vF.y)*step(vF.y,.65);
  float arm=dot(vec2(x-.162,y-1.392),vec2(.84147,-.54030));
  float panel=mix(y-1.245+.061*max(0.,x-.04),.192-arm,sleeve);
  vec3 binding=vec3(.017,.024,.042);
  if(uPattern>.5){
    vec3 yoke=dot(diffuseColor.rgb,vec3(.3,.58,.12))>.06 ? binding : vec3(.79,.73,.64);
    diffuseColor.rgb=mix(diffuseColor.rgb,yoke,smoothstep(-edge,edge,panel)*.95);
    float piping=1.-smoothstep(.004-edge,.004+edge,abs(panel+.013));
    diffuseColor.rgb=mix(diffuseColor.rgb,yoke,.94*piping);
  }
  diffuseColor.rgb*=1.-.43*cuff;
  // Zipped hand pockets and narrow tape along the central zip.
  if(vO.z>0. && x<.19){
    float pocket=abs(x-.087-(y-.985)*.43);
    float dist=max(pocket,abs(y-1.037)-.046);
    float opening=min(dist,x*.64);
    float tape=1.-smoothstep(.007-edge,.007+edge,opening);
    float thread=1.-smoothstep(.0007,.0026,abs(opening-.010));
    float teeth=1.-smoothstep(.0015-edge,.0015+edge,opening);
    diffuseColor.rgb=mix(diffuseColor.rgb,binding,tape*.86);
    diffuseColor.rgb+=vec3(.23,.2,.14)*teeth*(.66+.27*cos(y*1380.)*fade);
    diffuseColor.rgb*=1.-.3*thread;
    h+=.0018*tape-.0011*thread;
  }
  diffuseColor.rgb*=.91+.18*fn(vO*30.);
`;
const COAT = /* glsl */`
  if(vO.z>0.&&abs(vO.x)<.19){
    float x=abs(vO.x), y=vO.y;
    float pocket=max(abs(x-.108)-.048,abs(y-.985-(x-.108)*.14)-.014);
    float edge=abs(vO.x+.045)+max(y-1.18,0.);
    float lapel=max(abs(x-(y-1.155)*.45+.005),abs(y-1.263)-.104);
    float seam=min(min(abs(pocket),edge),lapel);
    float hem=1.-smoothstep(.0004,.0028,seam);
    diffuseColor.rgb*=1.-.32*hem;
    h-=.0015*hem;
  }
`;
const PARKA = /* glsl */`
  if(vO.z>0. && abs(vO.x)<.19){
    float x=abs(vO.x),y=vO.y;
    float flap=max(abs(x-.112)-.056,abs(y-.94)-.018);
    float seam=min(abs(flap),abs(abs(vO.x-.005)-.028));
    float welt=1.-smoothstep(.0006,.003,seam);
    float snap=1.-smoothstep(.0055,.008,length(vec2(x-.112,y-.936)));
    diffuseColor.rgb*=1.-.28*welt;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.29,.142),snap);
    h+=.0023*snap-.0017*welt;
  }
`;
const KIND = {
  // down-proof nylon: fine crinkles, low sheen
  nylon: { rough: 0.4, h: 'float h=(fn(vO*vec3(95.,130.,95.))*.6+fn(vO*vec3(230.,260.,230.))*.3)*.0013;', col: NYLON, r: 'roughnessFactor=mix(.34,.5,fn(vO*60.));' },
  canvas: { rough: 0.72, h: 'float h=(sin(vO.x*2600.)*sin(vO.y*2600.)*.00005+fn(vO*110.)*.0008)*fade;', col: 'diffuseColor.rgb*=.84+.3*fn(vO*26.)*fn(vO*190.)*1.6;' + PARKA, r: '' },
  // brushed wool: loose fibres over a faint twill
  wool: { rough: 0.95, h: 'float tw=sin((vO.y*2.+vO.x*2.+vO.z)*900.);float h=(fn(vO*vec3(520.,900.,520.))*.0006+tw*.00004)*fade+fn(vO*170.)*.0005;', col: 'float vee=step(1.155,vO.y)*step(.0,vO.z)*(1.-smoothstep(-.001,.0015,abs(vO.x)-.05*pow(smoothstep(1.155,1.5,vO.y),.9)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.50,.43)*(.75+.25*sin(vO.x*1400.)),vee);diffuseColor.rgb*=.80+.36*fn(vO*vec3(900.,1400.,900.))*fade+.2*fn(vO*140.)*(1.-fade*.4);' + COAT, r: '', fuzz: 0.9 },
  knit: { rough: 0.96, h: 'float fu=fract(vF.x)-.5,yy=vF.y+abs(fu)*1.1,sv=fract(yy)-.5;float st=(1.-4.*sv*sv)*(1.-pow(abs(fu)*2.,5.));float h=st*.0016*fade+fn(vO*260.)*.0004;', col: 'diffuseColor.rgb*=mix(.86,.52+.52*st,fade)*(.88+.24*fn(vO*320.));' + KNIT, r: '', fuzz: 0.8 },
  felt: { rough: 1, h: 'float h=fn(vO*240.)*.0007+fn(vO*70.)*.0006;', col: 'diffuseColor.rgb*=.82+.3*fn(vO*200.);', r: '', fuzz: 0.9 },
  velvet: { rough: 0.9, h: 'float h=fn(vO*260.)*.0004;', col: 'diffuseColor.rgb*=.8+.25*fn(vO*60.);', r: '', fuzz: 1.9 },
  denim: { rough: 0.88, h: 'float tw=sin((vF.x*1.+vF.y*1.6)*1500.);float h=tw*.00012*fade+fn(vO*120.)*.0004;', col: 'float wr=fn(vO*vec3(28.,60.,28.));float front=smoothstep(.0,.09,vO.z);float worn=front*(exp(-pow((vO.y-.72)/.14,2.))+.8*exp(-pow((vO.y-.5)/.06,2.)));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.9+.03,worn*.42*wr);diffuseColor.rgb*=.86+.22*tw*fade*.5+.2*fn(vO*260.);', r: '' },
  // leather uppers on a rubber sole; laces catch the light
  boot: { rough: 0.48, h: 'float h=(fn(vO*210.)*.0007+fn(vO*70.)*.0005)*(1.-step(.5,vF.x));', col: 'float so=step(.5,vF.x);diffuseColor.rgb*=mix(.75+.5*fn(vO*45.),.28,so);', r: 'roughnessFactor=mix(.36+.25*fn(vO*80.),.85,so);' },
  glove: { rough: 0.95, h: 'float h=sin(vO.y*1500.)*sin(atan(vO.x,vO.z)*70.)*.00016*fade+fn(vO*300.)*.0005;', col: 'diffuseColor.rgb*=.8+.32*fn(vO*280.);', r: '', fuzz: 0.7 },
  // gold leaf over cast bronze
  gilt: { rough: 0.34, h: 'float h=fn(vO*34.)*.0016+fn(vO*9.)*.004;', col: 'diffuseColor.rgb*=mix(vec3(.50,.34,.20),vec3(1.),smoothstep(.25,.75,vAo))*(.9+.16*fn(vO*14.));', r: 'roughnessFactor+=.09*(1.-vAo)+.062*(fn(vO*22.)-.5);' },
  metal: { rough: 0.35, h: 'float h=0.;', col: '', r: '' },
};
export function fabric(kind, extra = {}) {
  const k = KIND[kind], m = new THREE.MeshStandardMaterial({ roughness: k.rough, side: THREE.DoubleSide, ...extra });
  m.pattern = { value: 0 };
  m.onBeforeCompile = s => {
    s.uniforms.uPattern = m.pattern;
    s.vertexShader = 'attribute float ao; varying float vAo; varying vec3 vO; varying vec2 vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAo=ao; vO=position; vF=uv;');
    s.fragmentShader = 'uniform float uPattern; varying float vAo; varying vec3 vO; varying vec2 vF;\n' + s.fragmentShader.replace('#include <common>', '#include <common>\n' + LIB)
      .replace('#include <color_fragment>', `#include <color_fragment>\n float fade=1.-smoothstep(.2,.75,max(fwidth(vO.x),max(fwidth(vO.y),fwidth(vO.z)))*${kind === 'knit' ? '190.' : '480.'});\n ${k.h}\n ${k.col}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n ${k.r}`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=bumpN(normal,-vViewPosition,h);')
      .replace('#include <aomap_fragment>', `{float a=mix(.28,1.,vAo); reflectedLight.indirectDiffuse*=a; reflectedLight.indirectSpecular*=a*a; reflectedLight.directDiffuse*=mix(.5,1.,vAo); reflectedLight.directSpecular*=vAo;
        ${k.fuzz ? `float fz=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.5); reflectedLight.directDiffuse*=1.+fz*${k.fuzz.toFixed(2)}; reflectedLight.indirectDiffuse*=1.+fz*${(k.fuzz * 2).toFixed(2)};` : ''}}`);
  };
  m.customProgramCacheKey = () => 'cloth-' + kind; return m;
}
let strandTex;
function strands() {
  if (strandTex) return strandTex; const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'), R = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  x.fillStyle = '#000'; x.fillRect(0, 0, 128, 256); for (let i = 0; i < 120; i++) { const u = 5 + R() * 118, end = 256 * (0.62 + 0.38 * R() * (1 - Math.abs(u - 64) / 90)), l = 130 + R() * 125; const g = x.createLinearGradient(0, 0, 0, end); g.addColorStop(0, `rgb(${l},${l},${l})`); g.addColorStop(0.75, `rgb(${l},${l},${l})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.strokeStyle = g; x.lineWidth = 1 + R() * 1.8; x.beginPath(); x.moveTo(u, 0); x.quadraticCurveTo(u + R() * 8 - 4, end / 2, 64 + (u - 64) * (0.75 + R() * 0.3), end); x.stroke(); }
  strandTex = new THREE.CanvasTexture(c); strandTex.anisotropy = 4; strandTex.flipY = false; return strandTex;
}
// cards: true for ribbons of hair/fur, false for the dark volume beneath. uHat hides what a hat covers.
export function hairMaterial(cards, u) {
  const m = new THREE.MeshStandardMaterial({ roughness: cards ? 0.5 : 0.42, side: THREE.DoubleSide, ...(cards && { alphaMap: strands(), alphaTest: 0.3, alphaToCoverage: true }) }); m.u = u;
  m.onBeforeCompile = s => {
    s.uniforms.uHat = u.uHat; s.vertexShader = 'attribute float ao; varying float vAo; varying vec3 vO; varying vec2 vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAo=ao; vO=position; vF=uv;');
    s.uniforms.uBun = u.uBun ?? { value: 0 }; s.uniforms.uCrop = u.uCrop ?? { value: 0 }; s.uniforms.uSkin = u.uSkin ?? { value: new THREE.Color() };
    s.fragmentShader = 'varying float vAo; varying vec3 vO; varying vec2 vF; uniform float uHat,uBun,uCrop; uniform vec3 uSkin;\n' + s.fragmentShader.replace('#include <common>', '#include <common>\n' + LIB)
      .replace('#include <color_fragment>', '#include <color_fragment>\n if(vO.y-vO.z*.16>uHat)discard;\n' + (cards ? 'float st=fn(vec3(vF.x*46.+vAo*90.,vF.y*2.,vAo*31.)); diffuseColor.rgb*=.5+.75*st+.35*vF.y;' : `
        vec3 hp=vO-vec3(0.,.14,-.01); vec3 bq=vO-vec3(0.,.238,-.066); float ball=uBun*step(length(bq),.052);
        vec2 pl=mix(vec2(hp.x,hp.z),vec2(hp.x*1.3,hp.y*.72+hp.z*.7),uBun); float az=mix(atan(pl.x,pl.y+.004),atan(bq.y,bq.x)*.5+length(bq.xz)*40.,ball); float dn=vO.y*9.+length(hp)*8.; if(vF.x>.5){az=vF.x*1.6;dn=vF.y*2.;}
        float s1=fn(vec3(az*62.,dn,1.)), s2=fn(vec3(az*170.,dn*1.6,7.)), s3=fn(vec3(az*17.,dn*.6,4.)); float hs=s1*.5+s2*.35+s3*.5; float hf=1.-smoothstep(.25,1.1,fwidth(az)*62.);
        if(vF.x>.5){hs=.48+hs*.52; hf=.36*(1.-smoothstep(.35,1.15,fwidth(az)*13.));}
        float hl=vO.z-(.066+(vO.y-.174)*1.2)+.12*max(0.,abs(vO.x)-.046); if(vF.x<.5&&vO.y>.13&&abs(vO.x)<.061&&vO.z>0.&&-hl<.005*s2+.003*s1+.003)discard;
        if(uCrop>1.5){hs=.3+fn(vec3(vO.x*900.,vO.y*620.,vO.z*900.))*.75; hf=1.-smoothstep(.3,1.2,fwidth(vO.y)*620.); s1=s2=s3=hs;} // clipped to stubble
        diffuseColor.rgb*=mix(.95,.42+.95*hs*.9,hf)*(uCrop>1.5?.8:1.)*mix(.62,1.,vAo);
        if(uCrop>.5&&vF.x<.5){float fade=smoothstep(.058,uCrop>1.5?.15:.112,vO.y+.0015*s2); diffuseColor.rgb=mix(uSkin*mix(.75,1.,vAo),diffuseColor.rgb,mix(uCrop>1.5?.62:.5,uCrop>1.5?.96:1.,fade));}`))
      .replace('#include <normal_fragment_begin>', cards ? 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; normal=bumpN(normal,-vViewPosition,fn(vec3(vF.x*38.,vF.y*1.5,vAo*31.))*.0016);' : 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; normal=bumpN(normal,-vViewPosition,(s1*.0011+s2*.0006+s3*.002)*hf);')
      .replace('#include <aomap_fragment>', cards ? 'reflectedLight.indirectDiffuse*=mix(.45,1.,vF.y); reflectedLight.directDiffuse*=mix(.6,1.,vF.y);' : 'reflectedLight.indirectDiffuse*=mix(.4,1.,vAo); reflectedLight.directDiffuse*=mix(.55,1.,vAo); reflectedLight.directSpecular*=vAo*mix(vec3(1.),diffuseColor.rgb*5.,.6); reflectedLight.indirectSpecular*=vAo*vAo;');
  };
  m.customProgramCacheKey = () => 'hair' + cards; return m;
}
