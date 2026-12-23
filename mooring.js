// The anchor, its chain and the two mooring lines. No drawing in here.
import { forward, starboard, ground, setGround, offLine, quayGap, still, LENGTH, BEAM } from "./physics.js";

// Change these to change how the mooring gear behaves
export const gear = {
  chain: 130,        // metres of chain on board
  chainPull: 0.02,   // how hard a tight chain pulls, per metre too far (m/s2)
  holding: 0.06,     // the pull at which a well laid anchor starts to drag
  goodLay: 45,       // metres of chain needed for the anchor to hold properly
  linePull: 0.03, lineGives: 0.06,
  parts: 2.6,        // metres of stretch that snap a line
  winch: 0.5,        // how fast the crew take in a line (m/s)
  throwing: 2.5,     // seconds to get a line ashore and on the bollard
};
export const newMooring = () => ({ anchor: null, out: 0, held: false, tight: false, lines: { left: null, right: null } });

const at = (b, along, across) => { const f = forward(b.h), s = starboard(b.h); return [b.x + f[0] * along + s[0] * across, b.y + f[1] * along + s[1] * across]; };
export const bowOf = (b) => at(b, LENGTH * 0.46, 0);
// "left" and "right" are as seen on screen: port and starboard when stern to, stern and bow when alongside
export const cleat = (b, goal, side) => goal.side ? (side === "left" ? at(b, -23, BEAM * 0.47) : at(b, 17, BEAM * 0.42)) : at(b, -LENGTH * 0.48, (side === "left" ? -1 : 1) * BEAM * 0.42);
export const bollard = (goal, side) => { const d = side === "left" ? -1 : 1; return goal.side ? [goal.x + (d < 0 ? -28 : 23), 1.3] : [goal.x + d * 7.4, 1.3]; };

const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const speedAt = (b, p, current) => { const [x, y] = ground(b, current); return [x - b.r * (p[1] - b.y), y + b.r * (p[0] - b.x)]; };
function pull(b, p, fx, fy, dt) {
  const f = forward(b.h), s = starboard(b.h);
  b.u += (fx * f[0] + fy * f[1]) * dt; b.v += (fx * s[0] + fy * s[1]) * dt; b.r += ((p[0] - b.x) * fy - (p[1] - b.y) * fx) / 225 * dt;
}

export function drop(b, m) { if (m.anchor) return; const [x, y] = bowOf(b); m.anchor = { x, y }; m.out = 3; m.held = false; }
export function canThrow(b, m, goal, side, current = still) {
  const c = cleat(b, goal, side), p = bollard(goal, side);
  return !m.lines[side] && -c[1] < 7.5 && Math.abs(c[0] - p[0]) < 9 && Math.hypot(...speedAt(b, c, current)) < 0.9;
}
export function send(b, m, goal, side, current = still) {
  if (!canThrow(b, m, goal, side, current)) return false;
  const other = m.lines[side === "left" ? "right" : "left"];
  m.lines[side] = { on: false, wait: gear.throwing + (other && !other.on ? other.wait : 0), len: 0 }; return true;
}

// One step of chain and lines. Returns what the crew should shout about.
export function moor(b, m, goal, dt, current = still) {
  const news = [];
  if (m.anchor) {
    const p = bowOf(b), d = apart(p, [m.anchor.x, m.anchor.y]) || 1, nx = (m.anchor.x - p[0]) / d, ny = (m.anchor.y - p[1]) / d;
    if (!m.held) { if (d + 2 > m.out) m.out = d + 2; if (m.out >= gear.chain) { m.held = true; news.push("end"); } }
    const [vx, vy] = speedAt(b, p, current), T = m.held && d > m.out ? Math.max(0, (d - m.out) * gear.chainPull - (vx * nx + vy * ny) * 0.05) : 0;
    const most = gear.holding * Math.min(1, Math.max(0.15, m.out / gear.goodLay)), t = Math.min(T, most);
    m.tight = T > 0.004; pull(b, p, nx * t, ny * t, dt);
    if (T > most) { const slip = Math.min(1.5, (T - most) * 40) * dt; m.anchor.x -= nx * slip; m.anchor.y -= ny * slip; if (!m.dragged) news.push("drag"); m.dragged = true; }
  }
  for (const side of ["left", "right"]) {
    const l = m.lines[side]; if (!l) continue;
    const c = cleat(b, goal, side), p = bollard(goal, side), d = apart(c, p);
    if (!l.on) {
      if (-c[1] > 10 || d > 14) { m.lines[side] = null; news.push("missed " + side); continue; }
      if ((l.wait -= dt) <= 0) { l.on = true; l.len = d + 0.3; news.push("fast " + side); } continue;
    }
    const rest = apart(cleat(goal, goal, side), p), nx = (p[0] - c[0]) / d, ny = (p[1] - c[1]) / d, over = d - l.len;
    if (over > gear.parts) { m.lines[side] = null; news.push("parted " + side); continue; }
    if (l.len > rest && over < 1.5) l.len = Math.max(rest, l.len - gear.winch * dt);
    if (over > 0) { const [vx, vy] = speedAt(b, c, current), t = Math.max(0, over * gear.linePull - (vx * nx + vy * ny) * gear.lineGives); pull(b, c, nx * t, ny * t, dt); }
    b.r *= 1 - 0.25 * dt; l.tight = over > 0;
  }
  // two lines and a row of fenders soon settle her
  if (m.lines.left?.on && m.lines.right?.on) { const [x, y] = ground(b, current), k = 1 - 0.3 * dt; setGround(b, x * k, y * k, current); b.r *= k; }
  return news;
}

export const tied = (b, m, goal, current = still) => !!m.lines.left?.on && !!m.lines.right?.on && quayGap(b) < (goal.side ? 2.4 : 3.6) && Math.abs(offLine(b, goal)) < 0.09 && Math.hypot(...ground(b, current)) < 0.15 && Math.abs(b.r) < 0.012;

// The boats on each side have chains of their own, running straight out from the bow
export const chainsNear = (things) => things.filter((o) => o.kind === "yacht" && !o.h).map((o) => ({ x: o.x, from: o.y - o.L * 0.46, to: o.y - o.L * 0.46 - 58 }));
export function crossed(m, things, goal) {
  if (!m.anchor) return false; const xs = chainsNear(things).map((c) => c.x);
  return m.anchor.x > Math.min(...xs.filter((x) => x > goal.x)) || m.anchor.x < Math.max(...xs.filter((x) => x < goal.x));
}
// Which line should go first? The one on the side the wind is coming from.
export const upwind = (wind) => wind.x > 0 ? "left" : "right";
