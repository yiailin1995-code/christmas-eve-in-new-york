import * as THREE from 'three';
import { common, clamp, lerp } from './util.js';
import { buildFireworks, SHELLS, RISE } from './fireworks.js';
import { load, clip, street } from './bang.js';

/* The tree lighting. One clock drives lights, music, fireworks and lens, so any moment can be
   drawn on its own and everybody who starts at the same time sees the same thing. */
export const CUE = { count: 4, lit: 9, star: 12.2, fall: 12.8, color: 16.6, calm: 18.8, end: 35 };
export const EVERY = 10 * 60; // seconds between the shared ones, on the clock: 8:00, 8:10, 8:20 …
export const nextShared = () => EVERY - (Date.now() / 1000) % EVERY;
const ramp = (a, b, t) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const v = new THREE.Vector3();

export class Ceremony {
  // world: { tree, lamp, hemi, scene, bloom, grade }
  constructor(world, q, sound, ui) {
    this.w = world; this.sound = sound; this.ui = ui; this.t = null; this.mine = false; this.ended = 0; this.fire = buildFireworks(q); world.scene.add(this.fire.points);
    this.rest = { lamp: world.lamp.intensity, color: world.lamp.color.clone(), hemi: world.hemi.intensity, sky: world.hemi.color.clone(), env: world.scene.environmentIntensity, exp: world.grade.uniforms.uExp.value, bloom: world.bloom.strength, gain: world.tree.lights.material.uniforms.uGain.value, halo: world.tree.halo.material.opacity, aura: world.tree.aura.material.opacity };
  }
  get on() { return this.t !== null; }
  get dark() { return this.on && this.t < CUE.star; }
  start(mine, at = 0) { this.t = at; this.mine = mine; this.shown = null; this.sound.begin(at); this.ui.start(mine); }
  stop() { if (!this.on) return; this.t = null; this.ended = Date.now(); this.mine = false; this.sound.end(); this.ui.end(); this.draw(null); }
  update(dt) {
    if (!this.on) return; const was = this.t; this.t += dt; if (this.t >= CUE.end) return this.stop();
    const t = this.t, hit = c => was < c && t >= c;
    for (let i = 0; i < 5; i++) if (hit(CUE.count + i)) this.sound.tick(5 - i);
    if (hit(CUE.lit)) this.sound.rise(); if (hit(CUE.star)) this.sound.light();
    for (const [at, x, , , kind] of SHELLS) { if (hit(CUE.star + at - RISE)) this.sound.climb(x / 22); if (hit(CUE.star + at + .12)) this.sound.boom(x / 22, kind, kind === 'willow' && !x); }
    const n = t >= CUE.count && t < CUE.lit ? CUE.lit - Math.floor(t) : 0; if (n !== this.shown) { this.shown = n; this.ui.count(n); }
    this.draw(t);
  }
  draw(t) {
    const { tree, lamp, hemi, scene, bloom, grade } = this.w, r = this.rest, show = common.uShow.value, lit = common.uTreeLit.value;
    if (t === null) {
      show.set(-1, -99, 1, 0); common.uTrunk.value = common.uNight.value = 0; tree.lights.material.uniforms.uGain.value = r.gain; tree.strings.visible = false; tree.shine.value = 1; tree.aura.material.opacity = r.aura; tree.halo.material.opacity = r.halo; tree.halo.material.color.set(0xff9a4a);
      lit.set(1, 1, 1); this.fire.update(-99); lamp.intensity = r.lamp; lamp.color.copy(r.color); hemi.intensity = r.hemi; hemi.color.copy(r.sky); scene.environmentIntensity = r.env; grade.uniforms.uExp.value = r.exp; bloom.strength = r.bloom; return;
    }
    const out = ramp(.2, 2.6, t), up = clamp((t - CUE.lit) / (CUE.star - .2 - CUE.lit), 0, 1), fall = clamp((t - CUE.fall) / (CUE.color - .5 - CUE.fall), 0, 1), own = ramp(CUE.color, CUE.calm, t), flash = t < CUE.star ? 0 : Math.exp(-(t - CUE.star) * 1.7);
    show.x = t < CUE.lit ? -1 : lerp(1.2, 24.6, up * (.55 + .45 * up));
    show.y = t < 2.8 ? lerp(-2.5, 27, out) : t < CUE.fall ? 28 : lerp(26.5, -2.5, fall ** .9);
    show.z = t < 2.8 ? 1 : own;
    show.w = ramp(CUE.star, CUE.star + .5, t) * (1 - ramp(CUE.color + .6, CUE.calm, t));
    tree.lights.material.uniforms.uGain.value = r.gain * (1 + .30 * own * (t > CUE.color ? 1 - ramp(CUE.end - 4, CUE.end, t) : 0)); // at its best under the fireworks
    common.uNight.value = ramp(.2, 3.2, t) * (1 - ramp(CUE.end - 4, CUE.end - .4, t));
    const trunk = t < CUE.lit ? 0 : 1 - ramp(CUE.color, CUE.calm, t); common.uTrunk.value = trunk * (1 - .45 * fall); tree.strings.visible = trunk > 0;
    tree.shine.value = t < CUE.star ? Math.max(.035, 1 - ramp(1.6, 2.6, t)) : 1 + 1.6 * flash; tree.aura.material.opacity = r.aura * (t < CUE.star ? 1 - ramp(1.6, 2.6, t) : 1 + 4 * flash);
    // what the tree gives the plaza: amber, nothing, a cool white, amber again
    const before = t < 2.8 ? 1 - out : 0, cool = t < CUE.lit ? 0 : .10 * up + (t >= CUE.star ? .12 : 0) + .50 * fall + .4 * flash;
    lit.set(.52, 1.1, 2.3).multiplyScalar(cool * (1 - own)).addScalar(before + own).addScalar(.02);
    tree.halo.material.opacity = r.halo * Math.min(1.6, before + own + cool * (1 - own)); tree.halo.material.color.set(0xff9a4a); if (own < 1 && t > 2.8) tree.halo.material.color.lerp(v2c(.55, .72, 1), 1 - own);
    const burst = this.fire.update(t - CUE.star), b = common.uBurst.value, all = Math.min(1, before + own + cool);
    lamp.intensity = r.lamp * Math.max(.02, before + own + cool * .8 * (1 - own)); lamp.color.copy(r.color); if (own < 1 && t > 2.8) lamp.color.lerp(v2c(.62, .80, 1), 1 - own);
    hemi.color.copy(r.sky).lerp(v2c(b.x, b.y, b.z), Math.min(.75, burst * .75)); hemi.intensity = lerp(.30, r.hemi, all) + burst * .9;
    scene.environmentIntensity = lerp(.22, r.env, all); grade.uniforms.uExp.value = lerp(r.exp * .76, r.exp, all); bloom.strength = r.bloom + .18 * ramp(CUE.lit, CUE.star, t) * (1 - own) * (1 - .4 * fall) + .16 * Math.min(1, burst);
  }
}
const tmp = new THREE.Color(), v2c = (r, g, b) => tmp.setRGB(r, g, b);

