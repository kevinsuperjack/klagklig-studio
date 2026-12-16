import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

import type { FilamentFinish } from '../../../../types/customizer';
import { createStandWedgeShape } from '../../../../utils/geometry';
import { FilamentMaterial } from './FilamentMaterial';

export interface DeskStandMeshProps {
  color: string;
  finish: FilamentFinish;
  position?: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
  depth?: number;
  height?: number;
  slotWidth?: number;
}

export function DeskStandMesh({
  color,
  finish,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 1.55,
  depth = 1.5,
  height = 0.82,
  slotWidth = 0.4,
}: DeskStandMeshProps) {
  const geometry = useMemo(() => {
    const shape = createStandWedgeShape(depth, height, slotWidth);
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 12,
    });
    geom.translate(0, 0, -width / 2);
    geom.rotateY(-Math.PI / 2);
    return geom;
  }, [depth, height, slotWidth, width]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <FilamentMaterial color={color} finish={finish} />
      </mesh>
    </group>
  );
}
