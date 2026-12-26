import { L } from './lang.js';
import { clamp } from './util.js';
import { cameraClear, FIFTH, sidewalkLensDistance } from './world.js';

/* A camera you place yourself, anywhere around the spot where you stand.
   yaw: which side it looks from, dist and h: metres away and above the ground,
   ox/oy: how far the lens turns off your face, to recompose the picture */
export const RANGE = { dist: [1.2, 14], h: [0.3, 7], oy: [-0.45, 0.7], ox: [-0.6, 0.6] };
export class FreeCamera {
  constructor() { this.reset(0); }
  reset(yaw = this.yaw) { Object.assign(this, { yaw, dist: 4.6, d: 4.6, h: 1.35, ox: 0, oy: 0.17, turn: 0 }); }
  set(k, v) { this[k] = clamp(v, ...RANGE[k]); }
  orbit(dx, dy) { this.yaw -= dx * 0.0058; this.set('h', this.h + dy * 0.0035 * Math.max(1.5, this.dist)); }
  shift(dx, dy, rad) { this.set('ox', this.ox + dx * rad); this.set('oy', this.oy + dy * rad); }
  zoom(k) { this.set('dist', this.dist * k); }
  shot(x, z, dt, orient) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); let free = this.dist;
    for (let t = 0.8; t <= this.dist + 0.2; t += 0.2) if (!cameraClear(x + s * t, z + c * t)) { free = Math.max(0.9, t - 0.35); break; }
    this.d += (free - this.d) * (1 - Math.exp(-dt * (free < this.d ? 16 : 6)));
    this.d = sidewalkLensDistance(x, z, s, c, this.d);
    const p = [x + s * this.d, this.h, z + c * this.d], a = this.yaw + this.ox, e = Math.atan2(1.45 - this.h, this.d) + this.oy, q = Math.cos(e);
    return { c: p, t: [p[0] - Math.sin(a) * q * 10, p[1] + Math.sin(e) * 10, p[2] - Math.cos(a) * q * 10], fov: orient === 'port' ? 54 : 50 };
  }
}
// what the postcard calls the place where you stood
export const placeName = (x, z) => z > FIFTH.gateZ ? L('第五大道', 'Fifth Avenue') : z > 77 ? L('第五大道入口', 'Fifth Avenue entrance') : z > 43.6 ? L('海峡花园', 'Channel Gardens') : z > 35.9 ? L('冰场栏杆', 'Rink railing') : z > 9 ? L('滑冰场旁', 'By the rink') : Math.hypot(x, z - 2.4) < 14 ? L('圣诞树旁', 'By the tree') : L('洛克菲勒广场', 'Rockefeller Plaza');
