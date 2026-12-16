import * as THREE from 'three';

const KAPPA = (4 / 3) * (Math.SQRT2 - 1);
const EPS = 1e-6;

function safePositive(value: number, fallback: number, min = 0.01): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, value);
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function createEllipseShape(cx: number, cy: number, rx: number, ry: number): THREE.Shape {
  const shape = new THREE.Shape();
  const kx = rx * KAPPA;
  const ky = ry * KAPPA;

  shape.moveTo(cx, cy - ry);
  shape.bezierCurveTo(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy);
  shape.bezierCurveTo(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry);
  shape.bezierCurveTo(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy);
  shape.bezierCurveTo(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry);
  return shape;
}

export function createRoundedRectShape(
  width: number,
  height: number,
  radius = 0.2,
): THREE.Shape {
  const w = safePositive(width, 1);
  const h = safePositive(height, 1);
  const hw = w / 2;
  const hh = h / 2;
  const cr = clamp(radius, 0, Math.min(hw, hh), Math.min(0.2, hw, hh));

  const shape = new THREE.Shape();

  if (cr <= EPS) {
    shape.moveTo(-hw, -hh);
    shape.lineTo(hw, -hh);
    shape.lineTo(hw, hh);
    shape.lineTo(-hw, hh);
    shape.closePath();
    return shape;
  }

  const k = cr * KAPPA;
  const hasHoriz = hw - cr > EPS;
  const hasVert = hh - cr > EPS;

  shape.moveTo(-hw + cr, -hh);
  if (hasHoriz) {
    shape.lineTo(hw - cr, -hh);
  }
  shape.bezierCurveTo(hw - cr + k, -hh, hw, -hh + cr - k, hw, -hh + cr);
  if (hasVert) {
    shape.lineTo(hw, hh - cr);
  }
  shape.bezierCurveTo(hw, hh - cr + k, hw - cr + k, hh, hw - cr, hh);
  if (hasHoriz) {
    shape.lineTo(-hw + cr, hh);
  }
  shape.bezierCurveTo(-hw + cr - k, hh, -hw, hh - cr + k, -hw, hh - cr);
  if (hasVert) {
    shape.lineTo(-hw, -hh + cr);
  }
  shape.bezierCurveTo(-hw, -hh + cr - k, -hw + cr - k, -hh, -hw + cr, -hh);

  return shape;
}

export function createPillShape(
  width: number,
  height: number,
  radius?: number,
): THREE.Shape {
  const w = safePositive(width, 2);
  const h = safePositive(height, 1);
  const maxR = Math.min(w, h) / 2;
  const cr = radius === undefined ? maxR : clamp(radius, 0, maxR, maxR);
  return createRoundedRectShape(w, h, cr);
}

export function createHeartShape(size = 1): THREE.Shape {
  const s = safePositive(size, 1);
  const shape = new THREE.Shape();

  shape.moveTo(0, -0.46 * s);
  shape.bezierCurveTo(0.18 * s, -0.34 * s, 0.52 * s, -0.06 * s, 0.52 * s, 0.2 * s);
  shape.bezierCurveTo(0.52 * s, 0.42 * s, 0.2 * s, 0.52 * s, 0, 0.24 * s);
  shape.bezierCurveTo(-0.2 * s, 0.52 * s, -0.52 * s, 0.42 * s, -0.52 * s, 0.2 * s);
  shape.bezierCurveTo(-0.52 * s, -0.06 * s, -0.18 * s, -0.34 * s, 0, -0.46 * s);

  return shape;
}

export function createStarShape(
  outerRadius = 0.5,
  innerRadius?: number,
  points = 5,
): THREE.Shape {
  const safeOuter = safePositive(outerRadius, 0.5);
  const defaultInner = safeOuter * 0.44;
  const safeInner =
    innerRadius === undefined
      ? defaultInner
      : clamp(innerRadius, safeOuter * 0.1, safeOuter * 0.9, defaultInner);
  const safePoints = Math.max(3, Math.round(Number.isFinite(points) ? points : 5));

  const shape = new THREE.Shape();
  const totalVertices = safePoints * 2;
  const step = Math.PI / safePoints;

  for (let i = 0; i < totalVertices; i += 1) {
    const r = i % 2 === 0 ? safeOuter : safeInner;
    const angle = Math.PI / 2 + i * step;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) {
      shape.moveTo(x, y);
    } else {
      shape.lineTo(x, y);
    }
  }
  shape.closePath();

  return shape;
}

