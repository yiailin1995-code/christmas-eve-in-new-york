/* Background music, played live by Web Audio: public-domain carols in a bright 60s Christmas-pop dress.
   Melody tokens are note:beats, chords are per bar (two names = half a bar each). */
import { BGM_URL } from './config.js';

const VERSE = ['G4:1 E5:1 D5:1 C5:1 G4:3 G4:.5 G4:.5 G4:1 E5:1 D5:1 C5:1 A4:4 A4:1 F5:1 E5:1 D5:1 B4:4 G5:1 G5:1 F5:1 D5:1 E5:4 G4:1 E5:1 D5:1 C5:1 G4:4 G4:1 E5:1 D5:1 C5:1 A4:3 A4:1 A4:1 F5:1 E5:1 D5:1 G5:1 G5:1 G5:1 G5:1 A5:1 G5:1 F5:1 D5:1 C5:2 G5:2', 'C|C|C|F|F Dm|G|G7|C|C|Am|C|F|Dm|G|G7|C G'];
const CHORUS = ['E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4', 'C|Am|C|C7|F|C Am|D7|G G7|C|Am|C|C7|F|C Am|G7|C'];
const DECK = ['G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 D5:1.5 E5:.5 F5:1 D5:1 E5:1.5 F5:.5 G5:1 D5:1 E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1 B5:1 A5:1 G5:2 G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5:1 D5:1 C5:2', 'C|Am|G7 C|G C|C|Am|G7 C|G C|G7|C G|C D7|D7 G|C|Am|F C|G7 C'];
const JOY = ['C6:2 B5:1.5 A5:.5 G5:3 F5:1 E5:2 D5:2 C5:3 G5:1 A5:3 A5:1 B5:3 B5:1 C6:3 C6:1 C6:1 B5:1 A5:1 G5:1 G5:1.5 F5:.5 E5:1 C6:1 C6:1 B5:1 A5:1 G5:1 G5:1.5 F5:.5 E5:1 E5:1 E5:1 E5:1 E5:1 E5:.5 F5:.5 G5:3 F5:.5 E5:.5 D5:1 D5:1 D5:1 D5:.5 E5:.5 F5:3 E5:.5 D5:.5 C5:1 C6:2 A5:1 G5:1.5 F5:.5 E5:1 F5:1 E5:2 D5:2 C5:8', 'C G|C F|C G7|C|F|G|C|C F|C|C F|C|C|C7|G|G7|C F|C|C G7|C|C G7'];
const INTRO = ['G5:.5 C6:.5 E6:.5 C6:.5 G5:.5 C6:.5 E6:1 A5:.5 C6:.5 E6:.5 C6:.5 A5:.5 C6:.5 E6:1 A5:.5 C6:.5 F6:.5 C6:.5 A5:.5 D6:.5 F6:1 G5:.5 B5:.5 D6:.5 F6:.5 G6:2', 'C|Am|F Dm|G7'];
// [song, semitones up, arrangement 0 music box · 1 verse · 2 full band, lead voice]
const FORM = [[INTRO, 0, 0, 'bell'], [VERSE, 0, 1, 'keys'], [CHORUS, 0, 2, 'both'], [DECK, 0, 1, 'bell'], [DECK, 2, 2, 'both'], [INTRO, 2, 0, 'bell'], [JOY, 2, 2, 'both'], [VERSE, 0, 1, 'bell'], [CHORUS, 2, 2, 'both']];
const BPM = 150, BEAT = 60 / BPM, STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, CHORD = { C: [0, 4, 7, 12], C7: [0, 4, 7, 10], Am: [9, 12, 16, 21], F: [5, 9, 12, 17], Dm: [2, 5, 9, 14], D7: [2, 6, 9, 12], G: [7, 11, 14, 19], G7: [7, 11, 14, 17] };
const midi = n => STEP[n[0]] + (n[1] === '#' ? 1 : 0) + 12 * (Number(n.at(-1)) + 1), hz = m => 440 * 2 ** ((m - 69) / 12);
const swing = b => { const i = Math.floor(b), f = b - i; return (i + (f < 0.5 ? f * 1.2 : 0.6 + (f - 0.5) * 0.8)) * BEAT; };

