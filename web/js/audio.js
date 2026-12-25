/* Procedural Web Audio API Engine:
   - Cheerful 4-instrument Vietnamese-pentatonic-flavored upbeat morning BGM (~136 BPM)
   - Authentic Hanoi rush-hour ambient soundscape (multi-type stereo horns, scooter chorus,
     bus air horns, impatient red-light honking, passing traffic Doppler whoosh, rain)
   - 100% offline, zero external audio assets! */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicEnabled = true;
    this.trafficEnabled = true;

    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineGain = null;
    this.streetBedNode = null;
    this.streetBedGain = null;
    this.rainNode = null;
    this.rainGain = null;
    this.noiseBuffer = null;

    this.bgmTimer = null;
    this.bgmStep = 0;
    this.nextNoteTime = 0;
    this.currentTempo = 136;
    this.nitroShimmer = false;
    this.playing = false;
    this.lastHornAt = 0;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master bus with light limiter feel
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.82 : 0;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.92;
      this.sfxGain.connect(this.masterGain);

      // Shared 2-second white/pink noise buffer for drums, rain, street murmur & Doppler whoosh
      const len = this.ctx.sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.18) * 1.6));
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  createPanner(pan) {
    if (this.ctx && typeof this.ctx.createStereoPanner === "function") {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan || 0));
      p.connect(this.sfxGain);
      return p;
    }
    return this.sfxGain;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.muted) {
      this.stopLoops();
    } else if (this.playing) {
      this.startLoops();
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = !!enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.82 : 0, this.ctx.currentTime, 0.05);
    }
  }

  setTrafficEnabled(enabled) {
    this.trafficEnabled = !!enabled;
    if (this.streetBedGain && this.ctx) {
      this.streetBedGain.gain.setTargetAtTime(this.trafficEnabled ? 0.032 : 0, this.ctx.currentTime, 0.08);
    }
  }

  startLoops() {
    this.playing = true;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    // 1. Player motorbike 4-stroke engine (warm layered oscillator)
    if (!this.engineOsc) {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.value = 66;
      sub.type = "triangle";
      sub.frequency.value = 33;
      filter.type = "lowpass";
      filter.frequency.value = 230;
      gain.gain.value = 0.024;
      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start();
      sub.start();
      this.engineOsc = osc;
      this.engineSubOsc = sub;
      this.engineGain = gain;
    }

    // 2. Hanoi urban rush-hour traffic bed (warm low-mid street rumble)
    if (!this.streetBedNode && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 340;
      bp.Q.value = 0.65;
      const gain = ctx.createGain();
      gain.gain.value = this.trafficEnabled ? 0.032 : 0;
      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.sfxGain);
      src.start();
      this.streetBedNode = src;
      this.streetBedGain = gain;
    }

    // 3. Rain ambience layer
    if (!this.rainNode && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.value = 1600;
      hp.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.sfxGain);
      src.start();
      this.rainNode = src;
      this.rainGain = gain;
    }

    // 4. Cheerful 4-track upbeat morning arcade music scheduler (16th-note lookahead)
    if (!this.bgmTimer) {
      this.bgmStep = 0;
      this.nextNoteTime = ctx.currentTime + 0.05;
      this.bgmTimer = setInterval(() => this._scheduleMusic(), 45);
    }
  }

  _scheduleMusic() {
    if (this.muted || !this.playing || !this.ctx || this.ctx.state !== "running") return;
    const lookAhead = 0.14;
    while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
      if (this.musicEnabled) {
        this._playMusicStep(this.bgmStep, this.nextNoteTime);
      }
      const stepSec = 60 / this.currentTempo / 2; // 8th-note grid (~220ms at 136 BPM)
      this.nextNoteTime += stepSec;
      this.bgmStep = (this.bgmStep + 1) % 64;
    }
  }

  _playMusicStep(step, time) {
    const ctx = this.ctx;
    // Cheerful Vietnamese-pentatonic major melody (C5-D5-E5-G5-A5-C6) — 64 eighth-note steps (A-B-A-C)!
    // 0 = rest
    const melody = [
      // Bar 1-2 (C major sunny bounce)
      523.25, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
      587.33, 659.25, 783.99, 0, 659.25, 0, 523.25, 0,
      // Bar 3-4 (Am -> F -> G joyful climb)
      880.0, 0, 783.99, 659.25, 587.33, 0, 523.25, 587.33,
      659.25, 783.99, 1046.5, 0, 880.0, 783.99, 0, 0,
      // Bar 5-6 (Playful syncopated hook)
      1046.5, 0, 880.0, 783.99, 659.25, 783.99, 880.0, 0,
      783.99, 659.25, 587.33, 523.25, 587.33, 0, 659.25, 0,
      // Bar 7-8 (Resolution fanfare into loop)
      523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99,
      659.25, 0, 587.33, 659.25, 523.25, 0, 0, 0
    ];

    // Bouncy chord roots per 8-step bar (C, G, Am, F, C, Dm, F, G)
    const bar = Math.floor(step / 8);
    const barStep = step % 8;
    const bassRoots = [130.81, 196.0, 110.0, 174.61, 130.81, 146.83, 174.61, 196.0];
    const chordTriads = [
      [261.63, 329.63, 392.0],  // C
      [293.66, 392.0, 493.88],  // G
      [220.0, 261.63, 329.63],  // Am
      [261.63, 349.23, 440.0],  // F
      [261.63, 329.63, 392.0],  // C
      [293.66, 349.23, 440.0],  // Dm
      [261.63, 349.23, 440.0],  // F
      [293.66, 392.0, 493.88]   // G
    ];

    // 1. Lead melody (cheerful marimba / bright square-triangle blend)
    const note = melody[step];
    if (note > 0) {
      const freq = this.nitroShimmer ? note * 2 : note;
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      o2.type = "sine";
      o.frequency.setValueAtTime(freq, time);
      o2.frequency.setValueAtTime(freq * 2, time);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.055, time + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.19);
      const g2 = ctx.createGain();
      g2.gain.value = 0.18;
      o.connect(g);
      o2.connect(g2);
      g2.connect(g);
      g.connect(this.musicGain);
      o.start(time);
      o2.start(time);
      o.stop(time + 0.2);
      o2.stop(time + 0.2);
    }

    // 2. Bouncy octave bassline (beats 0, 2, 4, 6 + syncopated 7)
    if (barStep === 0 || barStep === 2 || barStep === 4 || barStep === 6 || barStep === 7) {
      const root = bassRoots[bar];
      const bFreq = (barStep === 2 || barStep === 6) ? root * 1.5 : (barStep === 7 ? root * 2 : root);
      const bo = ctx.createOscillator();
      const bg = ctx.createGain();
      bo.type = "triangle";
      bo.frequency.setValueAtTime(bFreq, time);
      bg.gain.setValueAtTime(0.068, time);
      bg.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
      bo.connect(bg);
      bg.connect(this.musicGain);
      bo.start(time);
      bo.stop(time + 0.17);
    }

    // 3. Sunny off-beat ukulele/keys chord stabs (steps 1, 3, 5, 7)
    if (barStep % 2 === 1) {
      const triad = chordTriads[bar];
      triad.forEach((f) => {
        const co = ctx.createOscillator();
        const cg = ctx.createGain();
        co.type = "sine";
        co.frequency.setValueAtTime(f, time);
        cg.gain.setValueAtTime(0.016, time);
        cg.gain.exponentialRampToValueAtTime(0.0008, time + 0.11);
        co.connect(cg);
        cg.connect(this.musicGain);
        co.start(time);
        co.stop(time + 0.12);
      });
    }

    // 4. Crisp upbeat drums (Kick on 0, 4; Snare/Clap on 2, 6; light Hi-Hat on every 8th!)
    if (barStep === 0 || barStep === 4) {
      const ko = ctx.createOscillator();
      const kg = ctx.createGain();
      ko.type = "sine";
      ko.frequency.setValueAtTime(135, time);
      ko.frequency.exponentialRampToValueAtTime(42, time + 0.09);
      kg.gain.setValueAtTime(0.09, time);
      kg.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
      ko.connect(kg);
      kg.connect(this.musicGain);
      ko.start(time);
      ko.stop(time + 0.12);
    }

    if ((barStep === 2 || barStep === 6) && this.noiseBuffer) {
      const ns = ctx.createBufferSource();
      ns.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1800;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.042, time);
      sg.gain.exponentialRampToValueAtTime(0.001, time + 0.085);
      ns.connect(hp);
      hp.connect(sg);
      sg.connect(this.musicGain);
      ns.start(time);
      ns.stop(time + 0.095);
    }

    if (this.noiseBuffer) {
      const hh = ctx.createBufferSource();
      hh.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 6500;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(barStep % 2 === 1 ? 0.022 : 0.011, time);
      hg.gain.exponentialRampToValueAtTime(0.0005, time + 0.035);
      hh.connect(hp);
      hp.connect(hg);
      hg.connect(this.musicGain);
      hh.start(time);
      hh.stop(time + 0.04);
    }
  }

  updateAmbient(speedNorm, rainIntensity, nitroActive, difficulty = 1.0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.nitroShimmer = !!nitroActive;
    // Joyful tempo accelerates subtly as exponential difficulty climbs!
    this.currentTempo = Math.min(158, 134 + (difficulty - 1) * 8 + (nitroActive ? 10 : 0));

    if (this.engineOsc && this.engineGain) {
      const targetFreq = 58 + speedNorm * 78 + (nitroActive ? 40 : 0);
      this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
      if (this.engineSubOsc) this.engineSubOsc.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.08);
      this.engineGain.gain.setTargetAtTime(nitroActive ? 0.038 : (0.018 + speedNorm * 0.012), now, 0.08);
    }
    if (this.streetBedGain) {
      const bedVol = this.trafficEnabled ? Math.min(0.062, 0.024 + (difficulty - 1) * 0.01) : 0;
      this.streetBedGain.gain.setTargetAtTime(bedVol, now, 0.2);
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(rainIntensity * 0.042, now, 0.2);
    }
  }

  stopLoops() {
    this.playing = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    [this.engineOsc, this.engineSubOsc, this.streetBedNode, this.rainNode].forEach((n) => {
      if (n) { try { n.stop(); } catch {} }
    });
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineGain = null;
    this.streetBedNode = null;
    this.streetBedGain = null;
    this.rainNode = null;
    this.rainGain = null;
  }

  /* ===== AUTHENTIC HANOI STREET HORNS & TRAFFIC SOUNDSCAPE ===== */

  // Player's own motorbike horn ("BÍP BÍP!")
  playHorn() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.125].forEach((offset) => {
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = "sawtooth";
      o2.type = "square";
      o.frequency.setValueAtTime(510, now + offset);
      o2.frequency.setValueAtTime(645, now + offset);
      bp.type = "bandpass";
      bp.frequency.value = 1200;
      bp.Q.value = 1.2;
      g.gain.setValueAtTime(0.075, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.095);
      o.connect(bp);
      o2.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      o.start(now + offset);
      o2.start(now + offset);
      o.stop(now + offset + 0.105);
      o2.stop(now + offset + 0.105);
    });
  }

  // Ambient Hanoi motorbike double/triple staccato beep (stereo panned!)
  playHanoiScooterHorn(pan = 0, distanceFade = 0.65) {
    if (!this.trafficEnabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastHornAt < 0.25) return;
    this.lastHornAt = now;

    const out = this.createPanner(pan);
    const base = 470 + Math.random() * 115;
    const pattern = Math.random() < 0.55 ? [0, 0.11] : [0, 0.10, 0.21];
    pattern.forEach((off) => {
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = "sawtooth";
      o2.type = "square";
      o.frequency.setValueAtTime(base, now + off);
      o2.frequency.setValueAtTime(base * 1.26, now + off);
      bp.type = "bandpass";
      bp.frequency.value = 1350;
      bp.Q.value = 1.4;
      const vol = 0.042 * distanceFade;
      g.gain.setValueAtTime(vol, now + off);
      g.gain.exponentialRampToValueAtTime(0.0008, now + off + 0.08);
      o.connect(bp);
      o2.connect(bp);
      bp.connect(g);
      g.connect(out);
      o.start(now + off);
      o2.start(now + off);
      o.stop(now + off + 0.088);
      o2.stop(now + off + 0.088);
    });
  }

  // Deep Hanoi City Bus #19 air horn ("BÒÒÒP!")
  playBusAirHorn(pan = 0, distanceFade = 0.72) {
    if (!this.trafficEnabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createPanner(pan);
    const freqs = [185, 233, 370];
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 820;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055 * distanceFade, now + 0.03);
    g.gain.setValueAtTime(0.05 * distanceFade, now + 0.28);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    lp.connect(g);
    g.connect(out);
    freqs.forEach((f) => {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f, now);
      o.connect(lp);
      o.start(now);
      o.stop(now + 0.44);
    });
  }

  // Sedan / Taxi horn ("TÍÍÍT!")
  playCarHorn(pan = 0, distanceFade = 0.6) {
    if (!this.trafficEnabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createPanner(pan);
    [415, 523.25].forEach((f) => {
      const o = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f, now);
      lp.type = "lowpass";
      lp.frequency.value = 1400;
      g.gain.setValueAtTime(0.034 * distanceFade, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
      o.connect(lp);
      lp.connect(g);
      g.connect(out);
      o.start(now);
      o.stop(now + 0.26);
    });
  }

  // Iconic Hanoi impatient red-light chorus when 1s left on Red!
  playRedLightChorus() {
    if (!this.trafficEnabled) return;
    this.playHanoiScooterHorn(-0.55, 0.55);
    setTimeout(() => this.playCarHorn(0.48, 0.52), 180);
    setTimeout(() => this.playHanoiScooterHorn(0.2, 0.48), 340);
  }

  // Passing vehicle Doppler whoosh!
  playPassingWhoosh(pan = 0, isHeavy = false) {
    if (!this.trafficEnabled || !this.noiseBuffer) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createPanner(pan);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(isHeavy ? 460 : 760, now);
    bp.frequency.exponentialRampToValueAtTime(isHeavy ? 140 : 260, now + 0.24);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isHeavy ? 0.08 : 0.048, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now);
    src.stop(now + 0.26);
  }

  // Light scooter brake squeak when hard-braking at traffic light
  playBrakeSqueak() {
    if (!this.trafficEnabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(2100, now);
    o.frequency.exponentialRampToValueAtTime(1450, now + 0.14);
    g.gain.setValueAtTime(0.018, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.15);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.16);
  }

  /* ===== GAMEPLAY FEEDBACK SFX ===== */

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
      g.connect(this.sfxGain);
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
      g.connect(this.sfxGain);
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
    g.connect(this.sfxGain);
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
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.35);
  }

  playSplash() {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(320, now + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.23);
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
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.31);
  }

  playCheckInWin() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [1318.5, 1567.98, 1046.5, 1318.5, 1567.98, 2093.0].forEach((freq, i) => {
      const t = now + (i < 2 ? i * 0.08 : 0.22 + (i - 2) * 0.09);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = i < 2 ? "sine" : "triangle";
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g);
      g.connect(this.sfxGain);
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
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.24);
    });
  }

  playCameraFlash() {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const g0 = ctx.createGain();
    g0.gain.setValueAtTime(0.18, now);
    g0.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    src.connect(g0);
    g0.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.07);

    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(1480, now + 0.07);
    o.frequency.setValueAtTime(1975, now + 0.14);
    g.gain.setValueAtTime(0.09, now + 0.07);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now + 0.07);
    o.stop(now + 0.35);
  }

  playWhistle() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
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
      g.connect(this.sfxGain);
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
    const sc = ctx.createOscillator();
    const scg = ctx.createGain();
    sc.type = "sawtooth";
    sc.frequency.setValueAtTime(1150, now);
    sc.frequency.exponentialRampToValueAtTime(420, now + 0.22);
    scg.gain.setValueAtTime(0.07, now);
    scg.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    sc.connect(scg);
    scg.connect(this.sfxGain);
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
      g.connect(this.sfxGain);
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
    g.connect(this.sfxGain);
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
      g.connect(this.sfxGain);
      o.start(now + off);
      o.stop(now + off + 0.11);
    });
  }
}

window.soundEngine = new SoundEngine();
