import test from "node:test";
import assert from "node:assert/strict";
import { newBoat, touching, step, overlap, bounce, hull, place, ground, offLine, quayGap, damage, starboard, forward, knots } from "../physics.js";
import { newMooring, drop, send, moor, tied, crossed, canThrow, upwind, bowOf, gear } from "../mooring.js";
import { levels, harbour, windAt, daily, today, stars } from "../levels.js";

const calm = { x: 0, y: 0 }, run = (b, o, s, w = calm) => { for (let i = 0; i < s * 60; i++) step(b, { port: 0, stbd: 0, thruster: 0, ...o }, w, 1 / 60); return b; };

test("both ahead goes straight, at a believable speed", () => {
  const b = run(newBoat(), { port: 1, stbd: 1 }, 120);
  assert.ok(Math.abs(b.x) < 0.01 && b.y < -200); assert.ok(knots(b.u) > 5 && knots(b.u) < 9);
});
test("port ahead, starboard astern turns to starboard", () => assert.ok(run(newBoat(), { port: 1, stbd: -1 }, 20).h > 0.15));
test("starboard engine astern walks the stern to port", () => {
  const b = run(newBoat(), { stbd: -0.5 }, 8), stern = b.x - forward(b.h)[0] * 25;
  assert.ok(stern < 0 && b.h > 0);
});
test("thruster moves the bow the way you press", () => { assert.ok(run(newBoat(), { thruster: 1 }, 10).h > 0); assert.ok(run(newBoat(), { thruster: -1 }, 10).h < 0); });
test("wind on the side pushes the yacht and blows the bow off", () => { const b = run(newBoat(), {}, 30, { x: 8, y: 0 }); assert.ok(b.x > 2 && b.h > 0); });
test("backing into the quay stops the yacht and costs money", () => {
  const b = newBoat({ y: -30, u: -1 }); let hit = 0;
  for (let i = 0; i < 1200 && !hit; i++) { step(b, { port: -1, stbd: -1, thruster: 0 }, calm, 1 / 60); const c = overlap(place(hull(), b.x, b.y, b.h), harbour(levels[0]).find((t) => t.kind === "quay").shape); if (c) hit = bounce(b, c); }
  assert.ok(hit > 1 && b.u > -0.01 && quayGap(b) >= -0.01); assert.ok(damage(hit) > 400000); assert.equal(damage(0.2), 0);
});
test("the berth is empty and the start is clear on every level", () => {
  for (const l of levels) for (const at of [l.goal, l.start]) for (const t of harbour(l)) if (!t.soft) assert.equal(overlap(place(hull(), at.x, at.y, at.h), t.shape), null, l.id + " " + t.name);
});

test("the current carries a yacht that has stopped", () => { const b = newBoat(); for (let i = 0; i < 600; i++) step(b, { port: 0, stbd: 0, thruster: 0 }, calm, 1 / 60, { x: 0.3, y: 0 }); assert.ok(b.x > 2.5); });
test("stars", () => { const l = { par: 100 }; assert.deepEqual([stars(l, 0, 90), stars(l, 0, 101), stars(l, 9000, 20), stars(l, 3e5, 20)], [3, 2, 1, 0]); });
test("the daily challenge is the same all day and changes", () => { assert.deepEqual(daily("2026-12-23"), daily("2026-12-23")); assert.notDeepEqual(daily("2026-12-23"), { ...daily("2026-12-24"), date: "2026-12-23", id: "daily-2026-12-23" }); });

const held = (o) => { const b = newBoat(o), m = newMooring(); drop(b, m); return [b, m]; };
test("a running chain lets her go, a held one stops her", () => {
  for (const hold of [false, true]) { const [b, m] = held({ y: -100 }); for (let i = 0; i < 60 * 90; i++) { if (hold && m.out > 30) m.held = true; step(b, { port: hold ? -0.12 : -0.25, stbd: hold ? -0.12 : -0.25, thruster: 0 }, calm, 1 / 60); moor(b, m, levels[0].goal, 1 / 60); } if (hold) assert.ok(b.y < -60, "stopped " + b.y); else assert.ok(b.y > -60, "ran " + b.y); }
});
test("too little chain and the anchor drags", () => { const [b, m] = held({ y: -60 }); m.out = 8; m.held = true; const y = m.anchor.y; for (let i = 0; i < 60 * 60; i++) { step(b, { port: -0.6, stbd: -0.6, thruster: 0 }, calm, 1 / 60); moor(b, m, levels[0].goal, 1 / 60); } assert.ok(m.dragged && m.anchor.y > y + 3); });
test("lines only go ashore when close and slow", () => { const g = levels[0].goal, m = newMooring(); assert.ok(!canThrow(newBoat({ y: -60 }), m, g, "left")); assert.ok(!canThrow(newBoat({ y: -29, u: -1.4 }), m, g, "left")); assert.ok(canThrow(newBoat({ y: -29 }), m, g, "left")); });
test("full ahead snaps a line", () => { const g = levels[0].goal, b = newBoat({ y: -28 }), m = newMooring(); send(b, m, g, "left"); let log = []; for (let i = 0; i < 60 * 40; i++) { step(b, { port: i > 300 ? 1 : 0, stbd: i > 300 ? 1 : 0, thruster: 0 }, calm, 1 / 60); log.push(...moor(b, m, g, 1 / 60)); } assert.ok(log.includes("fast left") && log.includes("parted left")); });
test("an anchor past the neighbour crosses chains", () => { const t = harbour(levels[1]), g = levels[1].goal; assert.ok(!crossed(held({ x: 2 })[1], t, g)); assert.ok(crossed(held({ x: 20 })[1], t, g)); assert.ok(crossed(held({ x: -20 })[1], t, g)); });
test("no anchor, no third star", () => assert.deepEqual([stars(levels[0], 0, 9, false), stars(levels[0], 0, 9), stars(levels[2], 0, 9, false)], [2, 3, 3]));

