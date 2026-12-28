class SciFiAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private lastVibrate = 0;

  setEnabled(on: boolean) {
    this.enabled = on;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        this.ctx = new AudioCtor();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock() {
    this.ensureContext();
  }

  /** Tactile Star Wars-inspired orbital laser pulse + subtle bass impact */
  playLaserTap(comboMult: number, boosting: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;
    const comboPitch = Math.min(1.55, 1 + (comboMult - 1) * 0.12);
    const boostShift = boosting ? 1.18 : 1;

    try {
      // 1. Classic downward sci-fi blaster pew through resonant lowpass
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = boosting ? 'sawtooth' : 'triangle';
      const startFreq = 980 * comboPitch * boostShift * jitter;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(160 * comboPitch, now + 0.11);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400 * comboPitch, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.11);
      filter.Q.setValueAtTime(boosting ? 5 : 3.2, now);

      gain.gain.setValueAtTime(boosting ? 0.095 : 0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.125);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);

      // 2. Subtle sub-bass planetary impact thump
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(125 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(42, now + 0.09);
      subGain.gain.setValueAtTime(0.06, now);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.11);

      // 3. Harmonic sparkle shimmer when combo >= 2.5
      if (comboMult >= 2.5) {
        const spark = ctx.createOscillator();
        const sg = ctx.createGain();
        spark.type = 'sine';
        const f = 520 + comboMult * 150 + Math.random() * 60;
        spark.frequency.setValueAtTime(f, now);
        spark.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.09);
        sg.gain.setValueAtTime(0.03, now);
        sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
        spark.connect(sg);
        sg.connect(ctx.destination);
        spark.start(now);
        spark.stop(now + 0.11);
      }
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  /** Crisp UI click for drawer/toggle transitions */
  playUiClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.04);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    } catch {
      // noop
    }
  }

  /** Upgrade purchase chord */
  playPurchase(isNew: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = isNew ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 783.99];
    notes.forEach((freq, idx) => {
      this.scheduleTone(ctx, freq, idx * 0.065, 0.22, 0.075, 'triangle');
    });
  }

  /** Generator doubling milestone fanfare */
  playMilestone() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((freq, idx) => {
      this.scheduleTone(ctx, freq, idx * 0.075, 0.34, 0.08, 'triangle');
    });
  }

  /** Cinematic brass-like fifth chord when entering a new Era */
  playEraUp() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const chord = [261.63, 392.0, 523.25, 659.25];
    const now = ctx.currentTime;
    chord.forEach((freq, idx) => {
      try {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, now + idx * 0.06);
        filter.frequency.exponentialRampToValueAtTime(1900, now + idx * 0.06 + 0.35);
        filter.frequency.exponentialRampToValueAtTime(700, now + idx * 0.06 + 0.9);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.06);
        gain.gain.linearRampToValueAtTime(0.055, now + idx * 0.06 + 0.09);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.95);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 1.0);
      } catch {
        // noop
      }
    });
  }

  /** Golden comet catch hyper-jump chime */
  playCometCatch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [880, 1108.73, 1318.51, 1760];
    notes.forEach((freq, idx) => {
      this.scheduleTone(ctx, freq, idx * 0.07, 0.4, 0.09, 'sine');
    });
    this.playWarpWhoosh(0.55);
  }

  /** Hyperspace warp swoosh for Start / Prestige */
  playWarpWhoosh(duration = 0.75) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      const sampleRate = ctx.sampleRate;
      const length = Math.floor(sampleRate * duration);
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(2800, now + duration * 0.45);
      filter.frequency.exponentialRampToValueAtTime(160, now + duration);
      filter.Q.setValueAtTime(1.8, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + duration * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(now);
      source.stop(now + duration + 0.02);
    } catch {
      // noop
    }
  }

  /** Deny / insufficient atmosphere buzz */
  playDenied() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.scheduleTone(ctx, 180, 0, 0.09, 0.045, 'square');
    this.scheduleTone(ctx, 145, 0.07, 0.11, 0.04, 'square');
  }

  playPrestigeFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playWarpWhoosh(0.95);
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.scheduleTone(ctx, freq, idx * 0.085, 0.65, 0.08, 'triangle');
    });
  }

  /** Critical overload laser blast chime */
  playCritLaser(comboMult: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const base = 740 + Math.min(320, (comboMult - 1) * 70);
    this.scheduleTone(ctx, base, 0, 0.16, 0.095, 'sawtooth');
    this.scheduleTone(ctx, base * 1.5, 0.03, 0.22, 0.09, 'triangle');
    this.scheduleTone(ctx, base * 2, 0.06, 0.24, 0.065, 'sine');
  }

  /** Satisfying intercept burst when destroying a meteor */
  playMeteorIntercept() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.scheduleTone(ctx, 220, 0, 0.18, 0.1, 'sawtooth');
    this.scheduleTone(ctx, 660, 0.05, 0.25, 0.09, 'triangle');
    this.scheduleTone(ctx, 1320, 0.1, 0.35, 0.085, 'sine');
  }

  /** Soft low thump when a meteor slips past */
  playMeteorHit() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.scheduleTone(ctx, 110, 0, 0.32, 0.11, 'sawtooth');
    this.scheduleTone(ctx, 68, 0.08, 0.36, 0.1, 'triangle');
  }

  /** Bright chime for claiming a colony drop pod */
  playPodDrop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    [523.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.scheduleTone(ctx, freq, idx * 0.055, 0.26, 0.085, 'sine');
    });
  }

  /** Wrench-click / power-up chord when repairing a base malfunction */
  playRepair() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.scheduleTone(ctx, 440, 0, 0.12, 0.075, 'triangle');
    this.scheduleTone(ctx, 880, 0.07, 0.22, 0.085, 'triangle');
  }

  /** Prestige perk unlock chord */
  playPerkBuy() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    [493.88, 659.25, 987.77].forEach((freq, idx) => {
      this.scheduleTone(ctx, freq, idx * 0.06, 0.32, 0.085, 'triangle');
    });
  }

  vibrate(pattern: number | number[]) {
    const now = Date.now();
    if (now - this.lastVibrate < 45) return;
    this.lastVibrate = now;
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch {
      // noop
    }
  }

  private scheduleTone(
    ctx: AudioContext,
    freq: number,
    delay: number,
    dur: number,
    vol: number,
    type: OscillatorType
  ) {
    try {
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // noop
    }
  }
}

export const audio = new SciFiAudioEngine();
