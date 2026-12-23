import test from "node:test";
import assert from "node:assert/strict";
import { newBoat, step, overlap, bounce, hull, place, parked, sternGap, damage, starboard, forward, knots } from "../physics.js";
import { levels, harbour, windAt } from "../levels.js";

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
  assert.ok(hit > 1 && b.u > -0.01 && sternGap(b) >= -0.01); assert.ok(damage(hit) > 400000); assert.equal(damage(0.2), 0);
});
test("the berth is empty and the start is clear on every level", () => {
  for (const l of levels) for (const at of [{ x: 0, y: -27, h: 0 }, l.start]) for (const t of harbour(l)) assert.equal(overlap(place(hull(), at.x, at.y, at.h), t.shape), null, l.id + " " + t.name);
});

// A simple captain, to prove that each level can be done
function captain(l) {
  const b = newBoat(l.start), things = harbour(l), cl = (v) => Math.max(-1, Math.min(1, v)); let cost = 0, still = 0, swinging = true;
  for (let i = 0; i < 60 * 900; i++) {
    const t = i / 60, w = windAt(l, t), f = forward(b.h), s = starboard(b.h);
    const vx = f[0] * b.u + s[0] * b.v, off = b.x, gap = sternGap(b), lined = Math.abs(off) < 1.4 && Math.abs(b.h) < 0.05;
    let port, stbd, thr;
    if (swinging && Math.abs(b.h) < 0.12) swinging = false;
    if (swinging) { const e = cl(-(b.h * 2 + b.r * 40)); port = e; stbd = -e; thr = e; }
    else {
      // force needed sideways and in turn, shared between the thruster and the engines
      const Y = -off * 0.004 - vx * 0.09 - w.x * Math.abs(w.x) * 0.00019, N = -b.h * 0.012 - b.r * 0.16 - 4 * w.x * Math.abs(w.x) * 0.00019 / 225;
      thr = cl(Y / 0.03); const diff = cl((N * 225 - 20 * 0.03 * thr) / 0.42);
      const want = gap < 1.8 ? 0 : gap < 52 && !lined && gap > 46 ? 0 : -Math.min(0.9, 0.06 + gap * 0.03);
      const both = cl((want - b.u) * 3) * 0.6; port = cl(both + diff); stbd = cl(both - diff);
    }
    step(b, { port, stbd, thruster: thr }, w, 1 / 60);
    for (const o of things) { const c = overlap(place(hull(), b.x, b.y, b.h), o.shape); if (c) cost += damage(bounce(b, c), o.price); }
    still = parked(b) ? still + 1 / 60 : 0; if (still > 3) return { t: Math.round(t), cost };
  }
  return { fail: true, x: b.x, y: b.y, h: b.h, cost };
}
for (const l of levels) test(l.name + " can be docked", () => { const r = captain(l); assert.ok(!r.fail); assert.ok(r.cost < 1e6); });
