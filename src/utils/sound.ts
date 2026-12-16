import type { SwitchType } from '../types/customizer';

let audioCtx: AudioContext | null = null;
let audioCtxCtor: unknown = null;

function resolveAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function getAudioContext(): AudioContext | null {
  const Ctor = resolveAudioContextCtor();
  if (!Ctor) {
    audioCtx = null;
    audioCtxCtor = null;
    return null;
  }

  try {
    if (!audioCtx || audioCtxCtor !== Ctor || audioCtx.state === 'closed') {
      audioCtx = new Ctor();
      audioCtxCtor = Ctor;
    }
    if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      void Promise.resolve(audioCtx.resume()).catch(() => {});
    }
    return audioCtx;
  } catch {
    audioCtx = null;
    audioCtxCtor = null;
    return null;
  }
}

export function resetAudioContext(): void {
  audioCtx = null;
  audioCtxCtor = null;
}

function scheduleTone(
  ctx: AudioContext,
  options: {
    type: OscillatorType;
    startFreq: number;
    endFreq: number;
    startTime: number;
    duration: number;
    peakGain: number;
    lowpassHz?: number;
  },
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = options.startTime;
  const end = start + Math.max(0.005, options.duration);

  osc.type = options.type;
  osc.frequency?.setValueAtTime?.(Math.max(1, options.startFreq), start);
  osc.frequency?.exponentialRampToValueAtTime?.(Math.max(1, options.endFreq), end);

  const safeGain = Math.max(0.0005, options.peakGain);
  gain.gain?.setValueAtTime?.(0.0001, start);
  gain.gain?.exponentialRampToValueAtTime?.(safeGain, start + 0.002);
  gain.gain?.exponentialRampToValueAtTime?.(0.0001, end);

  if (options.lowpassHz && typeof ctx.createBiquadFilter === 'function') {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency?.setValueAtTime?.(Math.max(20, options.lowpassHz), start);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(ctx.destination);
  osc.start?.(start);
  osc.stop?.(end + 0.005);
}

function scheduleNoiseBurst(
  ctx: AudioContext,
  options: {
    startTime: number;
    duration: number;
    filterType: BiquadFilterType;
    frequencyHz: number;
    q: number;
    peakGain: number;
  },
): void {
  if (
    typeof ctx.createBuffer !== 'function' ||
    typeof ctx.createBufferSource !== 'function'
  ) {
    return;
  }

  const sampleRate =
    typeof ctx.sampleRate === 'number' &&
    Number.isFinite(ctx.sampleRate) &&
    ctx.sampleRate > 0
      ? ctx.sampleRate
      : 44100;
  const frameCount = Math.max(1, Math.floor(sampleRate * options.duration));
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);

  if (typeof buffer.getChannelData === 'function') {
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const gain = ctx.createGain();
  const start = options.startTime;
  const end = start + Math.max(0.004, options.duration);
  gain.gain?.setValueAtTime?.(Math.max(0.0005, options.peakGain), start);
  gain.gain?.exponentialRampToValueAtTime?.(0.0001, end);

  if (typeof ctx.createBiquadFilter === 'function') {
    const filter = ctx.createBiquadFilter();
    filter.type = options.filterType;
    filter.frequency?.setValueAtTime?.(Math.max(20, options.frequencyHz), start);
    filter.Q?.setValueAtTime?.(options.q, start);
    source.connect(filter);
    filter.connect(gain);
  } else {
    source.connect(gain);
  }

  gain.connect(ctx.destination);
  source.start?.(start);
  source.stop?.(end + 0.002);
}

export function playSwitchSound(switchType: SwitchType): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;

    switch (switchType) {
      case 'clicky-blue': {
        scheduleNoiseBurst(ctx, {
          startTime: now,
          duration: 0.015,
          filterType: 'bandpass',
          frequencyHz: 3200,
          q: 2.5,
          peakGain: 0.18,
        });
        scheduleTone(ctx, {
          type: 'triangle',
          startFreq: 2400,
          endFreq: 900,
          startTime: now,
          duration: 0.022,
          peakGain: 0.22,
        });
        scheduleTone(ctx, {
          type: 'triangle',
          startFreq: 1800,
          endFreq: 700,
          startTime: now + 0.028,
          duration: 0.018,
          peakGain: 0.14,
        });
        break;
      }

      case 'tactile-brown': {
        scheduleNoiseBurst(ctx, {
          startTime: now,
          duration: 0.012,
          filterType: 'bandpass',
          frequencyHz: 1500,
          q: 1.6,
          peakGain: 0.08,
        });
        scheduleTone(ctx, {
          type: 'triangle',
          startFreq: 850,
          endFreq: 320,
          startTime: now,
          duration: 0.028,
          peakGain: 0.18,
        });
        break;
      }

      case 'linear-red': {
        scheduleTone(ctx, {
          type: 'sine',
          startFreq: 340,
          endFreq: 110,
          startTime: now,
          duration: 0.026,
          peakGain: 0.14,
          lowpassHz: 650,
        });
        break;
      }
    }
  } catch {
    // Safe fallback for blocked or mocked Web Audio contexts
  }
}
