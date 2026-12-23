import { hull, place, box } from "./physics.js";

// Wind "from" is a compass bearing with the quay to the south, so 270 blows left to right.
export const levels = [
  { id: "morning", name: "Calm morning", note: "Lined up, light wind, a wide berth", wind: 5, gust: 2, from: 300, gap: 16,
    start: { x: 3, y: -118, h: 0.05 }, look: "morning" },
  { id: "afternoon", name: "Sea breeze", note: "Turn in from the fairway, wind on the side", wind: 12, gust: 4, from: 265, gap: 13.6,
    start: { x: -62, y: -112, h: 1.45, u: 0.9 }, look: "afternoon" },
  { id: "mistral", name: "Mistral", note: "Strong gusts, race weekend, no room at all", wind: 19, gust: 7, from: 285, gap: 12,
    start: { x: 62, y: -115, h: -1.5, u: 0.8 }, look: "evening" },
];

const names = ["Second Wind", "Tax Haven", "Miss Behaving", "Liquid Asset", "Aquaholic", "Net Profit", "Seas the Day", "Knot Working", "Bonus Round", "Pier Pressure", "Sea Señor", "Overdraft"];
const hulls = ["#fbfbf8", "#17324d", "#f4f1ea", "#8d9aa3", "#fbfbf8", "#6d1f2b", "#e9edf0", "#223039"];

// Everything the yacht can hit
export function harbour(level) {
  const things = [];
  const row = (dir) => {
    let edge = level.gap / 2, i = dir > 0 ? 0 : 1;
    while (edge < 128) {
      const L = [46, 54, 40, 58, 43, 50, 38][(i * 3) % 7], B = L * 0.185 + 0.4;
      const x = dir * (edge + B / 2), y = -L / 2 - 2.2;
      things.push({ kind: "yacht", name: names[i % names.length], L, B, x, y, colour: hulls[i % hulls.length], price: 1.3, shape: place(hull(L, B), x, y, 0) });
      edge += B + 2.6; i += 2;
    }
  };
  row(1); row(-1);
  things.push({ kind: "quay", name: "the quay", price: 0.8, shape: box(-400, 0, 800, 60) });
  things.push({ kind: "wall", name: "the breakwater", price: 1, shape: box(-400, -260, 800, 70) });
  things.push({ kind: "wall", name: "the harbour wall", price: 1, shape: box(-200, -400, 62, 460) });
  things.push({ kind: "wall", name: "the harbour wall", price: 1, shape: box(138, -400, 62, 460) });
  return things;
}

export const windAt = (level, t) => {
  const g = Math.sin(t * 0.31) * 0.5 + Math.sin(t * 0.83 + 1) * 0.3 + Math.sin(t * 1.9 + 2) * 0.2;
  const kn = Math.max(0, level.wind + level.gust * g), to = (level.from + Math.sin(t * 0.17) * 8 + 180) * Math.PI / 180;
  return { kn, x: Math.sin(to) * kn / 1.944, y: -Math.cos(to) * kn / 1.944 };
};
