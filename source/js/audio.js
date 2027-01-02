// All sound is synthesized: effects, and a soundtrack whose layers come in as the fight heats up.
import { G, clamp, rand } from './util.js';

export class Sound {
  constructor() { this.vol = { sfx: 0.8, music: 0.55 }; this.heat = 0; this.last = {}; this.mode = 'menu'; }
  start() {
    if (this.c) { if (this.c.state !== 'running') this.c.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try {
      const c = this.c = new A({ latencyHint: 'interactive' }); this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 5; const out = c.createGain(); out.gain.value = 0.85; this.comp.connect(out); out.connect(c.destination);
      this.sfx = c.createGain(); this.mus = c.createGain(); this.sfx.connect(this.comp); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.mus.connect(this.lp); this.lp.connect(this.comp); this.levels();
      const n = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // wind follows your speed
      const w = c.createBufferSource(); w.buffer = n; w.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.Q.value = 0.7; this.wg = c.createGain(); this.wg.gain.value = 0; w.connect(this.wf); this.wf.connect(this.wg); this.wg.connect(this.sfx); w.start();
      this.dl = c.createDelay(1); this.dl.delayTime.value = 0.34; const fb = c.createGain(); fb.gain.value = 0.34; const dg = c.createGain(); dg.gain.value = 0.3; this.dl.connect(fb); fb.connect(this.dl); this.dl.connect(dg); dg.connect(this.mus);
      this.next = c.currentTime + 0.1; this.step = 0;
      c.resume().catch(() => {});
    } catch { this.c = null; }
  }
  levels() { if (this.c) { this.sfx.gain.value = this.vol.sfx ** 1.5; this.mus.gain.value = this.vol.music ** 1.5 * 0.8; } }
  suspend(on) { if (this.c) (on ? this.c.suspend() : this.c.resume()).catch(() => {}); }
  // One tone: type, start and end pitch, length, loudness.
  tone(type, f0, f1, len, g, t = 0, dest) { const c = this.c, o = c.createOscillator(), a = c.createGain(), T = c.currentTime + t; o.type = type; o.frequency.setValueAtTime(f0, T); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + len); a.gain.setValueAtTime(g, T); a.gain.exponentialRampToValueAtTime(0.0008, T + len); o.connect(a); a.connect(dest || this.sfx); o.start(T); o.stop(T + len + 0.02); }
  hiss(f0, f1, len, g, q = 1, type = 'bandpass', t = 0, dest) { const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(), T = c.currentTime + t; s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, T); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), T + len); a.gain.setValueAtTime(g, T); a.gain.exponentialRampToValueAtTime(0.0008, T + len); s.connect(f); f.connect(a); a.connect(dest || this.sfx); s.start(T, Math.random() * 0.8); s.stop(T + len + 0.02); }
  play(k, p = 1) {
    if (!this.c || this.c.state !== 'running') return; const now = this.c.currentTime; if (now - (this.last[k] || -1) < (k === 'hit' ? 0.035 : 0.05)) return; this.last[k] = now; const r = rand(0.93, 1.07);
    switch (k) {
      case 'hit': this.hiss(1500 * r * p, 260, 0.1, 0.5, 0.7); this.tone('triangle', 260 * r * p, 58, 0.12, 0.42); this.tone('sine', 118 * r, 34, 0.24, 0.95); this.tone('sine', 520 * r * p, 1100 * p, 0.05, 0.08, 0.05); break;
      case 'snap': this.hiss(7800, 2600, 0.035, 0.5, 1.2, 'highpass'); this.tone('square', 2400 * r, 300, 0.03, 0.16); break;
      case 'power': [392, 587, 784, 1175].forEach((f, i) => { this.tone('sawtooth', f, f * 1.02, 0.35, 0.09, i * 0.05); this.tone('triangle', f, f, 0.45, 0.16, i * 0.05); }); this.tone('sine', 90, 45, 0.5, 0.6); break;
      case 'shard': this.tone('triangle', 780 * p, 1170 * p, 0.12, 0.17); this.tone('sine', 1560 * p, 1560 * p, 0.16, 0.07, 0.04); break;
      case 'cut': this.hiss(5200 * r * p, 1500, 0.11, 0.42, 2.2); this.tone('sawtooth', 640 * r * p, 130, 0.07, 0.17); this.tone('sine', 150 * r, 48, 0.12, 0.45); break;
      case 'stab': this.hiss(7600 * r * p, 3800, 0.045, 0.5, 2.5, 'highpass'); this.tone('triangle', 1500 * r * p, 240, 0.05, 0.28); this.tone('sine', 190 * r, 60, 0.1, 0.5); this.hiss(900, 300, 0.09, 0.3, 1.5); break;
      case 'thud': this.tone('sine', 128 * r * p, 30, 0.34, 1.05); this.hiss(700 * p, 110, 0.16, 0.8, 0.6, 'lowpass'); this.tone('square', 170 * r * p, 50, 0.07, 0.25); this.hiss(2600, 700, 0.05, 0.3, 0.8); break;
      case 'big': this.hiss(1100, 90, 0.42, 0.75, 0.6, 'lowpass'); this.tone('sine', 150 * r, 28, 0.55, 1.1); this.tone('square', 95 * r, 38, 0.2, 0.3); this.hiss(4500, 900, 0.14, 0.3); break;
      case 'whoosh': this.hiss(700 * r, 2300 * r, 0.12, 0.2, 1.4); break;
      case 'zip': this.hiss(900, 4200, 0.16, 0.26, 1.6); this.tone('sawtooth', 180, 620, 0.13, 0.06); break;
      case 'dash': this.hiss(3800, 520, 0.22, 0.36, 1.1); this.tone('sine', 520, 150, 0.16, 0.14); break;
      case 'jump': this.tone('sine', 230 * r, 480, 0.12, 0.17); this.hiss(900, 1900, 0.1, 0.12); break;
      case 'line': this.tone('sawtooth', 1500 * r, 320, 0.08, 0.1); this.hiss(5200, 1300, 0.1, 0.2, 2); break;
      case 'release': this.hiss(500, 1700, 0.2, 0.17, 1); break;
      case 'perfect': [660, 990, 1320].forEach((f, i) => this.tone('triangle', f, f * 1.01, 0.22, 0.14, i * 0.035)); this.hiss(900, 5200, 0.25, 0.16); break;
      case 'dodge': this.tone('sine', 1500, 240, 0.5, 0.24); this.tone('triangle', 2200, 520, 0.4, 0.1); this.hiss(6200, 400, 0.5, 0.2, 0.8); break;
      case 'beat': this.tone('sine', 120 * p, 38, 0.26, 0.55); this.tone('square', 240 * p, 120 * p, 0.05, 0.05); this.hiss(900 * p, 200, 0.07, 0.12, 1); break;
      case 'tick': this.tone('square', 1900 * p, 1700 * p, 0.018, 0.05); this.tone('sine', 3200 * p, 2600 * p, 0.03, 0.04); break;
      case 'vine': this.hiss(700, 2600, 0.24, 0.16, 1.4); this.tone('triangle', 140, 420, 0.2, 0.12); break;
      case 'squish': this.tone('sine', 520 * p, 150 * p, 0.07, 0.16); this.hiss(2100 * p, 500, 0.05, 0.11, 1.2); break;
      case 'bite': this.tone('sawtooth', 190, 90, 0.05, 0.07); this.hiss(3200, 1500, 0.04, 0.07, 2); break;
      case 'tier': this.tone('sine', 330 * p, 660 * p, 0.2, 0.2); this.tone('triangle', 660 * p, 1320 * p, 0.24, 0.12, 0.03); break;
      case 'nova': this.tone('sine', 150 * p, 26, 0.9, 0.95); this.tone('sawtooth', 300 * p, 40, 0.4, 0.2); this.hiss(4200, 90, 0.8, 0.6, 0.6); this.tone('sine', 900, 200, 0.5, 0.12, 0.05); break;
      case 'sense': this.tone('sine', 1500, 2300, 0.09, 0.12); this.tone('sine', 2300, 1700, 0.12, 0.1, 0.07); this.tone('triangle', 3100, 2600, 0.14, 0.05, 0.03); break;
      case 'warn': this.tone('square', 880, 880, 0.06, 0.09); this.tone('square', 1170, 1170, 0.08, 0.09, 0.07); break;
      case 'hurt': this.tone('sawtooth', 300, 65, 0.28, 0.38); this.hiss(900, 200, 0.22, 0.5, 0.7); break;
      case 'ko': this.hiss(2600, 160, 0.32, 0.45, 0.7); this.tone('square', 440 * p, 82, 0.2, 0.18); this.tone('sine', 120, 32, 0.28, 0.6); break;
      case 'pop2': this.tone('sine', 190 * p, 60 * p, 0.22, 0.12); this.hiss(900 * p, 2600 * p, 0.5, 0.05); break;
      case 'boing': this.tone('sine', 130 * p, 420 * p, 0.24, 0.42); this.tone('triangle', 260 * p, 640 * p, 0.2, 0.1); this.hiss(500, 1500, 0.12, 0.1); break;
      case 'step': this.hiss(420 * r, 180, 0.05, 0.1, 1); break;
      case 'orb': this.tone('triangle', 760, 260, 0.22, 0.12); break;
      case 'pick': [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.24, 0.13, i * 0.06)); break;
      case 'ui': this.tone('triangle', 720, 900, 0.05, 0.1); break;
      case 'ok': this.tone('triangle', 620, 930, 0.1, 0.16); this.tone('triangle', 930, 1240, 0.12, 0.12, 0.06); break;
      case 'gate': this.tone('triangle', 700 * p, 1400 * p, 0.18, 0.2); this.hiss(1200, 4200, 0.25, 0.18); break;
      case 'drive': this.tone('sawtooth', 90, 760, 0.6, 0.28); this.hiss(300, 6200, 0.7, 0.42, 0.8); this.tone('sine', 60, 40, 0.8, 0.7, 0.45); break;
      case 'boss': this.tone('sawtooth', 72, 44, 1.3, 0.5); this.tone('sawtooth', 76, 46, 1.3, 0.4); this.hiss(400, 90, 1.2, 0.5, 0.6, 'lowpass'); break;
      case 'clear': [392, 523, 659, 784, 1047].forEach((f, i) => { this.tone('sawtooth', f, f, 0.5, 0.07, i * 0.085); this.tone('triangle', f, f, 0.6, 0.13, i * 0.085); }); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone('sawtooth', f, f * 0.97, 0.5, 0.11, i * 0.17)); break;
    }
  }
  wind(speed) { if (!this.c) return; const t = this.c.currentTime, k = clamp((speed - 18) / 55, 0, 1); this.wg.gain.setTargetAtTime(k * k * 0.32, t, 0.09); this.wf.frequency.setTargetAtTime(280 + k * 1500, t, 0.09); this.lp.frequency.setTargetAtTime(G.slow < 0.7 ? 700 : 18000, t, 0.05); }

  // Soundtrack: 16 steps a bar, notes scheduled slightly ahead.
  music(dt) {
    if (!this.c || this.c.state !== 'running') return; const c = this.c, bpm = { menu: 104, fight: 134, chase: 146, boss: 140, calm: 68, hush: 68, dawn: 84 }[this.mode] || 134, st = 60 / bpm / 4;
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.12) { this.beat(this.step, this.next - c.currentTime, st); this.next += st; this.step++; }
    this.heat = Math.max(0, this.heat - dt * 0.035);
  }
  beat(s, t, st) {
    const i = s % 16, bar = Math.floor(s / 16), act = G.act || 0, D = this.mus, menu = this.mode === 'menu', boss = this.mode === 'boss', heat = menu ? 0 : boss || this.mode === 'chase' ? Math.max(0.75, this.heat) : this.heat + 0.25;
    const root = [45, 43, 41, 40][act % 4], prog = boss ? [0, 0, 1, -2] : [0, -4, 3, -2], ch = prog[bar % 4], f = (n) => 440 * 2 ** ((n - 69) / 12), t0 = Math.max(0, t);
    const minor = [0, 3, 7, 10, 12, 15, 19, 22];
    if (this.mode === 'hush') { if (i === 0) this.voice('sine', f(38), st * 15, 0.14, 260, t0, true, 0.6); return; }
    if (this.mode === 'dawn') { // the first major chords in the whole game
      const n0 = this.dn = s < (this.ds ?? 1e9) ? ((this.ds = s), 0) : s - this.ds, k = Math.min(1, n0 / 48), R = [50, 57, 59, 55][((n0 / 16) | 0) % 4], mn = R === 59, CH = [0, 7, 12, mn ? 15 : 16, 19, 24]; if (n0 % 16 === 0) { CH.forEach((q, j) => { this.voice('triangle', f(R + q), st * 17, 0.055 - j * 0.004, 900 + 1500 * k, t0 + j * 0.03, true, 0.5); if (k > 0.3) this.voice('sawtooth', f(R + q), st * 16, 0.013 * k, 700 + 1200 * k, t0, true, 0.8); }); this.voice('sine', f(R - 12), st * 15, 0.22, 300, t0, false, 0.2); }
      if (k > 0.25 && n0 % 2 === 0) this.voice('sine', f(R + 12 + [0, 7, 12, mn ? 15 : 16, 19, 12, 7, 16 - mn][(n0 / 2) % 8]), st * 4, 0.05 * k, 3400, t0, true, 0.01); if (k >= 1 && n0 % 8 === 0) this.tone('sine', 120, 44, 0.22, 0.4, t0, D); return;
    } else this.ds = undefined;
    if (this.mode === 'calm') { // slow open chords, a few soft bells
      const R = 45 + [0, 5, -4, 3][bar % 4], CH = [0, 7, 12, 16 - (bar % 4 === 0 || bar % 4 === 1 ? 1 : 0), 19]; if (i === 0) { CH.forEach((k, j) => this.voice('triangle', f(R + k), st * 17, 0.05 - j * 0.005, 900, t0 + j * 0.05, true, 0.9)); this.voice('sine', f(R - 12), st * 15, 0.16, 300, t0, false, 0.5); }
      const h = Math.abs(Math.sin((bar * 16 + i) * 91.7) * 1e4) % 1; if (i % 2 === 0 && h > 0.58) this.voice('sine', f(R + 24 + [0, 3, 7, 10, 12, 15][(h * 97 | 0) % 6]), st * 5, 0.055, 3000, t0, true, 0.02); return;
    }
    // bass
    if (!menu ? [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1][i] : i % 4 === 0) { const n = root + ch - 12 + (i % 8 === 6 ? 12 : 0); this.voice('sawtooth', f(n), st * 0.95, 0.24, 260 + 1300 * heat, t0); this.voice('square', f(n - 12), st * 0.9, 0.14, 200, t0); }
    // drums
    if (!menu) {
      if (i % 4 === 0 || (heat > 0.7 && i === 14)) this.tone('sine', 155, 42, 0.17, 0.85, t0, D);
      if (i % 8 === 4 && heat > 0.3) { this.hiss(1900, 900, 0.14, 0.4, 0.7, 'highpass', t0, D); this.tone('triangle', 235, 120, 0.1, 0.24, t0, D); }
      if (heat > 0.4 && (i % 2 === 0 || heat > 0.8)) this.hiss(9000, 8000, i % 4 === 2 ? 0.09 : 0.03, i % 4 === 2 ? 0.15 : 0.08, 1, 'highpass', t0, D);
      if (bar % 8 === 7 && i > 11) this.hiss(2300, 1100, 0.07, 0.26, 0.8, 'highpass', t0, D);
    }
    // arpeggio
    if (menu ? i % 2 === 0 : heat > 0.5) { const n = root + ch + 24 + minor[(i * 3 + bar * 2) % (heat > 0.85 ? 8 : 6)]; this.voice('square', f(n), st * 0.8, menu ? 0.045 : 0.05, 900 + 2600 * heat, t0, true); }
    // pads and lead
    if (i === 0) for (const k of [0, 7, 15]) this.voice('sawtooth', f(root + ch + 12 + k), st * 15, menu ? 0.05 : 0.035, menu ? 900 : 700 + 700 * heat, t0, false, 0.25);
    if (heat > 0.9 || (menu && bar % 4 > 1)) { const L = [[0, 12], [3, 10], [6, 7], [10, 15], [12, 14]].find((q) => q[0] === i); if (L && bar % 2 === 0) this.voice('sawtooth', f(root + 24 + L[1]), st * 3, menu ? 0.04 : 0.065, 2600, t0, true); }
  }
  voice(type, fr, len, g, cut, t, wet, att = 0.005) { const c = this.c, T = c.currentTime + t, o = c.createOscillator(), a = c.createGain(), f = c.createBiquadFilter(); o.type = type; o.frequency.value = fr; o.detune.value = rand(-6, 6); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(cut * 1.6, T); f.frequency.exponentialRampToValueAtTime(Math.max(80, cut * 0.5), T + len); a.gain.setValueAtTime(0.0001, T); a.gain.linearRampToValueAtTime(g, T + att); a.gain.setTargetAtTime(0.0001, T + len * 0.7, len * 0.14); o.connect(f); f.connect(a); a.connect(this.mus); if (wet) a.connect(this.dl); o.start(T); o.stop(T + len * 1.6 + 0.05); }
}
