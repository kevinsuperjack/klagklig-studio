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
  mockOrbitUpdate,
  mockOrbitSaveState,
  mockOrbitTargetSet,
  mockOrbitPosSet,
  mockPlaySwitchSound,
  canvasMockState,
} = vi.hoisted(() => ({
  frameCallbacks: new Set<
    (state: { clock: { elapsedTime: number } }, delta: number) => void
  >(),
  mockOrbitReset: vi.fn(),
  mockOrbitUpdate: vi.fn(),
  mockOrbitSaveState: vi.fn(),
  mockOrbitTargetSet: vi.fn(),
  mockOrbitPosSet: vi.fn(),
  mockPlaySwitchSound: vi.fn(),
  canvasMockState: {
    lastDataUrl: 'data:image/png;base64,MOCK_PNG_DATA',
    glIsContextLost: false,
    omitGlIsContextLost: false,
    rawContextLost: false,
    renderShouldThrow: false,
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
    const canvasRef = createRef<HTMLCanvasElement>();

    useEffect(() => {
      const domElement = canvasRef.current;
      if (!domElement) return;
      canvasMockState.lastCanvasElement = domElement;

      Object.defineProperty(domElement, 'toDataURL', {
        configurable: true,
        value: vi.fn(() => canvasMockState.lastDataUrl),
      });

      const fakeGl: Record<string, unknown> = {
        domElement,
        render: vi.fn(() => {
          if (canvasMockState.renderShouldThrow) {
            throw new Error('Render failure');
          }
        }),
        getContext: () => ({
          isContextLost: () => canvasMockState.rawContextLost,
        }),
        toneMapping: THREE.NoToneMapping,
        toneMappingExposure: 1,
      };
      if (!canvasMockState.omitGlIsContextLost) {
        fakeGl.isContextLost = () => canvasMockState.glIsContextLost;
      }

      onCreated?.({
        gl: fakeGl as unknown as THREE.WebGLRenderer,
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

  return { Canvas, useFrame };
});

vi.mock('@react-three/drei', () => {
  function Environment({ children }: { children?: ReactNode }) {
    return <div data-testid="drei-environment">{children}</div>;
  }
  function Lightformer() {
    return <div data-testid="drei-lightformer" />;
  }
  const OrbitControls = forwardRef<unknown, { autoRotate?: boolean }>(function MockOrbit(
    { autoRotate },
    ref,
  ) {
    useImperativeHandle(ref, () => ({
      reset: mockOrbitReset,
      update: mockOrbitUpdate,
      saveState: mockOrbitSaveState,
      target: { set: mockOrbitTargetSet },
      object: { position: { set: mockOrbitPosSet } },
    }));
    return <div data-testid="drei-orbit-controls" data-auto-rotate={String(Boolean(autoRotate))} />;
  });
  function ContactShadows() {
    return <div data-testid="drei-contact-shadows" />;
  }
  function Text({
    children,
    position,
    color,
    font,
  }: {
    children?: ReactNode;
    position?: [number, number, number];
    color?: string;
    font?: string;
  }) {
    return (
      <div
        data-testid="drei-text"
        data-position={position?.join(',')}
        data-color={color}
        data-font={font}
      >
        {children}
      </div>
    );
  }
  return { Environment, Lightformer, OrbitControls, ContactShadows, Text };
});

import { CustomizerCanvas } from '../components/canvas/CustomizerCanvas';
import { StudioLighting } from '../components/canvas/StudioLighting';
import { FidgetBarModel } from '../components/canvas/models/FidgetBarModel';
import { NameKeychainModel } from '../components/canvas/models/NameKeychainModel';
import { NfcBadgeModel } from '../components/canvas/models/NfcBadgeModel';
import { SingleClickerModel } from '../components/canvas/models/SingleClickerModel';
import { KeycapMesh } from '../components/canvas/models/parts/KeycapMesh';
import { RaisedText3D } from '../components/canvas/models/parts/RaisedText3D';
import { FilamentMaterial } from '../components/canvas/models/parts/FilamentMaterial';
import { FONT_OPTION_MAP, PRODUCT_TEMPLATE_MAP } from '../data/catalog';
import type {
  CustomizerCanvasHandle,
  FilamentFinish,
  FontId,
} from '../types/customizer';

function advanceFrames(count: number, delta = 0.016): void {
  for (let i = 0; i < count; i += 1) {
    frameCallbacks.forEach((cb) => {
      cb({ clock: { elapsedTime: (i + 1) * delta } }, delta);
    });
  }
}

describe('Tier 5 Hardening: Canvas, Lighting, Parts & Models', () => {
  const originalConsoleError = console.error;

  beforeEach(() => {
    canvasMockState.lastDataUrl = 'data:image/png;base64,MOCK_PNG_DATA';
    canvasMockState.glIsContextLost = false;
    canvasMockState.omitGlIsContextLost = false;
    canvasMockState.rawContextLost = false;
    canvasMockState.renderShouldThrow = false;
    canvasMockState.lastCanvasElement = null;
    frameCallbacks.clear();
    mockOrbitReset.mockClear();
    mockOrbitUpdate.mockClear();
    mockOrbitSaveState.mockClear();
    mockOrbitTargetSet.mockClear();
    mockOrbitPosSet.mockClear();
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
      originalConsoleError(...args);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    document.body.style.cursor = 'auto';
  });

  it('CustomizerCanvas: compact mode hides toolbar & dimensions, updates OrbitControls on product switch, guards rawContext.isContextLost & render throws, and sanitizes filenames', () => {
    const ref = createRef<CustomizerCanvasHandle>();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
      throw new Error('Download blocked');
    });

    const { rerender } = render(
      <CustomizerCanvas
        ref={ref}
        config={PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig}
        compact
      />,
    );

    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
    expect(screen.queryByTestId('canvas-dimensions-badge')).not.toBeInTheDocument();
    expect(screen.getByTestId('drei-orbit-controls')).toHaveAttribute('data-auto-rotate', 'true');

    rerender(
      <CustomizerCanvas
        ref={ref}
        config={PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig}
        compact
      />,
    );
    expect(mockOrbitPosSet).toHaveBeenCalledWith(2.2, 2.3, 5.2);
    expect(mockOrbitTargetSet).toHaveBeenCalledWith(0, 0.05, 0);
    expect(mockOrbitSaveState).toHaveBeenCalled();
    expect(mockOrbitUpdate).toHaveBeenCalled();

    canvasMockState.glIsContextLost = true;
    expect(ref.current?.captureSnapshot()).toBe('');
    canvasMockState.glIsContextLost = false;

    canvasMockState.omitGlIsContextLost = true;
    canvasMockState.rawContextLost = true;
    expect(ref.current?.captureSnapshot()).toBe('');
    canvasMockState.omitGlIsContextLost = false;
    canvasMockState.rawContextLost = false;

    canvasMockState.renderShouldThrow = true;
    expect(ref.current?.captureSnapshot()).toBe('');
    canvasMockState.renderShouldThrow = false;

    canvasMockState.lastDataUrl = 'data:,';
    expect(ref.current?.captureSnapshot()).toBe('');
    canvasMockState.lastDataUrl = 'data:image/png;base64,MOCK_PNG_DATA';

    const appendSpy = vi.spyOn(document.body, 'appendChild');
    expect(() => ref.current?.downloadSnapshot('my badge / #1')).toThrow('Download blocked');
    const anchor = appendSpy.mock.calls[0][0] as HTMLAnchorElement;
    expect(anchor.download).toBe('my-badge----1.png');
    expect(document.body.contains(anchor)).toBe(false);
    expect(clickSpy).toHaveBeenCalled();

    clickSpy.mockImplementation(() => {});
    appendSpy.mockClear();
    ref.current?.downloadSnapshot('   ');
    const fallbackAnchor = appendSpy.mock.calls[0][0] as HTMLAnchorElement;
    expect(fallbackAnchor.download).toBe('klagklig-custom.png');
  });

  it('StudioLighting: renders all 5 Lightformers, ambient, 2 directional lights, point light, ContactShadows, and configures keyLight shadow frustum', () => {
    const mapSizeSet = vi.fn();
    const updateProjectionMatrix = vi.fn();
    const shadowMock = {
      mapSize: { set: mapSizeSet },
      bias: 0,
      camera: {
        near: 0,
        far: 0,
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        updateProjectionMatrix,
      },
    };
    const origCreateElement = document.createElement.bind(document);
    const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tagName: string, options?: ElementCreationOptions) => {
      const el = origCreateElement(tagName, options);
      if (tagName.toLowerCase() === 'directionallight') {
        Object.defineProperty(el, 'shadow', {
          configurable: true,
          value: shadowMock,
        });
      }
      return el;
    });

    const { container } = render(<StudioLighting shadowY={-1.12} shadowKey="probe" />);
    createElementSpy.mockRestore();

    expect(screen.getAllByTestId('drei-lightformer')).toHaveLength(5);
    expect(screen.getByTestId('drei-contact-shadows')).toBeInTheDocument();
    expect(container.querySelectorAll('ambientlight')).toHaveLength(1);
    expect(container.querySelectorAll('directionallight')).toHaveLength(2);
    expect(container.querySelectorAll('pointlight')).toHaveLength(1);

    expect(mapSizeSet).toHaveBeenCalledWith(1024, 1024);
    expect(shadowMock.bias).toBe(-0.0004);
    expect(shadowMock.camera.near).toBe(0.5);
    expect(shadowMock.camera.far).toBe(20);
    expect(shadowMock.camera.left).toBe(-4);
    expect(shadowMock.camera.right).toBe(4);
    expect(shadowMock.camera.top).toBe(4);
    expect(shadowMock.camera.bottom).toBe(-4);
    expect(updateProjectionMatrix).toHaveBeenCalledTimes(1);
  });

  it('KeycapMesh: ignores drag-clicks (delta > 4), respects interactive=false, animates pointerDown/pointerUp, disposes earGeometry on shape switch, and resets cursor on unmount', () => {
    const disposeSpy = vi.spyOn(THREE.ExtrudeGeometry.prototype, 'dispose');
    const onPress = vi.fn();

    const { container, rerender, unmount } = render(
      <KeycapMesh shape="cat-ear" color="#FFE66D" finish="matte" interactive={true} onPress={onPress} />,
    );
    const innerGroup = container.querySelector('group > group') as
      | (HTMLElement & { position?: THREE.Vector3 })
      | null;
    innerGroup!.position = new THREE.Vector3(0, 0, 0);

    const reactPropsKey = Object.keys(innerGroup!).find((k) => k.startsWith('__reactProps$'));
    expect(reactPropsKey).toBeDefined();
    const reactProps = (innerGroup as unknown as Record<string, { onClick?: (e: unknown) => void }>)[
      reactPropsKey!
    ];
    act(() => {
      reactProps.onClick?.({ delta: 8, stopPropagation: vi.fn() });
    });
    expect(onPress).not.toHaveBeenCalled();

    fireEvent.pointerOver(innerGroup!);
    expect(document.body.style.cursor).toBe('pointer');
    fireEvent.pointerDown(innerGroup!);
    act(() => advanceFrames(8, 0.016));
    expect(innerGroup!.position!.y).toBeLessThan(-0.04);

    fireEvent.pointerOut(innerGroup!);
    expect(document.body.style.cursor).toBe('auto');
    act(() => advanceFrames(45, 0.016));
    expect(innerGroup!.position!.y).toBeCloseTo(0, 2);

    const beforeDispose = disposeSpy.mock.calls.length;
    rerender(
      <KeycapMesh shape="flat" color="#FFE66D" finish="matte" interactive={false} onPress={onPress} />,
    );
    expect(disposeSpy.mock.calls.length - beforeDispose).toBe(2);

    fireEvent.pointerOver(innerGroup!);
    expect(document.body.style.cursor).toBe('auto');
    fireEvent.click(innerGroup!);
    expect(onPress).not.toHaveBeenCalled();

    unmount();
    expect(document.body.style.cursor).toBe('auto');
  });

  it('Models: direct keycap click fires playSwitchSound, mid-wave testClickSignal resets cleanly, and minimal option models render without keyring/charm/stand/text', () => {
    vi.useFakeTimers();

    const { container: singleContainer } = render(
      <SingleClickerModel
        config={{
          ...PRODUCT_TEMPLATE_MAP['single-clicker'].defaultConfig,
          switchType: 'linear-red',
          charmIcon: 'none',
          includeKeyring: false,
          text: '',
        }}
      />,
    );
    const singleCapGroup = singleContainer.querySelector('group > group > group')!;
    fireEvent.click(singleCapGroup);
    expect(mockPlaySwitchSound).toHaveBeenCalledWith('linear-red');
    mockPlaySwitchSound.mockClear();

    const { rerender } = render(
      <FidgetBarModel
        config={{
          ...PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig,
          switchType: 'clicky-blue',
          keycapColors: [],
          includeKeyring: false,
        }}
        testClickSignal={0}
      />,
    );
    rerender(
      <FidgetBarModel
        config={{ ...PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig, switchType: 'clicky-blue' }}
        testClickSignal={1}
      />,
    );
    act(() => vi.advanceTimersByTime(100));
    expect(mockPlaySwitchSound).toHaveBeenCalledTimes(2);

    rerender(
      <FidgetBarModel
        config={{ ...PRODUCT_TEMPLATE_MAP['fidget-bar'].defaultConfig, switchType: 'linear-red' }}
        testClickSignal={2}
      />,
    );
    act(() => vi.advanceTimersByTime(400));
    expect(mockPlaySwitchSound).toHaveBeenCalledTimes(6);
    expect(mockPlaySwitchSound).toHaveBeenLastCalledWith('linear-red');

    render(
      <>
        <NameKeychainModel
          config={{
            ...PRODUCT_TEMPLATE_MAP['name-keychain'].defaultConfig,
            text: '',
            charmIcon: 'none',
            includeKeyring: false,
          }}
        />
        <NfcBadgeModel
          config={{
            ...PRODUCT_TEMPLATE_MAP['nfc-badge'].defaultConfig,
            text: '',
            charmIcon: 'none',
            includeKeyring: false,
            includeDeskStand: false,
          }}
        />
      </>,
    );
  });

  it('RaisedText3D & FilamentMaterial: verifies 3-layer Z-positions, shaded colors, prototype-safe fontId/finish, and clamped roughness', () => {
    render(
      <RaisedText3D
        text="HI"
        fontId={'toString' as unknown as FontId}
        color="#FFF"
        layerStep={0.02}
      />,
    );
    const layers = screen.getAllByTestId('drei-text');
    expect(layers).toHaveLength(3);
    expect(layers[0].getAttribute('data-font')).toBe(FONT_OPTION_MAP.jua.fontUrl);
    expect(layers[0].getAttribute('data-position')).toBe('0,0,0');
    expect(layers[1].getAttribute('data-position')).toBe('0,0,0.02');
    expect(layers[2].getAttribute('data-position')).toBe('0,0,0.04');
    expect(layers[2].getAttribute('data-color')).toBe('#FFF');
    expect(layers[0].getAttribute('data-color')).not.toBe(layers[2].getAttribute('data-color'));

    const { container } = render(
      <FilamentMaterial
        color="#123"
        finish={'constructor' as unknown as FilamentFinish}
        roughnessOffset={-1}
        metalnessOffset={2}
      />,
    );
    const mat = container.querySelector('meshphysicalmaterial');
    expect(mat?.getAttribute('color')).toBe('#123');
    expect(Number(mat?.getAttribute('roughness'))).toBeCloseTo(0.05, 4);
    expect(Number(mat?.getAttribute('metalness'))).toBeCloseTo(1, 4);
  });
});
