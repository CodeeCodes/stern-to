import { hull, place, box, BEAM, LENGTH } from "./physics.js";

// Two ways to tie up: stern to the quay, or alongside it with the bow to the right
const STERN = { x: 0, y: -LENGTH / 2 - 1.7, h: 0 };
const ALONGSIDE = { x: 0, y: -BEAM / 2 - 1, h: Math.PI / 2, side: true };

// Wind "from" is a compass bearing with the quay to the south, so 270 blows left to right.
// par is the time, in seconds, for the third star.
export const levels = [
  { id: "morning", place: "monaco", town: "Monaco", name: "Calm morning", note: "Lined up, light wind, a wide berth", wind: 5, gust: 2, from: 300, gap: 16, par: 110,
    start: { x: 3, y: -118, h: 0.05 }, look: "morning", goal: STERN, hello: "Nice and gentle, captain." },
  { id: "afternoon", place: "monaco", town: "Monaco", name: "Sea breeze", note: "Turn in from the fairway, wind on the side", wind: 12, gust: 4, from: 265, gap: 13.6, par: 170,
    start: { x: -62, y: -112, h: 1.45, u: 0.9 }, look: "afternoon", goal: STERN, traffic: "paddler", hello: "Berth 12. Lunch is at one." },
  { id: "lauderdale", place: "lauderdale", town: "Fort Lauderdale", name: "New River", note: "Park alongside, with the current behind you", wind: 9, gust: 3, from: 200, gap: 64, par: 150, current: { x: 0.22, y: 0 },
    start: { x: -98, y: -36, h: Math.PI / 2, u: 0.5 }, look: "florida", goal: ALONGSIDE, traffic: "paddler", hello: "Mind the neighbours. They film everything." },
  { id: "mistral", place: "monaco", town: "Monaco", name: "Mistral", note: "Strong gusts, race weekend, no room at all", wind: 17, gust: 6, from: 285, gap: 12, par: 180,
    start: { x: 62, y: -115, h: -1.5, u: 0.8 }, look: "evening", goal: STERN, race: true, traffic: "tender", hello: "Everyone I know is on that quay. No pressure." },
  { id: "capetown", place: "capetown", town: "Cape Town", name: "Cape Doctor", note: "Night, and a south-easter pushing you off", wind: 19, gust: 5, from: 140, gap: 14, par: 180,
    start: { x: -58, y: -116, h: 1.5, u: 0.8 }, look: "night", goal: STERN, traffic: "tender", hello: "Is it always this windy here?" },
];

// The same challenge for everyone on the same date
const random = (text) => { let h = 1779033703; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), h = (h << 13) | (h >>> 19); return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
export const today = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export function daily(date) {
  const r = random("stern-to " + date); r(); const base = levels[1 + Math.floor(r() * 4)], side = r() < 0.5 ? -1 : 1, wind = Math.round(6 + r() * 12);
  const l = { ...base, id: "daily-" + date, daily: true, date, name: "Daily challenge", wind, gust: Math.round(2 + wind * 0.22), par: 170, race: false, hello: "Same berth for everyone today. Don't be the worst." };
  if (base.goal.side) return { ...l, from: Math.round(160 + r() * 220) % 360, gap: 62 + Math.round(r() * 6), current: { x: 0.12 + r() * 0.13, y: 0 } };
  return { ...l, from: Math.round(r() * 359), gap: 12.4 + Math.round(r() * 24) / 10, start: { x: side * (45 + r() * 22), y: -114, h: -side * 1.48, u: 0.8 } };
}

const names = {
  monaco: ["Second Wind", "Tax Haven", "Miss Behaving", "Liquid Asset", "Aquaholic", "Net Profit", "Seas the Day", "Knot Working", "Bonus Round", "Pier Pressure", "Sea Señor", "Overdraft"],
  lauderdale: ["Reel Estate", "Early Retirement", "Florida Man", "Bow Movement", "Yes Dear", "Fishful Thinking", "Cash Flow", "Snowbird", "Nauti Buoy", "Plan B"],
  capetown: ["Lekker", "Just Now", "Load Shedding", "Braai Day", "Table for Two", "Howzit", "Sundowner", "Boma", "Rooibos", "Shosholoza", "Biltong", "Ja Nee"],
};
const hulls = ["#fbfbf8", "#17324d", "#f4f1ea", "#8d9aa3", "#fbfbf8", "#6d1f2b", "#e9edf0", "#223039"];

