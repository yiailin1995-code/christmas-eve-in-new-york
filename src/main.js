import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { common, lerp, rng, GLSL, wire } from './util.js';
import { updateSaks } from './saks.js';
import { buildTree } from './tree.js';
import { buildCity } from './city.js';
import { buildPlaza, buildGardens, mirrors, rinkOnly } from './plaza.js';
import { buildPeople } from './people.js';
import { buildLife } from './details.js';
import { Views } from './views.js';
import { Walker, FollowCamera } from './player.js';
import { POSES, cleanLook } from './avatar.js';
import { SPOTS, nearestSpot, spotMarkers, postcard } from './photo.js';
import { FreeCamera, placeName } from './freecam.js';
import { initUI } from './ui.js';
import { walkable, FIFTH } from './world.js';
import { Net } from './net.js';
import { Music } from './music.js';
import { Ceremony, CeremonySound, ceremonyLens, nextShared, CUE, EVERY } from './ceremony.js';
import { Shutter } from './shutter.js';
import { L, AND } from './lang.js';
import { invitation } from './invite.js';
import { inWeChat, carryInvite, isMine } from './wechat.js';
import { Others, place, tidyName, GAP, TEAM } from './others.js';

const params = new URLSearchParams(location.search), $ = s => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- quality ---------- */
const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const TIERS = {
  low: { sparks: 84, trail: 5, lights: 22000, branches: 620, mirror: 384, crowd: 90, skaters: 12, dpr: 2, msaa: 2 },
  mid: { lights: 52000, branches: 820, mirror: 640, crowd: 150, skaters: 20, dpr: 1.25, msaa: 2 },
  high: { lights: 52000, branches: 980, mirror: 1024, crowd: 210, skaters: 26, dpr: 2, msaa: 4 },
};
const tier = TIERS[params.get('q')] ? params.get('q') : phone ? 'low' : 'mid', Q = TIERS[tier];

const canvas = $('#scene');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch { $('#veil p').textContent = L('当前浏览器无法显示三维场景，请用 Safari 或 Chrome 打开。', 'This browser can\'t show the 3D scene. Please open the page in Safari or Chrome.'); throw new Error('WebGL unavailable'); }
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.3, 1200);
scene.fog = new THREE.FogExp2(0x0d0c14, 0.0036);

/* ---------- soft environment for metal and wet coats ---------- */
{
  const e = new THREE.Scene(), add = (c, k, s, p) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(...p); e.add(m); };
  e.background = new THREE.Color(0x0b0b16);
  add(0xffa050, 7, 2.2, [0, 2.5, -6]); add(0xffc890, 5, 1.1, [6, 0.5, 2]); add(0xffc890, 5, 1.1, [-6, 0.5, 2]); add(0x5a58ff, 2.6, 3, [0, 7, -9]); add(0xffe2b4, 4, 0.9, [1, 1.5, 7]);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(e, 0.04).texture; scene.environmentIntensity = 0.5; pm.dispose();
}

const t0 = performance.now(), tree = buildTree(Q), t1 = performance.now(), people = buildPeople(Q), life = buildLife(Q), t2 = performance.now();
scene.add(buildCity(), tree.group, buildPlaza(Q), buildGardens(Q), people.group, life.group);
const hemi = new THREE.HemisphereLight(0x55558a, 0x1a1512, 0.5); scene.add(hemi);
const lamp = (c, i, x, y, z, d = 0) => { const l = new THREE.PointLight(c, i, d); l.position.set(x, y, z); scene.add(l); return l; };
const treeLamp = lamp(0xffb580, 620, 0, 9, 9); lamp(0xffc68a, 70, 7.2, 4.6, 50, 30); lamp(0xffc68a, 70, -7.2, 4.6, 50, 30); lamp(0xffbf78, 75, 0, 5.5, 56, 22); // well above head height: people walk right under these three
// soft fill that travels with the lens, so faces turned away from the tree still read
const fill = new THREE.PointLight(0xffdcb8, 0, 11, 1.6); scene.add(fill);

// the crowd is skipped in reflections: barely visible there, and costly
for (const g of [people.group, life.group]) g.traverse(o => { if (!o.isLight && !o.userData.reflectTaxi) o.layers.set(1); }); camera.layers.enable(1);
for (const mesh of people.skaterMeshes) mesh.layers.set(2);
camera.layers.enable(2);

/* ---------- snow ---------- */
const snow = (() => {
  const n = phone ? 2600 : 5200, r = rng(8), p = new Float32Array(n * 3).map(() => r());
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: common.uTime, uResY: common.uResY, uA: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: GLSL + `uniform float uTime,uResY; varying float vA; varying vec3 vL; void main(){
      vec3 B=vec3(44.,26.,52.); vec3 s=position*B; float id=h11(position.x*917.);
      s.y-=uTime*(.8+id*.7); s.x+=sin(uTime*.6+id*30.)*.7+uTime*.25; s.z+=cos(uTime*.5+id*20.)*.5;
      vec3 c=cameraPosition+vec3(0.,4.,-24.); vec3 w=c+mod(s-c,B)-B*.5;
      vec4 mv=viewMatrix*vec4(w,1.); float d=-mv.z; gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp((.022+.03*id)*projectionMatrix[1][1]*uResY*.5/max(d,.1),1.5,14.);
      vA=smoothstep(.6,2.5,d)*smoothstep(50.,30.,d)*.85; vL=vec3(.25,.25,.38)+treeLight(w,vec3(0.,0.,-1.))*.9; }`,
    fragmentShader: `uniform float uA; varying float vA; varying vec3 vL; void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vL,uA*vA*smoothstep(1.,.2,r));}`,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; scene.add(o);
  return { o, m, target: 0 };
})();

