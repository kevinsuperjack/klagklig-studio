import '@testing-library/jest-dom/vitest';
import React, {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Global Telemetry Helpers for Opaque-Box Audio & Download Assertions
// ---------------------------------------------------------------------------

export interface AudioTelemetryEvent {
  type:
    | 'constructor'
    | 'resume'
    | 'close'
    | 'createOscillator'
    | 'createGain'
    | 'createBiquadFilter'
    | 'createBuffer'
    | 'createBufferSource'
    | 'oscillatorType'
    | 'frequency';
  detail?: string | number;
}

export interface DownloadTelemetryRecord {
  download: string;
  href: string;
}

declare global {
  var __e2eAudioEvents: AudioTelemetryEvent[];
  var __e2eDownloads: DownloadTelemetryRecord[];
}

globalThis.__e2eAudioEvents = [];
globalThis.__e2eDownloads = [];

function recordAudioEvent(event: AudioTelemetryEvent) {
  globalThis.__e2eAudioEvents.push(event);
}

// ---------------------------------------------------------------------------
// 1. DOM & Browser Environment Polyfills (jsdom)
// ---------------------------------------------------------------------------

class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;
}

function createDefaultMatchMedia() {
  return vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

function installWindowShims() {
  if (typeof window === 'undefined') return;

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: createDefaultMatchMedia(),
  });

  Object.defineProperty(window, 'scrollTo', {
    writable: true,
    configurable: true,
    value: vi.fn(),
  });

  Object.defineProperty(window, 'open', {
    writable: true,
    configurable: true,
    value: vi.fn(() => null),
  });
}

installWindowShims();

if (typeof Element !== 'undefined') {
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    writable: true,
    configurable: true,
    value: vi.fn(),
  });
}

if (typeof HTMLAnchorElement !== 'undefined') {
  const originalAnchorClick = HTMLAnchorElement.prototype.click;
  Object.defineProperty(HTMLAnchorElement.prototype, 'click', {
    configurable: true,
    writable: true,
    value: function patchedAnchorClick(this: HTMLAnchorElement) {
      if (this.hasAttribute('download')) {
        globalThis.__e2eDownloads.push({
          download: this.getAttribute('download') ?? '',
          href: this.getAttribute('href') ?? '',
        });
        return;
      }
      return originalAnchorClick.call(this);
    },
  });
}

function installUrlAndClipboardShims() {
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn(() => 'blob:mock-object-url'),
  });

  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn(),
  });

  if (typeof navigator !== 'undefined') {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      writable: true,
      value: {
        writeText: vi.fn(() => Promise.resolve()),
        readText: vi.fn(() => Promise.resolve('')),
      },
    });
  }
}

installUrlAndClipboardShims();

if (typeof globalThis.Worker === 'undefined') {
  class MockWorker {
    onmessage: ((event: MessageEvent) => void) | null = null;
    onerror: ((event: ErrorEvent) => void) | null = null;
    postMessage = vi.fn();
    terminate = vi.fn();
    addEventListener = vi.fn();
    removeEventListener = vi.fn();
    dispatchEvent = vi.fn(() => false);
  }
  globalThis.Worker = MockWorker as unknown as typeof Worker;
}

// ---------------------------------------------------------------------------
// 2. HTMLCanvasElement Shims (PNG Snapshot & 2D/WebGL Context)
// ---------------------------------------------------------------------------

export const MOCK_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function createDefaultToDataUrl() {
  return vi.fn((type = 'image/png') =>
    type === 'image/png' ? MOCK_PNG_DATA_URL : `data:${type};base64,MOCK`
  );
}

function createDefaultToBlob() {
  return vi.fn((cb: BlobCallback, type = 'image/png') => {
    cb(new Blob(['mock-canvas'], { type }));
  });
}

