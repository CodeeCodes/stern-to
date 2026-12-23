// Everything you see, drawn from above. The light comes from the top left.
import { LENGTH, BEAM } from "./physics.js";

export const looks = {
  morning: { sea: "#35b0b4", deep: "#1f97a3", foam: "#ffffff", stone: "#f3dfc1", kerb: "#cfae86", road: "#a99c94", shade: "rgba(8,60,80,.30)", tint: null },
  afternoon: { sea: "#159aa8", deep: "#0a7f94", foam: "#ffffff", stone: "#f0d9ae", kerb: "#c79c63", road: "#8f8a8c", shade: "rgba(0,44,66,.36)", tint: null },
  evening: { sea: "#2a7d92", deep: "#1c6580", foam: "#ffeede", stone: "#eab891", kerb: "#b0725a", road: "#77697a", shade: "rgba(30,20,60,.38)", tint: "rgba(255,120,60,.10)" },
};

const path = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
const round = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
export function hullPath(c, L, B, s = 1) {
  const b = (B / 2) * s, t = -L / 2 + (1 - s) * L * 0.32, e = L / 2 - (1 - s) * L * 0.1;
  c.beginPath(); c.moveTo(-b * 0.9, e); c.quadraticCurveTo(0, e + 0.5 * s, b * 0.9, e);
  c.quadraticCurveTo(b * 1.02, L * 0.3, b, -L * 0.05); c.bezierCurveTo(b * 0.94, -L * 0.26, b * 0.4, t + L * 0.05, 0, t);
  c.bezierCurveTo(-b * 0.4, t + L * 0.05, -b * 0.94, -L * 0.26, -b, -L * 0.05); c.quadraticCurveTo(-b * 1.02, L * 0.3, -b * 0.9, e); c.closePath();
}

