import {
  createRef,
  forwardRef,
  useEffect,
  useImperativeHandle,
  type ReactNode,
} from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  frameCallbacks,
  mockOrbitReset,
  mockPlaySwitchSound,
  canvasMockState,
} = vi.hoisted(() => ({
  frameCallbacks: new Set<
    (state: { clock: { elapsedTime: number } }, delta: number) => void
  >(),
  mockOrbitReset: vi.fn(),
  mockPlaySwitchSound: vi.fn(),
  canvasMockState: {
    shouldThrow: false,
    lastDataUrl: 'data:image/png;base64,MOCK_PNG_DATA',
    lastCanvasElement: null as HTMLCanvasElement | null,
  },
}));

vi.mock('../utils/sound', () => ({
  playSwitchSound: mockPlaySwitchSound,
  resetAudioContext: vi.fn(),
}));

vi.mock('@react-three/fiber', () => {
  interface MockCanvasProps {
    children?: ReactNode;
    onCreated?: (state: {
      gl: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.Camera;
    }) => void;
  }

  function Canvas({ children, onCreated }: MockCanvasProps) {
    if (canvasMockState.shouldThrow) {
      throw new Error('Simulated WebGL context creation failure');
    }

    const canvasRef = createRef<HTMLCanvasElement>();

    useEffect(() => {
      const domElement = canvasRef.current;
      if (!domElement) return;
      canvasMockState.lastCanvasElement = domElement;

      Object.defineProperty(domElement, 'toDataURL', {
        configurable: true,
        value: vi.fn(() => canvasMockState.lastDataUrl),
      });

      const fakeGl = {
        domElement,
        render: vi.fn(),
        toneMapping: THREE.NoToneMapping,
        toneMappingExposure: 1,
      } as unknown as THREE.WebGLRenderer;

      onCreated?.({
        gl: fakeGl,
        scene: new THREE.Scene(),
        camera: new THREE.PerspectiveCamera(),
      });
    }, [canvasRef, onCreated]);

    return (
      <div data-testid="r3f-canvas">
        <canvas ref={canvasRef} data-testid="r3f-webgl-canvas" />
        {children}
      </div>
    );
  }

  function useFrame(
    callback: (state: { clock: { elapsedTime: number } }, delta: number) => void,
  ): null {
    useEffect(() => {
      frameCallbacks.add(callback);
      return () => {
        frameCallbacks.delete(callback);
      };
    }, [callback]);
    return null;
  }

  function useThree() {
    return {
      gl: { domElement: canvasMockState.lastCanvasElement, render: vi.fn() },
      scene: new THREE.Scene(),
      camera: new THREE.PerspectiveCamera(),
      invalidate: vi.fn(),
    };
  }

  return { Canvas, useFrame, useThree };
});

vi.mock('@react-three/drei', () => {
  interface MockEnvProps {
    children?: ReactNode;
    resolution?: number;
    frames?: number;
    preset?: string;
    files?: string | string[];
  }

  function Environment({ children, resolution, frames, preset, files }: MockEnvProps) {
    return (
      <div
        data-testid="drei-environment"
        data-resolution={resolution}
        data-frames={frames}
        data-preset={preset}
        data-files={typeof files === 'string' ? files : undefined}
      >
        {children}
      </div>
    );
  }

  interface MockLightformerProps {
    form?: string;
    intensity?: number;
    color?: string;
  }

  function Lightformer({ form, intensity, color }: MockLightformerProps) {
    return (
      <div
        data-testid="drei-lightformer"
        data-form={form}
        data-intensity={intensity}
        data-color={color}
      />
    );
  }

  interface MockOrbitProps {
    autoRotate?: boolean;
  }

  const OrbitControls = forwardRef<
    {
      reset: () => void;
      update: () => void;
      saveState: () => void;
      target: THREE.Vector3;
      object: { position: THREE.Vector3 };
    },
    MockOrbitProps
  >(function MockOrbitControls({ autoRotate }, ref) {
    useImperativeHandle(ref, () => ({
      reset: mockOrbitReset,
      update: vi.fn(),
      saveState: vi.fn(),
      target: new THREE.Vector3(),
      object: { position: new THREE.Vector3() },
    }));

    return (
      <div
        data-testid="drei-orbit-controls"
        data-auto-rotate={String(Boolean(autoRotate))}
      />
    );
  });

  function ContactShadows() {
    return <div data-testid="drei-contact-shadows" />;
  }

  interface MockTextProps {
    children?: ReactNode;
    font?: string;
    color?: string;
    fontSize?: number;
    maxWidth?: number;
    whiteSpace?: string;
  }

  function Text({
    children,
    font,
    color,
    fontSize,
    maxWidth,
    whiteSpace,
  }: MockTextProps) {
    return (
      <div
        data-testid="drei-text"
        data-font={font}
        data-color={color}
        data-font-size={fontSize}
        data-max-width={maxWidth}
        data-white-space={whiteSpace}
      >
        {children}
      </div>
    );
  }

  return {
    Environment,
    Lightformer,
    OrbitControls,
    ContactShadows,
    Text,
  };
});

import { CustomizerCanvas } from '../components/canvas/CustomizerCanvas';
import { FidgetBarModel } from '../components/canvas/models/FidgetBarModel';
import { NameKeychainModel } from '../components/canvas/models/NameKeychainModel';
import { NfcBadgeModel } from '../components/canvas/models/NfcBadgeModel';
import { SingleClickerModel } from '../components/canvas/models/SingleClickerModel';
import { CharmMesh } from '../components/canvas/models/parts/CharmMesh';
import { DeskStandMesh } from '../components/canvas/models/parts/DeskStandMesh';
import { FilamentMaterial } from '../components/canvas/models/parts/FilamentMaterial';
import { KeycapMesh } from '../components/canvas/models/parts/KeycapMesh';
import { KeyringMesh } from '../components/canvas/models/parts/KeyringMesh';
import { RaisedText3D } from '../components/canvas/models/parts/RaisedText3D';
import {
  FILAMENT_FINISH_MAP,
  FONT_OPTION_MAP,
  HARDWARE_FINISH_MAP,
  PRODUCT_TEMPLATES,
  PRODUCT_TEMPLATE_MAP,
  SWITCH_SPEC_MAP,
} from '../data/catalog';
import type {
  CharmIcon,
  CustomConfig,
  CustomizerCanvasHandle,
  FontId,
  HardwareFinish,
  KeycapShape,
  ProductTemplateId,
} from '../types/customizer';
import {
  createCrownShape,
  createHeartShape,
  createRoundedRectShape,
  createStandWedgeShape,
} from '../utils/geometry';

