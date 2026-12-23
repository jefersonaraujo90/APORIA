import type { AudioSlotId, AudioSlotMapping } from './aporiaEngine3d';
import { getEngineAudioSlotVaultKey, loadScopedCustomMedia, revokeMediaEntries } from './mediaVault';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playProceduralSlot(slotId: AudioSlotId, volume: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  const v = Math.max(0.02, Math.min(1, volume)) * 0.28;

  if (slotId === 'shotRevolver' || slotId === 'shotShotgun') {
    // Crisp ballistic noise burst + low punch
    const dur = slotId === 'shotShotgun' ? 0.28 : 0.16;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.exp((-i / bufferSize) * (slotId === 'shotShotgun' ? 4.2 : 6.5));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(slotId === 'shotShotgun' ? 1400 : 2400, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + dur);

    gain.gain.setValueAtTime(v * 1.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    noise.start(now);

    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(slotId === 'shotShotgun' ? 120 : 185, now);
    thump.frequency.exponentialRampToValueAtTime(36, now + 0.12);
    thumpGain.gain.setValueAtTime(v * 1.2, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    thump.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.14);
    return;
  }

  if (slotId === 'bladeSlash') {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1350, now);
    gain.gain.setValueAtTime(v * 0.75, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(filter);
    filter.connect(gain);
    osc.start(now);
    osc.stop(now + 0.16);
    return;
  }

  if (slotId === 'hitImpact') {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.11);
    gain.gain.setValueAtTime(v * 0.9, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.13);
    return;
  }

  if (slotId === 'footstepStone' || slotId === 'footstepGrass') {
    const osc = ctx.createOscillator();
    osc.type = slotId === 'footstepStone' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(slotId === 'footstepStone' ? 145 : 92, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.065);
    gain.gain.setValueAtTime(v * 0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.08);
    return;
  }

  // ambientZone: short gothic wind swell preview
  const dur = 0.75;
  const bufferSize = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const t = i / bufferSize;
    const env = Math.sin(t * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env * 0.45;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(340, now);
  filter.Q.value = 3.2;
  gain.gain.setValueAtTime(v * 0.8, now);
  src.connect(filter);
  filter.connect(gain);
  src.start(now);
}

/**
 * Plays an APORIA Engine 3D audio slot using either its mapped GitHub/IndexedDB audio file
 * or the built-in procedural dark-fantasy Web Audio synthesizer.
 */
export async function playEngineAudioSlot(
  mapping: AudioSlotMapping,
  muted = false,
): Promise<void> {
  if (muted || typeof window === 'undefined') return;
  const vol = Math.max(0, Math.min(1, mapping.volume));

  if (mapping.source === 'github' && mapping.urlOrKey) {
    try {
      const audio = new Audio(mapping.urlOrKey);
      audio.volume = vol;
      await audio.play();
      return;
    } catch {
      // Fallback gracefully to synth if browser blocks or path doesn't exist yet
    }
  }

  if (mapping.source === 'local_vault') {
    try {
      const key = mapping.urlOrKey || getEngineAudioSlotVaultKey(mapping.slotId);
      const entries = await loadScopedCustomMedia([key]);
      const entry = entries[key];
      if (entry?.url) {
        const audio = new Audio(entry.url);
        audio.volume = vol;
        audio.onended = () => revokeMediaEntries(entries);
        await audio.play();
        return;
      }
      revokeMediaEntries(entries);
    } catch {
      // Fallback to synth
    }
  }

  playProceduralSlot(mapping.slotId, vol);
}
