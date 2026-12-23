import { newBoat, step, hull, place, overlap, bounce, damage, parked, sternGap, forward, starboard, knots, LENGTH, BEAM } from "./physics.js";
import { levels, harbour, windAt } from "./levels.js";
import { looks, water, walls, quay, berth, yacht } from "./draw.js";
import * as sound from "./sound.js";

const $ = (id) => document.getElementById(id), ctx = $("sea").getContext("2d");
const PACE = 2;          // the game runs twice as fast as real life
const WRITE_OFF = 8e6;   // at this point the owner takes the keys
const money = (n) => "$" + n.toLocaleString("en-US");
const clock = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const store = { get: () => { try { return JSON.parse(localStorage.getItem("stern-to")) || {}; } catch { return {}; } }, set: (v) => { try { localStorage.setItem("stern-to", JSON.stringify(v)); } catch { /* private mode */ } } };

let level = levels[1], things = harbour(level), boat = newBoat(level.start), playing = false;
let orders = { port: 0, stbd: 0, thruster: 0 }, held = {}, bill = 0, hits = [], secs = 0, sim = 0, still = 0, foam = [], gusts = [], shake = 0, best = store.get();
let W = 0, H = 0, cam = { x: 0, y: -40, z: 5, cy: 0 };

/* ---------- controls ---------- */
function setLever(id, v) {
  v = Math.abs(v) < 0.09 ? 0 : Math.max(-1, Math.min(1, v)); orders[id] = v;
  const el = $(id), room = el.clientHeight / 2 - 32; el.querySelector(".knob").style.transform = `translateY(${-v * room}px)`; el.setAttribute("aria-valuenow", Math.round(v * 100));
}
for (const id of ["port", "stbd"]) {
  const el = $(id); let from = null;
  const at = (e) => { const r = el.getBoundingClientRect(); return (r.top + r.height / 2 - e.clientY) / (r.height / 2 - 32); };
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* old pointer */ } const p = at(e); from = Math.abs(p - orders[id]) < 0.45 ? p - orders[id] : 0; setLever(id, p - from); });
  el.addEventListener("pointermove", (e) => from !== null && setLever(id, at(e) - from));
  for (const t of ["pointerup", "pointercancel"]) el.addEventListener(t, () => (from = null));
}
const bow = () => { orders.thruster = (held.right ? 1 : 0) - (held.left ? 1 : 0); $("bowport").classList.toggle("down", !!held.left); $("bowstbd").classList.toggle("down", !!held.right); };
for (const [id, k] of [["bowport", "left"], ["bowstbd", "right"]]) {
  $(id).addEventListener("pointerdown", (e) => { e.preventDefault(); try { $(id).setPointerCapture(e.pointerId); } catch { /* old pointer */ } held[k] = 1; bow(); });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) $(id).addEventListener(t, () => { held[k] = 0; bow(); });
}
const nudge = { w: ["port", 0.25], s: ["port", -0.25], ArrowUp: ["stbd", 0.25], ArrowDown: ["stbd", -0.25] }, side = { a: "left", ArrowLeft: "left", d: "right", ArrowRight: "right" };
addEventListener("keydown", (e) => {
  if (!playing) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (nudge[k]) setLever(nudge[k][0], orders[nudge[k][0]] + nudge[k][1]); else if (side[k]) { held[side[k]] = 1; bow(); } else if (k === " " && e.target.tagName !== "BUTTON") { setLever("port", 0); setLever("stbd", 0); } else return; e.preventDefault();
});
addEventListener("keyup", (e) => { const k = side[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) { held[k] = 0; bow(); } });
addEventListener("blur", () => { held = {}; bow(); });
for (const t of ["gesturestart", "contextmenu"]) document.addEventListener(t, (e) => e.preventDefault());

