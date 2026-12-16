import { getOwnMapValue, FILAMENT_FINISH_MAP } from '../../../../data/catalog';
import type { FilamentFinish } from '../../../../types/customizer';

export interface FilamentMaterialProps {
  color: string;
  finish: FilamentFinish;
  roughnessOffset?: number;
  metalnessOffset?: number;
  opacity?: number;
  transparent?: boolean;
}

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function normalizeHexColor(color: string, fallback = '#FFFFFF'): string {
  const trimmed = typeof color === 'string' ? color.trim() : '';
  if (HEX_COLOR_RE.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

export function FilamentMaterial({
  color,
  finish,
  roughnessOffset = 0,
  metalnessOffset = 0,
  opacity,
  transparent,
}: FilamentMaterialProps) {
  const spec = getOwnMapValue(FILAMENT_FINISH_MAP, finish, FILAMENT_FINISH_MAP.matte);
  const safeColor = normalizeHexColor(color, '#FFFFFF');
  const safeRoughnessOffset = Number.isFinite(roughnessOffset) ? roughnessOffset : 0;
  const safeMetalnessOffset = Number.isFinite(metalnessOffset) ? metalnessOffset : 0;
  const roughness = Math.max(0.05, clamp01(spec.roughness + safeRoughnessOffset));
  const metalness = clamp01(spec.metalness + safeMetalnessOffset);
  const envMapIntensity = finish === 'glossy' ? 1.35 : finish === 'silk' ? 1.2 : 0.75;

  return (
    <meshPhysicalMaterial
      color={safeColor}
      roughness={roughness}
      metalness={metalness}
      clearcoat={spec.clearcoat}
      clearcoatRoughness={spec.clearcoatRoughness}
      envMapIntensity={envMapIntensity}
      opacity={opacity}
      transparent={transparent}
    />
  );
}
