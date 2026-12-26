import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The same New York windows can be seen full-width in the gardens and as
// individual vignettes across Fifth Avenue. Source coordinates start at top left.
// Last field compensates for the different night exposures of the photographs.
const wide = {
  village:  ['village',  .03, .027, .936, .899, 1.04],
  ballet:   ['ballet',   .01, .003, .901, .862, 1.02],
  tram:     ['tram',     .10, .015, .794, .758, 1.37],
  broadway: ['broadway', .14, .006, .825, .792, 1.25],
  puppy:    ['puppy',    .01, .03,  .98,  .94,  1.0],
  trumpet:  ['trumpet',  .06, .01,  .834, .8,   1.48],
  bouquet:  ['bouquet',  .06, .007, .9,   .863, 1.63],
  emerald:  ['emerald',  .02, .095, .96,  .519, 1.55],
  roses:    ['roses',    .015,.079, .97,  .524, 1.61],
  amber:    ['amber',    .03, .003, .945, .51,  1.43]
};
const tall = {
  penguins: ['village',  .002, .043, .427, .875, 1.08],
  snowmen:  ['village',  .56,  .032, .433, .885, 1.08],
  dancer:   ['ballet',   .403, .005, .446, .91,  1.15],
  soldiers: ['ballet',   .009, .011, .417, .851, 1.42],
  cab:      ['broadway', .263, .012, .39,  .798, 1.46],
  puppy:    ['puppy',    .24,  .004, .483, .989, 1.18],
  trumpet:  ['trumpet',  .52,  .005, .397, .81,  1.58],
  bouquet:  ['bouquet',  .113, .001, .466, .95,  1.87],
  flowers:  ['bouquet',  .488, .005, .435, .89,  1.78],
  emerald:  ['emerald',  .08,  .015, .83,  .955, 1.7],
  amber:    ['amber',    .185, .009, .73,  .84,  1.46],
  roses:    ['roses',    .193, .025, .793, .912, 1.58],
  tram:     ['tram',     .285, .003, .377, .769, 1.7]
};

// One curated sequence per side, in order of increasing world coordinates.
const south = ['trumpet','tram','roses','village','ballet','broadway','bouquet','puppy','emerald'];
const north = ['ballet','bouquet','puppy','emerald','trumpet','village','tram','amber','broadway'];
const street = ['village','broadway','ballet','puppy','tram','bouquet','trumpet','roses','emerald','amber'];
const fifth = ['bouquet','snowmen','amber','puppy','trumpet',
  'cab','roses','penguins','dancer','emerald','tram',
  'flowers','soldiers','amber','snowmen','puppy'];
export function composition(id) {
  if (id >= 120) return tall[fifth[id - 120]];
  if (id >= 89) return wide[street[2*Math.floor((id-89)/3) + (id%3 === 1 ? 1 : 0)]];
  return wide[id < 0 ? south[id+20] : north[id-60]];
}

// Decode each file once. Smaller buffers on phones, with full resolution
// reserved for the up-close garden photo stop. No third-party runtime requests.
const pictures = new Map();
export function picture(key) {
  if (!pictures.has(key)) {
    const url = new URL('../assets/windows/' + key + '.jpg', import.meta.url);
    const promise = new THREE.TextureLoader().loadAsync(url.href).then(async map => {
      const small = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth,innerHeight)<600;
      if (small && key !== 'village' && window.createImageBitmap) {
        try {
          const img = map.image;
          map.image = await createImageBitmap(img, { imageOrientation:'flipY',
            resizeWidth:512, resizeHeight:Math.round(img.height * 512 / img.width), resizeQuality:'high' });
          map.flipY = false;
        } catch { /* Keep the original HTML image when resize is unsupported. */ }
      }
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = small ? 2 : 8;
      map.needsUpdate = true;
      return map;
    });
    pictures.set(key,promise);
  }
  return pictures.get(key);
}

// Instanced bronze returns, brass beads and stone sills. The centre of the
// glass stays uninterrupted even in a five-person photo.
export function fitFrames(parent, cases) {
  const metal = new THREE.MeshStandardMaterial({ vertexColors:true,
    roughness:.36, metalness:.51, envMapIntensity:1.8 });
  for (const [w,h] of [[4.6,3.3],[3,4.6],[3.52,3.98]]) {
    const group = cases.filter(m => m.geometry.parameters.width === w);
    if (!group.length) continue;
    const pieces = [];
    function rail(x,y,z,width,height,depth,color) {
      const g = new THREE.BoxGeometry(width,height,depth).translate(x,y,z);
      const c = new THREE.Color(color), a = [];
      for(let i=0;i<g.attributes.position.count;i++) a.push(c.r,c.g,c.b);
      g.setAttribute('color', new THREE.Float32BufferAttribute(a,3));
      pieces.push(g);
    }
    for (const s of [-1,1]) {
      for (const [inset,width,z,depth,color] of [
        [-.034,.142,.046,.123,0x402622],[-.077,.018,.112,.027,0xe6bc76],
        [-.036,.03,.112,.023,0x724c32],[.014,.037,.087,.053,0xc49152],
        [.043,.018,.038,.06,0x99653b]]) {
        rail(s*(w/2-inset),0,z,width,h-2*inset+width,depth,color);
        rail(0,s*(h/2-inset),z,w-2*inset-width,width,depth,color);
      }
      for(const t of [-1,1]) {
        rail(s*(w/2-.028),t*(h/2-.009),.12,.19,.031,.024,0xffd99b);
        rail(s*(w/2-.008),t*(h/2-.079),.12,.03,.117,.024,0xffd99b);
      }
    }
    rail(0,-h/2-.115,.113,w+.38,.084,.298,0x574441);
    rail(0,-h/2-.088,.261,w+.36,.022,.015,0xdfad66);
    const frames = new THREE.InstancedMesh(mergeGeometries(pieces),metal,group.length);
    group.forEach((m,i)=>{m.updateMatrix();frames.setMatrixAt(i,m.matrix);});
    parent.add(frames);
  }
}