function advanceFrames(count: number, delta = 0.016): void {
  for (let i = 0; i < count; i += 1) {
    frameCallbacks.forEach((cb) => {
      cb({ clock: { elapsedTime: (i + 1) * delta } }, delta);
    });
  }
}

const originalConsoleError = console.error;
let allowBoundaryLogs = false;

beforeEach(() => {
  allowBoundaryLogs = false;
  canvasMockState.shouldThrow = false;
  canvasMockState.lastDataUrl = 'data:image/png;base64,MOCK_PNG_DATA';
  canvasMockState.lastCanvasElement = null;
  frameCallbacks.clear();
  mockOrbitReset.mockClear();
  mockPlaySwitchSound.mockClear();

  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    const first = String(args[0] ?? '');
    if (
      first.includes('is using incorrect casing') ||
      first.includes('is unrecognized in this browser') ||
      first.includes('React does not recognize the')
    ) {
      return;
    }
    if (
      allowBoundaryLogs &&
      (first.includes('Simulated WebGL context creation failure') ||
        first.includes('The above error occurred in'))
    ) {
      return;
    }
    originalConsoleError(...args);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('CustomizerCanvas & Offline StudioLighting', () => {
  it('renders offline Environment with Lightformers (no preset/files) and dimensions badge', () => {
    const config = PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig;
    render(<CustomizerCanvas config={config} />);

    const env = screen.getByTestId('drei-environment');
    expect(env.getAttribute('data-preset')).toBeNull();
    expect(env.getAttribute('data-files')).toBeNull();
    expect(env.getAttribute('data-resolution')).toBe('256');
    expect(env.getAttribute('data-frames')).toBe('1');
    expect(screen.getAllByTestId('drei-lightformer').length).toBeGreaterThanOrEqual(4);
    expect(screen.getByTestId('canvas-dimensions-badge')).toHaveTextContent(
      PRODUCT_TEMPLATE_MAP['single-clicker'].dimensionsMm,
    );
  });

  it('shows Test Click button ONLY for single-clicker and fidget-bar', () => {
    const { rerender } = render(
      <CustomizerCanvas config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig} />,
    );
    expect(screen.getByRole('button', { name: /test click/i })).toBeInTheDocument();

    rerender(
      <CustomizerCanvas config={PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig} />,
    );
    expect(screen.getByRole('button', { name: /test click/i })).toBeInTheDocument();

    rerender(
      <CustomizerCanvas config={PRODUCT_TEMPLATE_MAP['name-keychain'].defaultConfig} />,
    );
    expect(screen.queryByRole('button', { name: /test click/i })).not.toBeInTheDocument();

    rerender(
      <CustomizerCanvas config={PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig} />,
    );
    expect(screen.queryByRole('button', { name: /test click/i })).not.toBeInTheDocument();
  });

  it('wires toolbar controls and imperative CustomizerCanvasHandle methods', () => {
    const ref = createRef<CustomizerCanvasHandle>();
    const onTestClick = vi.fn();
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    render(
      <CustomizerCanvas
        ref={ref}
        config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig}
        onTestClick={onTestClick}
      />,
    );

    const orbit = screen.getByTestId('drei-orbit-controls');
    expect(orbit.getAttribute('data-auto-rotate')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: /toggle auto-rotate/i }));
    expect(screen.getByTestId('drei-orbit-controls').getAttribute('data-auto-rotate')).toBe(
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: /reset camera/i }));
    expect(mockOrbitReset).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /test click/i }));
    expect(onTestClick).toHaveBeenCalledTimes(1);
    expect(mockPlaySwitchSound).toHaveBeenCalledWith('clicky-blue');

    expect(ref.current).not.toBeNull();
    expect(ref.current?.captureSnapshot()).toBe('data:image/png;base64,MOCK_PNG_DATA');

    act(() => {
      ref.current?.resetCamera();
    });
    expect(mockOrbitReset).toHaveBeenCalledTimes(2);

    act(() => {
      ref.current?.triggerTestClick();
    });
    expect(onTestClick).toHaveBeenCalledTimes(2);

    const beforeAnchors = document.body.querySelectorAll('a').length;
    fireEvent.click(screen.getByRole('button', { name: /download png/i }));
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(document.body.querySelectorAll('a').length).toBe(beforeAnchors);

    act(() => {
      ref.current?.downloadSnapshot('my-clicker');
    });
    expect(anchorClickSpy).toHaveBeenCalledTimes(2);
    expect(document.body.querySelectorAll('a').length).toBe(beforeAnchors);
  });

  it('returns empty string from captureSnapshot when toDataURL throws and renders ErrorBoundary fallback on WebGL throw', () => {
    const ref = createRef<CustomizerCanvasHandle>();
    const { rerender } = render(
      <CustomizerCanvas
        ref={ref}
        config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig}
      />,
    );

    if (canvasMockState.lastCanvasElement) {
      Object.defineProperty(canvasMockState.lastCanvasElement, 'toDataURL', {
        configurable: true,
        value: () => {
          throw new Error('SecurityError');
        },
      });
    }
    expect(ref.current?.captureSnapshot()).toBe('');

    allowBoundaryLogs = true;
    canvasMockState.shouldThrow = true;
    rerender(
      <CustomizerCanvas
        ref={ref}
        config={{
          ...PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig,
          text: '@MYHANDLE',
        }}
      />,
    );

    const fallback = screen.getByTestId('canvas-fallback-card');
    expect(fallback).toHaveTextContent('3D Preview Unavailable');
    expect(fallback).toHaveTextContent('NFC Tap Badge');
    expect(fallback).toHaveTextContent('@MYHANDLE');
  });

  it('switches to fallback card when webglcontextlost fires and recovers on Retry', () => {
    render(
      <CustomizerCanvas
        config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig}
      />,
    );

    const canvasEl = screen.getByTestId('r3f-webgl-canvas');
    act(() => {
      canvasEl.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });

    expect(screen.getByTestId('canvas-fallback-card')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry 3d view/i }));
    expect(screen.getByTestId('r3f-canvas')).toBeInTheDocument();
  });
});