function createDefaultGetContext() {
  return vi.fn((contextId: string) => {
    if (contextId === '2d') {
      return {
        canvas: document.createElement('canvas'),
        fillRect: vi.fn(),
        clearRect: vi.fn(),
        getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })),
        putImageData: vi.fn(),
        drawImage: vi.fn(),
        measureText: vi.fn(() => ({ width: 10 })),
      };
    }
    if (contextId === 'webgl' || contextId === 'webgl2' || contextId === 'experimental-webgl') {
      return {
        canvas: document.createElement('canvas'),
        getParameter: vi.fn(() => 16),
        getExtension: vi.fn(() => ({})),
        isContextLost: vi.fn(() => false),
      };
    }
    return null;
  });
}

function installCanvasShims() {
  if (typeof HTMLCanvasElement === 'undefined') return;

  Object.defineProperty(HTMLCanvasElement.prototype, 'toDataURL', {
    configurable: true,
    writable: true,
    value: createDefaultToDataUrl(),
  });

  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    configurable: true,
    writable: true,
    value: createDefaultToBlob(),
  });

  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    writable: true,
    value: createDefaultGetContext(),
  });
}

installCanvasShims();

// ---------------------------------------------------------------------------
// 3. Web Audio API Spy-Friendly Shim (sound.ts)
// ---------------------------------------------------------------------------

function createAudioParamMock(initial = 0, trackFrequency = false) {
  let currentValue = initial;
  return {
    get value() {
      return currentValue;
    },
    set value(next: number) {
      currentValue = next;
      if (trackFrequency) {
        recordAudioEvent({ type: 'frequency', detail: next });
      }
    },
    setValueAtTime: vi.fn((val: number) => {
      currentValue = val;
      if (trackFrequency) {
        recordAudioEvent({ type: 'frequency', detail: val });
      }
    }),
    linearRampToValueAtTime: vi.fn((val: number) => {
      currentValue = val;
      if (trackFrequency) {
        recordAudioEvent({ type: 'frequency', detail: val });
      }
    }),
    exponentialRampToValueAtTime: vi.fn((val: number) => {
      currentValue = val;
      if (trackFrequency) {
        recordAudioEvent({ type: 'frequency', detail: val });
      }
    }),
    setTargetAtTime: vi.fn((val: number) => {
      currentValue = val;
      if (trackFrequency) {
        recordAudioEvent({ type: 'frequency', detail: val });
      }
    }),
    cancelScheduledValues: vi.fn(),
  };
}

export class MockAudioContext {
  currentTime = 0;
  sampleRate = 44100;
  state: AudioContextState = 'running';
  destination = {};

  constructor() {
    recordAudioEvent({ type: 'constructor' });
  }

  resume(): Promise<void> {
    recordAudioEvent({ type: 'resume' });
    return Promise.resolve();
  }

  close(): Promise<void> {
    recordAudioEvent({ type: 'close' });
    return Promise.resolve();
  }

  createOscillator() {
    recordAudioEvent({ type: 'createOscillator' });
    let oscType: OscillatorType = 'sine';
    return {
      get type() {
        return oscType;
      },
      set type(next: OscillatorType) {
        oscType = next;
        recordAudioEvent({ type: 'oscillatorType', detail: next });
      },
      frequency: createAudioParamMock(440, true),
      detune: createAudioParamMock(0),
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      onended: null,
    };
  }

  createGain() {
    recordAudioEvent({ type: 'createGain' });
    return {
      gain: createAudioParamMock(1),
      connect: vi.fn(),
      disconnect: vi.fn(),
    };
  }

  createBiquadFilter() {
    recordAudioEvent({ type: 'createBiquadFilter' });
    return {
      type: 'lowpass' as BiquadFilterType,
      frequency: createAudioParamMock(1000, true),
      Q: createAudioParamMock(1),
      gain: createAudioParamMock(0),
      connect: vi.fn(),
      disconnect: vi.fn(),
    };
  }

