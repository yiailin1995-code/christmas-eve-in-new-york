import { L } from './lang.js';
import * as THREE from 'three';
import { Walker } from './player.js';
import { POSES } from './avatar.js';
import { SPOTS } from './photo.js';
import { FIFTH } from './world.js';

export const tidyName = n => String(n ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim().slice(0, 12) || L('旅人', 'Visitor');
const num = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);
export const GAP = 0.68, TEAM = 5;

function tag(name) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), font = '600 34px "PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif'; x.font = font;
  c.width = Math.ceil(x.measureText(name).width) + 44; c.height = 60; x.font = font; x.fillStyle = 'rgba(16,13,26,.74)'; x.beginPath(); x.roundRect(2, 2, c.width - 4, 56, 28); x.fill();
  x.fillStyle = '#fff4df'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, c.width / 2, 31);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
  s.scale.set((c.width / 60) * 0.23, 0.23, 1); s.position.y = 2.02; return s;
}

/* Where number i of n stands at a photo spot: side by side, facing the lens */
export function place(spot, i, n, back) {
  const dx = spot.c[0] - spot.s[0], dz = spot.c[2] - spot.s[1], l = Math.hypot(dx, dz);
  // The cab is beside the first two visitors. Additional friends line up away from its bonnet.
  const o = (i - (n - 1) / 2) * GAP + (spot.group?.shift ?? 0) * Math.max(n - 2, 0);
  return [spot.s[0] + (dz / l) * o, spot.s[1] - (dx / l) * o, spot.ry + (back ? Math.PI + 0.25 : 0)];
}

/* The other real visitors in this plaza */
export class Others {
  constructor(scene) { this.g = new THREE.Group(); this.list = new Map(); this.muted = new Set(); scene.add(this.g); }
  sync(people, myId) {
    for (const [id, o] of this.list) if (!people.has(id)) { this.g.remove(o.w.avatar.root); o.label.material.map.dispose(); o.label.material.dispose(); o.w.avatar.dispose(); this.list.delete(id); }
    for (const [id, p] of people) {
      if (id === myId) continue; let o = this.list.get(id); const look = JSON.stringify(p.l ?? null), name = tidyName(p.n);
      if (!o) { o = { id, w: new Walker(p.l), p: null, look }; o.w.place(num(p.x, -31, 31) ?? 0, num(p.z, -24, FIFTH.walkEnd) ?? 80, num(p.r, -99, 99) ?? 0); this.g.add(o.w.avatar.root); this.list.set(id, o); } else if (o.look !== look) { o.w.avatar.setLook(p.l); o.look = look; }
      if (o.name !== name) { if (o.label) o.w.avatar.root.remove(o.label); o.name = name; o.label = tag(name); o.label.layers.set(1); o.w.avatar.root.add(o.label); }
      if (!o.set) { o.set = true; o.w.avatar.root.traverse(c => c.layers.set(1)); } // like the crowd: skipped in reflections
    }
  }
  state(id, s) {
    const o = this.list.get(id), x = num(s.x, -31, 31), z = num(s.z, -24, FIFTH.walkEnd); if (!o || x === null || z === null) return;
    const r = num(s.r, -99, 99) ?? 0, a = Object.hasOwn(POSES, s.a) ? s.a : 'idle', was = o.p, w = o.w, spot = SPOTS.find(v => v.id === s.p?.s);
    o.p = spot ? { s: spot.id, t: num(s.p.t, 0, 1e15) ?? 0 } : null; o.a = a; w.hurry = !!s.h; o.heard = true;
    if (o.p) { w.stop(); if (w.avatar.action !== a) { w.avatar.action = a; w.avatar.t = 0; } return; } // arranged with the group
    if (was || Math.hypot(w.x - x, w.z - z) > 6) w.place(x, z, r);
    const tx = num(s.d?.[0], -31, 31) ?? x, tz = num(s.d?.[1], -24, FIFTH.walkEnd) ?? z, end = () => { if (!s.d) w.ry = r; if (w.avatar.action !== a) { w.avatar.action = a; w.avatar.t = 0; } };
    if (Math.hypot(w.x - tx, w.z - tz) > 0.25) w.goTo(tx, tz, end); else { w.stop(); end(); }
  }
  seen() { return [...this.list.values()].map(o => ({ id: o.id, x: +o.w.x.toFixed(2), z: +o.w.z.toFixed(2), r: +o.w.ry.toFixed(2), a: o.a ?? 'idle', p: o.p, d: o.w.path.at(-1)?.map(v => +v.toFixed(2)) ?? null })); }
  // everyone at a spot in order of arrival, split into groups that fit the frame
  teams(spotId, me) {
    const all = [...this.list.values()].filter(o => o.p?.s === spotId).map(o => ({ id: o.id, t: o.p.t, o })); if (me?.s === spotId) all.push({ id: me.id, t: me.t, me: true });
    all.sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)); const out = []; while (all.length) out.push(all.splice(0, TEAM)); return out;
  }
  // puts photo groups in line; returns my own group, if I'm in one
  arrange(me, putMe) {
    let mine = null;
    for (const spot of SPOTS) for (const team of this.teams(spot.id, me)) team.forEach((p, i) => {
      if (p.me) { mine = team; putMe(i, team.length); } else { const w = p.o.w, [x, z, r] = place(spot, i, team.length, POSES[w.avatar.action].back); if (w.x !== x || w.z !== z || w.ry !== r || w.y !== (spot.y ?? 0)) w.place(x, z, r, spot.y); p.o.team = team; }
    });
    return mine;
  }
  update(dt, cam, me, team) {
    const ax = me.x - cam.x, az = me.z - cam.z, L = ax * ax + az * az || 1;
    for (const o of this.list.values()) {
      const w = o.w; w.update(dt, null); const x = w.x - cam.x, z = w.z - cam.z, mate = team?.some(p => p.o === o); let show = !me.view && !this.muted.has(o.id) && Math.hypot(x, z) > 0.95;
      if (team && !mate && show) { const t = (x * ax + z * az) / L; if (o.p?.s === me.spot || Math.hypot(w.x - me.x, w.z - me.z) < 1.2 + me.spread || (t > 0 && t < 1.15 && Math.hypot(x - ax * t, z - az * t) < 1 + me.spread)) show = false; }
      if (me.free && show) { const t = (x * ax + z * az) / L; if (t > 0 && t < 0.92 && Math.hypot(x - ax * t, z - az * t) < 0.45) show = false; } // in front of the lens; friends beside you stay in the picture
      w.avatar.root.visible = show; const d = Math.hypot(x, z); o.label.visible = !team && !me.free && d < 24;
      if (show) w.avatar.setLod(mate || d < 2.6 ? 0 : d < (w.avatar.lod < 2 ? 6 : 5) ? 1 : 2);
    }
  }
  pick(px, py, camera) { // nearest visitor to a tap
    const v = new THREE.Vector3(); let best = null, bd = 1;
    for (const o of this.list.values()) {
      if (!o.w.avatar.root.visible) continue; const a = v.set(o.w.x, o.w.y + .95, o.w.z).project(camera).clone(); if (a.z > 1) continue; const top = v.set(o.w.x, o.w.y + 2.15, o.w.z).project(camera);
      const h = Math.max(26, (Math.abs(top.y - a.y) * innerHeight) / 2), d = Math.hypot((px - ((a.x + 1) / 2) * innerWidth) / Math.max(22, h * 0.45), (py - ((1 - a.y) / 2) * innerHeight) / h); if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
}
