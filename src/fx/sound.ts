// Every sound is made here from oscillators and noise; there are no audio files.
// `render` takes any audio context, so a sound can also be drawn offline and measured.

import type { GameEvent } from '../game/engine';

export type SoundId = 'right' | 'wrong' | 'saved' | 'heart' | 'beat' | 'level' | 'boss' | 'begin' | 'take' | 'pact' | 'browse' | 'nudge' | 'over' | 'best' | 'combo';

interface Note {
  at?: number;
  from: number;
  to?: number;
  for: number;
  gain: number;
  wave?: OscillatorType;
}

function note(ctx: BaseAudioContext, out: AudioNode, start: number, n: Note) {
  const t = start + (n.at ?? 0);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = n.wave ?? 'triangle';
  osc.frequency.setValueAtTime(n.from, t);
  if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, t + n.for);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(n.gain, t + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + n.for);
  osc.connect(amp).connect(out);
  osc.start(t);
  osc.stop(t + n.for + 0.02);
}

function noise(ctx: BaseAudioContext, out: AudioNode, start: number, seconds: number, gain: number, from: number, to: number) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  source.connect(filter).connect(amp).connect(out);
  source.start(start);
}

/** A pentatonic scale: any row of its notes sounds good together. */
const scale = (step: number) => 392 * 2 ** ([0, 2, 4, 7, 9][step % 5] / 12 + Math.floor(step / 5));

export function render(ctx: BaseAudioContext, out: AudioNode, t: number, id: SoundId, step = 0) {
  const play = (...notes: Note[]) => notes.forEach((n) => note(ctx, out, t, n));
  switch (id) {
    case 'right': {
      const f = scale(Math.min(step, 14));
      noise(ctx, out, t, 0.09, 0.12, 1200, 4200);
      play({ from: f, for: 0.16, gain: 0.22 }, { at: 0.05, from: f * 1.5, for: 0.22, gain: 0.14, wave: 'sine' });
      break;
    }
    case 'combo':
      play(...[0, 2, 4, 5].map((s, i) => ({ at: 0.05 + i * 0.05, from: scale(s) * 1.5, for: 0.2, gain: 0.14 })));
      break;
    case 'wrong':
      noise(ctx, out, t, 0.22, 0.4, 900, 160);
      play({ from: 190, to: 62, for: 0.32, gain: 0.34, wave: 'square' }, { from: 128, to: 44, for: 0.4, gain: 0.4, wave: 'sine' });
      break;
    case 'saved':
      noise(ctx, out, t, 0.12, 0.2, 3000, 5000);
      play({ from: 880, for: 0.3, gain: 0.2, wave: 'square' }, { from: 1318, for: 0.45, gain: 0.14, wave: 'sine' });
      break;
    case 'heart':
      play({ at: 0.1, from: 523, for: 0.16, gain: 0.2, wave: 'sine' }, { at: 0.22, from: 784, for: 0.32, gain: 0.22, wave: 'sine' });
      break;
    case 'beat':
      play({ from: 82, to: 44, for: 0.14, gain: 0.55, wave: 'sine' }, { at: 0.17, from: 70, to: 40, for: 0.16, gain: 0.42, wave: 'sine' });
      break;
    case 'level':
      play(...[0, 2, 3, 5].map((s, i) => ({ at: i * 0.09, from: scale(s), for: 0.34, gain: 0.2 })));
      break;
    case 'boss':
      play(
        { from: 98, to: 92, for: 0.5, gain: 0.3, wave: 'sawtooth' },
        { at: 0.32, from: 78, to: 73, for: 0.8, gain: 0.34, wave: 'sawtooth' },
        { at: 0.32, from: 39, for: 0.8, gain: 0.4, wave: 'sine' },
      );
      break;
    case 'begin':
      noise(ctx, out, t, 0.2, 0.16, 500, 3200);
      play({ from: 330, for: 0.12, gain: 0.18 }, { at: 0.1, from: 494, for: 0.2, gain: 0.18 });
      break;
    case 'take':
      noise(ctx, out, t, 0.1, 0.16, 1500, 5000);
      play(...[0, 4, 7].map((s, i) => ({ at: i * 0.06, from: scale(s), for: 0.4, gain: 0.16 })));
      break;
    case 'pact':
      play({ from: 147, for: 0.7, gain: 0.26, wave: 'sawtooth' }, { from: 208, for: 0.7, gain: 0.18, wave: 'sawtooth' }, { at: 0.18, from: 587, to: 580, for: 0.8, gain: 0.12, wave: 'sine' });
      break;
    case 'browse':
      noise(ctx, out, t, 0.08, 0.2, 1800, 900);
      break;
    case 'nudge':
      play({ from: 300, to: 240, for: 0.12, gain: 0.16 }, { at: 0.1, from: 240, to: 330, for: 0.16, gain: 0.16 });
      break;
    case 'over':
      play(...[392, 330, 262, 196].map((f, i) => ({ at: 0.25 + i * 0.17, from: f, to: f * 0.97, for: 0.36, gain: 0.2 })));
      break;
    case 'best':
      play(...[0, 2, 4, 5, 7, 9, 10].map((s, i) => ({ at: 0.3 + i * 0.08, from: scale(s), for: 0.4, gain: 0.16 })));
      break;
  }
}

const VIBRATION: Partial<Record<SoundId, number | number[]>> = {
  right: 12,
  combo: [12, 30, 22],
  wrong: [70, 40, 130],
  saved: [30, 30, 30],
  heart: [15, 60, 25],
  beat: [22, 120, 16],
  level: [20, 50, 20, 50, 60],
  boss: [120, 80, 200],
  take: [15, 40, 30],
  pact: [60, 40, 60],
};

export const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;

export interface Senses {
  sound: boolean;
  vibration: boolean;
}

let ctx: AudioContext | null = null;
let master: AudioNode | null = null;

/** Browsers allow sound only after the player touches the page: call it from a pointer or key event. */
export function wakeSound() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const limiter = ctx.createDynamicsCompressor();
      const volume = ctx.createGain();
      volume.gain.value = 1.1;
      limiter.connect(volume).connect(ctx.destination);
      master = limiter;
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    // No audio on this device: the game is silent.
  }
}

export function sense(senses: Senses, id: SoundId, step = 0) {
  if (senses.sound && ctx && master && ctx.state === 'running') render(ctx, master, ctx.currentTime + 0.005, id, step);
  if (senses.vibration && canVibrate && VIBRATION[id]) navigator.vibrate(VIBRATION[id]);
}

/** The sounds an event of the game makes. */
export function soundsFor(e: GameEvent, streak: number): { id: SoundId; step?: number }[] {
  switch (e.type) {
    case 'right':
      return e.comboUp ? [{ id: 'right', step: streak }, { id: 'combo' }] : [{ id: 'right', step: streak }];
    case 'wrong':
      return [{ id: e.saved ? 'saved' : 'wrong' }];
    case 'healed':
      return [{ id: 'heart' }];
    case 'level':
      return [{ id: 'level' }];
    case 'took':
      return [{ id: e.deal.curse ? 'pact' : 'take' }];
    case 'found':
      return [{ id: 'combo' }];
    case 'browse':
      return [{ id: 'browse' }];
    case 'begin':
      return [{ id: 'begin' }];
    case 'nudge':
      return [{ id: 'nudge' }];
    case 'over':
      return [{ id: e.newBest ? 'best' : 'over' }];
  }
}