  createBuffer(channels: number, length: number, sampleRate: number) {
    recordAudioEvent({ type: 'createBuffer', detail: length });
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      duration: length / sampleRate,
      getChannelData: vi.fn(() => new Float32Array(length)),
    };
  }

  createBufferSource() {
    recordAudioEvent({ type: 'createBufferSource' });
    return {
      buffer: null,
      loop: false,
      playbackRate: createAudioParamMock(1),
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      onended: null,
    };
  }
}

const initialMockAudioPrototypeDescriptors = Object.getOwnPropertyDescriptors(
  MockAudioContext.prototype
);

function resetMockAudioPrototype() {
  for (const key of Reflect.ownKeys(MockAudioContext.prototype)) {
    if (!(key in initialMockAudioPrototypeDescriptors) && !Object.prototype.hasOwnProperty.call(initialMockAudioPrototypeDescriptors, key)) {
      try {
        delete (MockAudioContext.prototype as unknown as Record<PropertyKey, unknown>)[key];
      } catch {
        // Ignore non-configurable built-ins if any
      }
    }
  }
  Object.defineProperties(MockAudioContext.prototype, initialMockAudioPrototypeDescriptors);
}

function installAudioShims() {
  resetMockAudioPrototype();
  if (typeof window === 'undefined') return;
  Object.defineProperty(window, 'AudioContext', {
    configurable: true,
    writable: true,
    value: MockAudioContext,
  });
  Object.defineProperty(window, 'webkitAudioContext', {
    configurable: true,
    writable: true,
    value: MockAudioContext,
  });
}

installAudioShims();

// ---------------------------------------------------------------------------
// 4. External WebGL Library Shims (@react-three/fiber, @react-three/drei, troika)
//    NOTE: Internal src/** modules are NEVER mocked.
// ---------------------------------------------------------------------------

function createMockR3FState(canvasEl: HTMLCanvasElement) {
  const camera = new THREE.PerspectiveCamera(36, 4 / 3, 0.1, 50);
  camera.position.set(0, 1.9, 3.8);
  const scene = new THREE.Scene();
  const state: Record<string, unknown> = {
    gl: {
      domElement: canvasEl,
      render: vi.fn(),
      dispose: vi.fn(),
      setSize: vi.fn(),
      setPixelRatio: vi.fn(),
      shadowMap: { enabled: true },
    },
    camera,
    scene,
    clock: new THREE.Clock(),
    size: { width: 800, height: 600, top: 0, left: 0 },
    viewport: {
      width: 800,
      height: 600,
      initialDpr: 1,
      dpr: 1,
      factor: 1,
      distance: 5,
      aspect: 800 / 600,
      getCurrentViewport: () => ({
        width: 800,
        height: 600,
        factor: 1,
        distance: 5,
        aspect: 800 / 600,
      }),
    },
    controls: null,
    invalidate: vi.fn(),
    advance: vi.fn(),
    set: vi.fn(),
    get: () => state,
  };
  return state;
}

const R3FContext = createContext<Record<string, unknown> | null>(null);

