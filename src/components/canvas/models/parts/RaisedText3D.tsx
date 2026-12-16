import { Suspense } from 'react';
import { Text } from '@react-three/drei';
import * as THREE from 'three';

import {
  FONT_OPTION_MAP,
  getOwnMapValue,
  sanitizeLoneSurrogates,
} from '../../../../data/catalog';
import type { FontId } from '../../../../types/customizer';

export interface RaisedText3DProps {
  text: string;
  fontId: FontId;
  color: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  fontSize?: number;
  maxWidth?: number;
  layerStep?: number;
  anchorX?: 'left' | 'center' | 'right';
  anchorY?: 'top' | 'middle' | 'bottom';
}

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const FONT_MAX_ADVANCE_EM: Record<FontId, number> = {
  jua: 0.92,
  chewy: 0.84,
  'dela-gothic-one': 1.14,
  'space-grotesk': 1.05,
  inter: 1.08,
};

function normalizeHexColor(color: string, fallback = '#1E293B'): string {
  const trimmed = typeof color === 'string' ? color.trim() : '';
  if (HEX_COLOR_RE.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function shadeColor(hex: string, factor: number): string {
  const safeHex = normalizeHexColor(hex, '#1E293B');
  const parsed = new THREE.Color(safeHex);
  parsed.multiplyScalar(factor);
  return `#${parsed.getHexString()}`;
}

export function RaisedText3D({
  text,
  fontId,
  color,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  fontSize = 0.24,
  maxWidth = 1.6,
  layerStep = 0.014,
  anchorX = 'center',
  anchorY = 'middle',
}: RaisedText3DProps) {
  const cleaned = sanitizeLoneSurrogates(text).trim();
  if (!cleaned) {
    return null;
  }

  const fontOption = getOwnMapValue(FONT_OPTION_MAP, fontId, FONT_OPTION_MAP.jua);
  const chars = Array.from(cleaned);
  const charCount = Math.max(1, chars.length);
  const baseFontMaxEm = getOwnMapValue<Record<FontId, number>, number>(
    FONT_MAX_ADVANCE_EM,
    fontOption.id,
    1.14,
  );
  const hasWideNonAscii = chars.some((ch) => (ch.codePointAt(0) ?? 0) > 0x7f);
  const advancePerEm = hasWideNonAscii ? Math.max(baseFontMaxEm, 1.6) : baseFontMaxEm;
  const estimatedWidth = charCount * fontSize * advancePerEm;
  const fitFontSize =
    estimatedWidth > maxWidth ? (maxWidth / estimatedWidth) * fontSize : fontSize;
  const minFontSize = Math.max(0.001, Math.min(0.1, maxWidth / (charCount * advancePerEm)));
  const computedFontSize = Math.max(minFontSize, Math.min(fontSize, fitFontSize));

  const safeColor = normalizeHexColor(color, '#1E293B');
  const baseLayerColor = shadeColor(safeColor, 0.52);
  const midLayerColor = shadeColor(safeColor, 0.76);

  return (
    <group position={position} rotation={rotation}>
      <Suspense fallback={null}>
        <Text
          position={[0, 0, 0]}
          font={fontOption.fontUrl}
          fontSize={computedFontSize}
          maxWidth={maxWidth}
          whiteSpace="nowrap"
          anchorX={anchorX}
          anchorY={anchorY}
          textAlign="center"
          color={baseLayerColor}
          sdfGlyphSize={64}
        >
          {cleaned}
        </Text>
        <Text
          position={[0, 0, layerStep]}
          font={fontOption.fontUrl}
          fontSize={computedFontSize}
          maxWidth={maxWidth}
          whiteSpace="nowrap"
          anchorX={anchorX}
          anchorY={anchorY}
          textAlign="center"
          color={midLayerColor}
          sdfGlyphSize={64}
        >
          {cleaned}
        </Text>
        <Text
          position={[0, 0, layerStep * 2]}
          font={fontOption.fontUrl}
          fontSize={computedFontSize}
          maxWidth={maxWidth}
          whiteSpace="nowrap"
          anchorX={anchorX}
          anchorY={anchorY}
          textAlign="center"
          color={safeColor}
          sdfGlyphSize={64}
        >
          {cleaned}
        </Text>
      </Suspense>
    </group>
  );
}
