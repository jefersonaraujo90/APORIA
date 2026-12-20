import type { AttackKind, AtmosphereId, SurfaceType } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private windMasterGain: GainNode | null = null;
  private windTargetGain = 0.045;
  private windStarted = false;
  private paused = false;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    this.syncWindGain();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.syncWindGain();
    return this.muted;
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    this.syncWindGain();
  }

  public setAtmosphereWind(id: AtmosphereId): void {
    this.windTargetGain =
      id === 'violet_night'
        ? 0.075
        : id === 'misty_woods'
          ? 0.068
          : id === 'blood_moon'
            ? 0.082
            : id === 'dusk'
              ? 0.05
              : 0.036;
    this.syncWindGain();
  }

  public unlockAmbience(): void {
    this.ensureContext();
    this.startWindLoopIfNeeded();
  }

  private syncWindGain(): void {
    if (!this.ctx || !this.windMasterGain) return;
    const now = this.ctx.currentTime;
    const target = this.muted || this.paused ? 0.0001 : this.windTargetGain;
    this.windMasterGain.gain.cancelScheduledValues(now);
    this.windMasterGain.gain.setTargetAtTime(target, now, 0.28);
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.pinkNoiseBuffer = this.createPinkNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.startWindLoopIfNeeded();
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 3.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.07;
      b6 = white * 0.115926;
    }
    // Cross-fade buffer ends for seamless looping
    const fade = Math.floor(ctx.sampleRate * 0.12);
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      data[length - fade + i] = data[length - fade + i] * (1 - t) + data[i] * t;
    }
    return buffer;
  }

  private startWindLoopIfNeeded(): void {
    if (this.windStarted || !this.ctx || !this.pinkNoiseBuffer) return;
    this.windStarted = true;
    const ctx = this.ctx;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.connect(ctx.destination);
    this.windMasterGain = master;

    // Layer 1: Deep nocturnal forest air swell (low bandpass modulated by slow LFO)
    const srcLow = ctx.createBufferSource();
    srcLow.buffer = this.pinkNoiseBuffer;
    srcLow.loop = true;
    const lowFilter = ctx.createBiquadFilter();
    lowFilter.type = 'bandpass';
    lowFilter.frequency.value = 240;
    lowFilter.Q.value = 1.8;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.14;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 135;
    lfo.connect(lfoDepth).connect(lowFilter.frequency);
    lfo.start();

    const lowGain = ctx.createGain();
    lowGain.gain.value = 0.85;
    srcLow.connect(lowFilter).connect(lowGain).connect(master);
    srcLow.start();

    // Layer 2: Subtle high pine-canopy rustle whisper
    const srcHigh = ctx.createBufferSource();
    srcHigh.buffer = this.pinkNoiseBuffer;
    srcHigh.loop = true;
    srcHigh.playbackRate.value = 1.27;
    const highFilter = ctx.createBiquadFilter();
    highFilter.type = 'bandpass';
    highFilter.frequency.value = 920;
    highFilter.Q.value = 2.6;

    const lfo2 = ctx.createOscillator();
    lfo2.type = 'sine';
    lfo2.frequency.value = 0.09;
    const lfo2Depth = ctx.createGain();
    lfo2Depth.gain.value = 240;
    lfo2.connect(lfo2Depth).connect(highFilter.frequency);
    lfo2.start();

    const highGain = ctx.createGain();
    highGain.gain.value = 0.34;
    srcHigh.connect(highFilter).connect(highGain).connect(master);
    srcHigh.start();

    this.syncWindGain();
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.windMasterGain = null;
      this.windStarted = false;
    }
  }

  public playPunchSwing(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Fast air snap
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 620 : 880, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.13);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.16);

    // Subtle metallic steel-bracer glint
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 1150 : 1420, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.09);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.045, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g2).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playKickSwing(aerial = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Sweeping wind arc whoosh
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(aerial ? 520 : 380, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.12);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.28);
    filter.Q.value = 2.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.32);
  }

  public playImpact(kind: AttackKind, comboCount: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const isHeavy = kind === 'kick' || kind === 'air_kick';
    const pitchJitter = 0.94 + Math.random() * 0.12;

    // Sub-bass kinetic thump
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime((isHeavy ? 148 : 185) * pitchJitter, now);
    sub.frequency.exponentialRampToValueAtTime(isHeavy ? 34 : 46, now + (isHeavy ? 0.24 : 0.16));

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(isHeavy ? 0.52 : 0.38, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.26 : 0.18));
    sub.connect(subGain).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.27);

    // Crunch wood/armor crack noise
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime(isHeavy ? 2800 : 2100, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.14);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(isHeavy ? 0.36 : 0.25, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    noise.connect(bp).connect(nGain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.16);

    // Steel bracer / greave resonant ring + ascending combo stack harmonic
    const ring = ctx.createOscillator();
    ring.type = 'triangle';
    const baseFreq = 520 + Math.min(comboCount, 12) * 55;
    ring.frequency.setValueAtTime(baseFreq * pitchJitter, now);
    ring.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.19);
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.09, now);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    ring.connect(rGain).connect(ctx.destination);
    ring.start(now);
    ring.stop(now + 0.21);
  }

  public playDodgeRoll(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.34);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.38);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playLand(surface: SurfaceType = 'stone'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const baseF =
      surface === 'stone'
        ? 132
        : surface === 'dirt' || surface === 'sand'
          ? 102
          : surface === 'water'
            ? 145
            : surface === 'mud'
              ? 78
              : 88;
    osc.frequency.setValueAtTime(baseF, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(surface === 'grass' ? 0.14 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);

    // Surface debris / splash burst on land
    this.playFootstep(surface, surface === 'water' || surface === 'mud' ? 1.65 : 1.45);
  }

  public playFootstep(surface: SurfaceType = 'stone', volumeScale = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    if (surface === 'water') {
      // Liquid splash burst + shimmering water droplet scatter when wading in river/lake/surf
      const splash = ctx.createBufferSource();
      splash.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 * jitter, now);
      bp.frequency.exponentialRampToValueAtTime(520 * jitter, now + 0.19);
      bp.Q.value = 1.1;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.115 * volumeScale, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      splash.connect(bp).connect(g).connect(ctx.destination);
      splash.start(now);
      splash.stop(now + 0.24);

      const drop = ctx.createOscillator();
      drop.type = 'sine';
      drop.frequency.setValueAtTime(420 * jitter, now + 0.02);
      drop.frequency.exponentialRampToValueAtTime(980 * jitter, now + 0.09);
      const dg = ctx.createGain();
      dg.gain.setValueAtTime(0.045 * volumeScale, now + 0.02);
      dg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      drop.connect(dg).connect(ctx.destination);
      drop.start(now + 0.02);
      drop.stop(now + 0.11);
      return;
    }

    if (surface === 'mud') {
      // Viscous swamp mud squelch: resonant upward-downward suction sweep + muffled wet thud
      const squelch = ctx.createBufferSource();
      squelch.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340 * jitter, now);
      bp.frequency.exponentialRampToValueAtTime(860 * jitter, now + 0.06);
      bp.frequency.exponentialRampToValueAtTime(240, now + 0.16);
      bp.Q.value = 3.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.105 * volumeScale, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      squelch.connect(bp).connect(g).connect(ctx.destination);
      squelch.start(now);
      squelch.stop(now + 0.19);

      const suck = ctx.createOscillator();
      suck.type = 'triangle';
      suck.frequency.setValueAtTime(165 * jitter, now + 0.04);
      suck.frequency.exponentialRampToValueAtTime(410 * jitter, now + 0.12);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.055 * volumeScale, now + 0.04);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      suck.connect(sg).connect(ctx.destination);
      suck.start(now + 0.04);
      suck.stop(now + 0.14);
      return;
    }

    if (surface === 'sand') {
      // Soft granular coastal beach sand shush
      const sand = ctx.createBufferSource();
      sand.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1950 * jitter, now);
      bp.frequency.exponentialRampToValueAtTime(980, now + 0.13);
      bp.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.068 * volumeScale, now + 0.028);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      sand.connect(bp).connect(g).connect(ctx.destination);
      sand.start(now);
      sand.stop(now + 0.15);
      return;
    }

    if (surface === 'stone') {
      // Dry crisp stone heel clack on bridge & castle paving
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1680 * jitter, now);
      bp.Q.value = 2.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.075 * volumeScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.055);

      const heel = ctx.createOscillator();
      heel.type = 'triangle';
      heel.frequency.setValueAtTime(220 * jitter, now);
      heel.frequency.exponentialRampToValueAtTime(82, now + 0.045);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.065 * volumeScale, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      heel.connect(hg).connect(ctx.destination);
      heel.start(now);
      heel.stop(now + 0.055);
      return;
    }

    if (surface === 'dirt') {
      // Crunching packed dirt & loose gravel scatter along the forest trail
      const src1 = ctx.createBufferSource();
      src1.buffer = this.noiseBuffer;
      const bp1 = ctx.createBiquadFilter();
      bp1.type = 'bandpass';
      bp1.frequency.setValueAtTime(680 * jitter, now);
      bp1.frequency.exponentialRampToValueAtTime(340, now + 0.085);
      bp1.Q.value = 1.3;
      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.07 * volumeScale, now);
      g1.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src1.connect(bp1).connect(g1).connect(ctx.destination);
      src1.start(now);
      src1.stop(now + 0.095);

      // Secondary gravel grain crunch 22ms later
      const src2 = ctx.createBufferSource();
      src2.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2150 * jitter, now + 0.02);
      hp.Q.value = 2.0;
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.001, now);
      g2.gain.linearRampToValueAtTime(0.045 * volumeScale, now + 0.025);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      src2.connect(hp).connect(g2).connect(ctx.destination);
      src2.start(now + 0.015);
      src2.stop(now + 0.1);
      return;
    }

    // 'grass': Soft leafy swish/rustle brushing against tall wild grass + muffled forest loam
    const swish = ctx.createBufferSource();
    swish.buffer = this.noiseBuffer;
    const swFilter = ctx.createBiquadFilter();
    swFilter.type = 'bandpass';
    swFilter.frequency.setValueAtTime(1180 * jitter, now);
    swFilter.frequency.exponentialRampToValueAtTime(2650 * jitter, now + 0.065);
    swFilter.frequency.exponentialRampToValueAtTime(920, now + 0.14);
    swFilter.Q.value = 1.65;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.078 * volumeScale, now + 0.032);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    swish.connect(swFilter).connect(sg).connect(ctx.destination);
    swish.start(now);
    swish.stop(now + 0.16);

    const loam = ctx.createBufferSource();
    loam.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 280;
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(0.048 * volumeScale, now);
    lg.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    loam.connect(lp).connect(lg).connect(ctx.destination);
    loam.start(now);
    loam.stop(now + 0.08);
  }

  /** Rhythmic aquatic arm-stroke & water-churn audio while swimming in deep lake/river/sea */
  public playSwimStroke(moving: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const jitter = 0.9 + Math.random() * 0.2;
    const vol = moving ? 0.13 : 0.055;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime((moving ? 420 : 280) * jitter, now);
    filter.frequency.exponentialRampToValueAtTime((moving ? 1120 : 540) * jitter, now + 0.16);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.36);
    filter.Q.value = 1.15;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.4);
  }

  public playAtmosphereChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [330, 495, 660];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.04);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.04, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.36);
    });
  }

  public playShieldOpen(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Deep resonant arcane chord rising as the hexagonal golden dome unfolds
    const notes = [220, 329.6, 440, 659.2];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * 0.72, now + idx * 0.03);
      osc.frequency.exponentialRampToValueAtTime(f, now + idx * 0.03 + 0.24);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + idx * 0.03);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.075, now + idx * 0.03 + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.03 + 0.55);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.03);
      osc.stop(now + idx * 0.03 + 0.58);
    });
  }

  public playShieldClose(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.28);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playShieldDeflect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crystalline golden energy ricochet chime + subtle bass pulse
    const chime = ctx.createOscillator();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(1180 + Math.random() * 180, now);
    chime.frequency.exponentialRampToValueAtTime(520, now + 0.22);
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.13, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    chime.connect(g1).connect(ctx.destination);
    chime.start(now);
    chime.stop(now + 0.25);

    const pulse = ctx.createOscillator();
    pulse.type = 'sine';
    pulse.frequency.setValueAtTime(175, now);
    pulse.frequency.exponentialRampToValueAtTime(58, now + 0.16);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.16, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    pulse.connect(g2).connect(ctx.destination);
    pulse.start(now);
    pulse.stop(now + 0.19);
  }

  public playFlashlightClick(on: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 1650 : 1120, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 880 : 540, now + 0.045);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /** Syncs Web Audio 3D spatial listener to player/camera position & forward vector for HRTF predator cues */
  public updateListener(
    x: number,
    y: number,
    z: number,
    fwdX: number,
    fwdZ: number,
  ): void {
    if (!this.ctx || this.muted) return;
    const listener = this.ctx.listener;
    const now = this.ctx.currentTime;
    try {
      if (listener.positionX) {
        listener.positionX.setValueAtTime(x, now);
        listener.positionY.setValueAtTime(y, now);
        listener.positionZ.setValueAtTime(z, now);
        listener.forwardX.setValueAtTime(fwdX, now);
        listener.forwardY.setValueAtTime(0, now);
        listener.forwardZ.setValueAtTime(fwdZ, now);
        listener.upX.setValueAtTime(0, now);
        listener.upY.setValueAtTime(1, now);
        listener.upZ.setValueAtTime(0, now);
      } else if (typeof listener.setPosition === 'function') {
        listener.setPosition(x, y, z);
        listener.setOrientation(fwdX, 0, fwdZ, 0, 1, 0);
      }
    } catch {
      // Ignore audio listener API edge cases in headless browsers
    }
  }

  /** Plays 3D HRTF positional audio cue from a nocturnal predator's exact world coordinates */
  public playSpatialPredatorSound(
    kind: 'ouvinte_click' | 'tec_tec' | 'meathead_rumble' | 'brincalhao_giggle' | 'hunger_whisper' | 'stone_clack',
    x: number,
    y: number,
    z: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 9;
    panner.maxDistance = 140;
    panner.rolloffFactor = 1.15;
    if (panner.positionX) {
      panner.positionX.setValueAtTime(x, now);
      panner.positionY.setValueAtTime(y, now);
      panner.positionZ.setValueAtTime(z, now);
    } else if (typeof panner.setPosition === 'function') {
      panner.setPosition(x, y, z);
    }
    panner.connect(ctx.destination);

    if (kind === 'ouvinte_click') {
      // Dry bony jaw clatter (3 rapid clicks)
      for (let i = 0; i < 3; i++) {
        const t = now + i * 0.085;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(640 - i * 65, t);
        osc.frequency.exponentialRampToValueAtTime(160, t + 0.045);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.24, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        osc.connect(g).connect(panner);
        osc.start(t);
        osc.stop(t + 0.055);
      }
      return;
    }

    if (kind === 'tec_tec') {
      // Signature sharp double tooth-click: "tec-tec"
      for (const offset of [0, 0.14]) {
        const t = now + offset;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2150, t);
        osc.frequency.exponentialRampToValueAtTime(620, t + 0.032);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1850;
        bp.Q.value = 3.4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.28, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
        osc.connect(bp).connect(g).connect(panner);
        osc.start(t);
        osc.stop(t + 0.048);
      }
      return;
    }

    if (kind === 'meathead_rumble') {
      // Colossal sub-bass dragging footsteps & guttural groan
      const sub = ctx.createOscillator();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(68, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.55);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 190;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      sub.connect(lp).connect(g).connect(panner);
      sub.start(now);
      sub.stop(now + 0.6);
      return;
    }

    if (kind === 'brincalhao_giggle') {
      // Uncanny descending hollow chime/giggle during "esconde-esconde"
      const notes = [587, 523, 440, 392];
      notes.forEach((f, idx) => {
        const t = now + idx * 0.095;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.92, t + 0.08);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        osc.connect(g).connect(panner);
        osc.start(t);
        osc.stop(t + 0.095);
      });
      return;
    }

    if (kind === 'hunger_whisper') {
      // Raspy breathy static hiss from behind tree trunks
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, now);
      bp.frequency.exponentialRampToValueAtTime(520, now + 0.36);
      bp.Q.value = 4.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      src.connect(bp).connect(g).connect(panner);
      src.start(now);
      src.stop(now + 0.4);
      return;
    }

    // stone_clack
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g).connect(panner);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playSamiraEneShift(focus: 'legs' | 'arms' | 'eyes'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = focus === 'legs' ? 392 : focus === 'arms' ? 293.6 : 587.3;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.5, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playSamiraDance(mode: 'pacific' | 'atlantic'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    if (mode === 'pacific') {
      this.playKickSwing(false);
    } else {
      // Heavy double earth-stomp shockwave
      for (const tOff of [0, 0.16]) {
        const t = now + tOff;
        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(125, t);
        sub.frequency.exponentialRampToValueAtTime(32, t + 0.26);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.46, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        sub.connect(g).connect(ctx.destination);
        sub.start(t);
        sub.stop(t + 0.3);
      }
    }
  }

  public playSamiraPontoFinal(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    // Arcane pressure compression + high-velocity vector discharge boom
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.45);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);
    lp.frequency.exponentialRampToValueAtTime(280, now + 0.44);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.35, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(lp).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playAureoleBlessing(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [261.6, 329.6, 392.0, 523.2, 659.2];
    chord.forEach((f, idx) => {
      const t = now + idx * 0.06;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.0);
    });
  }
}
