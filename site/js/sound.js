/* 🔊 O'yin ovozlari: hammasi Web Audio API bilan sintez qilinadi (fayl yuklanmaydi). */
let ctx = null, master = null, muted = false;
let amb = null; // fon ovozi (yomg'ir / shamol)
let birdTimer = null, humNodes = null;
try { muted = localStorage.getItem('game-muted') === '1'; } catch (e) {}

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// Brauzer ovozni faqat foydalanuvchi bosgandan keyin ruxsat beradi
['pointerdown', 'keydown'].forEach((e) => addEventListener(e, () => ac(), { once: false, passive: true }));

let noiseBuf = null;
function noise() {
  if (!noiseBuf) { const c = ac(); noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return noiseBuf;
}
/** Oddiy ton: chastota, davomiylik, to'lqin turi, balandlik, oxirgi chastota, kechikish */
function tone(f, dur = 0.15, type = 'sine', vol = 0.2, f2 = null, delay = 0, attack = 0.005) {
  const c = ac(); if (!c || muted) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
/** Shovqin (noise) portlashi filtr bilan */
function burst(dur = 0.1, vol = 0.2, filter = 'bandpass', freq = 1000, q = 1, delay = 0, freq2 = null) {
  const c = ac(); if (!c || muted) return;
  const t = c.currentTime + delay;
  const s = c.createBufferSource(); s.buffer = noise();
  const f = c.createBiquadFilter(); f.type = filter; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const notes = (list, type = 'triangle', vol = 0.18, step = 0.09, dur = 0.25) => list.forEach((f, i) => tone(f, dur, type, vol, null, i * step));

export const sfx = {
  get muted() { return muted; },
  toggleMute() {
    muted = !muted; try { localStorage.setItem('game-muted', muted ? '1' : '0'); } catch (e) {}
    const c = ac(); if (c) master.gain.setTargetAtTime(muted ? 0 : 0.7, c.currentTime, 0.05);
    return muted;
  },

  // ---------- interfeys ----------
  click() { tone(700, 0.06, 'sine', 0.12, 1000); },
  theme() { tone(500, 0.08, 'triangle', 0.1, 800); tone(800, 0.08, 'triangle', 0.08, 500, 0.06); },
  start() { notes([523, 659, 784, 1047], 'triangle', 0.16, 0.1, 0.3); },
  whoosh() { burst(0.45, 0.12, 'bandpass', 300, 1.2, 0, 2200); },
  camera() { burst(0.9, 0.05, 'bandpass', 200, 0.8, 0, 900); },

  // ---------- natijalar ----------
  correct() { notes([659, 784, 988, 1319], 'triangle', 0.17, 0.07, 0.22); },
  wrong() { tone(240, 0.18, 'square', 0.09, 170); tone(180, 0.3, 'square', 0.09, 110, 0.16); },
  coin() { tone(988, 0.08, 'square', 0.08); tone(1319, 0.3, 'square', 0.08, null, 0.07); },
  loss() { tone(400, 0.35, 'sawtooth', 0.06, 200); },
  fanfare() { [[523, 659, 784], [587, 740, 880], [659, 831, 988], [784, 988, 1175, 1568]].forEach((ch, i) => ch.forEach((f) => tone(f, i === 3 ? 0.9 : 0.22, 'triangle', 0.09, null, i * 0.18))); },
  confetti() { for (let i = 0; i < 14; i++) burst(0.06, 0.12, 'highpass', 1500 + Math.random() * 3000, 0.7, Math.random() * 1.6); },
  win() { notes([784, 988, 1175, 1568, 1976], 'square', 0.07, 0.08, 0.2); },

  // ---------- 1-missiya: yuk mashinasi ----------
  truck(dur = 2.5, arriving = true) {
    const c = ac(); if (!c || muted) return;
    const t = c.currentTime;
    const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(arriving ? 70 : 50, t); o.frequency.linearRampToValueAtTime(arriving ? 45 : 85, t + dur);
    lfo.frequency.value = 18; lg.gain.value = 8; lfo.connect(lg); lg.connect(o.frequency);
    f.type = 'lowpass'; f.frequency.value = 320;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.3); g.gain.setValueAtTime(0.16, t + dur - 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
    burst(dur, 0.04, 'lowpass', 400, 0.5);
    if (arriving) { tone(392, 0.22, 'square', 0.07, null, dur - 0.1); tone(494, 0.22, 'square', 0.07, null, dur - 0.1); tone(392, 0.3, 'square', 0.07, null, dur + 0.18); tone(494, 0.3, 'square', 0.07, null, dur + 0.18); }
  },
  crateLift() { burst(0.08, 0.15, 'lowpass', 600); tone(150, 0.12, 'sine', 0.12, 90); this.whoosh(); },
  binStore() { burst(0.12, 0.2, 'lowpass', 300); tone(110, 0.15, 'sine', 0.18, 60); tone(1047, 0.35, 'triangle', 0.1, null, 0.12); tone(1319, 0.45, 'triangle', 0.08, null, 0.2); },
  binTrash() { burst(0.25, 0.2, 'highpass', 2500, 0.5); tone(190, 0.25, 'square', 0.08, 140); tone(320, 0.18, 'square', 0.05, 250, 0.05); burst(0.15, 0.15, 'bandpass', 800, 2, 0.08); },
  binFix() { for (let i = 0; i < 5; i++) this.ratchet(i * 0.07); tone(1568, 0.4, 'triangle', 0.1, null, 0.4); },

  // ---------- kun simulyatsiyasi ----------
  doorbell() { tone(659, 0.6, 'triangle', 0.15); tone(523, 0.9, 'triangle', 0.15, null, 0.35); },
  sale() { tone(2093, 0.08, 'square', 0.05); tone(2637, 0.25, 'triangle', 0.07, null, 0.05); burst(0.04, 0.08, 'highpass', 3000, 1, 0.02); },
  sad() { tone(440, 0.18, 'sine', 0.1, 400); tone(370, 0.35, 'sine', 0.1, 300, 0.17); },
  step() { burst(0.04, 0.05, 'lowpass', 500, 1); },
  dayEnd() { notes([784, 659, 523], 'sine', 0.12, 0.12, 0.35); },
  party() { tone(300, 0.4, 'sawtooth', 0.06, 650); burst(0.3, 0.05, 'highpass', 4000, 0.7, 0.3); },

  /** Ob-havo foni: rc = yomg'ir kodi 0–4, t = harorat */
  weather(rc, t) {
    const c = ac(); if (!c) return;
    const snow = t < 3 && rc > 0;
    const level = rc === 0 ? 0 : snow ? 0.03 + rc * 0.01 : [0, 0.035, 0.06, 0.09, 0.13][rc];
    if (!amb) {
      const s = c.createBufferSource(); s.buffer = noise(); s.loop = true;
      const f = c.createBiquadFilter(), g = c.createGain(); g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(master); s.start();
      amb = { s, f, g };
    }
    amb.f.type = snow ? 'bandpass' : 'lowpass'; amb.f.frequency.setTargetAtTime(snow ? 500 : 1400 + rc * 500, c.currentTime, 0.3); amb.f.Q.value = snow ? 0.6 : 0.5;
    amb.g.gain.setTargetAtTime(level, c.currentTime, 0.6);
    clearInterval(birdTimer);
    if (rc === 0 && t > 10) birdTimer = setInterval(() => { if (Math.random() < 0.6) this.bird(); }, 2600);
    if (rc >= 3) setTimeout(() => this.thunder(), 1200);
  },
  ambientOff() { if (amb && ctx) amb.g.gain.setTargetAtTime(0, ctx.currentTime, 0.4); clearInterval(birdTimer); },
  bird() { const b = 2200 + Math.random() * 1500; tone(b, 0.09, 'sine', 0.04, b * 1.4); tone(b * 1.1, 0.12, 'sine', 0.035, b * 0.8, 0.12); },
  thunder() { burst(1.8, 0.18, 'lowpass', 180, 0.7); burst(0.4, 0.1, 'lowpass', 600, 0.5); },

  // ---------- robotlar ----------
  robotBeep(i = 0) { const f = 440 + i * 110; tone(f, 0.07, 'square', 0.06); tone(f * 1.5, 0.09, 'square', 0.06, null, 0.08); },
  robotSelect() { tone(523, 0.08, 'square', 0.07); tone(784, 0.08, 'square', 0.07, null, 0.08); tone(1047, 0.15, 'square', 0.07, null, 0.16); },
  robotsAppear() { for (let i = 0; i < 5; i++) tone(200 + i * 60, 0.12, 'sawtooth', 0.04, 400 + i * 80, i * 0.1); },

  // ---------- confusion matrix javoni ----------
  plop(ok) { tone(700, 0.12, 'sine', 0.15, 180, 0.55); burst(0.05, 0.08, 'lowpass', 900, 1, 0.55); if (ok) tone(1568, 0.2, 'triangle', 0.06, null, 0.65); },

  // ---------- sozlash mashinasi ----------
  /** Tutqich buralganda chiqadigan "chiq-chiq" ovoz (bitta pog'ona) */
  ratchet(delay = 0) { burst(0.018, 0.25, 'highpass', 2500, 0.7, delay); tone(1800 + Math.random() * 300, 0.02, 'square', 0.04, null, delay); burst(0.03, 0.08, 'bandpass', 600, 3, delay + 0.005); },
  dial(steps) { const n = Math.min(8, Math.abs(steps)); for (let i = 0; i < n; i++) this.ratchet(i * 0.035); },
  humStart() {
    const c = ac(); if (!c || muted || humNodes) return;
    const o = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = 98; o2.type = 'square'; o2.frequency.value = 147;
    f.type = 'lowpass'; f.frequency.value = 500; lfo.frequency.value = 6; lg.gain.value = 0.02; lfo.connect(lg); lg.connect(g.gain);
    g.gain.value = 0.035; o.connect(f); o2.connect(f); f.connect(g); g.connect(master); o.start(); o2.start(); lfo.start();
    humNodes = [o, o2, lfo, g];
  },
  humStop() { if (!humNodes) return; const [o, o2, lfo, g] = humNodes; const t = ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.05); [o, o2, lfo].forEach((n) => n.stop(t + 0.3)); humNodes = null; },
  blip(ok = true) { tone(ok ? 1320 : 880, 0.06, 'square', 0.06); tone(ok ? 1760 : 660, 0.08, 'square', 0.05, null, 0.06); },
  tick(kind) { tone(kind === 'grid' ? 1200 : 1600, 0.03, 'square', 0.04); },
  machineDone() { notes([880, 1175, 1760], 'square', 0.06, 0.08, 0.15); },
};