/* ---------- post ---------- */
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Q.msaa });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.25, 0.5, 0.95); composer.addPass(bloom);
// one bad pixel must never spread through the glow and black out the picture
bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', '$& if ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0 );');
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: common.uTime, uExp: { value: 1.25 } },
  vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime,uExp; varying vec2 vUv;
    vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb*uExp; vec2 q=vUv-.5;
      c*=1.-dot(q,q)*.62;
      c=film(c); float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(l),c,1.1); c+=vec3(.004,.003,.010)*(1.-l);
      c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
      float n=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453);
      gl_FragColor=vec4(c+(n-.5)*.018,1.);
    }`,
});
composer.addPass(grade);

/* ---------- the visitor ---------- */
const store = { get: () => { try { return JSON.parse(localStorage.getItem('tree-visitor')) || {}; } catch { return {}; } }, set: v => { try { localStorage.setItem('tree-visitor', JSON.stringify(v)); } catch { /* private mode */ } } };
const saved = store.get(), me = new Walker(cleanLook(saved.look)), follow = new FollowCamera(), markers = spotMarkers();
const DRESS = innerWidth < innerHeight ? [-0.27, 82, 0.08] : [-0.62, 82, 0.2];
let nick = String(saved.name || '').slice(0, 12), quiet = saved.quiet === true; const shutter = new Shutter(), music = new Music(), keep = () => store.set({ look: me.avatar.look, name: nick, quiet });
scene.add(me.avatar.root, markers); me.place(...DRESS);
const pin = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, 0.6), transparent: true, depthWrite: false })); pin.position.y = 0.04; pin.visible = false; scene.add(pin);

/* ---------- modes and camera ---------- */
// sx/sy slide the picture sideways/up (as a share of half the screen) to clear the panels
const blank = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), fov: 50, sx: 0, sy: 0 });
const want = blank(), cur = blank(), from = blank(); let k = 1, dur = 1, mode = 'dress', spot = SPOTS[0], frame = { x: 0, y: 0, w: 1, h: 1 }, orient = innerWidth < innerHeight ? 'port' : 'land';
const ASPECT = { port: 4 / 5, land: 3 / 2 }, portrait = () => innerWidth < innerHeight;
function blendFrom(sec) { from.p.copy(cur.p); from.t.copy(cur.t); from.fov = cur.fov; from.sx = cur.sx; from.sy = cur.sy; k = still || sec <= 0 ? 1 : 0; dur = sec; }
// free: the visitor's own camera, where they stand; otherwise a composed spot
const views = new Views(), mine = new FreeCamera(); let free = false, home = [0, 80];
function composed(dt) {
  if (free) return mine.shot(me.x, me.z, dt, orient);
  // Keep the cab in the left of the shot and open up the frame for friends.
  const weight = spot.group ? ((team?.length ?? 1) - 1) / (TEAM - 1) : 0;
  const t = weight ? spot.t.map((v,i) => lerp(v, spot.group.t[i], weight)) : spot.t;
  const fov = weight ? lerp(spot.fov[orient], spot.group.fov[orient], weight) : spot.fov[orient];
  return { c: spot.c, t, fov: groupFov(fov) };
}
// Allow room for raised arms on the edges of a five-person portrait.
function groupFov(fov) {
  const d = Math.hypot(spot.c[0] - spot.s[0], spot.c[2] - spot.s[1]);
  const fit = 2 * Math.atan((spread + 0.62) / (ASPECT[orient] * (d - 0.55)));
  return Math.max(fov, THREE.MathUtils.radToDeg(fit));
}
const atSpot = () => mode === 'photo' && !free;
function turn() { if (free) me.place(me.x, me.z, mine.yaw + mine.turn + (POSES[me.avatar.action].back ? Math.PI : 0)); }
function aim(dt) {
  if (mode === 'view') return views.pose(want);
  if (mode === 'dress') { const n = portrait(); want.p.set(0, 1.28, n ? 85.9 : 84.5); want.t.set(0, n ? 1.72 : 1.22, 82); want.fov = n ? 60 : 42; want.sx = n ? 0 : 0.3; want.sy = n ? 0.65 : 0; }
  else if (mode === 'photo') {
    const s = composed(dt); want.p.set(...s.c); want.t.set(...s.t); const f = frame, t = Math.tan(THREE.MathUtils.degToRad(s.fov / 2));
    want.fov = THREE.MathUtils.radToDeg(2 * Math.atan((t * innerHeight) / f.h)); want.sx = -((f.x + f.w / 2) / innerWidth - 0.5) * 2; want.sy = -(0.5 - (f.y + f.h / 2) / innerHeight) * -2;
  } else if (watching) ceremonyLens(ceremony.t ?? CUE.end, me, portrait(), want); else follow.pose(me, dt, portrait(), want);
}
function frameCamera(dt) {
  aim(dt); if (k < 1) k = Math.min(1, k + dt / dur);
  const e = k * k * k * (k * (k * 6 - 15) + 10);
  cur.p.lerpVectors(from.p, want.p, e); cur.t.lerpVectors(from.t, want.t, e); cur.fov = lerp(from.fov, want.fov, e); cur.sx = lerp(from.sx, want.sx, e); cur.sy = lerp(from.sy, want.sy, e);
  camera.position.copy(cur.p); camera.lookAt(cur.t); camera.fov = cur.fov; lens(cur.sx, cur.sy);
}
function lens(sx, sy) { camera.updateProjectionMatrix(); camera.projectionMatrix.elements[8] = sx; camera.projectionMatrix.elements[9] = -sy; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); }
function setMode(m, sec = 1.6) {
  if (m === 'photo') since = Date.now();
  // Cut between levels instead of interpolating through a floor or a wall.
  const cut = mode === 'view' || m === 'view' || (m === 'photo' && !free && spot.y);
  if (watching && ceremony.mine) ui.ceremony('all'); watching = false; if (m === 'dress') ceremony.stop();
  mode = m; blendFrom(cut ? 0 : sec); markers.visible = m === 'walk'; pin.visible = false;
  me.avatar.root.visible = m !== 'view'; ui.mode(m);
  if (m === 'photo') stand(); else { lineUp(); if (m === 'walk') net.touch(); }
}

/* ---------- other visitors ---------- */
let since = 0, team = null, spread = 0, steer = null;
const others = new Others(scene), r2 = v => +v.toFixed(2), asked = new Map();
// group photo: line everyone up in order of arrival
function lineUp() {
  const before = team?.length; team = others.arrange(atSpot() ? { s: spot.id, t: since, id: net.id } : null, (i, n) => { const [x, z, r] = place(spot, i, n, POSES[me.avatar.action].back); me.place(x, z, r, spot.y); });
  spread = team ? ((team.length - 1) / 2) * GAP : 0; if (mode === 'photo' && (before !== team?.length || ui.withKey !== teamKey())) { ui.withKey = teamKey(); ui.together(mates().map(o => o.name)); }
}
const mates = () => (team || []).filter(p => p.o && !others.muted.has(p.id)).map(p => p.o), teamKey = () => mates().map(o => o.id + o.name).join();
function stand() { lineUp(); net.touch(); }
const net = new Net({
  who: () => ({ n: nick, l: me.avatar.look }),
  mine() {
    let d = me.path.at(-1)?.map(r2) ?? null; const h = heading();
    if (h) { const v = me.running ? 4.6 : 2.2; let t = 0; while (t < 3.4 && walkable(me.x + h[0] * v * (t + 0.1), me.z + h[1] * v * (t + 0.1))) t += 0.1; d = [r2(me.x + h[0] * v * t), r2(me.z + h[1] * v * t)]; }
    return { x: r2(me.x), z: r2(me.z), r: r2(me.ry), a: me.avatar.action, h: h && me.running ? 1 : 0, d, p: atSpot() ? { s: spot.id, t: since } : null };
  },
  seen: () => others.seen(),
  people(m) { others.sync(m, net.id); lineUp(); ui.forget(id => others.list.has(id)); if (host && m.has(net.id)) { if (seeking === 'wait') { seeking = 'look'; setTimeout(meet, 600, 14); } else if (seeking === 'missed' && others.list.has(host)) { seeking = 'look'; steered = true; setTimeout(meet, 600, 14); } } },
  state(id, s) {
    const o = others.list.get(id), was = o?.p?.s; others.state(id, s); lineUp();
    if (o?.p && o.p.s !== was && mode === 'walk' && !others.muted.has(id)) { const p = SPOTS.find(v => v.id === o.p.s); if (Math.hypot(p.entry[0] - me.x, p.entry[1] - me.z) < 16 && Date.now() - (asked.get(id) || 0) > 30e3) { asked.set(id, Date.now()); ui.toast(id, L(`${o.name} 正在「${p.name}」拍照`, `${o.name} is taking a photo: ${p.name}`), L('一起合照', 'Join'), () => joinPhoto(p.id)); } }
  },
  event(kind, e) {
    const o = others.list.get(e.id); if (!o || others.muted.has(e.id)) return;
    if (kind === 'snap') { if (mode === 'photo' && mates().includes(o)) e.x ? ui.cancel() : ui.count(o.name); return; }
    if (e.to !== net.id) return; if (kind === 'came') ui.came(o.name);
    if (mode !== 'walk') return; if (kind === 'came') ui.toast(e.id, L(`${o.name} 来找你了`, `${o.name} is here to see you`), L('一起合照', 'Photo together'), () => together(o), 15000);
    if (kind === 'hi') ui.toast(e.id, L(`${o.name} 向你挥手`, `${o.name} waved at you`), L('挥手回应', 'Wave back'), () => greet(o));
    if (kind === 'ask') { const p = SPOTS.find(v => v.id === e.s); if (p) { asked.set(e.id, Date.now()); ui.toast(e.id, L(`${o.name} 邀你在「${p.name}」合照`, `${o.name} wants a photo with you: ${p.name}`), L('一起合照', 'Join'), () => joinPhoto(p.id)); } }
  },
  status() { if (inWeChat && net.status === 'live') carryInvite(inviteLink(), nick.trim() && tidyName(nick)); ui.crowd(net.status, Math.max(net.online, net.people.size), net.people.size); },
});
function greet(o) { me.stop(); me.ry = Math.atan2(o.w.x - me.x, o.w.z - me.z); me.avatar.action = 'wave'; me.avatar.t = 0; net.touch(); net.send('hi', { to: o.id }); }
// Leave the invitation language to the recipient. Paths such as /en/ pin only the guide visitor.
function inviteLink() { const u = new URL('..', import.meta.url); u.search = ''; u.hash = ''; if (net.room) { u.searchParams.set('plaza', net.room); u.searchParams.set('with', net.id); } return u.href; }
const standHere = () => { home = [me.x, me.z]; me.stop(); };
function openFree() { if (mode === 'photo') return; standHere(); free = true; mine.reset(follow.yaw); if (me.avatar.action === 'idle') me.avatar.action = 'peace'; turn(); ui.photo('free', me.avatar.action); setMode('photo', 1.1); }
function joinPhoto(id) { if (mode === 'photo') return; standHere(); free = false; spot = SPOTS.find(s => s.id === id); me.avatar.action = 'wave'; ui.photo(id, 'wave'); setMode('photo'); }
const wanted = Number(params.get('plaza')) || undefined;
// arriving through someone's invitation: find that person and go to their side
const host = wanted && /^[\da-f-]{13}$/.test(params.get('with')) && !isMine(params.get('with')) ? params.get('with') : null; let seeking = 'wait', steered = false;
function together(o) { if (o.p) return joinPhoto(o.p.s); const s = nearestSpot(me.x, me.z).id; joinPhoto(s); net.send('ask', { to: o.id, s }); }
function goBeside(o) {
  if (o.w.y < 0 && o.p) {
    const [x,z] = SPOTS.find(s => s.id === o.p.s).entry;
    me.place(x,z,Math.PI); follow.yaw=0; follow.pitch=-.32; net.touch(); return;
  }
  const w = o.w, free = (x, z) => walkable(x, z) && ![...others.list.values()].some(v => v !== o && Math.hypot(v.w.x - x, v.w.z - z) < 0.6);
  for (const d of [0.85, 1.3, 1.9]) for (const a of [1.57, -1.57, 0.8, -0.8, 2.4, -2.4, 0, 3.14]) {
    const x = w.x + Math.sin(w.ry + a) * d, z = w.z + Math.cos(w.ry + a) * d; if (!free(x, z)) continue;
    me.place(x, z, Math.atan2(w.x - x, w.z - z)); me.avatar.action = 'wave'; me.avatar.t = 0; follow.yaw = Math.atan2(x, z - 2.4); blendFrom(1.6); net.touch(); return;
  }
}
function meet(tries) {
  const o = others.list.get(host);
  // until their first message comes, all we know is where they stood when they came in
  if (!o?.heard && tries && net.room === wanted) return setTimeout(meet, 500, tries - 1);
  if (!o) { seeking = 'missed'; return ui.toast(null, net.room === wanted ? L('朋友暂时离开了，你可以先逛逛。朋友回来时会提醒你', 'Your friend stepped away. Look around, and we\'ll tell you when they\'re back') : L('朋友所在的广场已满，先带你到隔壁广场', 'Your friend\'s plaza is full, so you\'re in the one next door'), '', null, 7000); }
  seeking = 'met'; net.send('came', { to: host });
  if (steered || mode !== 'walk') return ui.toast(host, L(`${o.name} 也在这里`, `${o.name} is here too`), L('去找朋友', 'Go to them'), () => { if (others.list.has(host)) goBeside(o); }, 15000);
  goBeside(o); ui.toast(host, L(`你已来到 ${o.name} 身边`, `You're next to ${o.name}`), L('一起合照', 'Photo together'), () => together(o), 15000);
}

