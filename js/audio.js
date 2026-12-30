// ============================================================================
// CAP NOIR — Procedural Maritime Audio (Engine, Thrusters, Surf, Rain, Horn)
// ============================================================================
window.CAP_AUDIO = (() => {
  'use strict';

  class MaritimeAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.ready = false;
    }

    init() {
      if (this.ready) {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const ctx = this.ctx;

      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.40;
      this.master.connect(ctx.destination);

      const bufLen = ctx.sampleRate * 3;
      const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;

      // 1) Ocean surf
      const surf = ctx.createBufferSource(); surf.buffer = noiseBuf; surf.loop = true;
      this.surfFilter = ctx.createBiquadFilter(); this.surfFilter.type = 'lowpass'; this.surfFilter.frequency.value = 320;
      this.surfGain = ctx.createGain(); this.surfGain.gain.value = 0.0;
      surf.connect(this.surfFilter); this.surfFilter.connect(this.surfGain); this.surfGain.connect(this.master);
      surf.start();

      // 2) Rain patter
      const rain = ctx.createBufferSource(); rain.buffer = noiseBuf; rain.loop = true;
      this.rainFilter = ctx.createBiquadFilter(); this.rainFilter.type = 'bandpass'; this.rainFilter.frequency.value = 2600; this.rainFilter.Q.value = 0.65;
      this.rainGain = ctx.createGain(); this.rainGain.gain.value = 0.0;
      rain.connect(this.rainFilter); this.rainFilter.connect(this.rainGain); this.rainGain.connect(this.master);
      rain.start();

      // 3) Bow/Stern Thruster underwater jet cavitation hiss!
      const thrust = ctx.createBufferSource(); thrust.buffer = noiseBuf; thrust.loop = true;
      this.thrustFilter = ctx.createBiquadFilter(); this.thrustFilter.type = 'bandpass'; this.thrustFilter.frequency.value = 480; this.thrustFilter.Q.value = 1.1;
      this.thrustGain = ctx.createGain(); this.thrustGain.gain.value = 0.0;
      thrust.connect(this.thrustFilter); this.thrustFilter.connect(this.thrustGain); this.thrustGain.connect(this.master);
      thrust.start();

      // 4) Main Marine Diesel Engines
      this.engOsc1 = ctx.createOscillator(); this.engOsc1.type = 'sawtooth'; this.engOsc1.frequency.value = 32;
      this.engOsc2 = ctx.createOscillator(); this.engOsc2.type = 'triangle'; this.engOsc2.frequency.value = 16;
      this.engFilter = ctx.createBiquadFilter(); this.engFilter.type = 'lowpass'; this.engFilter.frequency.value = 110;
      this.engGain = ctx.createGain(); this.engGain.gain.value = 0.0;
      this.engOsc1.connect(this.engFilter); this.engOsc2.connect(this.engFilter);
      this.engFilter.connect(this.engGain); this.engGain.connect(this.master);
      this.engOsc1.start(); this.engOsc2.start();

      this.ready = true;
    }

    setMuted(m) {
      this.muted = m;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(m ? 0 : 0.40, this.ctx.currentTime, 0.06);
      }
    }

    setSilence() {
      if (!this.ready) return;
      const t = this.ctx.currentTime;
      this.engGain.gain.setTargetAtTime(0.0, t, 0.15);
      this.surfGain.gain.setTargetAtTime(0.0, t, 0.15);
      this.rainGain.gain.setTargetAtTime(0.0, t, 0.15);
      this.thrustGain.gain.setTargetAtTime(0.0, t, 0.12);
    }

    update3D(throttleLoad, thrusterLoad, shipEngineFreq, waveIntensity, stage, calmFactor, hasRain = false) {
      if (!this.ready || this.muted) return;
      const t = this.ctx.currentTime;
      const load = Math.min(1, Math.abs(throttleLoad));
      const baseF = shipEngineFreq || 34;
      this.engOsc1.frequency.setTargetAtTime(baseF * 0.72 + load * baseF * 0.95, t, 0.12);
      this.engOsc2.frequency.setTargetAtTime(baseF * 0.36 + load * baseF * 0.48, t, 0.12);
      this.engFilter.frequency.setTargetAtTime(75 + load * 155, t, 0.12);
      this.engGain.gain.setTargetAtTime(0.055 + load * 0.11, t, 0.12);

      this.thrustGain.gain.setTargetAtTime(Math.min(1, thrusterLoad) * 0.18, t, 0.08);
      this.surfFilter.frequency.setTargetAtTime((175 + waveIntensity * 240) * calmFactor + load * 95, t, 0.2);
      this.surfGain.gain.setTargetAtTime(0.07 + 0.15 * calmFactor, t, 0.25);
      this.rainGain.gain.setTargetAtTime(hasRain ? 0.068 : 0.0, t, 0.25);
    }

    playHorn(baseFreq = 92, duration = 1.55, delaySec = 0) {
      this.init();
      if (!this.ready || this.muted) return;
      const ctx = this.ctx, t = ctx.currentTime + Math.max(0, delaySec);
      const dur = Math.max(0.24, duration);
      [baseFreq, baseFreq * 1.498, baseFreq * 2.01].forEach((f, idx) => {
        const osc = ctx.createOscillator(), filt = ctx.createBiquadFilter(), g = ctx.createGain();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.96, t + dur);
        filt.type = 'lowpass'; filt.frequency.value = Math.max(260, baseFreq * 4.2);
        const atk = Math.min(0.10, dur * 0.25);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.22 : 0.09, t + atk);
        g.gain.setValueAtTime(idx === 0 ? 0.20 : 0.08, t + Math.max(atk, dur - 0.12));
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(filt); filt.connect(g); g.connect(this.master);
        osc.start(t); osc.stop(t + dur + 0.05);
      });
    }

    // RIPAM Rule 34 acoustic maneuvering & warning signals (1=Stbd, 2=Port, 3=Astern, 5=Danger!)
    playRipamSignal(blasts = 1, baseFreq = 118) {
      if (!this.ready || this.muted) return;
      const n = Math.max(1, Math.min(5, Math.round(blasts)));
      const dur = n >= 5 ? 0.26 : 0.42;
      const gap = n >= 5 ? 0.38 : 0.62;
      for (let i = 0; i < n; i++) {
        this.playHorn(baseFreq, dur, i * gap);
      }
    }

    playBell() {
      this.init();
      if (!this.ready || this.muted) return;
      const ctx = this.ctx, t = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((f, i) => {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'triangle'; osc.frequency.setValueAtTime(f, t + i * 0.11);
        g.gain.setValueAtTime(0.001, t + i * 0.11);
        g.gain.linearRampToValueAtTime(0.16, t + i * 0.11 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.55);
        osc.connect(g); g.connect(this.master);
        osc.start(t + i * 0.11); osc.stop(t + i * 0.11 + 0.6);
      });
    }

    playImpact(heavy = false) {
      if (!this.ready || this.muted) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(heavy ? 115 : 155, t);
      osc.frequency.exponentialRampToValueAtTime(30, t + (heavy ? 0.42 : 0.22));
      g.gain.setValueAtTime(heavy ? 0.36 : 0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.45 : 0.25));
      osc.connect(g); g.connect(this.master);
      osc.start(t); osc.stop(t + 0.48);
    }
  }

  return new MaritimeAudio();
})();