/* Where the lens goes when you watch it as a scene: behind the visitor, low, looking up past them. */
export function ceremonyLens(t, me, portrait, out) {
  const push = ramp(1, CUE.star, t), wide = ramp(CUE.color, CUE.color + 3.5, t), settle = ramp(CUE.end - 3, CUE.end, t);
  const back = lerp(lerp(4.9, 4.4, push), 5, wide), side = portrait ? .5 : 1.1; // the gardens' first trees begin just behind
  out.p.set(clamp(me.x * .6 + side, -1.6, 1.6), lerp(1.75, 1.45, push), me.z + back);
  out.t.set(lerp(side * .4, 0, push), lerp(lerp(11.2, 12.6, push), portrait ? 17.5 : 16.6, wide) - settle * 2, 0);
  out.fov = portrait ? lerp(lerp(60, 55, push), 66, wide) : lerp(lerp(48, 44, push), 53, wide); out.sx = 0; out.sy = 0; return out;
}

/* Bells and the rising shimmer are made on the spot, the fireworks are recordings. They use the music's switch: music off means silence. */
export class CeremonySound {
  constructor(music) { this.m = music; }
  get ac() { return this.m.on && this.m.ac?.state === 'running' ? this.m.ac : null; }
  bus() { const ac = this.m.ac; if (!this.out) { this.out = ac.createGain(); level(ac, this.out, ac.destination); } return this.out; }
  get fx() { if (!this.ac) return null; return (this.k ??= effects(this.ac, this.bus())); }
  begin(at) { if (at < CUE.star - .5) this.m.hush(1.8); void this.fx; } // fetches the fireworks
  end() { this.m.unhush(); }
  tick(n) { this.fx?.tick(this.ac.currentTime, n); }
  rise() { this.fx?.rise(this.ac.currentTime, CUE.star - CUE.lit); }
  light() { this.fx?.light(this.ac.currentTime); this.m.finale(); }
  climb(pan) { this.fx?.climb(this.ac.currentTime, pan); }
  boom(...a) { this.fx?.boom(this.ac.currentTime, ...a); }
}
// five at once must not distort: a fast limiter, then a soft ceiling
export function level(ac, from, to) {
  const c = ac.createDynamicsCompressor(), end = ac.createGain(), roof = ac.createWaveShaper(); from.gain.value = .66; c.threshold.value = -8; c.ratio.value = 10; c.attack.value = .001; c.release.value = .18;
  end.gain.value = .31; roof.curve = Float32Array.from({ length: 2049 }, (_, i) => .62 * Math.tanh((i / 1024 - 1) * 2 / .62)); from.connect(c); c.connect(end); end.connect(roof); roof.connect(to);
}
export function effects(ac, out) {
  const hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const gain = (t, peak, attack, decay, to = out) => { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay); g.connect(to); return g; };
  const pan = x => { if (!ac.createStereoPanner) return out; const p = ac.createStereoPanner(); p.pan.value = clamp(x, -1, 1) * .7; p.connect(out); return p; };
  const tone = (type, f, t, d, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(t); o.stop(t + d); return o; };
  const noise = (t, d, kind, f, q, to) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = hiss; s.loop = true; b.type = kind; b.frequency.setValueAtTime(f, t); b.Q.value = q; s.connect(b); b.connect(to); s.start(t, Math.random()); s.stop(t + d); return b.frequency; };
  const bell = (t, f, v, d = 1.6) => { tone('sine', f, t, d + .1, gain(t, v, .004, d)); tone('sine', f * 2.756, t, .5, gain(t, v * .3, .003, .4)); tone('sine', f * 5.4, t, .2, gain(t, v * .12, .002, .14)); };
  let set = null, echo = null; const turn = {}, pick = list => list[(turn[list] = (turn[list] ?? -1) + 1) % list.length];
  const ready = load(ac).then(b => { set = b; }).catch(e => console.warn('fireworks sound', e));
  const hall = () => { if (!echo) { echo = ac.createConvolver(); echo.normalize = false; echo.buffer = street(ac); const g = ac.createGain(); g.gain.value = .10; echo.connect(g); g.connect(out); } return echo; };
  const play = (name, t, x, v, spread = .12) => { if (!set) return; const c = clip(ac, set, name, t, 1 + (Math.random() * 2 - 1) * spread); c.level.value *= v; c.out.connect(pan(x)); c.out.connect(hall()); };
  const HEAVY = ['heavy1', 'heavy2', 'heavy3'], SHELL = ['shell1', 'shell2'], POP = ['pop1', 'pop2', 'pop3'], WHISTLE = ['whistle3', 'whistle1', 'whistle5', 'whistle4', 'whistle2'];
  return {
    tick(t, n) { bell(t, n === 1 ? 784 : 523.25, .46, 1.1); tone('sine', 98, t, .3, gain(t, .5, .005, .22)); },
    rise(t, d) {
      const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + d * .94); g.gain.linearRampToValueAtTime(.0001, t + d); g.connect(out); noise(t, d, 'bandpass', 320, 1.1, g).exponentialRampToValueAtTime(5200, t + d);
      const up = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.3, 2637, 3136]; up.forEach((f, i) => bell(t + d * (i / up.length) ** .82, f, .09 + .010 * i, .7));
    },
    light(t) { for (const f of [523.25, 659.25, 783.99, 1046.5, 2093]) bell(t, f, .2, 2.8); play('shell1', t, 0, 1.2, 0); },
    climb(t, x) { play('thump', t, x, .3); if (Math.random() < .6) play(pick(WHISTLE), t + .12, x, .42, .1); },
    // last: the one in the middle of the closing salvo
    boom(t, x, kind, last) {
      play(last ? 'finale' : pick(kind === 'willow' ? HEAVY : kind === 'ring' ? POP : SHELL), t, x, kind === 'willow' ? 1.9 : kind === 'ring' ? 1.7 : 1.9, .08);
      if (kind === 'willow') play('crackle', t + 1.0, x, 1.1);
    },
    ready,
  };
}