/* ---------- radio ---------- */
let sayUntil = 0, sayRank = 0, lastCall = 99, lastSide = 0;
function say(who, text, rank = 1, hold = 2.6) { if (secs < sayUntil && rank < sayRank) return; $("radio").hidden = false; $("radio").querySelector("b").textContent = who; $("radio").querySelector("span").textContent = text; sayUntil = secs + hold; sayRank = rank; }
const ouch = ["That was my boat.", "I felt that in my wine.", "Did we just hit something?", "People are filming.", "My insurer is going to call you.", "I could have parked it myself."];
function calls() {
  const gap = sternGap(boat), astern = boat.u < -0.05, inLine = Math.abs(boat.x) < 12 && Math.abs(boat.h) < 0.6;
  if (inLine && gap < 42) {
    const mark = [40, 30, 20, 15, 10, 8, 6, 4, 3].filter((m) => gap <= m).pop();
    if (mark && mark < lastCall && astern) { lastCall = mark; say("Deckhand", mark <= 3 ? "3 metres, hold it there!" : mark + " metres to the quay", 2, 2); }
    else if (mark > lastCall + 6) lastCall = mark;
  } else lastCall = 99;
  if (inLine && gap < 48 && secs > lastSide) {
    const xs = place(hull(), boat.x, boat.y, boat.h).filter((p) => p[1] > -46).map((p) => p[0]), l = Math.min(...xs) + level.gap / 2, r = level.gap / 2 - Math.max(...xs);
    if (Math.min(l, r) < 0.9 && l + r > 0) { say("Deckhand", (l < r ? "Port" : "Starboard") + " side is close!", 2, 1.6); lastSide = secs + 5; }
  }
  if (gap < 4.5 && !parked(boat) && Math.hypot(boat.u, boat.v) < 0.4 && secs > sayUntil) say("Deckhand", Math.abs(boat.h) > 0.09 ? "Straighten her up" : gap > 3.5 ? "A little closer" : "Take the way off her", 1);
  if (secs > sayUntil) $("radio").hidden = true;
}

/* ---------- play ---------- */
function begin(l, saved) {
  level = l; things = harbour(l); boat = newBoat(l.start); bill = 0; hits = []; secs = sim = still = 0; foam = []; sayUntil = sayRank = lastSide = 0; lastCall = 99; held = {}; bow();
  if (saved) { Object.assign(boat, saved.boat); ({ bill, hits, secs, sim } = saved); }
  $("menu").hidden = $("result").hidden = true; $("hud").hidden = $("controls").hidden = false; setLever("port", 0); setLever("stbd", 0); playing = true; aim(1);
  say("Owner", l.id === "mistral" ? "Everyone I know is on that quay. No pressure." : l.id === "afternoon" ? "Berth 12. Lunch is at one." : "Nice and gentle, captain.", 1, 3.5);
}
function menu() {
  playing = false; $("menu").hidden = false; $("result").hidden = $("hud").hidden = $("controls").hidden = $("radio").hidden = true;
  $("levels").innerHTML = levels.map((l, i) => `<button type="button" data-i="${i}"><b>${l.name}</b><em>${best[l.id] ? (best[l.id].bill ? money(best[l.id].bill) : "Clean") + ", " + clock(best[l.id].secs) : l.wind + " kn wind"}</em><span>${l.note}</span></button>`).join("");
}
function finish(sunk) {
  playing = false; $("controls").hidden = $("radio").hidden = true; for (const k of ["port", "stbd"]) setLever(k, 0);
  const b = best[level.id]; if (!sunk && (!b || bill < b.bill || (bill === b.bill && secs < b.secs))) { best[level.id] = { bill, secs }; store.set(best); }
  const [title, line] = sunk ? ["Relieved of command", "“Give me the keys.”"] : !bill ? (secs < 100 ? ["Perfect", "The owner looked up from their phone. That never happens."] : ["Clean", "Not a scratch. The owner didn't notice, which is the best review you'll get."]) : bill < 1e5 ? ["Scuffed", "“That'll polish out. Won't it?”"] : bill < 1e6 ? ["Expensive", "The owner is on the phone to the insurer."] : ["Notorious", "The video has four million views."];
  const r = $("result"); r.querySelector("h2").textContent = title; r.querySelector(".owner").textContent = line;
  const sum = {}; for (const h of hits) { sum[h.name] ??= { n: 0, cost: 0 }; sum[h.name].n++; sum[h.name].cost += h.cost; }
  r.querySelector("ul").replaceChildren(...Object.entries(sum).map(([n, s]) => { const li = document.createElement("li"), a = document.createElement("span"), c = document.createElement("span"); a.textContent = "Hit " + n + (s.n > 1 ? ` ${s.n} times` : ""); c.textContent = money(s.cost); li.append(a, c); return li; }));
  r.querySelector(".total").classList.toggle("hurt", bill > 0); r.querySelector(".total b").textContent = money(bill); r.querySelector(".time").textContent = `${level.name}, ${sunk ? "gave up after" : "tied up in"} ${clock(secs)}`;
  $("next").hidden = sunk || level === levels.at(-1); $("copy").textContent = "Copy result"; r.hidden = false; $("again").focus({ preventScroll: true });
}
$("levels").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { sound.start(); begin(levels[b.dataset.i]); } });
$("again").onclick = () => begin(level); $("next").onclick = () => begin(levels[levels.indexOf(level) + 1]); $("back").onclick = $("quit").onclick = menu;
$("mute").onclick = () => { sound.mute(!sound.muted); $("mute").setAttribute("aria-pressed", sound.muted); };
$("copy").onclick = async () => { const text = `Stern To: I put a 50 metre yacht in berth 12 (${level.name}). Repair bill ${money(bill)}, time ${clock(secs)}.`; try { await navigator.clipboard.writeText(text); $("copy").textContent = "Copied"; } catch { $("copy").textContent = "Couldn't copy"; } };

