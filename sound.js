let a, out, engines, thrust;
export let muted = false;
export function start() {
  try {
    if (a) return a.resume();
    a = new (window.AudioContext || window.webkitAudioContext)(); out = a.createGain(); out.gain.value = muted ? 0 : 1; out.connect(a.destination);
    engines = [-0.6, 0.6].map((pan, i) => {
      const o = a.createOscillator(), o2 = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(), p = a.createStereoPanner();
      o.type = o2.type = "sawtooth"; f.type = "lowpass"; f.frequency.value = 160; g.gain.value = 0; p.pan.value = pan;
      o.connect(f); o2.connect(f); f.connect(g); g.connect(p); p.connect(out); o.start(); o2.start(); return { o, o2, f, g, base: 31 + i };
    });
    const n = a.createBufferSource(), f = a.createBiquadFilter(); n.buffer = noise(2); n.loop = true; f.type = "bandpass"; f.frequency.value = 420; f.Q.value = 2; thrust = a.createGain(); thrust.gain.value = 0; n.connect(f); f.connect(thrust); thrust.connect(out); n.start();
  } catch { a = null; }
}
const noise = (s) => { const b = a.createBuffer(1, a.sampleRate * s, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
export function update(port, stbd, bow, on) {
  if (!a) return; const t = a.currentTime;
  [port, stbd].forEach((v, i) => { const e = engines[i], p = Math.abs(v), hz = e.base + p * 34; e.o.frequency.setTargetAtTime(hz, t, 0.1); e.o2.frequency.setTargetAtTime(hz * 1.51, t, 0.1); e.f.frequency.setTargetAtTime(130 + p * 260, t, 0.1); e.g.gain.setTargetAtTime(on ? 0.05 + p * 0.07 : 0, t, 0.1); });
  thrust.gain.setTargetAtTime(on && bow ? 0.12 : 0, t, 0.06);
}
export function crunch(v) {
  if (!a || a.state !== "running") return; const n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
  n.buffer = noise(0.9); f.type = "lowpass"; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(90, t + 0.8); g.gain.setValueAtTime(Math.min(0.8, 0.15 + v * 0.5), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.85); n.connect(f); f.connect(g); g.connect(out); n.start();
}
export function chain() {
  if (!a || a.state !== "running") return; const t = a.currentTime;
  for (let i = 0; i < 26; i++) { const n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), at = t + i * 0.055 + Math.random() * 0.02; n.buffer = noise(0.05); f.type = "bandpass"; f.frequency.value = 1500 + Math.random() * 1400; f.Q.value = 6; g.gain.setValueAtTime(0.5 * (1 - i / 34), at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.05); n.connect(f); f.connect(g); g.connect(out); n.start(at); }
}
export function mute(v) { muted = v; if (out) out.gain.value = v ? 0 : 1; }
