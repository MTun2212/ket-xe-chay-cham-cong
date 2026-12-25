/* Procedural Web Audio API synthesizer — 100% offline, zero external files */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.rainNode = null;
    this.rainGain = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.playing = false;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.muted) {
      this.stopLoops();
    } else if (this.playing) {
      this.startLoops();
    }
  }

  startLoops() {
    this.playing = true;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    if (!this.engineOsc) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.value = 68;
      filter.type = "lowpass";
      filter.frequency.value = 210;
      gain.gain.value = 0.028;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = gain;
    }

    if (!this.rainNode) {
      const bufSize = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.5;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1350;
      bp.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.value = 0.0;
      src.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      this.rainNode = src;
      this.rainGain = gain;
    }

    if (!this.bgmTimer) {
      const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 392.0,
                      440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0, 440.0];
      const bass = [130.81, 130.81, 164.81, 164.81, 146.83, 146.83, 196.0, 196.0];
      this.bgmTimer = setInterval(() => {
        if (this.muted || !this.playing || !this.ctx || this.ctx.state !== "running") return;
        const now = this.ctx.currentTime;
        const idx = this.bgmStep % melody.length;
        const note = melody[idx];
        const bNote = bass[Math.floor(idx / 2) % bass.length];

        // Light pluck synth
        const o1 = this.ctx.createOscillator();
        const g1 = this.ctx.createGain();
        o1.type = "triangle";
        o1.frequency.setValueAtTime(note, now);
        g1.gain.setValueAtTime(0.022, now);
        g1.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
        o1.connect(g1);
        g1.connect(this.ctx.destination);
        o1.start(now);
        o1.stop(now + 0.17);

        if (idx % 2 === 0) {
          const o2 = this.ctx.createOscillator();
          const g2 = this.ctx.createGain();
          o2.type = "sine";
          o2.frequency.setValueAtTime(bNote, now);
          g2.gain.setValueAtTime(0.025, now);
          g2.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
          o2.connect(g2);
          g2.connect(this.ctx.destination);
          o2.start(now);
          o2.stop(now + 0.25);
        }
        this.bgmStep++;
      }, 190);
    }
  }

  updateAmbient(speedNorm, rainIntensity, nitroActive) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.engineOsc && this.engineGain) {
      const targetFreq = 62 + speedNorm * 72 + (nitroActive ? 38 : 0);
      this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
      this.engineGain.gain.setTargetAtTime(nitroActive ? 0.044 : 0.025, now, 0.08);
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(rainIntensity * 0.045, now, 0.2);
    }
  }

  stopLoops() {
    this.playing = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.engineOsc) {
      try { this.engineOsc.stop(); } catch {}
      this.engineOsc = null;
      this.engineGain = null;
    }
    if (this.rainNode) {
      try { this.rainNode.stop(); } catch {}
      this.rainNode = null;
      this.rainGain = null;
    }
  }

  playHorn() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.13].forEach((offset) => {
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sawtooth";
      o2.type = "square";
      o.frequency.setValueAtTime(490, now + offset);
      o2.frequency.setValueAtTime(615, now + offset);
      g.gain.setValueAtTime(0.065, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
      o.connect(g);
      o2.connect(g);
      g.connect(ctx.destination);
      o.start(now + offset);
      o2.start(now + offset);
      o.stop(now + offset + 0.11);
      o2.stop(now + offset + 0.11);
    });
  }

  playCoffee() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 783.99, 1046.5].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(freq, now + i * 0.055);
      g.gain.setValueAtTime(0.09, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.14);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now + i * 0.055);
      o.stop(now + i * 0.055 + 0.15);
    });
  }

  playBanhMi() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(freq, now + i * 0.05);
      g.gain.setValueAtTime(0.085, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.16);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now + i * 0.05);
      o.stop(now + i * 0.05 + 0.17);
    });
  }

  playNearMiss(combo) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    const base = 360 + Math.min(combo, 6) * 70;
    o.frequency.setValueAtTime(base, now);
    o.frequency.exponentialRampToValueAtTime(base * 1.65, now + 0.11);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.14);
  }

  playNitro() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(220, now);
    o.frequency.exponentialRampToValueAtTime(880, now + 0.28);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.35);
  }

  playSplash() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.22), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(320, now + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  playCrash() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(160, now);
    o.frequency.exponentialRampToValueAtTime(36, now + 0.28);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.31);
  }

  playCheckInWin() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Authentic fingerprint punch-clock "TÍT!" followed by victory triad
    [1318.5, 1567.98, 1046.5, 1318.5, 1567.98, 2093.0].forEach((freq, i) => {
      const t = now + (i < 2 ? i * 0.08 : 0.22 + (i - 2) * 0.09);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = i < 2 ? "sine" : "triangle";
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.24);
    });
  }

  playFail() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392.0, 349.23, 311.13, 261.63].forEach((freq, i) => {
      const t = now + i * 0.13;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.24);
    });
  }

  playCameraFlash() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crisp camera shutter click + phone notification "TING!"
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.06), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g0 = ctx.createGain();
    g0.gain.setValueAtTime(0.18, now);
    g0.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    src.connect(g0);
    g0.connect(ctx.destination);
    src.start(now);

    // "TING!" SMS alert chime
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(1480, now + 0.07);
    o.frequency.setValueAtTime(1975, now + 0.14);
    g.gain.setValueAtTime(0.09, now + 0.07);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now + 0.07);
    o.stop(now + 0.35);
  }

  playWhistle() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Realistic trilled traffic police pea-whistle "TUÝT! TUÝT!"
    [0, 0.24].forEach((offset, idx) => {
      const dur = idx === 0 ? 0.18 : 0.34;
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(2850, now + offset);
      lfo.type = "sine";
      lfo.frequency.value = 38;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(o.frequency);
      g.gain.setValueAtTime(0.095, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now + offset);
      lfo.start(now + offset);
      o.stop(now + offset + dur + 0.02);
      lfo.stop(now + offset + dur + 0.02);
    });
  }

  playTattooDrama() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Tire screech + dramatic low brass "DUN-DUN!"
    const sc = ctx.createOscillator();
    const scg = ctx.createGain();
    sc.type = "sawtooth";
    sc.frequency.setValueAtTime(1150, now);
    sc.frequency.exponentialRampToValueAtTime(420, now + 0.22);
    scg.gain.setValueAtTime(0.07, now);
    scg.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    sc.connect(scg);
    scg.connect(ctx.destination);
    sc.start(now);
    sc.stop(now + 0.24);

    [0.14, 0.32].forEach((off, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(i === 0 ? 110 : 82.41, now + off);
      g.gain.setValueAtTime(0.11, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.26);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now + off);
      o.stop(now + off + 0.27);
    });
  }

  playPenaltyBuzzer() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square";
    o.frequency.setValueAtTime(220, now);
    o.frequency.linearRampToValueAtTime(140, now + 0.18);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.21);
  }

  playDogBark() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.14].forEach((off) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(420, now + off);
      o.frequency.exponentialRampToValueAtTime(180, now + off + 0.09);
      g.gain.setValueAtTime(0.085, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.1);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now + off);
      o.stop(now + off + 0.11);
    });
  }
}

window.soundEngine = new SoundEngine();