describe('Reusable 3D Parts', () => {
  it('FilamentMaterial applies exact roughness, metalness, and clearcoat per finish', () => {
    const finishes = ['matte', 'silk', 'glossy'] as const;

    finishes.forEach((finish) => {
      const spec = FILAMENT_FINISH_MAP[finish];
      const { container, unmount } = render(
        <FilamentMaterial color="#9CE5C9" finish={finish} />,
      );
      const mat = container.querySelector('meshphysicalmaterial');
      expect(mat).not.toBeNull();
      expect(mat?.getAttribute('color')).toBe('#9CE5C9');
      expect(Number(mat?.getAttribute('roughness'))).toBeCloseTo(spec.roughness, 4);
      expect(Number(mat?.getAttribute('metalness'))).toBeCloseTo(spec.metalness, 4);
      expect(Number(mat?.getAttribute('clearcoat'))).toBeCloseTo(spec.clearcoat, 4);
      expect(Number(mat?.getAttribute('clearcoatroughness'))).toBeCloseTo(
        spec.clearcoatRoughness,
        4,
      );
      unmount();
    });
  });

  it('RaisedText3D returns null on empty/whitespace text and renders 3 local-font layers otherwise', () => {
    const { rerender } = render(
      <RaisedText3D text="   " fontId="jua" color="#FFFFFF" />,
    );
    expect(screen.queryAllByTestId('drei-text')).toHaveLength(0);

    const fontIds: FontId[] = [
      'jua',
      'chewy',
      'dela-gothic-one',
      'space-grotesk',
      'inter',
    ];
    fontIds.forEach((fontId) => {
      rerender(
        <RaisedText3D
          text="KLAG"
          fontId={fontId}
          color="#FFFFFF"
          fontSize={0.35}
          maxWidth={1.2}
        />,
      );
      const layers = screen.getAllByTestId('drei-text');
      expect(layers).toHaveLength(3);
      layers.forEach((layer) => {
        expect(layer.getAttribute('data-font')).toBe(FONT_OPTION_MAP[fontId].fontUrl);
        expect(layer.getAttribute('data-font')).not.toMatch(/^https?:\/\//);
        expect(layer.getAttribute('data-white-space')).toBe('nowrap');
      });
    });

    rerender(
      <RaisedText3D
        text="VERYLONGHANDLE14"
        fontId="jua"
        color="#FFFFFF"
        fontSize={0.4}
        maxWidth={1.2}
      />,
    );
    const scaledLayers = screen.getAllByTestId('drei-text');
    expect(Number(scaledLayers[0].getAttribute('data-font-size'))).toBeLessThan(0.4);
  });

  it('CharmMesh returns null for none, renders 5 paw meshes, and disposes ExtrudeGeometry', () => {
    const disposeSpy = vi.spyOn(THREE.ExtrudeGeometry.prototype, 'dispose');

    const { container, rerender, unmount } = render(
      <CharmMesh icon="none" color="#FF8FAB" finish="matte" />,
    );
    expect(container.querySelectorAll('mesh')).toHaveLength(0);

    const icons: CharmIcon[] = ['star', 'heart', 'bolt', 'crown', 'paw'];
    icons.forEach((icon) => {
      rerender(<CharmMesh icon={icon} color="#FF8FAB" finish="silk" />);
      const meshes = container.querySelectorAll('mesh');
      expect(meshes).toHaveLength(icon === 'paw' ? 5 : 1);
    });

    const callsBeforeUnmount = disposeSpy.mock.calls.length;
    expect(callsBeforeUnmount).toBeGreaterThanOrEqual(4);

    unmount();
    expect(disposeSpy.mock.calls.length).toBe(callsBeforeUnmount + 5);
  });

  it('KeycapMesh supports all 4 shapes, animates spring press via useFrame, and disposes geometry', () => {
    const disposeSpy = vi.spyOn(THREE.ExtrudeGeometry.prototype, 'dispose');
    const onPress = vi.fn();

    const shapes: KeycapShape[] = ['dsa', 'flat', 'cat-ear', 'heart'];
    const { container, rerender, unmount } = render(
      <KeycapMesh
        shape="dsa"
        color="#FFE66D"
        finish="matte"
        pressed={false}
        onPress={onPress}
      />,
    );

    const innerGroup = container.querySelector('group > group') as
      | (HTMLElement & { position?: THREE.Vector3 })
      | null;
    expect(innerGroup).not.toBeNull();
    if (innerGroup) {
      innerGroup.position = new THREE.Vector3(0, 0, 0);
    }

    fireEvent.click(innerGroup!);
    expect(onPress).toHaveBeenCalledTimes(1);

    rerender(
      <KeycapMesh
        shape="dsa"
        color="#FFE66D"
        finish="matte"
        pressed={true}
        onPress={onPress}
      />,
    );
    act(() => {
      advanceFrames(6, 0.016);
    });
    expect(innerGroup?.position?.y).toBeLessThan(-0.02);

    rerender(
      <KeycapMesh
        shape="dsa"
        color="#FFE66D"
        finish="matte"
        pressed={false}
        onPress={onPress}
      />,
    );
    act(() => {
      advanceFrames(45, 0.016);
    });
    expect(innerGroup?.position?.y).toBeCloseTo(0, 2);

    shapes.forEach((shape) => {
      rerender(
        <KeycapMesh shape={shape} color="#FFE66D" finish="glossy" onPress={onPress} />,
      );
      expect(container.querySelectorAll('mesh').length).toBeGreaterThanOrEqual(1);
    });

    unmount();
    expect(disposeSpy).toHaveBeenCalled();
  });

  it('KeyringMesh renders hardware finish and DeskStandMesh disposes geometry on unmount', () => {
    const disposeSpy = vi.spyOn(THREE.ExtrudeGeometry.prototype, 'dispose');
    const finishes: HardwareFinish[] = ['silver', 'gold', 'matte-black', 'rose-gold'];

    finishes.forEach((hw) => {
      const spec = HARDWARE_FINISH_MAP[hw];
      const { container, unmount } = render(<KeyringMesh hardwareFinish={hw} />);
      const mats = container.querySelectorAll('meshstandardmaterial');
      expect(mats).toHaveLength(3);
      expect(mats[0].getAttribute('color')).toBe(spec.hex);
      expect(Number(mats[0].getAttribute('metalness'))).toBeCloseTo(spec.metalness, 4);
      unmount();
    });

    const { unmount } = render(<DeskStandMesh color="#FFE66D" finish="matte" />);
    expect(disposeSpy).not.toHaveBeenCalled();
    unmount();
    expect(disposeSpy).toHaveBeenCalledTimes(1);
  });
});

describe('4 Procedural Product Models', () => {
  it('SingleClickerModel applies switch stem color, skips mount signal 0, triggers sound on increment, and cleans up timers', () => {
    vi.useFakeTimers();
    const disposeSpy = vi.spyOn(THREE.ExtrudeGeometry.prototype, 'dispose');
    const baseConfig: CustomConfig = {
      ...PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
      switchType: 'tactile-brown',
      charmIcon: 'star',
      includeKeyring: true,
    };

    const { container, rerender, unmount } = render(
      <SingleClickerModel config={baseConfig} testClickSignal={0} />,
    );

    expect(mockPlaySwitchSound).not.toHaveBeenCalled();
    const stemMaterials = Array.from(
      container.querySelectorAll('meshstandardmaterial'),
    ).filter(
      (el) => el.getAttribute('color') === SWITCH_SPEC_MAP['tactile-brown'].stemColor,
    );
    expect(stemMaterials).toHaveLength(3);

    rerender(<SingleClickerModel config={baseConfig} testClickSignal={1} />);
    expect(mockPlaySwitchSound).toHaveBeenCalledTimes(1);
    expect(mockPlaySwitchSound).toHaveBeenCalledWith('tactile-brown');

    unmount();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(disposeSpy).toHaveBeenCalled();
  });

  it('FidgetBarModel renders 4 keycaps, runs staggered 4-key wave, and cancels pending wave timers on unmount', () => {
    vi.useFakeTimers();
    const config: CustomConfig = {
      ...PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig,
      switchType: 'linear-red',
    };

    const { rerender, unmount } = render(
      <FidgetBarModel config={config} testClickSignal={0} />,
    );
    expect(mockPlaySwitchSound).not.toHaveBeenCalled();

    rerender(<FidgetBarModel config={config} testClickSignal={1} />);
    expect(mockPlaySwitchSound).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(mockPlaySwitchSound).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(90);
    });
    expect(mockPlaySwitchSound).toHaveBeenCalledTimes(2);

    // Unmount mid-wave before 180ms and 270ms timers fire
    unmount();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(mockPlaySwitchSound).toHaveBeenCalledTimes(2);
  });

  it('NameKeychainModel adjusts dynamic pill width and disposes superseded geometries', () => {
    const disposeSpy = vi.spyOn(THREE.ExtrudeGeometry.prototype, 'dispose');
    const shortConfig: CustomConfig = {
      ...PRODUCT_TEMPLATE_MAP['name-keychain'].defaultConfig,
      text: 'MIA',
      charmIcon: 'none',
    };

    const { rerender, unmount } = render(<NameKeychainModel config={shortConfig} />);
    expect(disposeSpy).not.toHaveBeenCalled();

    rerender(
      <NameKeychainModel
        config={{
          ...shortConfig,
          text: 'ALEXANDER123',
          charmIcon: 'crown',
        }}
      />,
    );
    // Rim + base extruded geometries from shortConfig were disposed on width growth
    expect(disposeSpy).toHaveBeenCalledTimes(2);

    unmount();
    expect(disposeSpy.mock.calls.length).toBeGreaterThanOrEqual(4);
  });

  it('NfcBadgeModel renders 3 concentric NFC wave arcs and toggles DeskStandMesh cleanly', () => {
    const disposeSpy = vi.spyOn(THREE.ExtrudeGeometry.prototype, 'dispose');
    const config: CustomConfig = {
      ...PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig,
      includeDeskStand: true,
    };

    const { container, rerender, unmount } = render(<NfcBadgeModel config={config} />);

    const nfcArcs = Array.from(container.querySelectorAll('torusgeometry')).filter((el) =>
      (el.getAttribute('args') ?? '').includes(String(Math.PI * 0.55)),
    );
    expect(nfcArcs).toHaveLength(3);
    expect(screen.getAllByTestId('drei-text')).toHaveLength(3);

    rerender(
      <NfcBadgeModel config={{ ...config, includeDeskStand: false }} />,
    );
    expect(disposeSpy).toHaveBeenCalledTimes(1);

    unmount();
    // 1 DeskStand + 1 rim + 1 body + 1 bolt CharmMesh = 4 ExtrudeGeometries
    expect(disposeSpy).toHaveBeenCalledTimes(4);
  });
});