// Everything the yacht can hit
export function harbour(level) {
  const things = [], river = level.goal.side;
  const moor = (x, y, L, B, h, i) => things.push({ kind: "yacht", name: names[level.place][i % names[level.place].length], L, B, x, y, h, colour: hulls[i % hulls.length], price: 1.3, shape: place(hull(L, B), x, y, h) });
  for (const dir of [1, -1]) {
    let edge = level.gap / 2, i = dir > 0 ? 0 : 1;
    while (edge < (river ? 135 : 128)) {
      const L = [46, 54, 40, 58, 43, 50, 38][(i * 3) % 7], B = L * 0.185 + 0.4;
      if (river) { moor(dir * (edge + L / 2), -B / 2 - 0.9, L, B, Math.PI / 2, i); edge += L + 9; }
      else { moor(dir * (edge + B / 2), -L / 2 - 2.2, L, B, 0, i); edge += B + 2.6; }
      i += 2;
    }
  }
  things.push({ kind: "quay", name: river ? "the dock" : "the quay", price: 0.8, shape: box(-400, 0, 800, 60) });
  if (river) {
    for (let i = 0; i < 6; i++) moor(-128 + i * 51, -73, [34, 42, 38, 30, 44, 36][i], [7, 8.4, 7.6, 6.4, 8.6, 7.2][i], -Math.PI / 2, i + 4);
    things.push({ kind: "wall", name: "somebody's garden", price: 1, shape: box(-400, -140, 800, 62) });
    for (const x of [-228, 166]) things.push({ kind: "wall", name: "the drawbridge", price: 1.5, shape: box(x, -140, 62, 200) });
  } else {
    things.push({ kind: "wall", name: "the breakwater", price: 1, shape: box(-400, -260, 800, 70) });
    for (const x of [-200, 138]) things.push({ kind: "wall", name: "the harbour wall", price: 1, shape: box(x, -400, 62, 460) });
  }
  if (level.traffic) things.push(level.traffic === "tender" ? { kind: "tender", soft: 120000, name: "somebody's tender", x: 0, y: 0, h: 0, r: 2.6 } : { kind: "paddler", soft: 45000, name: "a paddleboarder", x: 0, y: 0, h: 0, r: 1.5 });
  for (const o of things) if (o.soft) sail(o, level, 0);
  return things;
}

// Where the paddleboarder or tender is, t seconds in
export function sail(o, level, t) {
  if (o.sunk) return;
  const w = o.kind === "tender" ? 0.045 : 0.018, A = 88, y = level.goal.side ? -58 : -84, a = t * w + (o.kind === "tender" ? 1.2 : 0.5);
  o.x = Math.sin(a) * A; o.y = y + Math.sin(a * 2.3) * (level.goal.side ? 3 : 8); o.h = Math.cos(a) > 0 ? Math.PI / 2 : -Math.PI / 2;
}

export const windAt = (level, t) => {
  const g = Math.sin(t * 0.31) * 0.5 + Math.sin(t * 0.83 + 1) * 0.3 + Math.sin(t * 1.9 + 2) * 0.2;
  const kn = Math.max(0, level.wind + level.gust * g), to = (level.from + Math.sin(t * 0.17) * 8 + 180) * Math.PI / 180;
  return { kn, x: Math.sin(to) * kn / 1.944, y: -Math.cos(to) * kn / 1.944 };
};

// The third star needs a good time and, when stern to the quay, the anchor down
export const stars = (level, bill, secs, anchored = true) => (bill ? (bill < 250000 ? 1 : 0) : secs <= level.par && (anchored || level.goal?.side) ? 3 : 2);