const ui = initUI({
  keep, look: me.avatar.look, name: nick, spots: SPOTS, poses: POSES, facing: orient, musicOn: !quiet, guest: !!host,
  music(on) { quiet = !on; keep(); on ? music.play() : music.stop(); },
  dress(l) { me.avatar.setLook(l); keep(); },
  rename(n) { nick = n.trim().slice(0, 12); keep(); },
  // sound is unlocked on entering and on every press, so a friend's press is heard too
  arm() { shutter.ready(); }, click() { shutter.play(); },
  enter() { shutter.ready(); if (!quiet) music.play(); if (me.z > 81.9) { me.ry = Math.PI; follow.yaw = 0; follow.pitch = 0.06; } me.avatar.action = 'idle'; setMode('walk', 2.8); if (me.z > 81.9) me.goTo((Math.random() - 0.5) * 4, 78.6 + Math.random() * 2); net.start(wanted); net.announce(); },
  explore() {
    keys.clear(); me.stop(); net.touch(); setMode('view');
    return views.select(0);
  },
  stepView(step) { return views.select(step); },
  detailView() { return views.toggle('detail'); },
  lightShow() { return views.toggle('show'); },
  exitView() { setMode('walk'); },
  photoFromView() { joinPhoto(views.current.photo); },
  openDress() { me.place(...DRESS); me.avatar.action = 'idle'; setMode('dress', 1.8); },
  openPhoto() { const n = nearestSpot(me.x, me.z); Math.hypot(n.entry[0] - me.x, n.entry[1] - me.z) < 2.6 ? joinPhoto(n.id) : openFree(); },
  greet(id) { const o = others.list.get(id); if (o) greet(o); },
  invite(id) { const s = nearestSpot(me.x, me.z).id; joinPhoto(s); net.send('ask', { to: id, s }); },
  mute(id) { others.muted.add(id); lineUp(); },
  link: inviteLink,
  inviteCard,
  snap(cancelled) { if (mates().length) net.send('snap', cancelled ? { x: 1 } : {}); },
  closePhoto() {
    const below = me.y < 0, curb = !free && spot.id === 'taxi';
    me.avatar.action = 'idle';
    me.ry = curb ? Math.atan2(-me.x, FIFTH.taxiZ - me.z) - .23 : (free ? mine.yaw : spot.ry) + Math.PI;
    if (below) me.place(...spot.entry, me.ry);
    free = false; follow.yaw = me.ry + Math.PI; follow.pitch = below ? -.34 : curb ? -.035 : .12;
    setMode('walk', below ? 0 : 1.3);
  },
  spot(id) {
    const below = me.y < 0; ui.withKey = null;
    if (id === 'free') { if (!free) { free = true; me.place(...home,me.ry); mine.reset(Math.atan2(me.x, me.z - 2.4)); blendFrom(below ? 0 : 1.5); turn(); stand(); } return; }
    free = false; spot = SPOTS.find(s => s.id === id); since = Date.now(); blendFrom(below || spot.y ? 0 : 1.5); stand(); },
  pose(id) { me.avatar.action = id; me.avatar.t = 0; turn(); if (mode === 'photo') stand(); else { me.stop(); net.touch(); } },
  orient(o) { orient = o; layout(); },
  frees: () => mine,
  adjust(k, v) { mine.set(k, v); },
  turnBody() { mine.turn += Math.PI / 4; turn(); net.touch(); },
  resetFree() { const y = mine.yaw; mine.reset(y); blendFrom(0.5); turn(); net.touch(); },
  snow(on) { snow.target = on ? 1 : 0; },
  light: lightTree, skip() { ceremony.stop(); },
  shoot,
});