describe('Iteration 2 Regression Tests', () => {
  it('#1 prevents phantom test click sounds/waves when switching productId after triggerTestClick', () => {
    vi.useFakeTimers();
    const ref = createRef<CustomizerCanvasHandle>();
    const { rerender, unmount } = render(
      <CustomizerCanvas
        ref={ref}
        config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig}
      />,
    );

    act(() => {
      ref.current?.triggerTestClick();
    });
    expect(mockPlaySwitchSound).toHaveBeenCalledTimes(1);
    mockPlaySwitchSound.mockClear();

    // Switch single-clicker -> fidget-bar: must NOT fire a phantom 4-key wave
    rerender(
      <CustomizerCanvas
        ref={ref}
        config={PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig}
      />,
    );
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(mockPlaySwitchSound).not.toHaveBeenCalled();

    // Trigger on fidget-bar, then switch fidget-bar -> name-keychain -> single-clicker
    act(() => {
      ref.current?.triggerTestClick();
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(mockPlaySwitchSound).toHaveBeenCalledTimes(4);
    mockPlaySwitchSound.mockClear();

    rerender(
      <CustomizerCanvas
        ref={ref}
        config={PRODUCT_TEMPLATE_MAP['name-keychain'].defaultConfig}
      />,
    );
    rerender(
      <CustomizerCanvas
        ref={ref}
        config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig}
      />,
    );
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(mockPlaySwitchSound).not.toHaveBeenCalled();
    unmount();

    // Direct mount with non-zero testClickSignal also must not fire on initial mount
    const { rerender: rerenderSingle } = render(
      <SingleClickerModel
        config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig}
        testClickSignal={5}
      />,
    );
    const { rerender: rerenderBar } = render(
      <FidgetBarModel
        config={PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig}
        testClickSignal={5}
      />,
    );
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(mockPlaySwitchSound).not.toHaveBeenCalled();

    // Subsequent increment fires normally
    rerenderSingle(
      <SingleClickerModel
        config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig}
        testClickSignal={6}
      />,
    );
    rerenderBar(
      <FidgetBarModel
        config={PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig}
        testClickSignal={6}
      />,
    );
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(mockPlaySwitchSound).toHaveBeenCalledTimes(5);
  });

  it('#2 returns empty string from captureSnapshot during webglcontextlost and restores after Retry', () => {
    const ref = createRef<CustomizerCanvasHandle>();
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    render(
      <CustomizerCanvas
        ref={ref}
        config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig}
      />,
    );

    expect(ref.current?.captureSnapshot()).toBe('data:image/png;base64,MOCK_PNG_DATA');

    const canvasEl = screen.getByTestId('r3f-webgl-canvas');
    act(() => {
      canvasEl.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });

    expect(screen.getByTestId('canvas-fallback-card')).toBeInTheDocument();
    expect(ref.current?.captureSnapshot()).toBe('');

    act(() => {
      ref.current?.downloadSnapshot('lost.png');
    });
    expect(anchorClickSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /retry 3d view/i }));
    expect(ref.current?.captureSnapshot()).toBe('data:image/png;base64,MOCK_PNG_DATA');
  });

  it('#2c keeps Canvas mounted and restores captureSnapshot and downloadSnapshot when webglcontextlost and webglcontextrestored fire in the same act batch', () => {
    const ref = createRef<CustomizerCanvasHandle>();
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    render(
      <CustomizerCanvas
        ref={ref}
        config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig}
      />,
    );

    expect(ref.current?.captureSnapshot()).toBe('data:image/png;base64,MOCK_PNG_DATA');

    const canvasEl = screen.getByTestId('r3f-webgl-canvas');
    const lostEvent = new Event('webglcontextlost', { cancelable: true });
    const restoredEvent = new Event('webglcontextrestored');

    act(() => {
      canvasEl.dispatchEvent(lostEvent);
      canvasEl.dispatchEvent(restoredEvent);
    });

    expect(lostEvent.defaultPrevented).toBe(true);
    expect(screen.getByTestId('r3f-canvas')).toBeInTheDocument();
    expect(screen.queryByTestId('canvas-fallback-card')).not.toBeInTheDocument();
    expect(ref.current?.captureSnapshot()).toBe('data:image/png;base64,MOCK_PNG_DATA');

    act(() => {
      ref.current?.downloadSnapshot('restored-snapshot.png');
    });
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
  });

  it('#3 & #8 safely falls back on unknown runtime productId and refreshes ContactShadows key on charm/keyring change', () => {
    const unknownConfig = {
      ...PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
      productId: 'nonexistent-product' as ProductTemplateId,
    };
    const { rerender } = render(<CustomizerCanvas config={unknownConfig} />);

    expect(screen.getByTestId('canvas-dimensions-badge')).toHaveTextContent(
      PRODUCT_TEMPLATE_MAP['single-clicker'].dimensionsMm,
    );
    expect(screen.getByTestId('drei-orbit-controls')).toBeInTheDocument();

    const firstShadowNode = screen.getByTestId('drei-contact-shadows');
    rerender(
      <CustomizerCanvas
        config={{
          ...PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
          charmIcon: 'star',
        }}
      />,
    );
    const secondShadowNode = screen.getByTestId('drei-contact-shadows');
    expect(secondShadowNode).not.toBe(firstShadowNode);

    rerender(
      <CustomizerCanvas
        config={{
          ...PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
          charmIcon: 'star',
          includeKeyring: false,
        }}
      />,
    );
    const thirdShadowNode = screen.getByTestId('drei-contact-shadows');
    expect(thirdShadowNode).not.toBe(secondShadowNode);
  });

  it('#4 resets KeycapMesh cursor/press on interactive toggle, guards NaN delta, and raises DSA dish clearance', () => {
    const { container, rerender } = render(
      <KeycapMesh
        shape="dsa"
        color="#FFE66D"
        finish="matte"
        interactive={true}
      />,
    );

    const innerGroup = container.querySelector('group > group') as
      | (HTMLElement & { position?: THREE.Vector3 })
      | null;
    expect(innerGroup).not.toBeNull();
    if (innerGroup) {
      innerGroup.position = new THREE.Vector3(0, 0, 0);
    }

    const dishMesh = container.querySelectorAll('mesh')[1];
    expect(dishMesh?.getAttribute('position')).toBe('0,0.363,0');

    fireEvent.pointerOver(innerGroup!);
    expect(document.body.style.cursor).toBe('pointer');

    rerender(
      <KeycapMesh
        shape="dsa"
        color="#FFE66D"
        finish="matte"
        interactive={false}
      />,
    );
    expect(document.body.style.cursor).toBe('auto');

    act(() => {
      advanceFrames(1, Number.NaN);
      advanceFrames(10, 0.016);
    });
    expect(Number.isFinite(innerGroup?.position?.y)).toBe(true);
    expect(innerGroup?.position?.y).toBeGreaterThanOrEqual(-0.16);
    expect(innerGroup?.position?.y).toBeLessThanOrEqual(0.03);
  });

  it('#5 verifies NfcBadgeModel + DeskStandMesh world-space Box3 corners rest in slot without floor penetration or lip clipping', () => {
    const config: CustomConfig = {
      ...PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig,
      includeDeskStand: true,
    };
    const { container } = render(<NfcBadgeModel config={config} />);

    const parseVec3 = (raw: string | null): [number, number, number] => {
      const parts = (raw ?? '0,0,0').split(',').map(Number);
      return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
    };

    const groups = Array.from(container.querySelectorAll('group'));
    const badgeGroup = groups.find((g) => g.getAttribute('rotation') === '-0.14,0,0');
    const standGroup = groups.find((g) => {
      const pos = parseVec3(g.getAttribute('position'));
      return pos[1] < -0.5;
    });
    expect(badgeGroup).toBeDefined();
    expect(standGroup).toBeDefined();

    const badgePos = parseVec3(badgeGroup!.getAttribute('position'));
    const badgeRot = parseVec3(badgeGroup!.getAttribute('rotation'));
    const standPos = parseVec3(standGroup!.getAttribute('position'));

    const badgeMeshes = Array.from(badgeGroup!.querySelectorAll(':scope > mesh'));
    const rimPos = parseVec3(badgeMeshes[0].getAttribute('position'));
    const bodyPos = parseVec3(badgeMeshes[1].getAttribute('position'));

    const rimGeom = new THREE.ExtrudeGeometry(createRoundedRectShape(2.04, 2.04, 0.45), {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 24,
    });
    const bodyGeom = new THREE.ExtrudeGeometry(createRoundedRectShape(1.96, 1.96, 0.42), {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 3,
      curveSegments: 24,
    });
    const standDepth = 1.5;
    const standHeight = 0.82;
    const standSlotWidth = 0.4;
    const standWidth = 1.55;
    const standGeom = new THREE.ExtrudeGeometry(
      createStandWedgeShape(standDepth, standHeight, standSlotWidth),
      {
        depth: standWidth,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2,
        curveSegments: 12,
      },
    );
    standGeom.translate(0, 0, -standWidth / 2);
    standGeom.rotateY(-Math.PI / 2);

    rimGeom.computeBoundingBox();
    bodyGeom.computeBoundingBox();
    standGeom.computeBoundingBox();

    const standBevel = 0.02;
    const standMinY = standPos[1] + standGeom.boundingBox!.min.y;
    expect(standMinY).toBeGreaterThanOrEqual(-1.12 - 1e-6);

    const slotFloorWorldY = standPos[1] + standHeight * 0.18 + standBevel;
    const lipTopWorldY = standPos[1] + standHeight * 0.38 + standBevel;
    const lipInnerWorldZ =
      standPos[2] + (standDepth * 0.5 - standDepth * 0.14) - standBevel;
    const slotBackWorldZ =
      standPos[2] +
      (standDepth * 0.5 - standDepth * 0.14 - standSlotWidth) +
      standBevel;

    const badgeGroupMatrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...badgePos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...badgeRot)),
      new THREE.Vector3(1, 1, 1),
    );

    const projectBoxCorners = (geom: THREE.BufferGeometry, localPos: [number, number, number]) => {
      const box = geom.boundingBox!;
      const meshMatrix = new THREE.Matrix4().makeTranslation(...localPos);
      const worldMatrix = new THREE.Matrix4().multiplyMatrices(badgeGroupMatrix, meshMatrix);
      const corners: THREE.Vector3[] = [];
      for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
          for (const z of [box.min.z, box.max.z]) {
            corners.push(new THREE.Vector3(x, y, z).applyMatrix4(worldMatrix));
          }
        }
      }
      return { corners, box };
    };

    const rim = projectBoxCorners(rimGeom, rimPos);
    const body = projectBoxCorners(bodyGeom, bodyPos);

    // Zero slot-floor penetration for every corner of rim and body
    for (const pt of [...rim.corners, ...body.corners]) {
      expect(pt.y).toBeGreaterThanOrEqual(slotFloorWorldY - 1e-6);
    }

    // Bottom edge corners sit cleanly inside [slotBackWorldZ, lipInnerWorldZ] below lipTopWorldY
    const bottomRimCorners = rim.corners.filter((pt) => pt.y < 0);
    const bottomBodyCorners = body.corners.filter((pt) => pt.y < 0);
    for (const pt of [...bottomRimCorners, ...bottomBodyCorners]) {
      expect(pt.z).toBeGreaterThanOrEqual(slotBackWorldZ - 1e-6);
      expect(pt.z).toBeLessThanOrEqual(lipInnerWorldZ + 1e-6);
      expect(pt.y).toBeLessThan(lipTopWorldY);
    }

    rimGeom.dispose();
    bodyGeom.dispose();
    standGeom.dispose();
  });

  it('#6 fits maxTextLength "W" strings across all 5 fonts on all 4 models and clears NameKeychainModel charm', () => {
    // Measured SFNT hmtx advance widths for 'W' per em across bundled @fontsource .woff files
    const W_ADVANCE_EM: Record<FontId, number> = {
      jua: 0.797,
      chewy: 0.64,
      'dela-gothic-one': 1.096,
      'space-grotesk': 0.898,
      inter: 1.038,
    };
    const fonts: FontId[] = ['jua', 'chewy', 'dela-gothic-one', 'space-grotesk', 'inter'];

    for (const template of PRODUCT_TEMPLATES) {
      const wideText = 'W'.repeat(template.maxTextLength);
      for (const fontId of fonts) {
        const cfg: CustomConfig = {
          ...template.defaultConfig,
          text: wideText,
          fontId,
          charmIcon: template.supportsCharm ? 'heart' : 'none',
        };

        const { container, unmount } = render(
          template.id === 'single-clicker' ? (
            <SingleClickerModel config={cfg} />
          ) : template.id === 'fidget-bar' ? (
            <FidgetBarModel config={cfg} />
          ) : template.id === 'name-keychain' ? (
            <NameKeychainModel config={cfg} />
          ) : (
            <NfcBadgeModel config={cfg} />
          ),
        );

        const textEl = screen.getAllByTestId('drei-text')[0];
        const computedFontSize = Number(textEl.getAttribute('data-font-size'));
        const maxWidth = Number(textEl.getAttribute('data-max-width'));
        const actualWidth = template.maxTextLength * computedFontSize * W_ADVANCE_EM[fontId];

        expect(actualWidth).toBeLessThanOrEqual(maxWidth + 1e-6);

        if (template.id === 'name-keychain') {
          const textGroup = textEl.parentElement;
          const textPosParts = (textGroup?.getAttribute('position') ?? '0,0,0')
            .split(',')
            .map(Number);
          const textCenterX = textPosParts[0] ?? 0;
          const textRightEdge = textCenterX + actualWidth / 2;

          // Heart charm is the widest charm (0.52 * 0.64 + 0.02 bevel) * 0.78 scale
          const charmGeom = new THREE.ExtrudeGeometry(createHeartShape(0.64), {
            depth: 0.1,
            bevelEnabled: true,
            bevelThickness: 0.02,
            bevelSize: 0.02,
            bevelSegments: 3,
            curveSegments: 20,
          });
          charmGeom.computeBoundingBox();
          const charmGroup = Array.from(container.querySelectorAll('group')).find(
            (g) => g.getAttribute('scale') === '0.78',
          );
          expect(charmGroup).toBeDefined();
          const charmX = Number(
            (charmGroup!.getAttribute('position') ?? '0,0,0').split(',')[0],
          );
          const charmMinX = charmX + charmGeom.boundingBox!.min.x * 0.78;
          charmGeom.dispose();

          expect(textRightEdge).toBeLessThan(charmMinX);

          // Crown charm check as well
          const crownGeom = new THREE.ExtrudeGeometry(createCrownShape(0.66), {
            depth: 0.1,
            bevelEnabled: true,
            bevelThickness: 0.02,
            bevelSize: 0.02,
            bevelSegments: 3,
            curveSegments: 20,
          });
          crownGeom.computeBoundingBox();
          const crownMinX = charmX + crownGeom.boundingBox!.min.x * 0.78;
          crownGeom.dispose();
          expect(textRightEdge).toBeLessThan(crownMinX);
        }

        unmount();
      }
    }
  });

  it('#7 falls back cleanly to #1E293B in RaisedText3D without THREE.Color warnings on invalid color strings', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(<RaisedText3D text="SAFE" fontId="jua" color="not-a-color" />);

    expect(warnSpy).not.toHaveBeenCalled();
    const layers = screen.getAllByTestId('drei-text');
    expect(layers).toHaveLength(3);
    expect(layers[2].getAttribute('data-color')).toBe('#1E293B');
    expect(layers[0].getAttribute('data-color')).not.toBe('#bfbfbf');
    expect(layers[1].getAttribute('data-color')).not.toBe('#e2e2e2');
  });
});

