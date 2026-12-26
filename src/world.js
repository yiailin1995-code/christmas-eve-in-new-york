/* Where people can walk, where the camera can go, and how to get there. x: north(+)/south(-), z: towards Fifth Avenue */
export const ICE = { width: 122 * .3048, depth: 59 * .3048, radius: 1.45, y: -5.44, z: 24 };
export const obstacles = []; // [x, z, r] — angels and firs, filled in by the gardens
export const FIFTH = {
  gateZ: 97.3, opening: 4.6, walkEnd: 107.45, curbZ: 108.15, taxiZ: 109.8, farCurbZ: 125.8, lensX: 10.75
};
const passage = FIFTH.opening / 2 - .4; // leave room for shoulders and the end posts
const WALK = [
  [-30.5, 30.5, -23, 7.7],                                // street level around the tree
  [-30.5, -20.95, 5, 43.6], [20.95, 30.5, 5, 43.6],       // either side of the rink
  [-30.5, 30.5, 36, 42], [-30.5, -4.7, 36, 43.6], [4.7, 30.5, 36, 43.6], // along the rail
  [-1.7, 1.7, 36, 78], [-10.4, -4.75, 36, 96.5], [4.75, 10.4, 36, 96.5], [-10.4, 10.4, 77.1, 96.5], // Channel Gardens
  [-passage, passage, 96, 98.5], [-10.4, 10.4, 98, FIFTH.walkEnd], // through the barriers, up to the curb
];
export const lodges = [[25, 18], [-25, 18]];
const lodgeBounds = lodges.map(([x,z]) => [x-2.35,x+2.35,z-3.4,z+3.4]);
const BLOCK = [...lodgeBounds, [-7.4, 7.4, -3.8, 8.6], [13.6, 19.4, 0.6, 5.1], [-15.2, -12.8, 3.4, 5], [-6.1, -5.3, 42.7, 43.5]]; // tree terrace, chalet, chestnut cart, dog
const inside = (r, x, z) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
export const walkable = (x, z) => WALK.some(r => inside(r, x, z)) && !BLOCK.some(r => inside(r, x, z));
export function cameraClear(x, z) {
  if (lodgeBounds.some(r => inside(r,x,z))) return false;
  if (z > 43.9 && Math.abs(x) > FIFTH.lensX) return false;
  if (Math.abs(x) > 31.4 || z > FIFTH.curbZ || z < -27.5) return false;
  if (inside([13.8, 19.2, 0.8, 4.3], x, z) || inside([-6.9, 6.9, -3.2, 6.9], x, z)) return false;
  return !obstacles.some(o => (x - o[0]) ** 2 + (z - o[1]) ** 2 < o[2] * o[2]);
}

// Limit the final, eased lens distance as well as the ray samples. A quick
// orbit near the curb can otherwise sweep through a car for several frames.
export function sidewalkLensDistance(x, z, dx, dz, distance) {
  if (Math.max(z, z + dz * distance) <= FIFTH.gateZ) return distance;
  if (dz > 0) distance = Math.min(distance, (FIFTH.curbZ - z) / dz);
  if (dx !== 0) distance = Math.min(distance, (FIFTH.lensX - Math.sign(dx) * x) / Math.abs(dx));
  return Math.max(0, distance);
}

const S = 0.45, X0 = -31, Z0 = -23.5, NX = Math.ceil(62 / S), NZ = Math.ceil((FIFTH.walkEnd - Z0) / S) + 1;
const grid = new Uint8Array(NX * NZ);
for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) grid[i + k * NX] = walkable(X0 + i * S, Z0 + k * S) ? 1 : 0;
const cell = (x, z) => { // nearest walkable cell
  const ci = Math.round((x - X0) / S), ck = Math.round((z - Z0) / S);
  for (let r = 0; r < 60; r++) {
    let best = -1, bd = 1e9;
    for (let k = ck - r; k <= ck + r; k++) for (let i = ci - r; i <= ci + r; i++) {
      if (Math.max(Math.abs(i - ci), Math.abs(k - ck)) !== r || i < 0 || k < 0 || i >= NX || k >= NZ || !grid[i + k * NX]) continue;
      const d = (i - ci) ** 2 + (k - ck) ** 2; if (d < bd) { bd = d; best = i + k * NX; }
    }
    if (best >= 0) return best;
  }
  return -1;
};
const line = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2); for (let i = 0; i <= n; i++) if (!walkable(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; };

/* A* on the grid, then pulled tight so people walk in straight lines */
export function findPath(x0, z0, x1, z1) {
  const goalFree = walkable(x1, z1), s = cell(x0, z0), g = cell(x1, z1); if (s < 0 || g < 0) return [];
  const end = goalFree ? [x1, z1] : [X0 + (g % NX) * S, Z0 + Math.floor(g / NX) * S], start = [x0, z0];
  if (line(start, end)) return [end];
  const cost = new Float32Array(grid.length).fill(1e9), prev = new Int32Array(grid.length).fill(-1), heap = [], gx = g % NX, gz = Math.floor(g / NX);
  const push = (f, n) => { let i = heap.length; heap.push([f, n]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
  cost[s] = 0; push(0, s);
  while (heap.length) {
    const [, n] = pop(); if (n === g) break; const i = n % NX, k = Math.floor(n / NX);
    for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
      const a = i + di, b = k + dk; if ((!di && !dk) || a < 0 || b < 0 || a >= NX || b >= NZ) continue; const m = a + b * NX;
      if (!grid[m] || (di && dk && (!grid[a + k * NX] || !grid[i + b * NX]))) continue;
      const c = cost[n] + (di && dk ? 1.414 : 1); if (c < cost[m] - 1e-4) { cost[m] = c; prev[m] = n; push(c + Math.hypot(a - gx, b - gz), m); }
    }
  }
  if (prev[g] < 0 && g !== s) return [];
  const raw = [end]; for (let n = prev[g]; n >= 0 && n !== s; n = prev[n]) raw.push([X0 + (n % NX) * S, Z0 + Math.floor(n / NX) * S]);
  raw.push(start); raw.reverse();
  const out = []; let i = 0;
  while (i < raw.length - 1) { let j = raw.length - 1; while (j > i + 1 && !line(raw[i], raw[j])) j--; out.push(raw[j]); i = j; }
  return out;
}