function tick(dt) {
  sim += dt; secs += dt / PACE; const wind = windAt(level, sim); step(boat, orders, wind, dt);
  for (const o of things) {
    const c = overlap(place(hull(), boat.x, boat.y, boat.h), o.shape); if (!c) continue;
    const v = bounce(boat, c), cost = damage(v, o.price); if (!cost) continue;
    const last = hits.at(-1); if (last && last.name === o.name && secs - last.at < 1.2) { if (cost > last.cost) { bill += cost - last.cost; last.cost = cost; } } else { hits.push({ name: o.name, cost, at: secs }); bill += cost; say("Owner", ouch[hits.length % ouch.length], 3, 3); }
    shake = Math.min(1, v); sound.crunch(v); for (let i = 0; i < 14; i++) foam.push({ x: c.at[0], y: c.at[1], vx: (Math.random() - .5) * 5, vy: (Math.random() - .5) * 5, r: .4, g: 1, life: 1 });
    if (bill >= WRITE_OFF) return finish(true);
  }
  // wash from the propellers and the thruster
  const f = forward(boat.h), s = starboard(boat.h), at = (a, b) => [boat.x + f[0] * a + s[0] * b, boat.y + f[1] * a + s[1] * b];
  for (const [p, off] of [[boat.port, -2.4], [boat.stbd, 2.4]]) if (Math.random() < Math.abs(p) * 0.55) { const [x, y] = at(p > 0 ? -LENGTH / 2 : -LENGTH / 2 + 4, off + (p < 0 ? Math.sign(off) * 2.4 : 0) + (Math.random() - .5) * 2), k = -p * (p > 0 ? 6 : 4); foam.push({ x, y, vx: f[0] * k, vy: f[1] * k, r: 0.7, g: 1.1, life: 1 }); }
  if (orders.thruster && Math.random() < 0.6) { const d = -orders.thruster, [x, y] = at(19, d * 3.2); foam.push({ x, y, vx: s[0] * d * 6, vy: s[1] * d * 6, r: 0.4, g: 0.9, life: 0.8 }); }
  still = parked(boat) ? still + dt / PACE : 0; if (still && secs > sayUntil) say("Deckhand", "Lines going ashore. Hold her steady.", 4, 1); if (still > 2.2) return finish(false);
  calls();
  $("needle").setAttribute("transform", `rotate(${Math.atan2(wind.x, -wind.y) * 57.3 + 180})`); $("windkn").textContent = Math.round(wind.kn) + " kn";
  const sp = Math.hypot(boat.u, boat.v), across = Math.abs(boat.v) > Math.abs(boat.u); $("speed").children[0].textContent = knots(sp).toFixed(1) + " kn"; $("speed").children[1].textContent = knots(sp) < 0.1 ? "stopped" : across ? (boat.v > 0 ? "to starboard" : "to port") : boat.u > 0 ? "ahead" : "astern";
  $("bill").children[0].textContent = bill >= 1e6 ? "$" + (bill / 1e6).toFixed(1) + "m" : bill ? "$" + Math.round(bill / 1000) + "k" : "$0"; $("bill").classList.toggle("hurt", bill > 0);
}