/* ---------- the tree lighting ---------- */
// Every ten minutes by the clock for everyone, or whenever you like, on your own screen only.
let watching = false, invited = 0, booked = false;
const ceremony = new Ceremony({ tree, lamp: treeLamp, hemi, scene, bloom, grade }, Q, new CeremonySound(music), {
  start(mine) { ui.ceremony(mine ? 'mine' : 'all'); if (!mine && booked && mode === 'walk' && Math.abs(me.z - RAIL.z) < 1.4 && Math.abs(me.x) < 3.2) { toRail(); watching = true; blendFrom(2.2); } booked = false; }, count(n) { ui.countdown(n); },
  end() { ui.ceremony(null); if (watching) { watching = false; follow.yaw = 0; follow.pitch = 0.2; me.avatar.action = 'idle'; blendFrom(1.6); net.touch(); } },
});
const RAIL = { z: 38.8, xs: [0.35, -0.5, 1.1, -1.2] }; // where the whole tree fits the picture
function toRail() { if (Math.abs(me.x) > 3.2 || Math.abs(me.z - RAIL.z) > 1.4) { const busy = x => [...others.list.values()].some(o => Math.hypot(o.w.x - x, o.w.z - RAIL.z) < 0.6); me.place(RAIL.xs.find(x => !busy(x)) ?? Math.random() * 2.4 - 1.2, RAIL.z, Math.PI); } else { me.stop(); me.ry = Math.PI; } me.avatar.action = 'gaze'; follow.yaw = 0; follow.pitch = 0.2; net.touch(); }
function lightTree() { if (mode !== 'walk' || ceremony.mine) return; if (ceremony.on) ceremony.stop(); keys.clear(); toRail(); ceremony.start(true); watching = true; blendFrom(2.2); }
function unwatch() { if (!watching) return; watching = false; if (ceremony.mine) ui.ceremony('all'); // looking around on your own: the buttons come back
  follow.yaw = 0; follow.pitch = 0.2; if (me.avatar.action === 'gaze') me.avatar.action = 'idle'; blendFrom(0.9); }
