// audio.js — all sound is synthesized with WebAudio. No audio files, no network.

'use strict';

const AudioSys = {
  ctx: null,
  muted: false,
  thrustOsc: null,
  thrustGain: null,

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    } catch (e) { this.ctx = null; }
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopThrust();
    return this.muted;
  },

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  },

  click() { this.tone(660, 0.06, 'square', 0.05); },
  scanTick() { this.tone(880, 0.05, 'sine', 0.06); },
  scanDone() {
    this.tone(523, 0.14, 'sine', 0.12);
    setTimeout(() => this.tone(659, 0.14, 'sine', 0.12), 110);
    setTimeout(() => this.tone(784, 0.22, 'sine', 0.12), 220);
  },
  discovery() {
    const notes = [392, 494, 587, 784];
    notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.14), i * 130));
  },
  mine() { this.tone(180, 0.12, 'sawtooth', 0.08, 90); },
  alarm() { this.tone(220, 0.25, 'square', 0.09, 160); },
  dock() {
    this.tone(330, 0.12, 'sine', 0.1);
    setTimeout(() => this.tone(440, 0.18, 'sine', 0.1), 120);
  },
  win() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.4, 'triangle', 0.13), i * 160));
  },
  lose() {
    this.tone(330, 0.5, 'sawtooth', 0.1, 110);
    setTimeout(() => this.tone(220, 0.8, 'sawtooth', 0.1, 70), 300);
  },

  startThrust() {
    if (!this.ctx || this.muted || this.thrustOsc) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    gain.gain.value = 0.035;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    osc.connect(filter).connect(gain).connect(this.ctx.destination);
    osc.start();
    this.thrustOsc = osc;
    this.thrustGain = gain;
  },

  stopThrust() {
    if (!this.thrustOsc) return;
    try { this.thrustOsc.stop(); } catch (e) {}
    this.thrustOsc = null;
    this.thrustGain = null;
  },
};
