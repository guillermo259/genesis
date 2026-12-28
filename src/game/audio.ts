import { ambientProfileFor, comboNoteFreq, panFromClientX } from './audioMath';

export type AmbientView = 'orbit' | 'base';

interface AmbientRig {
  bus: GainNode;
  padFilter: BiquadFilterNode;
  padGain: GainNode;
  shimmerGain: GainNode;
  windFilter: BiquadFilterNode;
  windGain: GainNode;
}

class SciFiAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private ambient: AmbientRig | null = null;

  private enabled = true;
  private ambienceEnabled = true;
  private suspended = false;
  private ambientView: AmbientView = 'orbit';
  private ambientEra = 0;
  private ambientStorm = false;

  haptics = true;
  private lastVibrate = 0;
  private lastDroneAt = 0;
  private comboStep = 0;

  setEnabled(on: boolean) {
    if (this.enabled === on) return;
    this.enabled = on;
    if (!on && this.ctx) this.ctx.suspend().catch(() => {});
    this.applyMasterState();
  }

  setAmbienceEnabled(on: boolean) {
    this.ambienceEnabled = on;
    this.applyAmbientTargets();
  }

  setSuspended(hidden: boolean) {
    this.suspended = hidden;
    if (this.ctx) {
      if (hidden) this.ctx.suspend().catch(() => {});
      else if (this.enabled) this.ctx.resume().catch(() => {});
    }
    this.applyMasterState();
  }

  setAmbientContext(view: AmbientView, eraIdx: number, stormActive: boolean) {
    this.ambientView = view;
    this.ambientEra = eraIdx;
    this.ambientStorm = stormActive;
    this.applyAmbientTargets();
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || this.suspended) return null;
    try {
      if (!this.ctx) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        const ctx = new AudioCtor();
        this.ctx = ctx;
        this.setupGraph(ctx);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private setupGraph(ctx: AudioContext) {
    // Master limiter / compressor glues overlapping taps so rapid clicking never clips
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    const master = ctx.createGain();
    master.gain.value = this.enabled && !this.suspended ? 0.92 : 0.0001;
    this.masterGain = master;

    compressor.connect(master);
    master.connect(ctx.destination);

    // Dry SFX bus
    const sfx = ctx.createGain();
    sfx.gain.value = 0.95;
    sfx.connect(compressor);
    this.sfxBus = sfx;

    // Procedural cosmic stereo reverb (dark silky hall, ~1.8s decay)
    const reverb = ctx.createConvolver();
    reverb.buffer = this.createSpaceImpulse(ctx, 1.85, 2.7);
    const reverbTone = ctx.createBiquadFilter();
    reverbTone.type = 'lowpass';
    reverbTone.frequency.value = 3400;
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.34;
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 1.0;

    reverbSend.connect(reverb);
    reverb.connect(reverbTone);
    reverbTone.connect(reverbReturn);
    reverbReturn.connect(compressor);
    this.reverbSend = reverbSend;

    // Pre-cached noise buffers (avoids GC churn on mobile during rapid clicks)
    this.whiteNoiseBuffer = this.createWhiteNoise(ctx, 0.35);
    this.pinkNoiseBuffer = this.createPinkNoise(ctx, 3.0);

    // Continuous adaptive ambient soundscape (deep space pad + Martian wind)
    this.setupAmbientRig(ctx, compressor, reverbSend);
  }

  private createWhiteNoise(ctx: AudioContext, durationSec: number): AudioBuffer {
    const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private createPinkNoise(ctx: AudioContext, durationSec: number): AudioBuffer {
    const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
      }
    }
    return buf;
  }

  private createSpaceImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / (ctx.sampleRate * 0.018)));
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return impulse;
  }

  private setupAmbientRig(ctx: AudioContext, dryDest: AudioNode, reverbDest: AudioNode) {
    const bus = ctx.createGain();
    bus.gain.value = 0.0001;
    bus.connect(dryDest);

    // 1. Deep warm sci-fi pad chord (D2 + A2 + subtle detuned D2)
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 300;
    padFilter.Q.value = 1.1;

    const padGain = ctx.createGain();
    padGain.gain.value = 0.036;

    const padFreqs = [73.42, 73.78, 110.0, 146.83]; // D2 detuned pair + A2 + D3
    padFreqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = idx < 2 ? 0.22 : 0.26;
      osc.connect(g);
      g.connect(padFilter);
      osc.start();
    });

    // Slow breathing LFO on pad cutoff
    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.075;
    lfoDepth.gain.value = 65;
    lfo.connect(lfoDepth);
    lfoDepth.connect(padFilter.frequency);
    lfo.start();

    padFilter.connect(padGain);
    padGain.connect(bus);
    padGain.connect(reverbDest);

    // 2. Luminous high shimmer fifth (F#4 + A4) that opens as Mars warms up
    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.008;
    const shimmerFilter = ctx.createBiquadFilter();
    shimmerFilter.type = 'bandpass';
    shimmerFilter.frequency.value = 740;
    shimmerFilter.Q.value = 0.9;
    [369.99, 440.0].forEach((f) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.connect(shimmerFilter);
      osc.start();
    });
    shimmerFilter.connect(shimmerGain);
    shimmerGain.connect(bus);
    shimmerGain.connect(reverbDest);

    // 3. Looping Martian wind bed (pink noise through sweeping bandpass)
    const windSource = ctx.createBufferSource();
    windSource.buffer = this.pinkNoiseBuffer;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 260;
    windFilter.Q.value = 1.6;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.005;

    const windLfo = ctx.createOscillator();
    const windLfoDepth = ctx.createGain();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.14;
    windLfoDepth.gain.value = 95;
    windLfo.connect(windLfoDepth);
    windLfoDepth.connect(windFilter.frequency);
    windLfo.start();

    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(bus);
    windSource.start();

    this.ambient = { bus, padFilter, padGain, shimmerGain, windFilter, windGain };
    this.applyAmbientTargets(true);
  }

  private applyMasterState() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.enabled && !this.suspended ? 0.92 : 0.0001;
    this.masterGain.gain.setTargetAtTime(target, now, 0.045);
    this.applyAmbientTargets();
  }

  private applyAmbientTargets(immediate = false) {
    if (!this.ctx || !this.ambient) return;
    const now = this.ctx.currentTime;
    const tc = immediate ? 0.05 : 0.45;
    const active = this.enabled && this.ambienceEnabled && !this.suspended;
    this.ambient.bus.gain.setTargetAtTime(active ? 1.0 : 0.0001, now, tc);

    const viewKey = this.ambientView === 'base' ? 'base' : 'orbit';
    const profile = ambientProfileFor(
      viewKey,
      this.ambientEra,
      this.ambientStorm
    );
    this.ambient.padFilter.frequency.setTargetAtTime(profile.padCutoffHz, now, 0.6);
    this.ambient.padGain.gain.setTargetAtTime(profile.padGain, now, 0.55);
    this.ambient.shimmerGain.gain.setTargetAtTime(profile.shimmerGain, now, 0.7);
    this.ambient.windFilter.frequency.setTargetAtTime(profile.windCutoffHz, now, 0.65);
    this.ambient.windGain.gain.setTargetAtTime(profile.windGain, now, 0.55);
  }

  private makePanNode(ctx: AudioContext, pan: number, dest: AudioNode): AudioNode {
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      panner.connect(dest);
      return panner;
    }
    return dest;
  }

  private playNoiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    delay: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    vol: number,
    usePink = false
  ) {
    const buffer = usePink ? this.pinkNoiseBuffer : this.whiteNoiseBuffer;
    if (!buffer) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(0.012, duration * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(now, Math.random() * Math.max(0, buffer.duration - duration - 0.01));
    src.stop(now + duration + 0.02);
  }

  /** Pure-pitch synth voice (no ugly off-key bend) with optional reverb send. */
  private scheduleNote(
    ctx: AudioContext,
    freq: number,
    delay: number,
    dur: number,
    vol: number,
    type: OscillatorType = 'triangle',
    reverbAmt = 0.28,
    pan = 0,
    detuneCents = 0
  ) {
    if (!this.sfxBus) return;
    try {
      const t = ctx.currentTime + delay;
      const out = this.makePanNode(ctx, pan, this.sfxBus);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (detuneCents !== 0) osc.detune.setValueAtTime(detuneCents, t);

      const attack = Math.min(0.018, dur * 0.2);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(gain);
      gain.connect(out);

      if (this.reverbSend && reverbAmt > 0) {
        const send = ctx.createGain();
        send.gain.value = reverbAmt;
        gain.connect(send);
        send.connect(this.reverbSend);
      }

      osc.start(t);
      osc.stop(t + dur + 0.03);
    } catch {
      // noop
    }
  }

  /** Stereo tap effect with an ascending combo tone. */
  playLaserTap(
    comboMult: number,
    boosting: boolean,
    clientX: number | null = null,
    viewportWidth = 1000
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;

    const now = ctx.currentTime;
    const pan = panFromClientX(clientX, viewportWidth);
    const out = this.makePanNode(ctx, pan, this.sfxBus);
    const jitter = 0.96 + Math.random() * 0.08;
    const comboLift = Math.min(1.48, 1 + (comboMult - 1) * 0.09);
    const boostLift = boosting ? 1.14 : 1;

    try {
      // 1. Crisp blaster transient crack (short high-passed white noise snap)
      this.playNoiseBurst(
        ctx,
        out,
        0,
        0.026,
        'bandpass',
        3400 * comboLift,
        900,
        2.2,
        boosting ? 0.14 : 0.095
      );

      // 2. Classic downward resonant plasma pew (sawtooth + FM grit)
      const osc = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      oscSub.type = 'triangle';
      const fStart = 1280 * comboLift * boostLift * jitter;
      const fEnd = 175 * comboLift;
      osc.frequency.setValueAtTime(fStart, now);
      osc.frequency.exponentialRampToValueAtTime(fEnd, now + 0.115);

      oscSub.frequency.setValueAtTime(fStart * 0.5, now);
      oscSub.frequency.exponentialRampToValueAtTime(fEnd * 0.5, now + 0.115);

      filter.type = 'lowpass';
      filter.Q.value = boosting ? 6.2 : 4.2;
      filter.frequency.setValueAtTime(3200 * comboLift, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.115);

      const subMix = ctx.createGain();
      subMix.gain.value = 0.55;

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(boosting ? 0.13 : 0.105, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

      osc.connect(filter);
      oscSub.connect(subMix);
      subMix.connect(filter);
      filter.connect(g);
      g.connect(out);

      // Tiny cosmic tail in reverb
      if (this.reverbSend) {
        const send = ctx.createGain();
        send.gain.value = boosting ? 0.24 : 0.14;
        g.connect(send);
        send.connect(this.reverbSend);
      }

      osc.start(now);
      oscSub.start(now);
      osc.stop(now + 0.14);
      oscSub.stop(now + 0.14);

      // 3. Punchy planetary sub-thump
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(132 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(40, now + 0.09);
      sg.gain.setValueAtTime(0.095, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.105);
      sub.connect(sg);
      sg.connect(this.sfxBus);
      sub.start(now);
      sub.stop(now + 0.115);

      // 4. Musical pentatonic combo sparkle (starts at combo >= 1.8)
      if (comboMult >= 1.8) {
        this.comboStep = (this.comboStep + 1) % 2;
        const note = comboNoteFreq(comboMult, this.comboStep === 0 ? 0 : 1);
        this.scheduleNote(ctx, note, 0.012, 0.18, boosting ? 0.048 : 0.036, 'sine', 0.42, pan);
      }
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  /** Ultra-soft rhythmic micro-pulse for prestige auto-drone (throttled to avoid fatigue) */
  playAutoDroneShot() {
    const nowMs = Date.now();
    if (nowMs - this.lastDroneAt < 380) return;
    this.lastDroneAt = nowMs;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;

    const now = ctx.currentTime;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const pan = (Math.random() - 0.5) * 0.45;
      const out = this.makePanNode(ctx, pan, this.sfxBus);
      osc.frequency.setValueAtTime(680 + Math.random() * 110, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.055);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.022, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch {
      // noop
    }
  }

  /** Massive double-layered golden plasma critical hit */
  playCritLaser(comboMult: number, clientX: number | null = null, viewportWidth = 1000) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;

    const now = ctx.currentTime;
    const pan = panFromClientX(clientX, viewportWidth);
    const out = this.makePanNode(ctx, pan, this.sfxBus);
    const root = comboNoteFreq(comboMult, 0);

    try {
      // Plasma snap crack + heavy sub drop
      this.playNoiseBurst(ctx, out, 0, 0.09, 'bandpass', 4200, 480, 1.8, 0.22);

      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(160, now);
      sub.frequency.exponentialRampToValueAtTime(36, now + 0.22);
      subG.gain.setValueAtTime(0.18, now);
      subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      sub.connect(subG);
      subG.connect(this.sfxBus);
      sub.start(now);
      sub.stop(now + 0.26);

      // Shimmering D-major golden fifth power chord
      this.scheduleNote(ctx, root * 0.5, 0, 0.28, 0.08, 'sawtooth', 0.38, pan, -7);
      this.scheduleNote(ctx, root * 0.5, 0, 0.28, 0.08, 'sawtooth', 0.38, pan, 7);
      this.scheduleNote(ctx, root, 0.025, 0.32, 0.075, 'triangle', 0.5, pan * 0.6);
      this.scheduleNote(ctx, root * 1.5, 0.055, 0.36, 0.065, 'sine', 0.6, -pan * 0.5);
    } catch {
      // noop
    }
  }

  playPrecision(bonus: number, clientX: number | null = null, viewportWidth = 1000) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const pan = panFromClientX(clientX, viewportWidth);
    const root = 440 + bonus * 22;
    this.scheduleNote(ctx, root / 2, 0, 0.19, 0.13, 'triangle', 0.26, pan);
    this.scheduleNote(ctx, root, 0.035, 0.24, 0.095, 'sine', 0.32, pan);
    this.scheduleNote(ctx, root * 1.5, 0.08, 0.24, 0.06, 'sine', 0.42, -pan);
  }

  /** Crisp metallic UI tick */
  playUiClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    this.scheduleNote(ctx, 880, 0, 0.04, 0.032, 'triangle', 0.08);
    this.scheduleNote(ctx, 1318.51, 0.014, 0.045, 0.02, 'sine', 0.12);
  }

  /** Smooth atmospheric transition when switching between Órbita and Base */
  playViewSwitch(toBase: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const fStart = toBase ? 920 : 280;
    const fEnd = toBase ? 240 : 1200;
    this.playNoiseBurst(ctx, this.sfxBus, 0, 0.38, 'bandpass', fStart, fEnd, 1.5, 0.14, true);
    this.scheduleNote(ctx, toBase ? 293.66 : 440, 0, 0.26, 0.045, 'triangle', 0.45);
    this.scheduleNote(ctx, toBase ? 220 : 587.33, 0.06, 0.32, 0.04, 'sine', 0.5);
  }

  /** Clean, uplifting purchase chord (zero out-of-tune pitch bend) */
  playPurchase(isNew: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = isNew
      ? [587.33, 739.99, 880.0, 1174.66] // D major arpeggio
      : [587.33, 880.0]; // Crisp fifth
    notes.forEach((freq, idx) => {
      const pan = notes.length > 2 ? (idx / (notes.length - 1) - 0.5) * 0.5 : 0;
      this.scheduleNote(ctx, freq, idx * 0.055, isNew ? 0.34 : 0.2, 0.072, 'triangle', 0.38, pan);
      this.scheduleNote(ctx, freq * 0.5, idx * 0.055, 0.26, 0.035, 'sine', 0.2, pan);
    });
  }

  /** Generator doubling milestone fanfare */
  playMilestone() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98];
    notes.forEach((freq, idx) => {
      const pan = (idx / (notes.length - 1) - 0.5) * 0.65;
      this.scheduleNote(ctx, freq, idx * 0.06, 0.42, 0.068, 'triangle', 0.5, pan);
      this.scheduleNote(ctx, freq, idx * 0.06 + 0.01, 0.38, 0.032, 'sine', 0.55, -pan, 6);
    });
  }

  /** Cinematic Star-Wars-style brass swell when entering a new Era */
  playEraUp() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    // Deep timpani boom
    const boom = ctx.createOscillator();
    const bg = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(110, now);
    boom.frequency.exponentialRampToValueAtTime(36.7, now + 0.65);
    bg.gain.setValueAtTime(0.18, now);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    boom.connect(bg);
    bg.connect(this.sfxBus);
    boom.start(now);
    boom.stop(now + 0.82);

    // Detuned warm brassy fifth chord (D3 - A3 - D4 - F#4)
    const chord = [146.83, 220.0, 293.66, 369.99];
    chord.forEach((freq, idx) => {
      const pan = (idx / (chord.length - 1) - 0.5) * 0.6;
      const out = this.makePanNode(ctx, pan, this.sfxBus!);
      [-5, 5].forEach((detune) => {
        try {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now + idx * 0.055);
          osc.detune.setValueAtTime(detune, now + idx * 0.055);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(380, now + idx * 0.055);
          filter.frequency.exponentialRampToValueAtTime(2200, now + idx * 0.055 + 0.36);
          filter.frequency.exponentialRampToValueAtTime(640, now + idx * 0.055 + 1.25);
          g.gain.setValueAtTime(0.0001, now + idx * 0.055);
          g.gain.linearRampToValueAtTime(0.036, now + idx * 0.055 + 0.1);
          g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 1.35);
          osc.connect(filter);
          filter.connect(g);
          g.connect(out);
          if (this.reverbSend) {
            const s = ctx.createGain();
            s.gain.value = 0.55;
            g.connect(s);
            s.connect(this.reverbSend);
          }
          osc.start(now + idx * 0.055);
          osc.stop(now + idx * 0.055 + 1.4);
        } catch {
          // noop
        }
      });
    });

    // Shimmering high crown note
    this.scheduleNote(ctx, 1174.66, 0.28, 0.95, 0.045, 'sine', 0.7);
  }

  /** Golden comet catch celestial glissando + hyperspace rush */
  playCometCatch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98, 1760.0];
    notes.forEach((freq, idx) => {
      const pan = (idx / (notes.length - 1) - 0.5) * 0.7;
      this.scheduleNote(ctx, freq, idx * 0.055, 0.5, 0.072, 'sine', 0.65, pan);
      this.scheduleNote(ctx, freq * 0.5, idx * 0.055, 0.4, 0.032, 'triangle', 0.45, -pan);
    });
    this.playWarpWhoosh(0.62);
  }

  /** Hyperspace warp swoosh using cached pink noise buffer */
  playWarpWhoosh(duration = 0.75) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    this.playNoiseBurst(
      ctx,
      this.sfxBus,
      0,
      duration,
      'bandpass',
      180,
      2600,
      1.9,
      0.22,
      true
    );
    this.playNoiseBurst(
      ctx,
      this.sfxBus,
      duration * 0.25,
      duration * 0.6,
      'lowpass',
      1400,
      140,
      1.0,
      0.16,
      true
    );
  }

  /** Subtle muted double-buzz for insufficient atmosphere */
  playDenied() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.scheduleNote(ctx, 196, 0, 0.08, 0.045, 'triangle', 0.05);
    this.scheduleNote(ctx, 155.56, 0.075, 0.11, 0.045, 'triangle', 0.05);
  }

  /** Grand orbital fanfare for Nueva Génesis prestige */
  playPrestigeFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playWarpWhoosh(0.95);
    const notes = [293.66, 440.0, 587.33, 739.99, 880.0, 1174.66];
    notes.forEach((freq, idx) => {
      const pan = (idx / (notes.length - 1) - 0.5) * 0.75;
      this.scheduleNote(ctx, freq, idx * 0.085, 0.9, 0.068, 'triangle', 0.65, pan);
      this.scheduleNote(ctx, freq, idx * 0.085, 0.95, 0.032, 'sawtooth', 0.55, -pan, 5);
    });
  }

  /** Punchy intercept boom + sparkling reward ping when destroying a meteor */
  playMeteorIntercept(clientX: number | null = null, viewportWidth = 1000) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const pan = panFromClientX(clientX, viewportWidth);
    const out = this.makePanNode(ctx, pan, this.sfxBus);
    this.playNoiseBurst(ctx, out, 0, 0.34, 'lowpass', 1800, 120, 1.4, 0.3, true);
    this.playNoiseBurst(ctx, out, 0, 0.08, 'bandpass', 3600, 700, 2.0, 0.18);
    this.scheduleNote(ctx, 587.33, 0.05, 0.28, 0.075, 'triangle', 0.48, pan);
    this.scheduleNote(ctx, 1174.66, 0.1, 0.42, 0.072, 'sine', 0.62, pan);
  }

  /** Atmospheric low rumble when a meteor impacts and triggers a dust storm */
  playMeteorHit() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, this.sfxBus, 0, 0.7, 'lowpass', 620, 90, 1.2, 0.34, true);
    const sub = ctx.createOscillator();
    const g = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.55);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    sub.connect(filter);
    filter.connect(g);
    g.connect(this.sfxBus);
    sub.start(now);
    sub.stop(now + 0.62);
  }

  /** Warm crystalline arrival chime for claiming a colony drop pod */
  playPodDrop(clientX: number | null = null, viewportWidth = 1000) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const pan = panFromClientX(clientX, viewportWidth);
    [587.33, 880.0, 1174.66].forEach((freq, idx) => {
      this.scheduleNote(ctx, freq, idx * 0.055, 0.34, 0.075, 'sine', 0.55, pan);
      this.scheduleNote(ctx, freq * 0.5, idx * 0.055, 0.28, 0.032, 'triangle', 0.3, pan);
    });
  }

  /** Crisp hydraulic click + power-up chord when repairing a base malfunction */
  playRepair(clientX: number | null = null, viewportWidth = 1000) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const pan = panFromClientX(clientX, viewportWidth);
    const out = this.makePanNode(ctx, pan, this.sfxBus);
    this.playNoiseBurst(ctx, out, 0, 0.035, 'bandpass', 2400, 1200, 2.5, 0.12);
    this.scheduleNote(ctx, 440.0, 0.015, 0.16, 0.068, 'triangle', 0.3, pan);
    this.scheduleNote(ctx, 659.25, 0.07, 0.22, 0.068, 'triangle', 0.35, pan);
    this.scheduleNote(ctx, 880.0, 0.125, 0.32, 0.062, 'sine', 0.45, pan);
  }

  /** Prestige perk unlock harmonic chord */
  playPerkBuy() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    [440.0, 587.33, 739.99, 1174.66].forEach((freq, idx) => {
      const pan = (idx / 3 - 0.5) * 0.55;
      this.scheduleNote(ctx, freq, idx * 0.055, 0.45, 0.072, 'triangle', 0.55, pan);
    });
  }

  vibrate(pattern: number | number[]) {
    const now = Date.now();
    if (!this.haptics || now - this.lastVibrate < 45) return;
    this.lastVibrate = now;
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch {
      // noop
    }
  }
}

export const audio = new SciFiAudioEngine();