function runCeremony(raw) {
  const now = EVERY - nextShared();
  if (ceremony.mine) { ceremony.update(Math.min(raw, 1)); if (watching && ceremony.t > CUE.calm) ui.fireworks(); }
  else if (ceremony.on) now < CUE.end ? ceremony.update(Math.max(0, now - ceremony.t)) : ceremony.stop();
  else if (!still && mode !== 'dress' && (now < 3 || (now > CUE.calm && now < CUE.end - 4 && Date.now() - ceremony.ended > 60e3))) ceremony.start(false, now);
  // a minute's notice, once
  const left = EVERY - now, round = Math.floor(Date.now() / 1000 / EVERY);
  if (!still && mode === 'walk' && !ceremony.on && left < 60 && left > 12 && invited !== round && ui.quiet()) { invited = round; ui.toast(null, L('圣诞树一分钟后亮灯，一起倒数吧', 'The tree lighting starts in a minute'), L('去树前', 'Take me there'), () => { booked = true; toRail(); blendFrom(1.6); }, 12000); }
}
function layout() { const b = ui.photoArea(), a = ASPECT[orient], w = Math.min(b.w, b.h * a), h = w / a; frame = { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h }; ui.frame(frame); }

/* ---------- taking the picture ---------- */
// one still at any size; the next frame puts everything back
function takeStill(W, H, view, prepare) {
  const oldSamples = composer.renderTarget1.samples, samples = s => { for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.samples = s; t.dispose(); } };
  samples(4); renderer.setPixelRatio(1); renderer.setSize(W, H, false); composer.setPixelRatio(1); composer.setSize(W, H); common.uResY.value = H;
  camera.aspect = W / H; camera.fov = view.fov; camera.position.set(...view.c); camera.lookAt(new THREE.Vector3(...view.t)); lens(0, 0);
  prepare?.(); people.sort(camera, 14); composer.render(0);
  const shot = document.createElement('canvas'); shot.width = W; shot.height = H; shot.getContext('2d').drawImage(canvas, 0, 0);
  samples(oldSamples); size(); return shot;
}
// Near the curb, face the sidewalk so the invitation lens clears the parked cab.
function inviteCard(url) {
  const a = me.avatar, was = [me.ry, a.action, a.t, fill.intensity, markers.visible, pin.visible, mirrors[1].userData.on], lensman = new FreeCamera();
  const curb = me.z > FIFTH.curbZ - 3.1;
  const cab = curb && Math.abs(me.x) < FIFTH.lensX - 3.6;
  if (curb) {
    const angle = cab ? Math.atan2(-me.x, FIFTH.taxiZ - me.z) : 0;
    lensman.reset(Math.PI + angle*.60);
    lensman.set('ox',angle*.17);
    lensman.set('oy',-.045);
    lensman.set('dist',3.6);
  } else {
    lensman.reset(Math.atan2(me.x, me.z - 2.4));
    lensman.set('dist',3.1);
  }
  const view = lensman.shot(me.x, me.z, 99, 'port'), near = view.c[2] < 45;
  view.c[1] += me.y; view.t[1] += me.y;
  const shot = takeStill(1000, 1000, view, () => {
    me.ry = Math.atan2(view.c[0] - me.x, view.c[2] - me.z); me.sync(); a.setLod(0); a.action = 'wave'; a.t = 0.21; a.update(0, 0, true); markers.visible = pin.visible = false; mirrors[1].userData.on = near; for (const o of rinkOnly) o.visible = near;
    others.update(0, camera.position, { x: me.x, z: me.z, spread: 0, free: true }, null); people.update(0, camera.position, { x: me.x, z: me.z, photo: true, taxi: cab, spread: 0 });
    fill.position.copy(camera.position); fill.position.y += 0.5; fill.intensity = 36 * Math.min(1.3, Math.max(0.1, (lensman.d / 5) ** 1.6));
  });
  [me.ry, a.action, a.t, fill.intensity, markers.visible, pin.visible, mirrors[1].userData.on] = was; me.sync(); a.update(0, 0, true); frameCamera(0); people.sort(camera); composer.render(0);
  return invitation(shot, { name: nick.trim() && tidyName(nick), url, location: curb ? L('第五大道', 'on Fifth Avenue') : L('圣诞树下', 'under the tree') });
}
async function shoot() {
  const big = tier !== 'low', [W, H] = orient === 'land' ? (big ? [1800, 1200] : [1500, 1000]) : (big ? [1440, 1800] : [1200, 1500]);
  const friends = mates();
  // Catch every participant between blinks, even if they just changed pose.
  for (const a of [me.avatar, ...friends.map(o => o.w.avatar)]) {
    if (a.action === 'jump') a.t = 0.59 / 0.95;
    if (a.action === 'wave') a.t = 0.21;
    a.update(0, 0, true);
  }
  const shot = takeStill(W, H, composed(0)); frameCamera(0); people.sort(camera); composer.render(0);
  const names = friends.length ? (team || []).filter(p => p.me || friends.includes(p.o)).map(p => (p.me ? tidyName(nick) : p.o.name)) : [nick], at = free ? placeName(me.x, me.z) : spot.name;
  return postcard(shot, { name: names.join(AND), spot: at, portal: !free && spot.id === 'portal', no: await net.stamp() });
}