export interface PawShapes {
  pad: THREE.Shape;
  toes: THREE.Shape[];
}

export function createPawShapes(size = 1): PawShapes {
  const s = safePositive(size, 1);

  const pad = new THREE.Shape();
  pad.moveTo(0, -0.36 * s);
  pad.bezierCurveTo(0.24 * s, -0.36 * s, 0.36 * s, -0.24 * s, 0.33 * s, -0.08 * s);
  pad.bezierCurveTo(0.3 * s, 0.04 * s, 0.16 * s, 0.12 * s, 0, 0.09 * s);
  pad.bezierCurveTo(-0.16 * s, 0.12 * s, -0.3 * s, 0.04 * s, -0.33 * s, -0.08 * s);
  pad.bezierCurveTo(-0.36 * s, -0.24 * s, -0.24 * s, -0.36 * s, 0, -0.36 * s);

  const toes: THREE.Shape[] = [
    createEllipseShape(-0.34 * s, 0.23 * s, 0.1 * s, 0.115 * s),
    createEllipseShape(-0.125 * s, 0.28 * s, 0.105 * s, 0.14 * s),
    createEllipseShape(0.125 * s, 0.28 * s, 0.105 * s, 0.14 * s),
    createEllipseShape(0.34 * s, 0.23 * s, 0.1 * s, 0.115 * s),
  ];

  return { pad, toes };
}

export function createBoltShape(size = 1): THREE.Shape {
  const s = safePositive(size, 1);
  const shape = new THREE.Shape();

  shape.moveTo(0.1 * s, 0.5 * s);
  shape.lineTo(-0.3 * s, 0.02 * s);
  shape.lineTo(-0.04 * s, 0.02 * s);
  shape.lineTo(-0.14 * s, -0.5 * s);
  shape.lineTo(0.3 * s, -0.02 * s);
  shape.lineTo(0.04 * s, -0.02 * s);
  shape.closePath();

  return shape;
}

export function createCrownShape(size = 1): THREE.Shape {
  const s = safePositive(size, 1);
  const shape = new THREE.Shape();

  shape.moveTo(-0.42 * s, -0.32 * s);
  shape.lineTo(0.42 * s, -0.32 * s);
  shape.lineTo(0.48 * s, 0.24 * s);
  shape.lineTo(0.2 * s, 0.02 * s);
  shape.lineTo(0, 0.38 * s);
  shape.lineTo(-0.2 * s, 0.02 * s);
  shape.lineTo(-0.48 * s, 0.24 * s);
  shape.closePath();

  return shape;
}

export function createStandWedgeShape(
  width = 1.6,
  height = 0.85,
  slotWidth = 0.26,
): THREE.Shape {
  const w = safePositive(width, 1.6, 0.4);
  const h = safePositive(height, 0.85, 0.3);
  const sw = clamp(slotWidth, 0.08, w * 0.45, Math.min(0.26, w * 0.25));

  const xBack = -w * 0.5;
  const xFront = w * 0.5;
  const xLipInner = xFront - w * 0.14;
  const xSlotBack = xLipInner - sw;
  const backrestTopX = xSlotBack - Math.min(w * 0.16, (xSlotBack - xBack) * 0.45);

  const lipTopY = h * 0.38;
  const slotFloorY = h * 0.18;

  const shape = new THREE.Shape();
  shape.moveTo(xBack, 0);
  shape.lineTo(xFront, 0);
  shape.lineTo(xFront, lipTopY);
  shape.lineTo(xLipInner, lipTopY);
  shape.lineTo(xLipInner, slotFloorY);
  shape.lineTo(xSlotBack, slotFloorY);
  shape.lineTo(backrestTopX, h);
  shape.lineTo(xBack, h * 0.24);
  shape.closePath();

  return shape;
}