// kind 0 has a helipad, 1 a sun deck with a pool, 2 a tender on the bow
export function yacht(c, o) {
  const { L, B, colour = "#fbfbf8", kind = 0, name, shade, mine } = o, u = L / 50, w = B;
  c.save(); c.translate(o.x, o.y);
  c.save(); c.translate(1.9, 2.3); c.rotate(o.h || 0); hullPath(c, L, B); c.fillStyle = shade; c.fill(); c.restore();
  c.rotate(o.h || 0);
  hullPath(c, L, B); c.fillStyle = colour; c.fill();
  c.save(); c.clip(); c.fillStyle = "rgba(0,20,40,.16)"; c.fillRect(w * 0.36, -L / 2, w, L); c.restore();
  // teak
  hullPath(c, L * 0.965, B * 0.9); c.fillStyle = "#d3a063"; c.fill();
  c.save(); c.clip(); c.strokeStyle = "rgba(90,50,15,.28)"; c.lineWidth = 0.07; c.beginPath();
  for (let x = -w / 2; x < w / 2; x += 0.42) { c.moveTo(x, -L / 2); c.lineTo(x, L / 2); } c.stroke();
  // foredeck
  c.fillStyle = "#f7f5ee"; c.beginPath(); c.moveTo(-w * 0.5, -L * 0.17); c.lineTo(w * 0.5, -L * 0.17); c.lineTo(0, -L * 0.56); c.closePath(); c.fill(); c.restore();
  if (kind === 0) {
    c.beginPath(); c.arc(0, -L * 0.265, w * 0.27, 0, 7); c.fillStyle = "#38505c"; c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 0.28; c.stroke();
    c.beginPath(); c.moveTo(-w * .09, -L * .265 - w * .12); c.lineTo(-w * .09, -L * .265 + w * .12); c.moveTo(w * .09, -L * .265 - w * .12); c.lineTo(w * .09, -L * .265 + w * .12); c.moveTo(-w * .09, -L * .265); c.lineTo(w * .09, -L * .265); c.stroke();
  } else if (kind === 2) {
    round(c, -w * 0.13, -L * 0.33, w * 0.26, L * 0.13, 0.9); c.fillStyle = "#e8562f"; c.fill(); round(c, -w * 0.08, -L * 0.29, w * 0.16, L * 0.08, 0.4); c.fillStyle = "#39454b"; c.fill();
  } else { c.fillStyle = "#e9c48e"; for (const x of [-1, 0, 1]) { round(c, x * w * 0.17 - w * 0.065, -L * 0.29, w * 0.13, L * 0.07, 0.4); c.fill(); } }
  c.fillStyle = "#6d7c84"; for (const x of [-0.5, 0.5]) { c.beginPath(); c.arc(x, -L * 0.415, 0.3, 0, 7); c.fill(); }
  // decks, each with its own shadow
  const deck = (x, y, W, H, r, fill, drop) => { if (drop) { round(c, x + 0.45, y + 0.6, W, H, r); c.fillStyle = "rgba(20,30,50,.26)"; c.fill(); } round(c, x, y, W, H, r); c.fillStyle = fill; c.fill(); };
  deck(-w * 0.41, -L * 0.2, w * 0.82, L * 0.51, [w * 0.36, w * 0.36, 1, 1], "#fdfcf8", 1);
  deck(-w * 0.36, -L * 0.182, w * 0.72, L * 0.1, [w * 0.32, w * 0.32, 0.3, 0.3], "#1d3947");
  deck(-w * 0.35, -L * 0.145, w * 0.7, L * 0.38, [w * 0.28, w * 0.28, 1, 1], "#ffffff", 1);
  deck(-w * 0.28, -L * 0.128, w * 0.56, L * 0.065, [w * 0.24, w * 0.24, 0.3, 0.3], "#27505f");
  deck(-w * 0.29, -L * 0.07, w * 0.58, L * 0.25, 0.9, "#d8a86c", 1);
  // sun deck
  deck(-w * 0.31, -L * 0.03, w * 0.62, L * 0.05, 0.6, "#ffffff", 1);
  c.fillStyle = "#fff"; for (const x of [-0.17, 0.17]) { c.beginPath(); c.arc(x * w, -L * 0.005, 0.72 * u, 0, 7); c.fill(); c.strokeStyle = "#c5ccd0"; c.lineWidth = 0.12; c.stroke(); }
  if (kind !== 2) { c.beginPath(); c.arc(0, L * 0.066, w * 0.13, 0, 7); c.fillStyle = "#fff"; c.fill(); c.beginPath(); c.arc(0, L * 0.066, w * 0.1, 0, 7); c.fillStyle = "#4cc4d4"; c.fill(); }
  c.fillStyle = "#fffaf0"; for (const x of [-0.18, 0, 0.18]) { round(c, x * w - 0.5, L * 0.115, 1, L * 0.045, 0.3); c.fill(); }
  // aft deck: sofa, table, awning
  c.fillStyle = "#f4efe4"; round(c, -w * 0.3, L * 0.385, w * 0.6, 1.2, 0.5); c.fill();
  c.fillStyle = "#7a4a26"; round(c, -w * 0.16, L * 0.34, w * 0.32, 1.3, 0.6); c.fill();
  // swim platform
  c.fillStyle = "rgba(30,20,10,.25)"; c.fillRect(-w * 0.4, L * 0.445, w * 0.8, 0.25);
  if (mine) {
    c.fillStyle = "#1f2f3a"; for (const y of [-0.08, 0.06, 0.2, 0.34]) for (const s of [-1, 1]) { round(c, s * (w / 2 + 0.12) - 0.28, L * y, 0.56, 1.9, 0.28); c.fill(); }
    // the owner, in a straw hat, and the deckhand on the stern
    person(c, 0.4, L * 0.415, "#f0cf86", "#fff"); person(c, -w * 0.3, L * 0.47, "#2b2118", "#1b4d7a");
  }
  if (name) { c.fillStyle = "#23343c"; c.font = "700 0.95px Figtree, sans-serif"; c.textAlign = "center"; c.fillText(name, 0, L * 0.488); }
  c.restore();
}
const person = (c, x, y, hair, shirt) => {
  c.fillStyle = "rgba(0,20,40,.3)"; c.beginPath(); c.ellipse(x + 0.35, y + 0.4, 0.55, 0.4, 0, 0, 7); c.fill();
  c.fillStyle = shirt; c.beginPath(); c.ellipse(x, y, 0.55, 0.34, 0, 0, 7); c.fill(); c.fillStyle = hair; c.beginPath(); c.arc(x, y, 0.27, 0, 7); c.fill();
};