/* ---------- input: keys, tap to walk, drag to look ---------- */
const keys = new Set(), MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', e => {
  if (e.target.closest?.('input') || $('dialog[open]')) return;
  if (mode === 'view' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    const id = { Escape:'walk-back', ArrowLeft:'sight-prev', ArrowRight:'sight-next' }[e.code];
    if (id) { e.preventDefault(); document.getElementById(id).click(); }
    return;
  }
  if (e.code === 'Escape' && mode === 'photo') return ui.escape();
  if (mode !== 'walk' || e.metaKey || e.ctrlKey || e.altKey) return;
  if (MOVE[e.code]) { if (e.target.closest?.('button')) e.target.blur(); keys.add(e.code); unwatch(); steered = true; ui.moved(); e.preventDefault(); } me.running = e.shiftKey;
});
addEventListener('keyup', e => { keys.delete(e.code); me.running = e.shiftKey; }); addEventListener('blur', () => keys.clear());
function heading() {
  if (mode !== 'walk' || !keys.size) return null; let r = 0, f = 0; for (const c of keys) { r += MOVE[c][0]; f += MOVE[c][1]; } const l = Math.hypot(r, f); if (!l) return null;
  const s = Math.sin(follow.yaw), c = Math.cos(follow.yaw); return [(-s * f + c * r) / l, (-c * f - s * r) / l];
}
const ray = new THREE.Raycaster(), fingers = new Map(); let travel = 0, pinch = 0, slide = false; canvas.addEventListener('contextmenu', e => e.preventDefault());
const freeing = () => mode === 'photo' && free;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); slide = e.button === 2 || e.shiftKey; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) travel = 0; else travel = 99; pinch = 0; });
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f || (mode !== 'walk' && mode !== 'view' && !freeing())) return; const dx = e.clientX - f[0], dy = e.clientY - f[1]; fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch && d > 0) (freeing() ? mine : mode === 'view' ? views : follow).zoom(pinch / d); pinch = d; if (freeing()) { mine.shift(dx / 2, dy / 2, lensPerPx()); ui.adjusted(); } return; }
  if (mode === 'view') { views.drag(dx,dy); return; }
  if (freeing()) { slide ? mine.shift(dx, dy, lensPerPx()) : (mine.orbit(dx, dy), turn()); ui.adjusted(); return; }
  travel += Math.hypot(dx, dy); if (travel > 7) { unwatch(); follow.drag(dx * 0.0052, dy * 0.0042); ui.looked(); }
});
const lensPerPx = () => THREE.MathUtils.degToRad(composed(0).fov) / frame.h;
const lift = e => {
  const had = fingers.delete(e.pointerId); pinch = 0; if (had && freeing() && !fingers.size) net.touch(); if (!had || e.type === 'pointercancel' || fingers.size || travel > 7 || mode !== 'walk') return;
  const who = others.pick(e.clientX, e.clientY, camera); if (who) return ui.who(who.id, who.name); ui.who(null);
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
  const o = ray.ray.origin, d = ray.ray.direction; let t = d.y < -0.02 ? -o.y / d.y : 1e9, flat = Math.hypot(d.x, d.z) || 1;
  if (t * flat > 45) t = 18 / flat; // tapping the tree or the sky: stroll that way
  const end = me.goTo(o.x + d.x * t, o.z + d.z * t); if (end) { unwatch(); pin.position.set(end[0], 0.04, end[1]); pin.visible = true; steered = true; ui.moved(); net.touch(); }
};
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', e => { if (mode === 'view') views.zoom(Math.exp(e.deltaY * .0012)); else if (mode === 'walk') follow.zoom(Math.exp(e.deltaY * 0.0012)); else if (freeing()) { mine.zoom(Math.exp(e.deltaY * 0.0012)); ui.adjusted(); } e.preventDefault(); }, { passive: false });

