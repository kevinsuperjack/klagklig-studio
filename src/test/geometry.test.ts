import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  createBoltShape,
  createCrownShape,
  createHeartShape,
  createPawShapes,
  createPillShape,
  createRoundedRectShape,
  createStandWedgeShape,
  createStarShape,
} from '../utils/geometry';

function assertValidExtrudableShape(shape: THREE.Shape): THREE.Box3 {
  expect(shape).toBeInstanceOf(THREE.Shape);
  const pts = shape.getPoints(24);
  expect(pts.length).toBeGreaterThanOrEqual(4);
  expect(THREE.ShapeUtils.isClockWise(pts)).toBe(false);
  expect(THREE.ShapeUtils.area(pts)).toBeGreaterThan(0);

  const configs: THREE.ExtrudeGeometryOptions[] = [
    { depth: 0.2, bevelEnabled: false },
    {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    },
  ];

  let flatBox = new THREE.Box3();
  configs.forEach((options, index) => {
    const geometry = new THREE.ExtrudeGeometry(shape, options);
    const pos = geometry.getAttribute('position');
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count; i += 1) {
      expect(Number.isFinite(pos.getX(i))).toBe(true);
      expect(Number.isFinite(pos.getY(i))).toBe(true);
      expect(Number.isFinite(pos.getZ(i))).toBe(true);
    }
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const size = new THREE.Vector3();
    box.getSize(size);
    expect(size.x).toBeGreaterThan(0);
    expect(size.y).toBeGreaterThan(0);
    expect(size.z).toBeGreaterThan(0);
    if (index === 0) {
      flatBox = box.clone();
    }
    geometry.dispose();
  });

  return flatBox;
}

describe('procedural 3D geometry builders', () => {
  it('createPillShape handles capsules, oversized radii, vertical pills, circles, and invalid inputs', () => {
    const capsule = assertValidExtrudableShape(createPillShape(3, 1));
    expect(capsule.min.x).toBeCloseTo(-1.5, 2);
    expect(capsule.max.x).toBeCloseTo(1.5, 2);
    expect(capsule.min.y).toBeCloseTo(-0.5, 2);
    expect(capsule.max.y).toBeCloseTo(0.5, 2);

    const overClamped = assertValidExtrudableShape(createPillShape(3, 1, 99));
    expect(overClamped.max.x - overClamped.min.x).toBeCloseTo(3, 2);
    expect(overClamped.max.y - overClamped.min.y).toBeCloseTo(1, 2);

    assertValidExtrudableShape(createPillShape(1, 3));
    assertValidExtrudableShape(createPillShape(1, 1));
    assertValidExtrudableShape(createPillShape(-5, Number.NaN, -1));
  });

  it('createRoundedRectShape centers bounds and handles radius=0 and oversized radius', () => {
    const rect = assertValidExtrudableShape(createRoundedRectShape(2.4, 1.2, 0.25));
    expect(rect.min.x).toBeCloseTo(-1.2, 2);
    expect(rect.max.x).toBeCloseTo(1.2, 2);
    expect(rect.min.y).toBeCloseTo(-0.6, 2);
    expect(rect.max.y).toBeCloseTo(0.6, 2);

    const sharp = assertValidExtrudableShape(createRoundedRectShape(2, 1, 0));
    expect(sharp.min.x).toBeCloseTo(-1, 3);
    expect(sharp.max.x).toBeCloseTo(1, 3);

    assertValidExtrudableShape(createRoundedRectShape(2, 1, 50));
  });

  it('createHeartShape builds a symmetric Y-up extrudable heart', () => {
    const box = assertValidExtrudableShape(createHeartShape(1.5));
    expect(Math.abs(box.min.x + box.max.x)).toBeLessThan(1e-4);
    expect(box.max.y).toBeGreaterThan(0);
    expect(box.min.y).toBeLessThan(0);
  });

  it('createStarShape builds 5-point and custom-point stars with clamped innerRadius', () => {
    const star5 = assertValidExtrudableShape(createStarShape(0.5));
    expect(star5.max.y).toBeCloseTo(0.5, 2);

    assertValidExtrudableShape(createStarShape(0.8, 0.35, 6));
    assertValidExtrudableShape(createStarShape(0.5, 10, 5));
    assertValidExtrudableShape(createStarShape(0.5, 0, 5));
  });

  it('createPawShapes returns pad and 4 disjoint non-overlapping toes', () => {
    const { pad, toes } = createPawShapes(1.2);
    expect(toes).toHaveLength(4);

    const padBox = assertValidExtrudableShape(pad);
    const toeBoxes = toes.map((toe) => assertValidExtrudableShape(toe));

    for (const toeBox of toeBoxes) {
      expect(toeBox.min.y).toBeGreaterThan(padBox.max.y);
    }

    for (let i = 0; i < toeBoxes.length - 1; i += 1) {
      expect(toeBoxes[i].max.x).toBeLessThan(toeBoxes[i + 1].min.x);
    }
  });

  it('createBoltShape and createCrownShape produce valid symmetric/simple extrudable shapes', () => {
    assertValidExtrudableShape(createBoltShape(1.2));

    const crownBox = assertValidExtrudableShape(createCrownShape(1.4));
    expect(Math.abs(crownBox.min.x + crownBox.max.x)).toBeLessThan(1e-4);
    expect(crownBox.min.y).toBeCloseTo(-0.32 * 1.4, 2);
  });

  it('createStandWedgeShape rests on y=0, spans width and height, and clamps slotWidth safely', () => {
    const box = assertValidExtrudableShape(createStandWedgeShape(1.8, 0.9, 0.25));
    expect(box.min.y).toBeCloseTo(0, 4);
    expect(box.max.y).toBeCloseTo(0.9, 3);
    expect(box.min.x).toBeCloseTo(-0.9, 3);
    expect(box.max.x).toBeCloseTo(0.9, 3);

    const clampedBox = assertValidExtrudableShape(createStandWedgeShape(1.6, 0.85, 99));
    expect(clampedBox.min.y).toBeCloseTo(0, 4);
    expect(clampedBox.max.x - clampedBox.min.x).toBeCloseTo(1.6, 3);
  });
});
