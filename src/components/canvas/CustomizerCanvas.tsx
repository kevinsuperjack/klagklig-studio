import {
  Component,
  type ComponentRef,
  type ErrorInfo,
  type ReactNode,
  Suspense,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Download, RefreshCw, RotateCw, Volume2 } from 'lucide-react';
import * as THREE from 'three';

import {
  getOwnMapValue,
  getProductTemplate,
  sanitizeLoneSurrogates,
} from '../../data/catalog';
import type {
  CustomConfig,
  CustomizerCanvasHandle,
  ProductTemplateId,
} from '../../types/customizer';
import { StudioLighting } from './StudioLighting';
import { FidgetBarModel } from './models/FidgetBarModel';
import { NameKeychainModel } from './models/NameKeychainModel';
import { NfcBadgeModel } from './models/NfcBadgeModel';
import { SingleClickerModel } from './models/SingleClickerModel';

export interface CustomizerCanvasProps {
  config: CustomConfig;
  className?: string;
  interactive?: boolean;
  compact?: boolean;
  showToolbar?: boolean;
  showDimensions?: boolean;
  initialAutoRotate?: boolean;
  onTestClick?: () => void;
}

interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  shadowY: number;
}

const CAMERA_PRESETS: Record<ProductTemplateId, CameraPreset> = {
  'single-clicker': {
    position: [2.2, 1.9, 3.2],
    target: [0, 0.05, 0],
    shadowY: -1.12,
  },
  'fidget-bar': {
    position: [2.2, 2.3, 5.2],
    target: [0, 0.05, 0],
    shadowY: -1.12,
  },
  'name-keychain': {
    position: [0.4, 1.6, 4.8],
    target: [0, 0, 0],
    shadowY: -1.12,
  },
  'nfc-badge': {
    position: [1.7, 1.9, 4.3],
    target: [0, 0.02, 0],
    shadowY: -1.12,
  },
};

interface CanvasErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
  onError?: () => void;
}

interface CanvasErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<
  CanvasErrorBoundaryProps,
  CanvasErrorBoundaryState
> {
  state: CanvasErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): CanvasErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error boundary prevents WebGL failures from crashing the storefront UI
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface SceneContentProps {
  config: CustomConfig;
  interactive: boolean;
  compact: boolean;
  autoRotate: boolean;
  resetSignal: number;
  testClickSignal: number;
}

function SceneContent({
  config,
  interactive,
  compact,
  autoRotate,
  resetSignal,
  testClickSignal,
}: SceneContentProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const template = getProductTemplate(config.productId);
  const preset = getOwnMapValue(
    CAMERA_PRESETS,
    template.id,
    CAMERA_PRESETS['single-clicker'],
  );
  const prevProductRef = useRef<ProductTemplateId>(template.id);
  const prevResetRef = useRef<number>(resetSignal);

  useEffect(() => {
    const productChanged = prevProductRef.current !== template.id;
    const resetTriggered = prevResetRef.current !== resetSignal;
    prevProductRef.current = template.id;
    prevResetRef.current = resetSignal;

    if (!productChanged && !resetTriggered) return;

    const controls = controlsRef.current;
    if (!controls) return;

    controls.target?.set?.(preset.target[0], preset.target[1], preset.target[2]);
    controls.object?.position?.set?.(
      preset.position[0],
      preset.position[1],
      preset.position[2],
    );
    controls.saveState?.();
    if (resetTriggered) {
      controls.reset?.();
    } else {
      controls.update?.();
    }
  }, [template.id, preset.position, preset.target, resetSignal]);

  const shadowKey = `${template.id}-${config.includeDeskStand ? 'stand' : 'flat'}-${config.charmIcon}-${config.includeKeyring ? 'ring' : 'noring'}-${config.keycapShape}-${Array.from(sanitizeLoneSurrogates(config.text).trim()).length}`;

  return (
    <>
      <color attach="background" args={['#FFF8E7']} />
      <StudioLighting
        shadowY={preset.shadowY}
        shadowKey={shadowKey}
        compact={compact}
      />

      <Suspense fallback={null}>
        {template.id === 'single-clicker' && (
          <SingleClickerModel
            key={template.id}
            config={config}
            testClickSignal={testClickSignal}
            interactive={interactive}
          />
        )}
        {template.id === 'fidget-bar' && (
          <FidgetBarModel
            key={template.id}
            config={config}
            testClickSignal={testClickSignal}
            interactive={interactive}
          />
        )}
        {template.id === 'name-keychain' && (
          <NameKeychainModel key={template.id} config={config} />
        )}
        {template.id === 'nfc-badge' && (
          <NfcBadgeModel key={template.id} config={config} />
        )}
      </Suspense>

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        enableZoom={interactive}
        enableRotate={interactive}
        target={preset.target}
        autoRotate={autoRotate}
        autoRotateSpeed={1.6}
        minDistance={2.2}
        maxDistance={9}
        minPolarAngle={0.2}
        maxPolarAngle={Math.PI * 0.62}
      />
    </>
  );
}