// A simple captain, to prove that each level can be done
const cl = (v, m = 1) => Math.max(-m, Math.min(m, v));
function captain(l) {
  const b = newBoat(l.start), things = harbour(l).filter((t) => !t.soft), g = l.goal, cur = l.current, m = newMooring(), log = []; let cost = 0, still = 0, stage = 0, turning = true;
  // turn, line up outside the berth, then go in
  const outside = g.side ? { x: 0, y: -24 } : { x: 0, y: -84 };
  for (let i = 0; i < 60 * 900; i++) {
    const w = windAt(l, i / 60), f = forward(b.h), s = starboard(b.h), [vx, vy] = ground(b, cur), d = offLine(b, g), to = stage ? g : outside;
    const ex = to.x - b.x, ey = to.y - b.y;
    if (!stage && Math.hypot(ex, ey) < 2.2 && Math.abs(d) < 0.05 && Math.hypot(vx, vy) < 0.2) { stage = 1; if (!g.side) drop(b, m); }
    const first = upwind(w), second = first === "left" ? "right" : "left";
    if (stage && !m.lines[first] && !m.lines[second]) send(b, m, g, first, cur); else if (m.lines[first]?.on || m.lines[second]?.on) for (const q of [first, second]) send(b, m, g, q, cur);
    if (quayGap(b) < 2.6) m.held = !!m.anchor;
    if (Math.abs(d) < 0.12) turning = false;
    // speed wanted over the ground, slower when close
    const cap = g.side ? (stage ? 0.13 : 0.6) : stage ? 0.55 : 0.7, wx = cl(ex * 0.07, cap), wy = cl(ey * 0.07, cap), dx = wx - vx, dy = wy - vy;
    const wv = w.x * s[0] + w.y * s[1], side = 0.00019 * wv * Math.hypot(w.x, w.y);
    const X = (dx * f[0] + dy * f[1]) * 0.4 + 0.012 * b.u - 0.00005 * (w.x * f[0] + w.y * f[1]) * Math.hypot(w.x, w.y), Y = (dx * s[0] + dy * s[1]) * 0.12 + 0.06 * b.v - side, N = -d * 0.012 - b.r * 0.17 - 4 * side / 225;
    const thr = turning ? cl(-(d * 2 + b.r * 40)) : cl(Y / 0.03), diff = cl((N * 225 - 0.6 * thr) / 0.42), both = cl(X / 0.17, 0.6), trim = cl(diff, 1 - Math.abs(both));
    step(b, { port: both + trim, stbd: both - trim, thruster: thr }, w, 1 / 60, cur);
    for (const o of things) { const c = touching(b, o); if (c) cost += damage(bounce(b, c, cur), o.price); }
    log.push(...moor(b, m, g, 1 / 60, cur));
    still = tied(b, m, g, cur) ? still + 1 / 60 : 0; if (still > 4) return { secs: Math.round(i / 120), cost: cost + (crossed(m, things, g) ? 15000 : 0), chain: Math.round(m.out), log: log.join() };
  }
  return { fail: true, stage, x: b.x, y: b.y, h: b.h, cost, m, log: log.join() };
}
const days = Array.from({ length: 30 }, (_, i) => daily(today(new Date(2027, 0, 1 + i * 11))));
for (const l of [...levels, ...days]) test(l.name + " " + (l.date || "") + " can be docked", () => { const r = captain(l); if (process.env.SHOW) console.log(l.id, l.town, l.wind, l.from, JSON.stringify(r)); assert.ok(!r.fail); assert.ok(r.cost < 1e6); });