vi.mock('@react-three/fiber', () => {
  const Canvas = forwardRef<
    HTMLCanvasElement,
    {
      children?: React.ReactNode;
      className?: string;
      style?: React.CSSProperties;
      onCreated?: (state: Record<string, unknown>) => void;
    }
  >(function MockCanvas({ children, className, style, onCreated }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const createdFiredRef = useRef(false);
    const [state] = React.useState(() =>
      createMockR3FState(
        typeof document !== 'undefined'
          ? document.createElement('canvas')
          : ({} as HTMLCanvasElement)
      )
    );

    useImperativeHandle(ref, () => canvasRef.current as HTMLCanvasElement);

    useEffect(() => {
      if (canvasRef.current) {
        (state.gl as { domElement: HTMLCanvasElement }).domElement = canvasRef.current;
      }
      if (!createdFiredRef.current) {
        createdFiredRef.current = true;
        onCreated?.(state);
      }
    }, [onCreated, state]);

    return React.createElement(
      R3FContext.Provider,
      { value: state },
      React.createElement(
        'div',
        { 'data-testid': 'r3f-canvas-container', className, style },
        React.createElement('canvas', {
          ref: canvasRef,
          'data-testid': 'r3f-canvas',
          width: 800,
          height: 600,
        }),
        React.createElement(
          'div',
          {
            'data-testid': 'r3f-scene-graph',
            'aria-hidden': 'true',
            style: { display: 'none' },
          },
          children
        )
      )
    );
  });

  const useThree = (selector?: (state: Record<string, unknown>) => unknown) => {
    const ctx =
      useContext(R3FContext) ??
      createMockR3FState(
        typeof document !== 'undefined'
          ? document.createElement('canvas')
          : ({} as HTMLCanvasElement)
      );
    return selector ? selector(ctx) : ctx;
  };

  const useFrame = vi.fn();
  const extend = vi.fn();

  return { Canvas, useThree, useFrame, extend };
});

vi.mock('@react-three/drei', () => {
  const OrbitControls = forwardRef<Record<string, unknown>, Record<string, unknown>>(
    function MockOrbitControls(_props, ref) {
      useImperativeHandle(ref, () => ({
        target: new THREE.Vector3(0, 0, 0),
        object: new THREE.PerspectiveCamera(36, 4 / 3, 0.1, 50),
        update: vi.fn(),
        reset: vi.fn(),
        saveState: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));
      return null;
    }
  );

  const Environment = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children);

  const Lightformer = () => null;
  const ContactShadows = () => null;
  const PerspectiveCamera = () => null;

  const Text = ({
    children,
    font,
    color,
  }: {
    children?: React.ReactNode;
    font?: string;
    color?: string;
  }) =>
    React.createElement(
      'span',
      { 'data-testid': 'drei-text', 'data-font': font ?? '', 'data-color': color ?? '' },
      children
    );

  const RoundedBox = forwardRef<HTMLDivElement, { children?: React.ReactNode }>(
    function MockRoundedBox({ children }, ref) {
      return React.createElement('div', { ref, 'data-testid': 'drei-rounded-box' }, children);
    }
  );

  const PassThrough = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children);

  const useTexture = vi.fn(() => ({}));
  const useGLTF = Object.assign(
    vi.fn(() => ({ scene: new THREE.Group(), nodes: {}, materials: {} })),
    { preload: vi.fn() }
  );

  return {
    OrbitControls,
    Environment,
    Lightformer,
    ContactShadows,
    PerspectiveCamera,
    Text,
    RoundedBox,
    Center: PassThrough,
    Float: PassThrough,
    Html: PassThrough,
    Stage: PassThrough,
    PresentationControls: PassThrough,
    useTexture,
    useGLTF,
  };
});

vi.mock('troika-three-text', () => {
  class MockTroikaText extends THREE.Object3D {
    text = '';
    font = '';
    fontSize = 1;
    color = 0xffffff;
    sync = vi.fn((cb?: () => void) => cb?.());
    dispose = vi.fn();
  }
  return {
    Text: MockTroikaText,
    preloadFont: vi.fn((_opts: unknown, cb?: () => void) => cb?.()),
    getTextRenderInfo: vi.fn(() => ({ ascender: 0.8, descender: -0.2, lineHeight: 1.1 })),
  };
});

// ---------------------------------------------------------------------------
// 5. Per-Test State Reset (Prevents Failure-Injection Leakage Across Tests)
// ---------------------------------------------------------------------------

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  if (typeof window !== 'undefined' && window.history?.replaceState) {
    window.history.replaceState(null, '', '/');
  }
  installWindowShims();
  installUrlAndClipboardShims();
  installCanvasShims();
  installAudioShims();
  globalThis.__e2eAudioEvents = [];
  globalThis.__e2eDownloads = [];
});
