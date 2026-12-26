import { URL_, KEY } from './config.js';

/* Everyone in a plaza shares one channel. We send where someone is heading, never a
   stream of positions: each message is delivered to everyone, and all of those count. */
const uuid = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = [...b].map(v => v.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };
const load = () => (load.p ??= new Promise((ok, no) => { if (window.supabase) return ok(window.supabase); const s = document.createElement('script'); s.src = new URL('../vendor/supabase.js', import.meta.url).href; s.onload = () => ok(window.supabase); s.onerror = () => { load.p = null; s.remove(); no(new Error('offline')); }; document.head.append(s); }));
const IDLE_MS = 5 * 60e3;

export class Net {
  // h: { who(), mine(), people(map), state(id, s), event(name, payload), status() }
  constructor(h) {
    this.h = h; this.sid = uuid(); this.id = uuid().slice(0, 13); this.status = 'idle'; this.room = null; this.online = 0; this.people = new Map(); this.early = new Map(); this.last = 0; this.active = false; this.gen = 0;
    addEventListener('pagehide', () => this.bye());
    addEventListener('pageshow', e => { if (e.persisted && this.active) this.resume(); });
    document.addEventListener('visibilitychange', () => {
      clearTimeout(this.away); if (!this.active) return;
      if (document.hidden) this.away = setTimeout(() => this.bye(), IDLE_MS); else this.resume();
    });
    addEventListener('online', () => this.active && this.resume());
  }
  start(want) { if (this.active || !URL_ || !KEY) return; this.active = true; this.want = want; this.mark('connecting'); this.beat(); }
  resume() { clearTimeout(this.timer); this.beat(); }
  mark(s) { this.status = s; this.h.status(); }
  async beat() {
    clearTimeout(this.timer); const gen = ++this.gen; let wait = 45e3;
    try {
      const lib = await load();
      this.db ??= lib.createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
      const { data, error } = await this.db.rpc('plaza_checkin', { p_sid: this.sid, p_want: this.want ?? null });
      if (error) throw error; if (gen !== this.gen) return;
      this.online = data.online;
      if (data.full) { this.drop(); this.mark('full'); wait = 20e3; } else if (data.room !== this.room || !this.ch) this.join(data.room); else { this.h.status(); this.touch(); }
    } catch { if (gen !== this.gen) return; if (this.status !== 'live') this.mark('offline'); wait = 12e3; }
    this.timer = setTimeout(() => this.beat(), wait);
  }
  join(room) {
    this.drop(); this.room = this.want = room;
    const ch = (this.ch = this.db.channel(`plaza:${room}`, { config: { presence: { key: this.id }, broadcast: { self: false } } })), ok = f => m => { if (ch === this.ch) f(m); };
    ch.on('presence', { event: 'sync' }, ok(() => this.sync()));
    ch.on('broadcast', { event: 's' }, ok(m => this.take(m.payload?.id, m.payload)));
    ch.on('broadcast', { event: 'all' }, ok(m => { clearTimeout(this.brief); if (Array.isArray(m.payload?.l)) for (const s of m.payload.l.slice(0, 20)) this.take(s?.id, s); }));
    for (const e of ['hi', 'ask', 'snap', 'came']) ch.on('broadcast', { event: e }, ok(m => { if (this.people.has(m.payload?.id)) this.h.event(e, m.payload); }));
    ch.subscribe(ok(s => { if (s === 'SUBSCRIBED') { this.since ??= Date.now(); this.mark('live'); this.announce(); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') this.mark('offline'); }));
  }
  take(id, s) {
    if (typeof id !== 'string' || id === this.id || !s) return;
    if (this.people.has(id)) this.h.state(id, s); else { if (this.early.size > 40) this.early.clear(); this.early.set(id, s); } // can arrive before the arrival itself
  }
  get alone() { return ![...this.people.keys()].some(id => id !== this.id); }
  announce() { if (this.status !== 'live') return; const { x, z, r } = this.h.mine(); this.ch.track({ ...this.h.who(), t: this.since, x, z, r }); this.touch(); }
  sync() {
    const before = this.people, now = new Map(), raw = this.ch.presenceState();
    for (const id in raw) now.set(id, raw[id].at(-1));
    const solo = this.alone; this.people = now; this.h.people(now); this.h.status();
    for (const [id, s] of this.early) if (now.has(id)) { this.early.delete(id); this.h.state(id, s); }
    if (solo && !this.alone) this.touch();
    // whoever has been here longest tells newcomers where everyone is; the next two step in if that person has gone quiet
    if (before.has(this.id) && [...now.keys()].some(id => !before.has(id))) {
      const rank = [...before].filter(([id]) => now.has(id)).sort((a, b) => (a[1].t - b[1].t) || (a[0] < b[0] ? -1 : 1)).findIndex(([id]) => id === this.id);
      if (rank >= 0 && rank < 3) { clearTimeout(this.brief); this.brief = setTimeout(() => this.send('all', { l: [{ id: this.id, ...this.h.mine() }, ...this.h.seen()] }), 350 + rank * 1000); }
    }
  }
  send(event, payload) { if (this.status === 'live' && !this.alone) this.ch.send({ type: 'broadcast', event, payload: { id: this.id, ...payload } }); }
  // my state changed: send the latest, spaced out further when the plaza is busy
  touch() {
    if (this.queued || this.status !== 'live') return; const gap = Math.max(450, this.people.size * 150);
    this.queued = setTimeout(() => { this.queued = 0; this.last = Date.now(); this.send('s', this.h.mine()); }, Math.max(0, this.last + gap - Date.now()));
  }
  async stamp() { // running number for the postcard, or null when unavailable
    if (this.status !== 'live') return null;
    const ask = this.db.rpc('plaza_stamp', { p_sid: this.sid }).then(r => (r.error ? null : r.data), () => null);
    return Promise.race([ask, new Promise(r => setTimeout(r, 2500, null))]);
  }
  drop() { if (this.ch) { const c = this.ch; this.ch = null; this.db.removeChannel(c); } clearTimeout(this.queued); this.queued = 0; this.early.clear(); this.room = null; if (this.people.size) { this.people = new Map(); this.h.people(this.people); } }
  bye() {
    if (!this.db) return; this.gen++; clearTimeout(this.timer); this.drop();
    fetch(`${URL_}/rest/v1/rpc/plaza_leave`, { method: 'POST', keepalive: true, headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_sid: this.sid }) }).catch(() => {});
  }
}
