import { L, EN, AND } from './lang.js';
import { ICE } from './world.js';
import * as THREE from 'three';
import { GLSL, common } from './util.js';

/* Composed shots. s: where you stand, c/t: camera and target, fov per orientation */
export const SPOTS = [
  { id: 'tree', name: L('树下正面', 'Under the tree'), s: [0, 39.4], c: [0, 1.25, 44.4], t: [0, 5.1, 20], fov: { land: 52, port: 56 } },
  { id: 'angels', name: L('天使花园', 'Angels'), s: [0, 60.2], c: [0, 1.35, 65.7], t: [0, 3.6, 34], fov: { land: 41, port: 47 } },
  { id: 'rink', name: L('冰场栏杆', 'Rink railing'), s: [0, 36.5], c: [0, 2.45, 42.3], t: [0, 4.25, 12], fov: { land: 60, port: 64 } },
  { id: 'gold', name: L('冰上金像', 'Prometheus'), s: [0, 21.6], y: ICE.y, entry: [5, 36.6], c: [0, -3.69, 27.2], t: [0, -4.22, 11.2], fov: { land: 41, port: 46 } },
  { id: 'portal', name: L('大厦正门', 'Main entrance'), s: [0, -13.6], c: [0, 1.18, -8.2], t: [0, 4.22, -27.7], fov: { land: 52, port: 58 } },
  { id: 'toy', name: L('花园橱窗', 'Holiday windows'), s: [-9.1, 68.2], c: [-4.1, 1.18, 68.2], t: [-11, 1.79, 68.2], fov: { land: 46, port: 53 } },
  { id: 'fifth', name: L('第五大道', 'Fifth Avenue'), s: [0, 84], c: [0, 1.25, 78.4], t: [0, 6.4, 100], fov: { land: 58, port: 62 } },
  { id: 'taxi', name: L('黄色出租车', 'Yellow cab'), s: [-4.96, 106.04], c: [-5.9, 1.18, 100.54], t: [-2.43, 1.65, 108.4], fov: { land: 40, port: 56 },
    group: { shift: .27, t: [-3.99, 1.65, 108.4], fov: { land: 47, port: 77 } } },
  { id: 'under', name: L('灯海之下', 'In the lights'), s: [-8.6, 1.5], c: [-12.6, 0.95, -0.9], t: [-2.6, 4.17, 5.1], fov: { land: 60, port: 64 } },
];
for (const p of SPOTS) p.entry ??= p.s;
for (const p of SPOTS) p.ry = Math.atan2(p.c[0] - p.s[0], p.c[2] - p.s[1]);
export const nearestSpot = (x, z) => SPOTS.reduce((a, b) => (Math.hypot(b.entry[0] - x, b.entry[1] - z) < Math.hypot(a.entry[0] - x, a.entry[1] - z) ? b : a));

