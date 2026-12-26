/**
 * Tiny zero-dependency Web Audio synthesizer for adorable cat cursor sound effects.
 */
class CatAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterVolume = 0.72;
    this.lastPurr = 0;
  }

  ensure() {
    if (this.muted || this.masterVolume <= 0.01) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolume(v) {
    this.masterVolume = Math.max(0, Math.min(1, v));
  }

  setMuted(m) {
    this.muted = !!m;
  }

  playMeow() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sine';

    // Cute soft kitten meow contour: up then gently down
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(840, t + 0.11);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.24);
    osc.frequency.exponentialRampToValueAtTime(490, t + 0.44);

    osc2.frequency.setValueAtTime(1040, t);
    osc2.frequency.exponentialRampToValueAtTime(1680, t + 0.11);
    osc2.frequency.exponentialRampToValueAtTime(980, t + 0.44);

    filter.type = 'bandpass';
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(1850, t + 0.12);
    filter.frequency.exponentialRampToValueAtTime(880, t + 0.42);

    const vol = 0.14 * this.masterVolume;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.055);
    gain.gain.setValueAtTime(vol * 0.9, t + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.48);
    osc2.stop(t + 0.48);
  }

  playPurr() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = performance.now();
    if (now - this.lastPurr < 420) return;
    this.lastPurr = now;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(28, t);

    lfo.frequency.setValueAtTime(26, t);
    lfoGain.gain.setValueAtTime(0.04 * this.masterVolume, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, t);

    const vol = 0.07 * this.masterVolume;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.12);
    gain.gain.linearRampToValueAtTime(vol * 0.65, t + 0.52);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.75);
    lfo.stop(t + 0.75);
  }

  playPawTap(pitch = 1) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(78 * pitch, t + 0.075);
    gain.gain.setValueAtTime(0.11 * this.masterVolume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playBoing() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.06);
    osc.frequency.exponentialRampToValueAtTime(280, t + 0.18);
    gain.gain.setValueAtTime(0.08 * this.masterVolume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.21);
  }
}

export const catAudio = new CatAudio();
