import * as THREE from 'three';
import { clamp } from './util.js';
import { Avatar } from './avatar.js';
import { walkable, findPath, cameraClear, sidewalkLensDistance } from './world.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/* Someone standing in the plaza. Takes a destination rather than a stream of
   positions, so the same class can play back other visitors later on. */
export class Walker {
  constructor(look) { this.avatar = new Avatar(look); this.x = 0; this.y = 0; this.z = 80; this.ry = Math.PI; this.path = []; this.running = false; this.onArrive = null; }
  place(x, z, ry, y = 0) { this.y = y; this.x = x; this.z = z; this.ry = ry; this.path = []; this.sync(); }
  goTo(x, z, onArrive = null) { this.path = findPath(this.x, this.z, x, z); this.onArrive = onArrive; this.avatar.action = 'idle'; return this.path.at(-1); }
  stop() { this.path = []; this.onArrive = null; }
  sync() { this.avatar.root.position.set(this.x, this.y, this.z); this.avatar.root.rotation.y = this.ry; }
  // keys: unit vector in world space, or null
  update(dt, keys) {
    let dx = 0, dz = 0, speed = 0;
    if (keys) { this.stop(); dx = keys[0]; dz = keys[1]; speed = this.running ? 4.6 : 2.2; }
    else if (this.path.length) {
      let left = Math.hypot(this.path[0][0] - this.x, this.path[0][1] - this.z);
      while (left < 0.08 && this.path.length) { this.path.shift(); if (this.path.length) left = Math.hypot(this.path[0][0] - this.x, this.path[0][1] - this.z); }
      if (this.path.length) {
        let total = left; for (let i = 1; i < this.path.length; i++) total += Math.hypot(this.path[i][0] - this.path[i - 1][0], this.path[i][1] - this.path[i - 1][1]);
        dx = (this.path[0][0] - this.x) / left; dz = (this.path[0][1] - this.z) / left; speed = Math.min(this.hurry ? 4.6 : total > 14 ? 4.2 : 2.3, left / Math.max(dt, 0.001));
      } else { const f = this.onArrive; this.onArrive = null; f?.(); }
    }
    if (speed) {
      const nx = this.x + dx * speed * dt, nz = this.z + dz * speed * dt, ox = this.x, oz = this.z;
      if (!keys || walkable(nx, nz)) { this.x = nx; this.z = nz; } else if (walkable(nx, this.z)) this.x = nx; else if (walkable(this.x, nz)) this.z = nz;
      speed = Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, 0.001);
      this.ry += wrap(Math.atan2(dx, dz) - this.ry) * (1 - Math.exp(-dt * 9)); this.avatar.action = 'idle';
    }
    this.sync(); this.avatar.update(dt, speed); return speed;
  }
}

/* Follows from behind. Looking up tilts the lens instead of sinking the camera. */
export class FollowCamera {
  constructor() { this.yaw = 0; this.pitch = 0.06; this.dist = 4.4; this.d = 4.4; this.idle = 9; }
  drag(dx, dy) { this.yaw = wrap(this.yaw - dx); this.pitch = clamp(this.pitch + dy, -0.5, 1.05); this.idle = 0; }
  zoom(k) { this.dist = clamp(this.dist * k, 2.2, 7.5); }
  pose(w, dt, portrait, out) {
    this.idle += dt;
    if (w.path.length && this.idle > 1.2) { const want = wrap(w.ry + Math.PI - this.yaw); if (Math.abs(want) < 2.3) this.yaw += want * (1 - Math.exp(-dt * 1.3)); }
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), side = portrait ? 0 : 0.35, hx = w.x - fz * side, hz = w.z + fx * side;
    let free = this.dist; for (let i = 1; i <= 16; i++) { const t = (this.dist * i) / 16; if (!cameraClear(hx - fx * t, hz - fz * t)) { free = Math.max(0.7, t - this.dist / 16); break; } }
    this.d += (free - this.d) * (1 - Math.exp(-dt * (free < this.d ? 14 : 3)));
    this.d = sidewalkLensDistance(hx, hz, -fx, -fz, this.d);
    const up = Math.max(0, this.pitch), y = 1.5 + this.d * 0.155 - up * 0.75 + Math.max(0, -this.pitch) * this.d * 0.9;
    out.p.set(hx - fx * this.d, Math.max(0.5, y), hz - fz * this.d);
    const c = Math.cos(this.pitch); out.t.set(out.p.x + fx * c * 10, out.p.y + Math.sin(this.pitch) * 10, out.p.z + fz * c * 10);
    out.fov = portrait ? 66 : 52; out.sx = 0; out.sy = 0.13; w.avatar.root.visible = this.d > 1.05;
    return out;
  }
}
