/**
 * Procedural Web Audio tactile desk foley synthesizer (zero external audio files).
 * Generates subtle, organic desk sounds: paper rustle, laptop hinge, glass tap,
 * acrylic badge flip, and ceramic/glass cup clink.
 */
class DeskFoley {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const len = this.ctx.sampleRate * 0.6;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      // Soft pink-ish filtered noise
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 0.35;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  /** Crisp organic paper flip / sheet rustle */
  playPaper(bright = false) {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(bright ? 2600 : 1650, now);
    filter.frequency.exponentialRampToValueAtTime(bright ? 4200 : 2800, now + 0.14);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.22);
  }

  /** Smooth aluminum laptop hinge + soft harmonic chime */
  playLaptop(opening: boolean) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Subtle mechanical damped thud
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(opening ? 130 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 240 : 85, now + 0.16);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.07, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);

    if (opening) {
      // Soft two-note studio wake chime
      [523.25, 659.25].forEach((freq, i) => {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now + 0.07 + i * 0.06);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.0001, now + 0.07 + i * 0.06);
        cg.gain.linearRampToValueAtTime(0.032, now + 0.09 + i * 0.06);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.42 + i * 0.06);
        o.connect(cg).connect(ctx.destination);
        o.start(now + 0.07 + i * 0.06);
        o.stop(now + 0.45 + i * 0.06);
      });
    }
  }

  /** Crisp glass / haptic tap (phone pickup or link click) */
  playTap(pitch = 880) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + 0.055);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /** Polycarbonate badge clack & flip */
  playCardFlip() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.06);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Crisp cold aluminum Monster Energy can tap + subtle carbonated fizz */
  playCupClink() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Bright hollow aluminum can ring
    [1380, 2440, 3980, 5620].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.042 / (idx + 1), now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19 - idx * 0.032);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    });

    // Subtle crisp fizz burst
    if (this.noiseBuffer) {
      const fizz = ctx.createBufferSource();
      fizz.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5200;
      const fg = ctx.createGain();
      fg.gain.setValueAtTime(0.0001, now + 0.01);
      fg.gain.linearRampToValueAtTime(0.045, now + 0.035);
      fg.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      fizz.connect(hp).connect(fg).connect(ctx.destination);
      fizz.start(now + 0.01);
      fizz.stop(now + 0.26);
    }
  }

  /** Authentic aluminum can tab CRACK-POP + lush 1.4s carbonated PSSHSHHHHHH fizz! */
  playCanCrackOpen() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Sharp metallic pull-tab snap ("TCHK-POP!")
    [3100, 5200, 7400].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.48, now + 0.04);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09 / (i + 1), now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    });

    // 2. Pressurized carbonated spray ("PSSSSSHHHHHH...") using fresh long white-noise buffer
    const dur = 1.45;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (Math.random() > 0.985 ? 1.4 : 0.72);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3600, now + 0.02);
    hp.frequency.exponentialRampToValueAtTime(6800, now + dur);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(6200, now + 0.02);
    bp.Q.value = 0.9;

    const fg = ctx.createGain();
    fg.gain.setValueAtTime(0.0001, now + 0.015);
    fg.gain.linearRampToValueAtTime(0.16, now + 0.05);
    fg.gain.exponentialRampToValueAtTime(0.045, now + 0.45);
    fg.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(hp).connect(bp).connect(fg).connect(ctx.destination);
    src.start(now + 0.015);
    src.stop(now + dur + 0.02);
  }

  /** Hollow aluminum can topple CLANK-clank on the desk + slow carbonated spill trickle */
  playCanFallAndSpill() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Two metallic bouncing aluminum impacts (main thud + smaller rebound)
    [
      { t: 0.0, amp: 0.11, fBase: 640 },
      { t: 0.22, amp: 0.055, fBase: 760 },
      { t: 0.38, amp: 0.028, fBase: 860 },
    ].forEach(({ t, amp, fBase }) => {
      [fBase, fBase * 2.15, fBase * 3.4].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.86, now + t + 0.14);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + t);
        g.gain.linearRampToValueAtTime(amp / (idx + 1), now + t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.16);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + t);
        osc.stop(now + t + 0.18);
      });
    });

    // 2. Slow bubbling carbonated trickle ("glug-shhh-fizz...") as the drink spreads on the felt
    const dur = 3.2;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      const bubble = Math.sin(i * 0.0045) * 0.35 + 0.65;
      data[i] = (Math.random() * 2 - 1) * env * bubble * 0.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now + 0.35);
    bp.frequency.linearRampToValueAtTime(4600, now + 0.35 + dur);
    bp.Q.value = 1.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now + 0.35);
    g.gain.linearRampToValueAtTime(0.085, now + 0.85);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35 + dur);

    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now + 0.35);
    src.stop(now + 0.35 + dur + 0.05);
  }

  /** Playful springy pop when ARNADO3D figurine stands up */
  playFigurinePop() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Soft muffled sneaker footstep tap on the wool felt desk mat */
  playFootstep(alt = false) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(alt ? 175 : 155, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.045);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /** Springy aerial launch + swoosh for ARNADO3D 360° backflip */
  playBackflipWhoosh() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.62);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.68);
  }

  /** Upbeat 128 BPM retro synth groove for Hype Dance emote */
  playDanceGroove() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const beat = 0.234; // eighth-note pulse at ~128 BPM
    const notes = [261.6, 329.6, 392.0, 523.3, 392.0, 329.6, 440.0, 523.3, 587.3, 523.3, 392.0, 523.3];

    notes.forEach((freq, idx) => {
      const t = now + idx * beat;
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.042, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + beat * 0.85);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + beat * 0.9);
    });
  }

  /** Shimmering rising arpeggio + dizzy wobble boing for Tornado Spin */
  playSpinChime() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.04, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  /** Bright cheerful 3-note fanfare for Happy Wave & Cheer */
  playWaveCheer() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 739.99, 880.0, 1174.66].forEach((freq, i) => {
      const t = now + i * 0.095;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.052, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  /** Funky bass slide + crisp bell pop for Moonwalk emote */
  playMoonwalkFunk() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bass = [146.83, 174.61, 196.0, 174.61, 146.83, 130.81, 146.83, 220.0];
    bass.forEach((f, i) => {
      const t = now + i * 0.24;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 540;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
      osc.connect(lp).connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  /** Crisp Polaroid mechanical shutter click + ejection motor whir */
  playShutter() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Mechanical click snap
    const clickBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.035), ctx.sampleRate);
    const cd = clickBuf.getChannelData(0);
    for (let i = 0; i < cd.length; i++) cd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (cd.length * 0.18));
    const click = ctx.createBufferSource();
    click.buffer = clickBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const cg = ctx.createGain();
    cg.gain.value = 0.28;
    click.connect(hp).connect(cg).connect(ctx.destination);
    click.start(now);

    // Ejection roller motor whir
    const motor = ctx.createOscillator();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(165, now + 0.04);
    motor.frequency.linearRampToValueAtTime(140, now + 0.42);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520;
    bp.Q.value = 2.5;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(0.0001, now + 0.04);
    mg.gain.linearRampToValueAtTime(0.055, now + 0.09);
    mg.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
    motor.connect(bp).connect(mg).connect(ctx.destination);
    motor.start(now + 0.04);
    motor.stop(now + 0.48);
  }

  /** Deep tactile PBT mechanical keyboard switch thock */
  playKeyThock() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.045);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Punchy V12 engine rev & quick tire chirp for the die-cast Ferrari */
  playCarRev() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(78, now);
    osc.frequency.exponentialRampToValueAtTime(255, now + 0.34);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.72);
    osc.frequency.exponentialRampToValueAtTime(290, now + 1.15);
    osc.frequency.exponentialRampToValueAtTime(95, now + 1.65);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.linearRampToValueAtTime(1400, now + 0.36);
    lp.frequency.linearRampToValueAtTime(520, now + 1.65);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);
    osc.connect(lp).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.75);
  }
}

export const foley = new DeskFoley();