// every note of the whole medley, sorted by time
export function score() {
  const ev = [], marks = []; let at = 0; const put = (beat, kind, ...a) => ev.push({ t: at + swing(beat), kind, a });
  for (const [[tune, changes], up, style, lead] of FORM) {
    marks.push(at); const bars = changes.split('|'), n = bars.length; let b = 0;
    for (const tok of tune.split(' ')) { const [name, d] = tok.split(':'), m = midi(name) + up, len = +d * BEAT; if (lead !== 'keys') put(b, 'bell', m + (style ? 12 : 0), style === 2 ? 0.15 : 0.2); if (lead !== 'bell') { put(b, 'keys', m, len * 0.95, 0.17); if (style === 2) put(b, 'brass', m - 12, len * 0.85, 0.055); } b += +d; }
    bars.forEach((bar, i) => {
      const names = bar.split(' '), o = i * 4, chord = k => CHORD[names[Math.min(names.length - 1, Math.floor((k / 4) * names.length))]].map(v => v + 48 + up);
      if (!style) { const c = chord(0); put(o, 'pad', c, 4 * BEAT, 0.035); put(o, 'bass', c[0] - 12, 3.6 * BEAT, 0.16); for (const k of [0, 2]) put(o + k, 'sleigh', 0.05); return; }
      for (let k = 0; k < 4; k++) { const c = chord(k); put(o + k, 'bass', [c[0], c[1], c[2], c[1]][k] - 12, BEAT * 0.9, 0.3); put(o + k, 'sleigh', k % 2 ? 0.13 : 0.085); put(o + k + 0.5, 'sleigh', 0.05); if (style === 2 || k % 2) put(o + k, 'stab', c.map(v => v + 12), 0.2, style === 2 ? 0.05 : 0.04); if (style === 2 && k === 2) put(o + k + 0.5, 'stab', c.map(v => v + 12), 0.16, 0.045); }
      put(o, 'kick', 0.5); put(o + 2, 'kick', 0.42); if (style === 2) put(o + 2.5, 'kick', 0.3); put(o + 1, 'snare', style === 2 ? 0.2 : 0.1); put(o + 3, 'snare', style === 2 ? 0.22 : 0.11);
      if (style === 2) names.forEach((_, q) => put(o + (q * 4) / names.length, 'pad', chord((q * 4) / names.length).map(v => v + 12), (4 / names.length) * BEAT, 0.022));
      if (i === n - 1) for (let k = 0; k < 4; k++) put(o + 3 + k * 0.25, 'snare', 0.08 + k * 0.04);
    });
    at += n * 4 * BEAT;
  }
  return { ev: ev.sort((a, b) => a.t - b.t), length: at, marks };
}

export function band(ac, out) {
  const bus = ac.createGain(), wet = ac.createGain(), room = ac.createConvolver(), squash = ac.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 3; bus.gain.value = 0.8; wet.gain.value = 0.2;
  const len = Math.floor(ac.sampleRate * 1.9), ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let s = 0; for (let i = 0; i < len; i++) { s += ((Math.random() * 2 - 1) * (1 - i / len) ** 3.2 - s) * 0.45; d[i] = s; } } room.buffer = ir; bus.connect(squash); bus.connect(room).connect(wet).connect(squash); squash.connect(out);
  const hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const env = (t, peak, decay, attack = 0.003) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); g.connect(bus); return g; };
  const osc = (type, f, t, d, to, cents = 0) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = cents; o.connect(to); o.start(t); o.stop(t + d + 0.05); return o; };
  const filter = (type, f, q, to) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
  const noise = (t, d, to) => { const s = ac.createBufferSource(); s.buffer = hiss; s.connect(to); s.start(t, Math.random() * 0.5, d + 0.05); };
  const held = (t, peak, d, a = 0.06) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + Math.max(a, d - 0.08)); g.gain.linearRampToValueAtTime(0, t + d + 0.1); g.connect(bus); return g; };
  return {
    bell(t, m, v) { const f = hz(m); osc('sine', f, t, 1.3, env(t, v, 1.3)); osc('sine', f * 2.756, t, 0.4, env(t, v * 0.35, 0.4)); osc('sine', f * 5.4, t, 0.12, env(t, v * 0.16, 0.12)); },
    keys(t, m, d, v) { const f = hz(m), g = env(t, v, Math.max(0.5, d * 1.3)), l = filter('lowpass', 3400, 0.4, g); osc('triangle', f, t, 1.6 + d, l); osc('sawtooth', f, t, 1.6 + d, filter('lowpass', f * 3, 0.3, env(t, v * 0.3, 0.3)), 4); osc('sine', f * 2, t, 0.5, env(t, v * 0.25, 0.5)); },
    stab(t, c, d, v) { for (const m of c) osc('triangle', hz(m), t, d + 0.15, filter('lowpass', 2600, 0.5, env(t, v, d + 0.12))); },
    brass(t, m, d, v) { const l = filter('lowpass', 700, 1, held(t, v, d, 0.03)); l.frequency.setValueAtTime(700, t); l.frequency.linearRampToValueAtTime(2300, t + 0.07); osc('sawtooth', hz(m), t, d + 0.1, l, -6); osc('sawtooth', hz(m), t, d + 0.1, l, 6); },
    pad(t, c, d, v) { const l = filter('lowpass', 1500, 0.3, held(t, v, d, 0.18)); for (const m of c) { osc('sawtooth', hz(m), t, d + 0.1, l, -8); osc('sawtooth', hz(m), t, d + 0.1, l, 8); } },
    bass(t, m, d, v) { const g = env(t, v, d + 0.12, 0.008), l = filter('lowpass', 620, 0.6, g); osc('triangle', hz(m), t, d + 0.2, l); osc('sine', hz(m), t, d + 0.2, g); },
    kick(t, v) { const o = osc('sine', 120, t, 0.2, env(t, v, 0.18)); o.frequency.setValueAtTime(125, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.1); },
    snare(t, v) { noise(t, 0.16, filter('bandpass', 2100, 0.6, env(t, v, 0.15))); osc('triangle', 190, t, 0.07, env(t, v * 0.5, 0.07)); },
    sleigh(t, v) { const g = env(t, v, 0.13, 0.006); noise(t, 0.14, filter('bandpass', 7600, 2.2, g)); for (const f of [4210, 5380, 6870]) osc('sine', f * (0.995 + Math.random() * 0.01), t, 0.14, env(t, v * 0.16, 0.13)); },
  };
}