describe('Iteration 3 Regression Tests', () => {
  it('Probe 2C-5: stale webglcontextrestored on old canvas after failed Retry 3D View does not re-enable captureSnapshot', () => {
    const ref = createRef<CustomizerCanvasHandle>();
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    render(
      <CustomizerCanvas
        ref={ref}
        config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig}
      />,
    );

    const oldCanvasEl = screen.getByTestId('r3f-webgl-canvas');
    act(() => {
      oldCanvasEl.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });
    expect(screen.getByTestId('canvas-fallback-card')).toBeInTheDocument();
    expect(ref.current?.captureSnapshot()).toBe('');

    allowBoundaryLogs = true;
    canvasMockState.shouldThrow = true;
    fireEvent.click(screen.getByRole('button', { name: /retry 3d view/i }));
    expect(screen.getByTestId('canvas-fallback-card')).toBeInTheDocument();

    act(() => {
      oldCanvasEl.dispatchEvent(new Event('webglcontextrestored'));
    });

    expect(screen.getByTestId('canvas-fallback-card')).toBeInTheDocument();
    expect(ref.current?.captureSnapshot()).toBe('');
    act(() => {
      ref.current?.downloadSnapshot('stale-retry.png');
    });
    expect(anchorClickSpy).not.toHaveBeenCalled();
  });

  it('Probe 5B: mid-session CanvasErrorBoundary throw clears renderer refs and listeners so captureSnapshot returns empty string', () => {
    const ref = createRef<CustomizerCanvasHandle>();
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    const { rerender } = render(
      <CustomizerCanvas
        ref={ref}
        config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig}
      />,
    );

    const oldCanvasEl = screen.getByTestId('r3f-webgl-canvas');
    expect(ref.current?.captureSnapshot()).toBe('data:image/png;base64,MOCK_PNG_DATA');

    allowBoundaryLogs = true;
    canvasMockState.shouldThrow = true;
    rerender(
      <CustomizerCanvas
        ref={ref}
        config={{
          ...PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
          text: 'CRASH',
        }}
      />,
    );

    expect(screen.getByTestId('canvas-fallback-card')).toBeInTheDocument();
    expect(ref.current?.captureSnapshot()).toBe('');

    act(() => {
      oldCanvasEl.dispatchEvent(new Event('webglcontextrestored'));
    });
    expect(ref.current?.captureSnapshot()).toBe('');

    act(() => {
      ref.current?.downloadSnapshot('crashed.png');
    });
    expect(anchorClickSpy).not.toHaveBeenCalled();
  });

  it('FilamentMaterial normalizes invalid colors to #FFFFFF without THREE.Color warnings and guards non-finite offsets', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const invalidColors = [
      'not-a-color',
      '#1234',
      '#GGGGGG',
      '   ',
      '#12345678',
      '__proto__',
    ];

    for (const badColor of invalidColors) {
      const { container, unmount } = render(
        <FilamentMaterial color={badColor} finish="matte" />,
      );
      const mat = container.querySelector('meshphysicalmaterial');
      expect(mat).not.toBeNull();
      const renderedColor = mat!.getAttribute('color')!;
      expect(renderedColor).toBe('#FFFFFF');

      const threeMat = new THREE.MeshPhysicalMaterial({ color: renderedColor });
      expect(threeMat.color.getHexString()).toBe('ffffff');
      threeMat.dispose();
      unmount();
    }

    expect(warnSpy).not.toHaveBeenCalled();

    const { container: trimmedContainer, unmount: unmountTrimmed } = render(
      <FilamentMaterial color=" #9CE5C9 " finish="matte" />,
    );
    expect(
      trimmedContainer.querySelector('meshphysicalmaterial')?.getAttribute('color'),
    ).toBe('#9CE5C9');
    unmountTrimmed();

    const silkSpec = FILAMENT_FINISH_MAP.silk;
    const { container: nanContainer, unmount: unmountNan } = render(
      <FilamentMaterial
        color="#9CE5C9"
        finish="silk"
        roughnessOffset={Number.NaN}
        metalnessOffset={Number.POSITIVE_INFINITY}
      />,
    );
    const nanMat = nanContainer.querySelector('meshphysicalmaterial');
    const roughness = Number(nanMat?.getAttribute('roughness'));
    const metalness = Number(nanMat?.getAttribute('metalness'));
    expect(Number.isFinite(roughness)).toBe(true);
    expect(Number.isFinite(metalness)).toBe(true);
    expect(roughness).toBeCloseTo(silkSpec.roughness, 4);
    expect(metalness).toBeCloseTo(silkSpec.metalness, 4);
    unmountNan();
  });

  it('RaisedText3D fits U+00BE (1.576em) in dela-gothic-one and overlong strings within maxWidth without charm collision', () => {
    const FRACTION_THREE_QUARTERS_EM = 1.576;
    const W_ADVANCE_EM: Record<FontId, number> = {
      jua: 0.797,
      chewy: 0.64,
      'dela-gothic-one': 1.096,
      'space-grotesk': 0.898,
      inter: 1.038,
    };
    const fonts: FontId[] = ['jua', 'chewy', 'dela-gothic-one', 'space-grotesk', 'inter'];

    for (const template of PRODUCT_TEMPLATES) {
      const nonAsciiText = '¾'.repeat(template.maxTextLength);
      const cfg: CustomConfig = {
        ...template.defaultConfig,
        text: nonAsciiText,
        fontId: 'dela-gothic-one',
        charmIcon: template.supportsCharm ? 'heart' : 'none',
      };

      const { container, unmount } = render(
        template.id === 'single-clicker' ? (
          <SingleClickerModel config={cfg} />
        ) : template.id === 'fidget-bar' ? (
          <FidgetBarModel config={cfg} />
        ) : template.id === 'name-keychain' ? (
          <NameKeychainModel config={cfg} />
        ) : (
          <NfcBadgeModel config={cfg} />
        ),
      );

      const textEl = screen.getAllByTestId('drei-text')[0];
      const computedFontSize = Number(textEl.getAttribute('data-font-size'));
      const maxWidth = Number(textEl.getAttribute('data-max-width'));
      const realWidth =
        template.maxTextLength * computedFontSize * FRACTION_THREE_QUARTERS_EM;

      expect(computedFontSize).toBeGreaterThan(0);
      expect(realWidth).toBeLessThanOrEqual(maxWidth + 1e-6);

      if (template.id === 'name-keychain') {
        const textGroup = textEl.parentElement;
        const textCenterX = Number(
          (textGroup?.getAttribute('position') ?? '0,0,0').split(',')[0],
        );
        const textRightEdge = textCenterX + realWidth / 2;

        const charmGeom = new THREE.ExtrudeGeometry(createHeartShape(0.64), {
          depth: 0.1,
          bevelEnabled: true,
          bevelThickness: 0.02,
          bevelSize: 0.02,
          bevelSegments: 3,
          curveSegments: 20,
        });
        charmGeom.computeBoundingBox();
        const charmGroup = Array.from(container.querySelectorAll('group')).find(
          (g) => g.getAttribute('scale') === '0.78',
        );
        expect(charmGroup).toBeDefined();
        const charmX = Number(
          (charmGroup!.getAttribute('position') ?? '0,0,0').split(',')[0],
        );
        const charmMinX = charmX + charmGeom.boundingBox!.min.x * 0.78;
        charmGeom.dispose();

        expect(textRightEdge).toBeLessThan(charmMinX);
      }

      unmount();
    }

    for (const template of PRODUCT_TEMPLATES) {
      const overlongText = 'W'.repeat(40);
      for (const fontId of fonts) {
        const cfg: CustomConfig = {
          ...template.defaultConfig,
          text: overlongText,
          fontId,
        };
        const { unmount } = render(
          template.id === 'single-clicker' ? (
            <SingleClickerModel config={cfg} />
          ) : template.id === 'fidget-bar' ? (
            <FidgetBarModel config={cfg} />
          ) : template.id === 'name-keychain' ? (
            <NameKeychainModel config={cfg} />
          ) : (
            <NfcBadgeModel config={cfg} />
          ),
        );

        const textEl = screen.getAllByTestId('drei-text')[0];
        const computedFontSize = Number(textEl.getAttribute('data-font-size'));
        const maxWidth = Number(textEl.getAttribute('data-max-width'));
        const realWidth = 40 * computedFontSize * W_ADVANCE_EM[fontId];

        expect(computedFontSize).toBeGreaterThan(0);
        expect(realWidth).toBeLessThanOrEqual(maxWidth + 1e-6);
        unmount();
      }
    }
  });
});
