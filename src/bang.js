/* Real fireworks: six CC0 recordings (see credits.html) cut by tools/fireworks.mjs into one file.
   Fetched only when a ceremony begins, a quarter of a minute before the first shell. */
const SOUND = new URL('../assets/fireworks.m4a', import.meta.url), HEAD = .0693; // where the first loud sample was before encoding
// start, length, level
const CLIPS = {
  heavy1: [0, 2.483, 0.66], heavy2: [2.603, 2.912, 1.31], heavy3: [5.635, 1.196, 0.61], finale: [6.951, 2.151, 0.66],
  shell1: [9.221, 3.541, 0.98], shell2: [12.882, 1.325, 0.64], pop1: [14.327, 1.193, 1.69], pop2: [15.64, 1.055, 1.73], pop3: [16.815, 0.813, 1.7],
  whistle1: [17.749, 1.14, 0.57], whistle2: [19.009, 0.9, 0.44], whistle3: [20.029, 1.3, 0.41], whistle4: [21.449, 1.22, 0.41], whistle5: [22.789, 1.48, 0.77],
  thump: [24.389, 0.404, 2.01], crackle: [24.912, 1.75, 1.07],
};
export const load = ac => fetch(SOUND).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(buffer => {
  const d = buffer.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .3) i++;
  return { buffer, shift: Math.max(0, Math.min(.1, i / buffer.sampleRate - HEAD)) }; // some browsers keep the encoder's few silent milliseconds
});
// one clip on its own; rate also stretches it
export function clip(ac, { buffer, shift }, name, t, rate) {
  const [at, len, level] = CLIPS[name], s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = level; s.connect(g); s.start(t, at + shift, len); return { out: g, level: g.gain };
}

// what comes back from the towers: a few separate slaps, then a long dark wash
export function street(ac) {
  const sr = ac.sampleRate, b = ac.createBuffer(2, sr * 3.2, sr), R = Math.random;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let p = 0, q = 0;
    for (let i = 0; i < d.length; i++) { const t = i / sr, k = 1 - Math.exp(-6.283 * (2100 * Math.exp(-t / .55) + 240) / sr); p += k * (R() * 2 - 1 - p); q += k * (p - q); d[i] = q * Math.min(1, t / .07) * Math.exp(-t / .62) * .16; }
    for (const at of [.047, .083, .131, .190, .262, .355, .47, .63]) { const s = Math.floor((at + (R() - .5) * .024) * sr), v = .85 * Math.exp(-at / .30) * (.7 + .4 * R()), w = Math.floor(sr * (.0007 + at * .004)); for (let j = 0; j < w * 4; j++) d[s + j] += (v / w) * Math.exp(-j / w) * (1 + .6 * (R() * 2 - 1)) * 2.2; }
  }
  return b;
}
