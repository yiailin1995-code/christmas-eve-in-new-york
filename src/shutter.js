/* The sound of taking a picture: a camera going off.
   A real recording (CC0, cut by tools/shutter.py). It has its own audio context, so it still plays when the music is off. */
const SOUND = new URL('../assets/shutter.wav', import.meta.url);
export class Shutter {
  // call inside a tap or click, or browsers keep it silent
  ready() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ac ||= new AC(); if (this.ac.state !== 'running') this.ac.resume().catch(() => {});
    if (!this.buffer && !this.loading) this.loading = fetch(SOUND).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(b => new Promise((ok, no) => this.ac.decodeAudioData(b, ok, no))).then(b => { this.buffer = b; }).catch(e => console.warn('shutter sound', e)).finally(() => { this.loading = null; });
  }
  play() { if (!this.buffer || this.ac.state !== 'running') return; const s = this.ac.createBufferSource(); s.buffer = this.buffer; s.connect(this.ac.destination); s.start(); }
}