const rnd = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };
function palm(c, x, y, i) {
  c.save(); c.translate(x + 1.4, y + 1.8); c.fillStyle = "rgba(60,30,30,.25)"; fronds(c, i, 2.9); c.restore();
  c.save(); c.translate(x, y); c.fillStyle = "#2f7d4a"; fronds(c, i, 2.9); c.fillStyle = "#56a55b"; fronds(c, i + 0.35, 2); c.restore();
}
function fronds(c, i, r) { for (let k = 0; k < 9; k++) { c.save(); c.rotate(i + k * 0.698); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * 0.5, -0.75, r, 0.1); c.quadraticCurveTo(r * 0.5, 0.3, 0, 0); c.fill(); c.restore(); } }
function car(c, x, y, colour, flip) {
  c.save(); c.translate(x, y); if (flip) c.scale(-1, 1);
  round(c, -2.1, -0.8, 4.7, 2.1, 0.8); c.fillStyle = "rgba(20,10,30,.3)"; c.fill();
  round(c, -2.3, -1.05, 4.6, 2.1, 0.85); c.fillStyle = colour; c.fill();
  round(c, -0.9, -0.85, 2, 1.7, 0.5); c.fillStyle = "#20303a"; c.fill(); round(c, -0.6, -0.65, 1.1, 1.3, 0.35); c.fillStyle = colour; c.fill();
  c.restore();
}
function umbrella(c, x, y, a, b) {
  c.beginPath(); c.arc(x + 0.8, y + 1, 1.75, 0, 7); c.fillStyle = "rgba(60,30,30,.25)"; c.fill();
  for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, 1.75, k * 0.7854, (k + 1) * 0.7854); c.closePath(); c.fillStyle = k % 2 ? a : b; c.fill(); }
}

export function quay(c, look, race, t) {
  c.fillStyle = look.shade; c.fillRect(-300, -1.2, 600, 2);
  c.fillStyle = look.stone; c.fillRect(-300, 0, 600, 80);
  c.fillStyle = look.kerb; c.fillRect(-300, 0, 600, 1.1);
  c.strokeStyle = "rgba(120,80,40,.20)"; c.lineWidth = 0.09; c.beginPath();
  for (let y = 1.1, k = 0; y < 13; y += 2, k++) { c.moveTo(-150, y); c.lineTo(150, y); for (let x = -150 + (k % 2) * 1.6; x < 150; x += 3.2) { c.moveTo(x, y); c.lineTo(x, y + 2); } } c.stroke();
  // berth number painted on the stone
  c.fillStyle = "#d8322f"; c.font = "800 5.6px 'Big Shoulders Display', Impact, sans-serif"; c.textAlign = "center"; c.fillText("12", 0, 7.4);
  c.fillStyle = "#3d4a50"; for (const x of [-6, 6, -18, 18, -31, 31, -44, 44, -57, 57]) { c.beginPath(); c.arc(x, 1.9, 0.55, 0, 7); c.fill(); }
  c.fillStyle = look.road; c.fillRect(-300, 13.5, 600, 15);
  if (race) for (let x = -150, k = 0; x < 150; x += 2.4, k++) { c.fillStyle = k % 2 ? "#e6362f" : "#fff"; c.fillRect(x, 12.7, 2.4, 1); }
  else { c.fillStyle = look.kerb; c.fillRect(-300, 13, 600, 0.6); }
  c.fillStyle = "#fff9"; for (let x = -150; x < 150; x += 6) c.fillRect(x, 20.8, 3, 0.25);
  const paint = ["#d8322f", "#f4c531", "#fff", "#1f5c9c", "#22282c", "#ef7d31", "#4c9f70"];
  for (let i = 0; i < 26; i++) { const go = race ? (t * (22 + rnd(i) * 9) + i * 46) % 300 - 150 : -140 + i * 11.3 + rnd(i) * 3; car(c, race ? go : go, i % 2 ? 24.6 : 17, paint[i % 7], !race && i % 2); if (race && i > 6) break; }
  c.fillStyle = look.stone; c.fillRect(-300, 28.5, 600, 400);
  // town: tiled roofs, lit on the left slope
  for (let r = 0; r < 6; r++) for (let i = -8; i < 9; i++) {
    const w = 13 + rnd(i * 7 + r) * 4, h = 15 + rnd(i + r * 31) * 3, x = i * 19 + (r % 2) * 8, y = 39 + r * 21;
    c.fillStyle = "rgba(60,30,40,.28)"; c.fillRect(x + 1.8, y + 2.2, w, h);
    c.fillStyle = ["#d9724a", "#cf6240", "#e08a5b"][(i + r + 16) % 3]; c.fillRect(x, y, w, h); c.fillStyle = "rgba(90,20,20,.22)"; c.fillRect(x + w / 2, y, w / 2, h);
    c.fillStyle = "#f7e6cf"; c.fillRect(x + w * 0.2, y + h * 0.25, 1.4, 1.4);
  }
  for (let i = -9; i < 10; i++) { palm(c, i * 14.5 + 7, 10.2, i); if (i % 2) umbrella(c, i * 14.5 - 1.5, 8.6, "#fff", i % 3 ? "#d8322f" : "#1f6f8c"); palm(c, i * 15, 33, i + 4); }
  // people who have stopped to watch
  const shirts = ["#d8322f", "#fff", "#1f6f8c", "#f4c531", "#6b4c8a", "#ef7d31"], hair = ["#2b2118", "#6b4426", "#d9b36a", "#1a1a1a"];
  for (let i = 0; i < 34; i++) { const s = rnd(i) < 0.5 ? -1 : 1, x = s * (4.6 + rnd(i + 40) * rnd(i + 9) * 62); person(c, x, 3.4 + rnd(i + 80) * 4.4, hair[i % 4], shirts[(i * 7) % 6]); }
}

