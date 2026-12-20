/**
 * Lightweight standalone WebAudio SFX synthesizer for PS2/PSP HD UI & 2.5D Combat.
 * Operates completely independently of the hibernated Three.js 3D Lab engine,
 * while exposing clean mute state synchronization for whenever Lab 3D is active.
 */

export type UiSfxKind = 'slide' | 'confirm' | 'stack' | 'alert' | 'hit' | 'crit' | 'error';

class StandaloneUiAudioController {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private listeners = new Set<(muted: boolean) => void>();

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(next: boolean): boolean {
    const normalized = Boolean(next);
    if (this.muted !== normalized) {
      this.muted = normalized;
      this.listeners.forEach((cb) => cb(this.muted));
    }
    return this.muted;
  }

  public toggleMute(): boolean {
    return this.setMuted(!this.muted);
  }

  public subscribeMute(cb: (muted: boolean) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  public play(kind: UiSfxKind): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      if (kind === 'slide') {
        // Crisp Dissidia PSP metallic cursor tick
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(980, now + 0.048);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.06);
        return;
      }

      if (kind === 'confirm') {
        // Two-note metallic confirmation chime
        [720, 1080].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const start = now + idx * 0.04;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.065, start);
          gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.11);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.12);
        });
        return;
      }

      if (kind === 'stack') {
        // Harmonic forge/equip/mastery chime
        [523.25, 659.25, 987.77].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const start = now + idx * 0.045;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.06, start);
          gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.16);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.17);
        });
        return;
      }

      if (kind === 'hit') {
        // Low crisp blade impact thud
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(64, now + 0.11);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.13);
        return;
      }

      if (kind === 'crit') {
        // Metallic slash ring + harmonic spike
        [340, 880, 1320].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? 'sawtooth' : 'triangle';
          const start = now + idx * 0.025;
          osc.frequency.setValueAtTime(freq, start);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.85, start + 0.16);
          gain.gain.setValueAtTime(0.075, start);
          gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.18);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.19);
        });
        return;
      }

      if (kind === 'alert' || kind === 'error') {
        // Distinct low-mid buzzer tone for blocked craft / overload warning
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(kind === 'error' ? 190 : 320, now);
        osc.frequency.exponentialRampToValueAtTime(kind === 'error' ? 120 : 240, now + 0.13);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      }
    } catch {
      // Audio playback blocked or unavailable in environment
    }
  }
}

export const uiAudio = new StandaloneUiAudioController();
