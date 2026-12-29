export type SoundEffect = 'correct' | 'wrong' | 'diamond' | 'levelUp' | 'chest' | 'click';
export type MusicVibe = 'chill' | 'arcade' | 'cosmos';

export const MUSIC_VIBES: Array<{ key: MusicVibe; label: string; emoji: string }> = [
  { key: 'chill', label: 'Lo-Fi Study', emoji: '🎧' },
  { key: 'arcade', label: 'Neon Quest', emoji: '🎮' },
  { key: 'cosmos', label: 'Space Focus', emoji: '🚀' },
];

const VIBE_STORAGE_KEY = 'sesa_music_vibe';
const MUSIC_MUTED_STORAGE_KEY = 'sesa_vibe_music_muted';

let audioCtx: AudioContext | null = null;
let musicBusGain: GainNode | null = null;
let musicFilter: BiquadFilterNode | null = null;
let musicTimer: ReturnType<typeof setInterval> | null = null;
let musicStep = 0;
let currentVibe: MusicVibe = 'chill';
let musicMutedMemory = false;
let musicActive = false;

function readStorage(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
      return window.localStorage.getItem(key);
    }
  } catch {
    // ignore storage restrictions
  }
  return null;
}

function writeStorage(key: string, val: string): void {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
      window.localStorage.setItem(key, val);
    }
  } catch {
    // ignore storage restrictions
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getMusicBus(): { ctx: AudioContext; input: AudioNode } | null {
  const ctx = getAudioContext();
  if (!ctx) return null;
  if (!musicBusGain || !musicFilter) {
    musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.setValueAtTime(1600, ctx.currentTime);
    musicFilter.Q.setValueAtTime(0.7, ctx.currentTime);

    musicBusGain = ctx.createGain();
    musicBusGain.gain.setValueAtTime(0.06, ctx.currentTime);

    musicFilter.connect(musicBusGain);
    musicBusGain.connect(ctx.destination);
  }
  return { ctx, input: musicFilter };
}

function playTone(
  freq: number,
  duration: number,
  startOffset = 0,
  type: OscillatorType = 'sine',
  gainVal = 0.08
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

  gain.gain.setValueAtTime(gainVal, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration);
}

function scheduleMusicVoice(
  freq: number,
  duration: number,
  type: OscillatorType,
  peakGain: number,
  delaySec = 0
) {
  const bus = getMusicBus();
  if (!bus) return;
  const { ctx, input } = bus;
  if (ctx.state === 'suspended') return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(peakGain, now + 0.06);
  env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(env);
  env.connect(input);

  osc.start(now);
  osc.stop(now + duration + 0.04);
}

// Warm chord progressions in Hz
const CHILL_CHORDS: number[][] = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0], // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 329.63], // G6
];
const CHILL_MELODY = [523.25, 659.25, 587.33, 493.88, 440.0, 523.25, 659.25, 783.99];

const ARCADE_ARPS: number[][] = [
  [261.63, 329.63, 392.0, 523.25],
  [220.0, 261.63, 329.63, 440.0],
  [174.61, 220.0, 261.63, 349.23],
  [196.0, 246.94, 293.66, 392.0],
];

const COSMOS_PADS: number[][] = [
  [130.81, 196.0, 293.66, 329.63],
  [146.83, 220.0, 329.63, 392.0],
  [164.81, 246.94, 369.99, 440.0],
  [146.83, 220.0, 293.66, 392.0],
];

