// How the yacht moves. No drawing in here, so it can be tested on its own.
// Metres, seconds, radians. x is right, y is down the screen, the quay edge is y = 0.
// heading 0 points up the screen (away from the quay) and grows clockwise.
export const LENGTH = 50, BEAM = 9;

// Change these to change how the yacht handles
export const handling = {
  ahead: 0.1,        // push from one engine, full ahead (m/s2)
  astern: 0.065,     // the same engine full astern is weaker
  engineLag: 1.1,    // seconds for an engine to answer the lever
  propOffset: 2.4,   // each propeller's distance from the centre line
  propWalk: 0.09,    // share of astern power that pushes the stern sideways
  thruster: 0.03,    // bow thruster push
  thrusterFades: 2,  // speed (m/s) at which the thruster has stopped helping
  windSide: 0.00019, // how hard wind on the beam pushes
  windAhead: 0.00005,
  windLever: 4,      // wind pushes ahead of centre, so the bow blows off
  turning: 225,      // resistance to starting a turn
  dragAhead: [0.012, 0.014], dragSide: [0.06, 0.25], dragTurn: [0.05, 1.5],
};

export const knots = (ms) => ms * 1.944;
export const forward = (h) => [Math.sin(h), -Math.cos(h)];
export const starboard = (h) => [Math.cos(h), Math.sin(h)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const drag = (v, [a, b]) => a * v + b * v * Math.abs(v);

export const newBoat = (o = {}) => ({ x: 0, y: -100, h: 0, u: 0, v: 0, r: 0, port: 0, stbd: 0, ...o });

// orders: port and stbd levers from -1 to 1, thruster -1 (bow to port) to 1
// current: how the water itself moves. The boat's own speeds are through the water.
export const still = { x: 0, y: 0 };
export function step(b, orders, wind, dt, current = still, k = handling) {
  b.port += (orders.port - b.port) * Math.min(1, dt / k.engineLag);
  b.stbd += (orders.stbd - b.stbd) * Math.min(1, dt / k.engineLag);
  const push = (e) => e * (e > 0 ? k.ahead : k.astern);
  const tp = push(b.port), ts = push(b.stbd);
  const f = forward(b.h), s = starboard(b.h);
  const [gx, gy] = ground(b, current), wx = wind.x - gx, wy = wind.y - gy;
  const wind_ = Math.hypot(wx, wy), wu = wx * f[0] + wy * f[1], wv = wx * s[0] + wy * s[1];
  const walk = k.propWalk * (Math.max(0, -tp) - Math.max(0, -ts));
  const bow = clamp(orders.thruster, -1, 1) * k.thruster * clamp(1 - Math.abs(b.u) / k.thrusterFades, 0, 1);
  const side = k.windSide * wv * wind_;
  const X = tp + ts + k.windAhead * wu * wind_ - drag(b.u, k.dragAhead);
  const Y = walk + bow + side - drag(b.v, k.dragSide);
  const N = (k.propOffset * (tp - ts) - 22 * walk + 20 * bow + k.windLever * side) / k.turning - drag(b.r, k.dragTurn);
  const u = b.u, v = b.v;
  b.u += (X + v * b.r) * dt;
  b.v += (Y - u * b.r) * dt;
  b.r += N * dt;
  const f2 = forward(b.h), s2 = starboard(b.h);
  b.x += (f2[0] * b.u + s2[0] * b.v + current.x) * dt;
  b.y += (f2[1] * b.u + s2[1] * b.v + current.y) * dt;
  b.h += b.r * dt;
}

// Speed over the ground, as x and y
export function ground(b, current = still) {
  const f = forward(b.h), s = starboard(b.h);
  return [f[0] * b.u + s[0] * b.v + current.x, f[1] * b.u + s[1] * b.v + current.y];
}
export function setGround(b, vx, vy, current = still) {
  const f = forward(b.h), s = starboard(b.h), x = vx - current.x, y = vy - current.y;
  b.u = x * f[0] + y * f[1]; b.v = x * s[0] + y * s[1];
}

// Outline of a hull, bow up, centred on 0,0
export function hull(L = LENGTH, B = BEAM) {
  const right = [[0, -0.5], [0.13, -0.45], [0.26, -0.38], [0.38, -0.29], [0.46, -0.18], [0.5, -0.05], [0.5, 0.3], [0.45, 0.5]];
  const left = right.slice(1).reverse().map(([x, y]) => [-x, y]);
  return [...right, ...left].map(([x, y]) => [x * B, y * L]);
}
export const place = (pts, x, y, h) => {
  const c = Math.cos(h), s = Math.sin(h);
  return pts.map(([a, b]) => [x + a * c - b * s, y + a * s + b * c]);
};
export const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

const inside = (p, poly) => {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
    const c = (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax);
    if (Math.abs(c) < 1e-9) continue;
    if (sign && Math.sign(c) !== sign) return false;
    sign = Math.sign(c);
  }
  return true;
};
const middle = (pts) => pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length], [0, 0]);