/* Soft ring of light on the paving where each shot works */
export function spotMarkers() {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: common.uTime },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUv; uniform float uTime; void main(){float r=length(vUv-.5)*2.;float p=fract(uTime*.35);
      float k=smoothstep(.07,.0,abs(r-.74))+.5*(1.-p)*smoothstep(.05,.0,abs(r-.74*p))+.10*smoothstep(.74,.0,r);gl_FragColor=vec4(vec3(1.,.74,.40)*k*.85,1.);}`,
  });
  for (const p of SPOTS) {
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), mat); ring.position.set(p.entry[0], 0.03, p.entry[1]); g.add(ring);
    const c = document.createElement('canvas'); c.width = 320; c.height = 88; const x = c.getContext('2d');
    x.fillStyle = 'rgba(16,13,26,.82)'; x.beginPath(); x.roundRect(4, 4, 312, 80, 40); x.fill();
    x.fillStyle = '#f5d9a2'; x.font = '600 38px "PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(p.name, 160, 46, 284);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set(1.16, 0.32, 1); s.position.set(p.entry[0], 2.45, p.entry[1]); g.add(s);
  }
  // Close-up labels can otherwise cover the tree when walking past a spot.
  g.fadeLabels = eye => {
    for (const o of g.children) if (o.isSprite) {
      const d = eye.distanceTo(o.position);
      o.visible = d > 4 && d < 18;
      if (o.visible) o.material.opacity = THREE.MathUtils.smoothstep(d,4,7) *
        (1 - THREE.MathUtils.smoothstep(d,12,18));
    }
  };
  return g;
}

export const SERIF = L('', 'Georgia,') + '"Songti SC","Noto Serif SC",SimSun,serif', SANS = '"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';
/* Lays the shot onto a printed-postcard style frame */
export function postcard(shot, { name, spot, no, portal }) {
  const w = shot.width, h = shot.height, u = Math.min(w, h) / 100, m = u * 4, foot = u * 19;
  const c = document.createElement('canvas'); c.width = Math.round(w + m * 2); c.height = Math.round(h + m + foot);
  const x = c.getContext('2d'), now = new Date(), ny = o => new Intl.DateTimeFormat('zh-CN', { timeZone: 'America/New_York', ...o }).format(now);
  const date = ny({ year: 'numeric', month: '2-digit', day: '2-digit' }).replaceAll('/', '.').replace(/^(\d+)\.(\d+)\.(\d+)$/, L('$1.$2.$3', '$2.$3.$1')), time = ny({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  x.fillStyle = '#f6efe1'; x.fillRect(0, 0, c.width, c.height); x.drawImage(shot, m, m);
  const base = m + h, mid = base + foot / 2; x.textBaseline = 'alphabetic';
  // cancellation mark
  const cx = c.width - m - u * 9, cy = mid, r = u * 7.4; x.strokeStyle = x.fillStyle = '#a8322b'; x.lineWidth = u * 0.32; x.textAlign = 'center';
  x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.beginPath(); x.arc(cx, cy, r * 0.84, 0, 7); x.stroke();
  x.font = `700 ${u * 2.3}px ${SANS}`; x.fillText(date, cx, cy - u * 0.2); x.font = `${u * 2}px ${SANS}`; x.fillText(L(`纽约 ${time}`, `NYC ${time}`), cx, cy + u * 3);
  let namesAt = cx - r; // where the names start, from the left
  if (name) {
    x.textAlign = 'right'; x.fillStyle = '#3a1d1a';
    const max = c.width - m * 2 - u * 60, right = cx - r - u * 2.5;
    const names = name.split(AND);
    x.font = `${u*2.6}px ${SERIF}`;
    const split = Math.ceil(names.length/2);
    const rows = names.length > 1 && x.measureText(name).width > max
      ? [names.slice(0,split).join(AND), names.slice(split).join(AND)] : [name];
    let s = u * (rows.length === 1 ? 4.2 : 3);
    do { x.font = `${s}px ${SERIF}`; s *= .94; } while (rows.some(row => x.measureText(row).width > max) && s > u * 1.8);
    namesAt = right - Math.max(...rows.map(row => x.measureText(row).width));
    rows.forEach((row,i) => x.fillText(row, right, mid + u * (rows.length === 1 ? 1.4 : i*4 - L(1, 2.6)), max));
  }
  // the title gives way to long names: English needs about twice the width
  x.textAlign = 'left'; x.fillStyle = '#3a1d1a'; let size = u * L(6.4, 5.6); const title = L('纽约圣诞夜', 'Christmas Eve in New York');
  do { x.font = `700 ${size}px ${SERIF}`; size *= 0.96; } while (EN && x.measureText(title).width > namesAt - m - u * 3);
  x.fillText(title, m + u, mid + u * 0.6);
  x.fillStyle = '#7d6a58'; x.font = `${u * 2.5}px ${SANS}`;
  x.fillText(L(`纽约洛克菲勒中心 · ${spot} · ${no ? `第 ${no} 张明信片` : '在线打卡'}`, `Rockefeller Center · ${spot}${no ? ` · Postcard No. ${no}` : ''}`), m + u, mid + u * 5.4);
  if (portal) {
    x.font = `${u*1.58}px ${SANS}`;
    x.fillText(L('浮雕摄影 © Tony Hisgett · CC BY 2.0 · flic.kr/p/atb12A', 'Relief photo © Tony Hisgett · CC BY 2.0 · flic.kr/p/atb12A'), m+u, mid+u*8, u*50);
  }
  return c;
}
