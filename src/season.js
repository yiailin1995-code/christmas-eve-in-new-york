import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bulbs } from './util.js';
import { lodges } from './world.js';

// Local axes: +X towards 50th Street, +Z towards Fifth Avenue.
function plaque(title, subtitle, width, height, color = '#122e2b') {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round(1024 * height / width);
  const ctx = c.getContext('2d'), h = c.height;
  ctx.fillStyle = color; ctx.fillRect(0, 0, 1024, h);
  ctx.strokeStyle = '#c69650'; ctx.lineWidth = 3;
  for (const d of [5, 13]) ctx.strokeRect(d, d, 1024 - 2*d, h - 2*d);
  ctx.fillStyle = '#ffdfa2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + h * .42 + 'px Georgia, serif';
  ctx.fillText(title, 512, h*.39, 920);
  ctx.font = h*.21 + 'px Georgia, serif';
  ctx.fillText(subtitle, 512, h*.75, 915);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({map}));
}

// Batch architectural mouldings and wall lights by finish.
function trim(parent, color, intensity=.14) {
  const parts = [];
  return {
    add(w,h,d,x,y,z) { parts.push(new THREE.BoxGeometry(w,h,d).translate(x,y,z)); },
    finish() {
      parent.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({
        color, emissive: color, emissiveIntensity: intensity, roughness: .62
      })));
    }
  };
}

export function architecture(g) {
  const stone = trim(g,0xa39783), metal = trim(g,0x94612e);
  const base = trim(g,0x483936), bronze = trim(g,0x342222), opal = trim(g,0xffcc80,1.95);
  const fluting = trim(g,0xc5b499);
  for (const s of [-1,1]) {
    const sign = s > 0 ? plaque('BRITISH EMPIRE BUILDING','620   •   FIFTH AVENUE',6.4,1.18)
      : plaque('LA MAISON FRANÇAISE','610   •   FIFTH AVENUE',6.4,1.18,'#242539');
    sign.rotation.y = -s*Math.PI/2; sign.position.set(s*10.91,6.22,75); g.add(sign);
    for (let i=0;i<=9;i++) {
      const z=45.8+i*6.4;
      stone.add(.48,5.5,.72,s*11.16,2.75,z);
      metal.add(.57,.18,.86,s*11.16,5.38,z);
      base.add(.55,.4,.81,s*11.138,.2,z);
      metal.add(.565,.034,.818,s*11.138,.42,z);
      for (const side of [-1,1]) {
        fluting.add(.065,3.56,.044,s*10.917,2.225,z+side*.303);
        base.add(.02,3.55,.01,s*10.918,2.225,z+side*.271);
      }
      // Stepped art deco opaline sconces, with recessed bronze backplates.
      bronze.add(.084,.87,.261,s*10.897,2.59,z);
      for (const side of [-1,1]) {
        metal.add(.097,.72,.033,s*10.862,2.59,z+side*.124);
        metal.add(.18,.044,.275,s*10.824,2.59+side*.346,z);
        metal.add(.158,.079,.14,s*10.852,2.59+side*.394,z);
        bronze.add(.029,.66,.012,s*10.732,2.59,z+side*.045);
      }
      opal.add(.125,.654,.19,s*10.808,2.59,z);
      opal.add(.144,.646,.074,s*10.789,2.59,z);
    }
    for (const y of [5.6,23.7,26.9]) stone.add(.72,.33,62.3,s*11.14,y,75.5);
    for (let i=0;i<9;i++) {
      const z=49+i*6.4;
      stone.add(.29,.46,4.92,s*11.16,.276,z);
    }
  }
  for (const material of [stone,metal,base,bronze,opal,fluting]) material.finish();
}

// Interpretive anniversary lodges, facing the ice. Share all geometry and maps.
export function anniversary(g) {
  const cabin=new THREE.Group(), wood=trim(cabin,0x59312a), brass=trim(cabin,0xc89b57);
  wood.add(5.8,.24,3.6,0,.12,0);
  wood.add(5.8,3.1,.14,0,1.55,-1.67);
  wood.add(6.1,.28,3.9,0,3.16,0);
  for (const s of [-1,1]) {
    wood.add(.16,3.05,3.5,s*2.8,1.55,0);
    wood.add(5.6,.63,.16,0,.46,s*1.68);
    brass.add(.18,.16,3.93,s*2.96,3.14,0);
    const side=plaque('90','THE RINK',1.45,1.68);
    side.position.set(s*2.9,1.65,0); side.rotation.y=s*Math.PI/2; cabin.add(side);
  }
  for(let i=-3;i<=3;i++) brass.add(.076,2.4,.14,i*.91,1.88,1.7);
  for(const y of [.8,2.55,3.08]) brass.add(5.86,.08,.13,0,y,1.74);
  const sign=plaque('THE RINK   •   90','1936     ✦     2026',3.25,.8);
  sign.position.set(0,2.92,1.96); cabin.add(sign);
  const interior=new THREE.Mesh(new THREE.PlaneGeometry(5.5,2.5),new THREE.MeshBasicMaterial({color:0xb96d34}));
  interior.position.set(0,1.62,-1.57); cabin.add(interior);
  wood.add(4.9,.52,.68,0,.55,-.95);
  for(const x of [-1.6,0,1.6]){
    brass.add(.035,1,.035,x,2.61,-.25);
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(.2,12,8),new THREE.MeshBasicMaterial({color:new THREE.Color(2,1.1,.4)}));
    lamp.position.set(x,2.1,-.25); cabin.add(lamp);
    wood.add(1.18,.09,.82,x,1,.25); brass.add(.12,.8,.12,x,.6,.25);
  }
  wood.finish(); brass.finish();
  const pos=[],col=[],size=[];
  for(let i=0;i<=80;i++){
    pos.push(-3+i*.075,3.1-.17*Math.abs(Math.sin(i*Math.PI/16)),1.97);
    col.push(1,.64,.25);size.push(.075);
  }
  cabin.add(bulbs(pos,col,size));
  for(const [x,z] of lodges){
    const instance=cabin.clone(); instance.position.set(x,0,z);
    instance.rotation.y=-Math.sign(x)*Math.PI/2; g.add(instance);
  }
}