function tickVibeMusic() {
  if (!musicActive) return;

  if (currentVibe === 'chill') {
    const stepInBar = musicStep % 4;
    const chord = CHILL_CHORDS[Math.floor(musicStep / 4) % CHILL_CHORDS.length];
    if (stepInBar === 0) {
      // Warm electric-piano chord + soft sub
      chord.forEach((f, idx) => scheduleMusicVoice(f, 2.2, 'sine', 0.16, idx * 0.03));
      scheduleMusicVoice(chord[0] / 2, 2.1, 'triangle', 0.18, 0);
    }
    // Gentle lo-fi chime on off-beats
    if (stepInBar === 1 || stepInBar === 3) {
      const note = CHILL_MELODY[(musicStep + stepInBar) % CHILL_MELODY.length];
      scheduleMusicVoice(note, 0.75, 'triangle', 0.09, 0.02);
    }
  } else if (currentVibe === 'arcade') {
    const bar = Math.floor(musicStep / 4) % ARCADE_ARPS.length;
    const arp = ARCADE_ARPS[bar];
    const stepInBar = musicStep % 4;
    if (stepInBar === 0) {
      scheduleMusicVoice(arp[0] / 2, 1.3, 'triangle', 0.17, 0);
    }
    scheduleMusicVoice(arp[stepInBar], 0.42, 'triangle', 0.13, 0);
    if (stepInBar === 2) {
      scheduleMusicVoice(arp[3] * 1.5, 0.35, 'sine', 0.07, 0.15);
    }
  } else {
    // cosmos ambient
    const stepInBar = musicStep % 4;
    const pad = COSMOS_PADS[Math.floor(musicStep / 4) % COSMOS_PADS.length];
    if (stepInBar === 0) {
      pad.forEach((f, idx) => scheduleMusicVoice(f, 2.8, 'sine', 0.14, idx * 0.08));
    }
    if (stepInBar === 2) {
      scheduleMusicVoice(pad[3] * 2, 1.4, 'sine', 0.06, 0.1);
    }
  }

  musicStep = (musicStep + 1) % 64;
}

export function getStoredMusicVibe(): MusicVibe {
  const saved = readStorage(VIBE_STORAGE_KEY);
  if (saved === 'chill' || saved === 'arcade' || saved === 'cosmos') return saved;
  return currentVibe;
}

export function setStoredMusicVibe(vibe: MusicVibe): void {
  currentVibe = vibe;
  writeStorage(VIBE_STORAGE_KEY, vibe);
}

export function isVibeMusicMutedPref(): boolean {
  const saved = readStorage(MUSIC_MUTED_STORAGE_KEY);
  if (saved === '1') return true;
  if (saved === '0') return false;
  return musicMutedMemory;
}

export function setVibeMusicMutedPref(muted: boolean): void {
  musicMutedMemory = muted;
  writeStorage(MUSIC_MUTED_STORAGE_KEY, muted ? '1' : '0');
}

export function isBackgroundMusicPlaying(): boolean {
  return musicActive;
}

export function startBackgroundMusic(vibe?: MusicVibe): boolean {
  const nextVibe = vibe || getStoredMusicVibe();
  setStoredMusicVibe(nextVibe);

  const bus = getMusicBus();
  if (!bus) return false;
  if (bus.ctx.state === 'suspended') {
    bus.ctx.resume().catch(() => {});
  }

  if (musicBusGain) {
    musicBusGain.gain.cancelScheduledValues(bus.ctx.currentTime);
    musicBusGain.gain.setTargetAtTime(0.07, bus.ctx.currentTime, 0.15);
  }

  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }

  musicActive = true;
  tickVibeMusic();

  const intervalMs = nextVibe === 'arcade' ? 360 : nextVibe === 'cosmos' ? 750 : 620;
  musicTimer = setInterval(tickVibeMusic, intervalMs);
  return true;
}

export function stopBackgroundMusic(): void {
  musicActive = false;
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
  if (audioCtx && musicBusGain) {
    musicBusGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08);
  }
}

export function playSesaSound(effect: SoundEffect, enabled = true): void {
  if (!enabled) return;
  try {
    switch (effect) {
      case 'correct':
        playTone(523.25, 0.12, 0, 'triangle');
        playTone(659.25, 0.16, 0.09, 'triangle');
        break;
      case 'wrong':
        playTone(310, 0.14, 0, 'sine', 0.06);
        playTone(240, 0.2, 0.1, 'sine', 0.06);
        break;
      case 'diamond':
        playTone(784, 0.1, 0, 'triangle');
        playTone(987.77, 0.1, 0.08, 'triangle');
        playTone(1318.5, 0.22, 0.16, 'triangle');
        break;
      case 'levelUp':
      case 'chest':
        playTone(523.25, 0.12, 0, 'triangle');
        playTone(659.25, 0.12, 0.1, 'triangle');
        playTone(783.99, 0.12, 0.2, 'triangle');
        playTone(1046.5, 0.3, 0.3, 'triangle');
        break;
      case 'click':
        playTone(440, 0.05, 0, 'sine', 0.03);
        break;
    }
  } catch {
    // Ignore audio context restrictions
  }
}
