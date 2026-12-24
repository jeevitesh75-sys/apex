// Generative Web Audio — zero audio files.
export class Sfx {
  constructor() { this.ctx = null; this.muted = true; this.energy = 0; }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9; this.master.connect(c.destination);
    // looped noise buffer
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.99 * b0 + w * 0.05; b1 = 0.96 * b1 + w * 0.3; b2 = 0.57 * b2 + w * 1.05; d[i] = (b0 + b1 + b2 + w * 0.2) * 0.22; }
    this.noise = buf;
    // continuous liquid swoosh bed
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    this.bp = c.createBiquadFilter(); this.bp.type = 'bandpass'; this.bp.Q.value = 0.9; this.bp.frequency.value = 500;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 3200;
    this.sw = c.createGain(); this.sw.gain.value = 0;
    src.connect(this.bp); this.bp.connect(this.lp); this.lp.connect(this.sw); this.sw.connect(this.master); src.start();
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.04);
  }

  // called each frame with 0..1 fluid energy (pointer speed + active liquid)
  update(e) {
    this.energy = e;
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.sw.gain.setTargetAtTime(Math.pow(e, 1.4) * 0.17, t, 0.06);
    this.bp.frequency.setTargetAtTime(380 + e * 1900, t, 0.08);
  }

  burst(freqs, dur, gain, type = 'bandpass', q = 1) {
    const c = this.ctx; if (!c || this.muted) return;
    const s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    const g = c.createGain(); const t = c.currentTime;
    f.frequency.setValueAtTime(freqs[0], t);
    for (let i = 1; i < freqs.length; i++) f.frequency.exponentialRampToValueAtTime(freqs[i], t + (dur * i) / (freqs.length - 1));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  tone(freq, dur, gain, type = 'sine', slideTo) {
    const c = this.ctx; if (!c || this.muted) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  pulse() { this.burst([260, 2400, 520], 1.0, 0.32, 'bandpass', 0.7); this.tone(78, 0.5, 0.5, 'sine', 38); }
  click() { this.burst([3800, 3200], 0.05, 0.35, 'highpass', 0.7); this.tone(1500, 0.03, 0.07, 'square'); }
  latch() { this.click(); setTimeout(() => { this.tone(880, 0.2, 0.09, 'sine'); this.tone(1320, 0.28, 0.06, 'sine'); }, 40); }
}
