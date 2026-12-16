import { afterEach, describe, expect, it, vi } from 'vitest';
import { playSwitchSound, resetAudioContext } from '../utils/sound';

const originalAudioContext = (window as unknown as { AudioContext?: unknown }).AudioContext;
const originalWebkitAudioContext = (
  window as unknown as { webkitAudioContext?: unknown }
).webkitAudioContext;

function restoreAudioGlobals(): void {
  if (originalAudioContext === undefined) {
    delete (window as unknown as { AudioContext?: unknown }).AudioContext;
  } else {
    (window as unknown as { AudioContext?: unknown }).AudioContext = originalAudioContext;
  }

  if (originalWebkitAudioContext === undefined) {
    delete (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext;
  } else {
    (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext =
      originalWebkitAudioContext;
  }
}

function createFullMockAudioContext(options: { state?: AudioContextState; resumeResult?: unknown } = {}) {
  const createdOscillators: Array<{
    type: OscillatorType;
    startFreqs: number[];
    endFreqs: number[];
    connect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];
  const createdFilters: Array<{
    type: BiquadFilterType;
    frequencies: number[];
  }> = [];
  const createdBufferSources: Array<{
    buffer: unknown;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];

  const resume = vi.fn(() => options.resumeResult as Promise<void>);

  const ctx = {
    state: options.state ?? ('running' as AudioContextState),
    currentTime: 1.5,
    sampleRate: 44100,
    destination: {},
    resume,
    createOscillator: vi.fn(() => {
      const startFreqs: number[] = [];
      const endFreqs: number[] = [];
      const osc = {
        type: 'sine' as OscillatorType,
        frequency: {
          setValueAtTime: vi.fn((val: number) => startFreqs.push(val)),
          exponentialRampToValueAtTime: vi.fn((val: number) => endFreqs.push(val)),
        },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        startFreqs,
        endFreqs,
      };
      createdOscillators.push(osc);
      return osc;
    }),
    createGain: vi.fn(() => ({
      gain: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    })),
    createBiquadFilter: vi.fn(() => {
      const frequencies: number[] = [];
      const filter = {
        type: 'lowpass' as BiquadFilterType,
        frequency: {
          setValueAtTime: vi.fn((val: number) => frequencies.push(val)),
        },
        Q: {
          setValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        frequencies,
      };
      createdFilters.push(filter);
      return filter;
    }),
    createBuffer: vi.fn((_channels: number, length: number, _sampleRate: number) => ({
      getChannelData: vi.fn(() => new Float32Array(length)),
    })),
    createBufferSource: vi.fn(() => {
      const source = {
        buffer: null as unknown,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      createdBufferSources.push(source);
      return source;
    }),
  };

  return {
    ctx,
    resume,
    createdOscillators,
    createdFilters,
    createdBufferSources,
  };
}

describe('sound synthesizer', () => {
  afterEach(() => {
    resetAudioContext();
    restoreAudioGlobals();
  });

  it('never throws when AudioContext and webkitAudioContext are missing', () => {
    delete (window as unknown as { AudioContext?: unknown }).AudioContext;
    delete (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext;

    expect(() => {
      playSwitchSound('clicky-blue');
      playSwitchSound('tactile-brown');
      playSwitchSound('linear-red');
    }).not.toThrow();
  });

  it('never throws when AudioContext constructor throws', () => {
    (window as unknown as { AudioContext: unknown }).AudioContext = vi.fn(function () {
      throw new Error('AudioContext blocked');
    });

    expect(() => playSwitchSound('clicky-blue')).not.toThrow();
  });

  it('falls back to webkitAudioContext when AudioContext is absent', () => {
    delete (window as unknown as { AudioContext?: unknown }).AudioContext;
    const mock = createFullMockAudioContext();
    const webkitCtor = vi.fn(function () {
      return mock.ctx;
    });
    (window as unknown as { webkitAudioContext: unknown }).webkitAudioContext = webkitCtor;

    playSwitchSound('linear-red');
    expect(webkitCtor).toHaveBeenCalledTimes(1);
    expect(mock.createdOscillators).toHaveLength(1);
  });

  it('handles suspended AudioContext resume when returning undefined or rejected Promise', async () => {
    const undefinedResume = createFullMockAudioContext({
      state: 'suspended',
      resumeResult: undefined,
    });
    (window as unknown as { AudioContext: unknown }).AudioContext = vi.fn(function () {
      return undefinedResume.ctx;
    });
    expect(() => playSwitchSound('tactile-brown')).not.toThrow();
    expect(undefinedResume.resume).toHaveBeenCalledTimes(1);

    const rejectedResume = createFullMockAudioContext({
      state: 'suspended',
      resumeResult: Promise.reject(new Error('Autoplay blocked')),
    });
    (window as unknown as { AudioContext: unknown }).AudioContext = vi.fn(function () {
      return rejectedResume.ctx;
    });
    expect(() => playSwitchSound('tactile-brown')).not.toThrow();
    expect(rejectedResume.resume).toHaveBeenCalledTimes(1);
    await Promise.resolve();
  });

  it('works with minimal AudioContext mocks lacking createBuffer/createBiquadFilter', () => {
    const startMock = vi.fn();
    const stopMock = vi.fn();
    const connectGain = vi.fn();
    const minimalCtx = {
      state: 'running',
      currentTime: 0,
      destination: { id: 'dest' },
      createOscillator: vi.fn(() => ({
        type: 'sine',
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        start: startMock,
        stop: stopMock,
      })),
      createGain: vi.fn(() => ({
        gain: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: connectGain,
      })),
    };
    (window as unknown as { AudioContext: unknown }).AudioContext = vi.fn(function () {
      return minimalCtx;
    });

    expect(() => {
      playSwitchSound('clicky-blue');
      playSwitchSound('tactile-brown');
      playSwitchSound('linear-red');
    }).not.toThrow();

    expect(startMock).toHaveBeenCalledTimes(4);
    expect(stopMock).toHaveBeenCalledTimes(4);
    expect(connectGain).toHaveBeenCalledWith(minimalCtx.destination);
  });

  it('produces distinct acoustic profiles for clicky-blue, tactile-brown, and linear-red', () => {
    const blueMock = createFullMockAudioContext();
    (window as unknown as { AudioContext: unknown }).AudioContext = vi.fn(function () {
      return blueMock.ctx;
    });
    playSwitchSound('clicky-blue');
    expect(blueMock.createdOscillators).toHaveLength(2);
    expect(blueMock.createdOscillators[0].type).toBe('triangle');
    expect(blueMock.createdOscillators[0].startFreqs[0]).toBe(2400);
    expect(blueMock.createdOscillators[1].startFreqs[0]).toBe(1800);
    expect(blueMock.createdBufferSources).toHaveLength(1);
    expect(blueMock.createdFilters[0].type).toBe('bandpass');
    expect(blueMock.createdFilters[0].frequencies[0]).toBe(3200);

    const brownMock = createFullMockAudioContext();
    (window as unknown as { AudioContext: unknown }).AudioContext = vi.fn(function () {
      return brownMock.ctx;
    });
    playSwitchSound('tactile-brown');
    expect(brownMock.createdOscillators).toHaveLength(1);
    expect(brownMock.createdOscillators[0].type).toBe('triangle');
    expect(brownMock.createdOscillators[0].startFreqs[0]).toBe(850);
    expect(brownMock.createdBufferSources).toHaveLength(1);
    expect(brownMock.createdFilters[0].frequencies[0]).toBe(1500);

    const redMock = createFullMockAudioContext();
    (window as unknown as { AudioContext: unknown }).AudioContext = vi.fn(function () {
      return redMock.ctx;
    });
    playSwitchSound('linear-red');
    expect(redMock.createdOscillators).toHaveLength(1);
    expect(redMock.createdOscillators[0].type).toBe('sine');
    expect(redMock.createdOscillators[0].startFreqs[0]).toBe(340);
    expect(redMock.createdBufferSources).toHaveLength(0);
    expect(redMock.createdFilters[0].type).toBe('lowpass');
    expect(redMock.createdFilters[0].frequencies[0]).toBe(650);
  });

  it('reuses singleton AudioContext across calls and re-instantiates on resetAudioContext', () => {
    const mock = createFullMockAudioContext();
    const ctor = vi.fn(function () {
      return mock.ctx;
    });
    (window as unknown as { AudioContext: unknown }).AudioContext = ctor;

    playSwitchSound('clicky-blue');
    playSwitchSound('tactile-brown');
    expect(ctor).toHaveBeenCalledTimes(1);

    resetAudioContext();
    playSwitchSound('linear-red');
    expect(ctor).toHaveBeenCalledTimes(2);
  });

  it('falls back to 44100 Hz when AudioContext sampleRate is non-finite', () => {
    const mock = createFullMockAudioContext();
    mock.ctx.sampleRate = Infinity;
    (window as unknown as { AudioContext: unknown }).AudioContext = vi.fn(function () {
      return mock.ctx;
    });

    expect(() => playSwitchSound('clicky-blue')).not.toThrow();
    expect(mock.ctx.createBuffer).toHaveBeenCalledTimes(1);
    const [, frameCount, sampleRate] = mock.ctx.createBuffer.mock.calls[0];
    expect(sampleRate).toBe(44100);
    expect(Number.isFinite(frameCount)).toBe(true);
  });
});