/* ---------- size and adaptive resolution ---------- */
let dpr = Math.min(devicePixelRatio || 1, Q.dpr);
function size() {
  const w = innerWidth, h = innerHeight; if (!w || !h) return;
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); composer.setPixelRatio(dpr); composer.setSize(w, h);
  camera.aspect = w / h; common.uResY.value = h * dpr;
}
// Resizing clears the canvas, so it waits for the start of the next frame: done after drawing, that frame would show black.
let stale = false, wide = innerWidth, high = innerHeight;
addEventListener('resize', () => { if (innerWidth === wide && innerHeight === high) return; wide = innerWidth; high = innerHeight; stale = true; layout(); }); size(); layout();

const stats = { tier, build: [t1 - t0, t2 - t1, performance.now() - t2, t0], fps: 0, dpr: () => dpr };
let last = performance.now(), acc = 0, frames = 0, warm = 0, T = 0; const tried = { from: 0, fps: 0, slow: 0, done: false };
function tick(now) {
  if (stale) { stale = false; size(); }
  const raw = (now - last) / 1000, dt = Math.min(raw, 0.05); last = now; T += dt;
  common.uTime.value = T; updateSaks(); runCeremony(raw);
  const h = heading(); me.update(dt, h);
  if (!h !== !steer || (h && (h[0] * steer.h[0] + h[1] * steer.h[1] < 0.94 || T - steer.t > 3 || steer.r !== me.running))) { steer = h && { h, t: T, r: me.running }; net.touch(); }
  frameCamera(dt); me.avatar.setLod(mode !== 'walk' || follow.d < 3 ? 0 : 1); others.update(dt, camera.position, { x: me.x, z: me.z, spread, spot: spot.id, free: freeing(), view: mode === 'view' || mode === 'dress' }, mode === 'photo' ? team : null);
  if (pin.visible) { pin.material.opacity = 0.55 + 0.45 * Math.sin(T * 6); if (!me.path.length) pin.visible = false; }
  const focus = mode === 'view' ? { x:camera.position.x, z:camera.position.z, view:views.current.iceLevel ? "skating" : views.current.photo } :
    { x:me.x, z:me.z, photo:mode === 'photo', taxi:atSpot() && spot.id==='taxi', spread }; if (focus && watching) focus.watch = true;
  people.update(dt, camera.position, focus); people.sort(camera, 4.6, false);
  life.update(dt, T, { x: me.x, z: me.z, cx: camera.position.x, cz: camera.position.z });
  fill.position.copy(camera.position); fill.position.y += 0.5; if (mode === 'dress') { fill.position.x -= 1.1; fill.position.y += 0.35; } fill.intensity = lerp(fill.intensity, mode === 'walk' || mode === 'view' ? 2.4 : mode === 'photo' ? (free ? 36 * Math.min(1.3, Math.max(0.1, (mine.d / 5) ** 1.6)) : 36) : 17, 1 - Math.exp(-5 * dt));
  // the lens can pass right by the visitor on its way to another spot: dim the fill up close, or they turn white
  if (mode === 'photo' && !free) fill.intensity = Math.min(fill.intensity, 4 * ((camera.position.x - me.x) ** 2 + (camera.position.y - 1.3) ** 2 + (camera.position.z - me.z) ** 2));
  markers.visible = mode === 'walk' && !watching;
  if (mode === 'walk') { markers.fadeLabels(camera.position); const n = nearestSpot(me.x, me.z); ui.near(Math.hypot(n.entry[0] - me.x, n.entry[1] - me.z) < 2.6 ? n : null); }
  snow.m.uniforms.uA.value = lerp(snow.m.uniforms.uA.value, snow.target, 0.03); snow.o.visible = snow.m.uniforms.uA.value > 0.01;
  const seeIce = cur.p.z < 45 || cur.p.y > 6;
  mirrors[1].userData.on = seeIce; mirrors[0].userData.skip = [...(mode === 'dress' ? [me.avatar.root] : []), ...[...others.list.values()].filter(o => o.w?.avatar.lod === 2).map(o => o.w.avatar.root)]; for (const o of rinkOnly) o.visible = seeIce; // ice is hidden from the gardens
  composer.render(dt);
  if (raw < 0.5) { acc += raw; frames++; }
  if (acc > 1.5) { // keep it fluid: trade resolution for frame rate
    stats.fps = frames / acc; acc = frames = 0;
    if (++warm > 4 && !params.has('fixed') && !tried.done) {
      const f = stats.fps, floor = phone ? 1.25 : 0.8, go = d => { dpr = d; stale = true; };
      // a smaller picture stays only if it really ran faster; otherwise the wait is elsewhere, so put it back and stop trying
      if (tried.from) { const { from, fps } = tried; tried.from = 0; if (f < fps * 1.12) { tried.done = true; go(from); } }
      else if (f < (phone ? 24 : 27) && dpr > floor) { if (++tried.slow > 1) { tried.slow = 0; tried.from = dpr; tried.fps = f; go(Math.max(floor, dpr * 0.8)); } }
      else tried.slow = 0;
    }
  }
}
// The page cannot repaint while the graphics card builds effects or draws the first frame, so the line saying what is
// happening goes up before each (the first in index.html). Building in small batches would show progress but takes 3-5 s longer.
const step = (p, text) => new Promise(ok => { $('#veil i').style.setProperty('--p', p); if (text) $('#veil p').textContent = text; requestAnimationFrame(() => requestAnimationFrame(ok)); });
(async () => {
  stats.compile = performance.now();
  // effects are built for whatever they are drawn into: aim at the composer's buffer, or nearly every one is built again on the first frame
  renderer.setRenderTarget(composer.readBuffer); const building = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null);
  await building.catch(() => {}); stats.compiled = performance.now();
  await step(0.85, L('就快好了，正在点亮最后几盏灯', 'Almost there. Lighting the last few bulbs'));
  last = performance.now(); renderer.setAnimationLoop(tick);
  await step(1); stats.ready = performance.now(); $('#veil').classList.add('off');
})();
wire(scene); aim(0); cur.p.set(0, 3.2, 92); cur.t.set(0, 3, 60); cur.fov = 50; blendFrom(4); ui.mode('dress');
if (params.has('debug')) window.__s = { THREE, scene, camera, renderer, composer, bloom, grade, stats, me, follow, ui, people, tick, setMode, shoot, net, others, music, shutter, mine, ceremony, lightTree };