/* ---------- camera and drawing ---------- */
function aim(k) {
  const slim = W < 560, menuOpen = !$("menu").hidden, left = menuOpen && !slim ? Math.min(430, W) : slim ? 8 : 116, right = menuOpen || slim ? 8 : 116, top = menuOpen ? 10 : 120, bottom = !slim ? 16 : menuOpen ? H * 0.6 : $("port").offsetHeight + 90;
  const p = place(hull(), boat.x, boat.y, boat.h), x0 = Math.min(-14, ...p.map((q) => q[0])) - 3, x1 = Math.max(14, ...p.map((q) => q[0])) + 3, y0 = Math.min(-58, ...p.map((q) => q[1])) - 5, y1 = 9;
  const w = W - left - right, h = H - top - bottom, z = Math.max(1.6, Math.min(9.5, w / (x1 - x0), h / (y1 - y0)));
  const cx = (x0 + x1) / 2 - ((left - right) / 2) / z, mid = (y0 + y1) / 2 - ((top - bottom) / 2) / z;
  cam.x += (cx - cam.x) * k; cam.y += (mid - cam.y) * k; cam.z += (z - cam.z) * k; cam.cy = H / 2;
}
const calmMotion = matchMedia("(prefers-reduced-motion: reduce)");
function draw(t, dt) {
  const look = looks[level.look], dpr = Math.min(2, devicePixelRatio || 1); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  water(ctx, look, cam, W, H, calmMotion.matches ? 0 : t);
  const j = calmMotion.matches ? 0 : shake * 6; ctx.translate(W / 2 + (Math.random() - .5) * j, H / 2 + (Math.random() - .5) * j); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
  walls(ctx, look);
  ctx.fillStyle = look.foam; for (const p of foam) { ctx.globalAlpha = Math.max(0, p.life) * 0.5; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
  if (playing) berth(ctx, level.gap, t, sternGap(boat) < 25);
  quay(ctx, look, level.id === "mistral", calmMotion.matches ? 0 : t);
  const halfW = W / 2 / cam.z + 12;
  things.forEach((o, i) => { if (o.kind !== "yacht" || Math.abs(o.x - cam.x) > halfW) return;
    ctx.fillStyle = "#8a5a33"; ctx.fillRect(o.x - 0.6, -2.6, 1.2, 4.6); ctx.strokeStyle = "#f5efe0"; ctx.lineWidth = 0.18; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(o.x + s * o.B * .42, -2.4); ctx.lineTo(o.x - s * o.B * .3, 1.9); } ctx.stroke();
    yacht(ctx, { ...o, h: 0, kind: (i + 1) % 3, shade: look.shade }); });
  const done = !playing && !$("result").hidden && bill < WRITE_OFF; if (done) { ctx.fillStyle = "#8a5a33"; ctx.fillRect(boat.x - 0.6, -sternGap(boat) - 0.4, 1.2, sternGap(boat) + 2.4); }
  yacht(ctx, { x: boat.x, y: boat.y, h: boat.h, L: LENGTH, B: BEAM, colour: "#143a5a", kind: 0, name: "Stern To", shade: look.shade, mine: true });
  // wind on the water
  const w = windAt(level, sim), n = Math.round(w.kn * 1.6); while (gusts.length < n) gusts.push({ x: cam.x + (Math.random() - .5) * W / cam.z, y: cam.y + (Math.random() - .5) * H / cam.z, life: Math.random() });
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 0.16; ctx.lineCap = "round"; gusts = gusts.filter((g) => (g.life -= dt * 0.5) > 0);
  for (const g of gusts) { g.x += w.x * dt * 2; g.y += w.y * dt * 2; if (g.y > -1) continue; ctx.globalAlpha = Math.sin(g.life * 3.14) * 0.55; ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(g.x - w.x * 0.7, g.y - w.y * 0.7); ctx.stroke(); } ctx.globalAlpha = 1;
  if (look.tint) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = look.tint; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); }
}
function size() { const dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; $("sea").width = W * dpr; $("sea").height = H * dpr; for (const k of ["port", "stbd"]) setLever(k, orders[k]); aim(1); }
addEventListener("resize", size);

let then = 0, spare = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - then) / 1000 || 0); then = now;
  if (playing) { spare += dt * PACE; while (spare > 1 / 60 && playing) { tick(1 / 60); spare -= 1 / 60; } } else if ($("menu").hidden === false) sim += dt;
  shake *= 0.9; for (const p of foam) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97; p.r += p.g * dt; p.life -= dt * 0.42; } foam = foam.filter((p) => p.life > 0 && p.y < 1);
  aim(Math.min(1, dt * 1.8)); draw(now / 1000, dt); sound.update(boat.port, boat.stbd, orders.thruster, playing);
  requestAnimationFrame(frame);
}
const hot = window.claude?.hot; hot?.snapshot?.(() => playing ? { id: level.id, boat, bill, hits, secs, sim } : {});
const boot = (d) => { menu(); size(); boat = newBoat({ x: 1, y: -66, h: 0.06 }); aim(1); const l = levels.find((x) => x.id === d?.id); if (l) begin(l, d); requestAnimationFrame(frame); };
hot?.ready ? hot.ready(boot) : boot(hot?.data);
// for testing
window.game = { get state() { return { boat, bill, secs, sim, playing, level, orders, things }; }, setLever, thrust: (v) => (orders.thruster = v), put: (o) => Object.assign(boat, o), begin, levels };