export function walls(c, look) {
  c.fillStyle = look.shade; c.fillRect(-136.5, -190, 275, 2.6); c.fillRect(-138, -190, 2.4, 190);
  c.fillStyle = look.stone; c.fillRect(-300, -270, 600, 80); c.fillRect(-300, -270, 162, 270); c.fillRect(138, -270, 162, 270);
  c.fillStyle = look.kerb; c.fillRect(-138, -191, 276, 1.2); c.fillRect(-139.200, -191, 1.2, 191); c.fillRect(138, -191, 1.2, 191);
}

let tile;
export function water(c, look, cam, W, H, t) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, look.deep); g.addColorStop(1, look.sea); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (!tile) {
    tile = document.createElement("canvas"); tile.width = tile.height = 512; const k = tile.getContext("2d"); k.strokeStyle = "#fff"; k.lineCap = "round";
    for (let i = 0; i < 150; i++) { const x = rnd(i) * 512, y = rnd(i + 200) * 512, l = 9 + rnd(i + 400) * 30; k.globalAlpha = 0.25 + rnd(i + 600) * 0.6; k.lineWidth = 1.5 + rnd(i + 700) * 2;
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { k.beginPath(); k.moveTo(x + ox, y + oy); k.quadraticCurveTo(x + ox + l / 2, y + oy - 7, x + ox + l, y + oy); k.stroke(); } }
  }
  const s = cam.z / 12;
  for (const [a, sc, dx, dy] of [[0.16, 1, 1.1, 0.4], [0.1, 1.9, -0.7, 0.6]]) {
    c.save(); c.globalAlpha = a; c.translate(W / 2 - cam.x * cam.z, cam.cy - cam.y * cam.z); c.scale(s * sc, s * sc); c.translate(t * 6 * dx, t * 6 * dy);
    c.fillStyle = c.createPattern(tile, "repeat"); const q = s * sc, ox = (W / 2 - cam.x * cam.z) / q + t * 6 * dx, oy = (cam.cy - cam.y * cam.z) / q + t * 6 * dy; c.fillRect(-ox, -oy, W / q, H / q); c.restore();
  }
}

// Where the yacht should end up
export function berth(c, gap, t, near) {
  c.save(); c.strokeStyle = "#fff"; c.globalAlpha = near ? 0.25 : 0.55 + Math.sin(t * 2.4) * 0.2; c.lineWidth = 0.4; c.setLineDash([2, 1.5]);
  c.translate(0, -LENGTH / 2 - 1.7); hullPath(c, LENGTH, BEAM); c.stroke(); c.restore();
}