export class Music {
  constructor() { this.on = true; this.ac = null; this.timer = 0; this.tries = 0; document.addEventListener('visibilitychange', () => { if (!this.ac) return; if (document.hidden) { this.file?.pause(); this.ac.suspend(); } else this.wake(); });
    // a call, a video or another app can take the sound away without handing it back: any touch brings it back
    for (const e of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(e, () => this.wake(true), { capture: true, passive: true });
    window.addEventListener('pageshow', () => this.wake()); window.addEventListener('focus', () => this.wake());
  }
  wake(touched) {
    const ac = this.ac; if (!ac || !this.on || document.hidden) return; if (touched) this.tries = 0; // a few tries unasked, then wait for a touch: never fight another app over the sound
    if (ac.state !== 'running') { ac.resume().catch(() => {}); this.file?.play().catch(() => {}); this.seen = null; return; }
    // iOS can also say "running" while its clock stands still; pausing and resuming gets it going again
    if (!touched) return; const now = performance.now(), seen = this.seen;
    if (seen && now - seen.at < 1000) return;
    if (seen && ac.currentTime === seen.t) { this.seen = null; ac.suspend().then(() => { if (this.on && !document.hidden) return ac.resume(); }).catch(() => {}); } else this.seen = { at: now, t: ac.currentTime };
  }
  // iPhones silence web music when the ring switch is off, though videos still play; ask to be treated like a video (iOS 16.4+)
  session(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* not allowed here */ } }
  // must first run inside a tap or click, or browsers keep it silent
  play() {
    this.on = true; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.session('playback');
    if (!this.ac) { this.ac = new AC(); this.out = this.ac.createGain(); this.out.gain.value = 0; this.out.connect(this.ac.destination); if (BGM_URL) { this.file = new Audio(BGM_URL); this.file.loop = true; this.ac.createMediaElementSource(this.file).connect(this.out); } else this.players = band(this.ac, this.out); this.score = score(); this.i = 0; this.base = this.ac.currentTime + 0.5; this.ac.addEventListener?.('statechange', () => { if (this.ac.state !== 'running' && this.tries++ < 3) setTimeout(() => this.wake(), 400); }); if (!this.file) this.timer = setInterval(() => this.feed(), 120); }
    this.ac.resume().catch(() => {}); this.fade(0.5, 1.6); this.file ? this.file.play().catch(() => {}) : this.feed();
  }
  stop() { this.on = false; if (!this.ac) return; this.fade(0, 0.35); setTimeout(() => { if (!this.on) { this.file?.pause(); this.ac.suspend(); this.session('auto'); } }, 450); }
  fade(v, s) { const g = this.out.gain, t = this.ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + s); }
  // the tree lighting: fade out for the countdown, come back with the full band when the star lights up
  hush(s) { this.hushed = true; if (this.ac && this.on) this.fade(0, s); clearTimeout(this.back); }
  finale() {
    if (!this.hushed) return; this.hushed = false; if (!this.ac || !this.on) return;
    if (!this.file && this.score) { const at = this.score.marks[2]; this.base = this.ac.currentTime + 0.06 - at; this.i = this.score.ev.findIndex(e => e.t >= at - 0.001); }
    this.fade(0.5, 0.05); if (!this.file) this.feed();
  }
  unhush() { if (!this.hushed) return; this.hushed = false; if (this.ac && this.on) this.fade(0.5, 1.2); }
  feed() {
    if (this.hushed && this.out.gain.value < 0.01) return;
    const { ev, length } = this.score, now = this.ac.currentTime; if (this.ac.state !== 'running') return;
    for (;;) { const e = ev[this.i], t = this.base + e.t; if (t > now + 0.7) break; if (t > now - 0.05) this.players[e.kind](Math.max(t, now), ...e.a); if (++this.i === ev.length) { this.i = 0; this.base += length; } }
  }
}