// Do two outlines overlap? Gives the way out (nx, ny pushes A off B), how deep, and where.
export function overlap(A, B) {
  let depth = Infinity, n;
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length], l = Math.hypot(bx - ax, by - ay);
    const nx = (by - ay) / l, ny = -(bx - ax) / l;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of A) { const d = x * nx + y * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const [x, y] of B) { const d = x * nx + y * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (a1 <= b0 || b1 <= a0) return null;
    if (a1 - b0 < depth) { depth = a1 - b0; n = [-nx, -ny]; }
    if (b1 - a0 < depth) { depth = b1 - a0; n = [nx, ny]; }
  }
  const pts = [...A.filter((p) => inside(p, B)), ...B.filter((p) => inside(p, A))];
  return { n, depth, at: middle(pts.length ? pts : A) };
}

// The same, for the yacht and one thing in the harbour. Skips anything far away.
const bounds = (P) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of P) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };
export function touching(b, o) {
  const q = (o.bounds ??= bounds(o.shape)), m = LENGTH / 2 + 1;
  if (b.x + m < q[0] || b.x - m > q[2] || b.y + m < q[1] || b.y - m > q[3]) return null;
  return overlap(place(hull(), b.x, b.y, b.h), o.shape);
}

// Push the yacht off whatever it is touching. Returns how hard it hit (m/s), or 0.
export function bounce(b, c, current = still) {
  b.x += c.n[0] * c.depth; b.y += c.n[1] * c.depth;
  let [vx, vy] = ground(b, current);
  const rx = c.at[0] - b.x, ry = c.at[1] - b.y;
  const px = vx - b.r * ry, py = vy + b.r * rx;
  const vn = px * c.n[0] + py * c.n[1];
  if (vn >= 0) return 0;
  const hit = (nx, ny, j) => { vx += nx * j; vy += ny * j; b.r += (rx * ny - ry * nx) * j / 225; };
  const mass = (nx, ny) => 1 / (1 + (rx * ny - ry * nx) ** 2 / 225);
  hit(...c.n, -vn * 1.12 * mass(...c.n));
  const tx = -c.n[1], ty = c.n[0], vt = px * tx + py * ty;
  hit(tx, ty, clamp(-vt * mass(tx, ty), 0.15 * vn, -0.15 * vn));
  setGround(b, vx, vy, current);
  return -vn;
}

// Fenders take a gentle touch. After that it gets expensive quickly.
export const GENTLE = 0.25;
export const damage = (speed, price = 1) => speed < GENTLE ? 0 : Math.round(700 * (speed - 0.2) ** 2 * price) * 1000;

// Distance from the nearest part of the yacht to the quay
export const quayGap = (b) => -Math.max(...place(hull(), b.x, b.y, b.h).map((p) => p[1]));
export const offLine = (b, goal) => { const d = b.h - goal.h; return Math.atan2(Math.sin(d), Math.cos(d)); };

// Close enough for the crew to throw the lines ashore?
export const inReach = (b, goal, current = still) =>
  quayGap(b) < (goal.side ? 2.2 : 3.5) && Math.abs(offLine(b, goal)) < 0.09 && Math.abs(b.x - goal.x) < 7 && Math.hypot(...ground(b, current)) < 0.4;
// The lines take the last of the way off her
export function haul(b, dt, current = still) {
  const k = Math.max(0, 1 - 0.7 * dt), [x, y] = ground(b, current);
  setGround(b, x * k, y * k, current); b.r *= k;
}
export const parked = (b, goal, current = still) => inReach(b, goal, current) && Math.hypot(...ground(b, current)) < 0.15 && Math.abs(b.r) < 0.012;