export const CustomizerCanvas = forwardRef<
  CustomizerCanvasHandle,
  CustomizerCanvasProps
>(function CustomizerCanvas(
  {
    config,
    className = '',
    interactive = true,
    compact = false,
    showToolbar = !compact,
    showDimensions = !compact,
    initialAutoRotate = compact,
    onTestClick,
  },
  ref,
) {
  const template = getProductTemplate(config.productId);
  const preset = getOwnMapValue(
    CAMERA_PRESETS,
    template.id,
    CAMERA_PRESETS['single-clicker'],
  );
  const supportsTestClick =
    template.id === 'single-clicker' || template.id === 'fidget-bar';

  const [autoRotate, setAutoRotate] = useState<boolean>(initialAutoRotate);
  const [resetSignal, setResetSignal] = useState<number>(0);
  const [testClickSignal, setTestClickSignal] = useState<number>(0);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [retryKey, setRetryKey] = useState<number>(0);

  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.Camera | null>(null);
  const contextLostRef = useRef<boolean>(false);
  const cleanupContextListenersRef = useRef<(() => void) | null>(null);

  const clearRendererRefs = useCallback(() => {
    cleanupContextListenersRef.current?.();
    cleanupContextListenersRef.current = null;
    glRef.current = null;
    sceneRef.current = null;
    cameraRef.current = null;
  }, []);

  useEffect(() => {
    setTestClickSignal(0);
  }, [template.id]);

  useEffect(() => {
    return () => {
      clearRendererRefs();
    };
  }, [clearRendererRefs]);

  const captureSnapshot = useCallback((): string => {
    if (contextLostRef.current || contextLost) {
      return '';
    }
    const gl = glRef.current as
      | (THREE.WebGLRenderer & { isContextLost?: () => boolean })
      | null;
    const rawContext =
      gl && typeof gl.getContext === 'function' ? gl.getContext() : null;
    if (
      !gl ||
      (typeof gl.isContextLost === 'function' && gl.isContextLost()) ||
      (rawContext &&
        typeof rawContext.isContextLost === 'function' &&
        rawContext.isContextLost()) ||
      !gl.domElement ||
      typeof gl.domElement.toDataURL !== 'function'
    ) {
      return '';
    }
    try {
      if (sceneRef.current && cameraRef.current && typeof gl.render === 'function') {
        gl.render(sceneRef.current, cameraRef.current);
      }
      const dataUrl = gl.domElement.toDataURL('image/png');
      return typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')
        ? dataUrl
        : '';
    } catch {
      return '';
    }
  }, [contextLost]);

  const resetCamera = useCallback(() => {
    setResetSignal((prev) => prev + 1);
  }, []);

  const triggerTestClick = useCallback(() => {
    if (!supportsTestClick) return;
    setTestClickSignal((prev) => prev + 1);
    onTestClick?.();
  }, [onTestClick, supportsTestClick]);

  const downloadSnapshot = useCallback(
    (filename?: string) => {
      const dataUrl = captureSnapshot();
      if (!dataUrl || typeof document === 'undefined' || !document.body) {
        return;
      }

      const rawName = (filename ?? `${template.slug}-custom.png`).trim();
      const sanitizedBase = rawName.replace(/[^a-zA-Z0-9._-]/g, '-') || 'klagklig-custom.png';
      const finalName = sanitizedBase.toLowerCase().endsWith('.png')
        ? sanitizedBase
        : `${sanitizedBase}.png`;

      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = finalName;
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        link.remove();
      }
    },
    [captureSnapshot, template.slug],
  );

  useImperativeHandle(
    ref,
    () => ({
      captureSnapshot,
      resetCamera,
      triggerTestClick,
      downloadSnapshot,
    }),
    [captureSnapshot, resetCamera, triggerTestClick, downloadSnapshot],
  );

  const handleCreated = useCallback(
    ({
      gl,
      scene,
      camera,
    }: {
      gl: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.Camera;
    }) => {
      gl.toneMapping = THREE.ACESFilmicToneMapping;
      gl.toneMappingExposure = 1.05;
      contextLostRef.current = false;
      glRef.current = gl;
      sceneRef.current = scene;
      cameraRef.current = camera;

      cleanupContextListenersRef.current?.();
      const canvasEl = gl.domElement;
      if (canvasEl && typeof canvasEl.addEventListener === 'function') {
        const handleLost = (event: Event) => {
          event.preventDefault();
          contextLostRef.current = true;
          glRef.current = null;
          sceneRef.current = null;
          cameraRef.current = null;
          setContextLost(true);
        };
        const handleRestored = () => {
          contextLostRef.current = false;
          glRef.current = gl;
          sceneRef.current = scene;
          cameraRef.current = camera;
          setContextLost(false);
        };
        canvasEl.addEventListener('webglcontextlost', handleLost);
        canvasEl.addEventListener('webglcontextrestored', handleRestored);
        cleanupContextListenersRef.current = () => {
          canvasEl.removeEventListener('webglcontextlost', handleLost);
          canvasEl.removeEventListener('webglcontextrestored', handleRestored);
        };
      }
    },
    [],
  );

  const handleRetryView = () => {
    clearRendererRefs();
    contextLostRef.current = false;
    setContextLost(false);
    setRetryKey((prev) => prev + 1);
  };

  const cleanedPreviewText = sanitizeLoneSurrogates(config.text).trim();

  const fallbackSpecCard = (
    <div
      data-testid="canvas-fallback-card"
      className="tactile-card flex h-full w-full flex-col items-center justify-center gap-3 bg-[#FFF8E7] p-6 text-center text-[#1E293B]"
    >
      <span className="tactile-pill bg-[#FFE66D] px-3 py-1 text-xs font-bold uppercase tracking-wide">
        3D Preview Unavailable — Live Spec Card
      </span>
      <div>
        <p className="font-heading text-lg font-bold">{template.name}</p>
        <p className="text-xs font-medium text-slate-600">{template.dimensionsMm}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span
          className="inline-block h-6 w-6 rounded-full border-2 border-[#1E293B]"
          style={{ backgroundColor: config.baseColor }}
          title={`Base ${config.baseColor}`}
        />
        <span
          className="inline-block h-6 w-6 rounded-full border-2 border-[#1E293B]"
          style={{ backgroundColor: config.rimColor }}
          title={`Rim ${config.rimColor}`}
        />
        {config.keycapColors.map((capHex, index) => (
          <span
            key={`${capHex}-${index}`}
            className="inline-block h-6 w-6 rounded-md border-2 border-[#1E293B]"
            style={{ backgroundColor: capHex }}
            title={`Keycap ${index + 1} ${capHex}`}
          />
        ))}
      </div>
      {cleanedPreviewText && (
        <p className="rounded-lg border-2 border-[#1E293B] bg-white px-3 py-1 text-sm font-bold">
          {cleanedPreviewText}
        </p>
      )}
      <button
        type="button"
        onClick={handleRetryView}
        className="tactile-btn rounded-xl bg-white px-3 py-1.5 text-xs font-bold"
      >
        Retry 3D View
      </button>
    </div>
  );

  return (
    <div
      data-testid="customizer-canvas-container"
      className={`relative overflow-hidden rounded-3xl border-2 border-[#1E293B] bg-[#FFF8E7] shadow-[0_6px_0_#1E293B] ${
        compact ? 'min-h-[260px]' : 'min-h-[380px]'
      } ${className}`.trim()}
    >
      {contextLost ? (
        fallbackSpecCard
      ) : (
        <CanvasErrorBoundary
          key={retryKey}
          fallback={fallbackSpecCard}
          onError={clearRendererRefs}
        >
          <div className="h-full w-full">
            <Canvas
              shadows
              dpr={[1, 2]}
              gl={{ preserveDrawingBuffer: true, antialias: true }}
              camera={{
                position: preset.position,
                fov: 38,
                near: 0.1,
                far: 100,
              }}
              onCreated={handleCreated}
            >
              <SceneContent
                config={config}
                interactive={interactive}
                compact={compact}
                autoRotate={autoRotate}
                resetSignal={resetSignal}
                testClickSignal={testClickSignal}
              />
            </Canvas>
          </div>
        </CanvasErrorBoundary>
      )}

      {showDimensions && (
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-2">
          <span
            data-testid="canvas-dimensions-badge"
            className="tactile-pill bg-white/95 px-3 py-1 text-xs font-bold text-[#1E293B]"
          >
            {template.dimensionsMm}
          </span>
        </div>
      )}

      {showToolbar && (
        <div
          role="toolbar"
          aria-label="3D viewport controls"
          className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-2xl border-2 border-[#1E293B] bg-white/95 p-1.5 shadow-[0_3px_0_#1E293B]"
        >
          <button
            type="button"
            onClick={resetCamera}
            aria-label="Reset camera"
            title="Reset Camera"
            className="tactile-btn flex items-center gap-1.5 rounded-xl bg-[#FFF8E7] px-2.5 py-1.5 text-xs font-bold text-[#1E293B]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoRotate((prev) => !prev)}
            aria-label="Toggle auto-rotate"
            aria-pressed={autoRotate}
            title="Toggle Auto-Rotate"
            className={`tactile-btn flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#1E293B] ${
              autoRotate ? 'bg-[#9CE5C9]' : 'bg-[#FFF8E7]'
            }`}
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Spin</span>
          </button>

          {supportsTestClick && (
            <button
              type="button"
              onClick={triggerTestClick}
              aria-label="Test click sound"
              title="Test Click"
              className="tactile-btn flex items-center gap-1.5 rounded-xl bg-[#FFE66D] px-2.5 py-1.5 text-xs font-bold text-[#1E293B]"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Test Click</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => downloadSnapshot()}
            aria-label="Download PNG snapshot"
            title="Download PNG"
            className="tactile-btn flex items-center gap-1.5 rounded-xl bg-[#C8B6FF] px-2.5 py-1.5 text-xs font-bold text-[#1E293B]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">PNG</span>
          </button>
        </div>
      )}
    </div>
  );
});
