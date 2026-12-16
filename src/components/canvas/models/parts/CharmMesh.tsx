import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

import type { CharmIcon, FilamentFinish } from '../../../../types/customizer';
import {
  createBoltShape,
  createCrownShape,
  createHeartShape,
  createPawShapes,
  createStarShape,
} from '../../../../utils/geometry';
import { FilamentMaterial } from './FilamentMaterial';

export interface CharmMeshProps {
  icon: CharmIcon;
  color: string;
  finish: FilamentFinish;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}

export function CharmMesh({
  icon,
  color,
  finish,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}: CharmMeshProps) {
  const geometries = useMemo(() => {
    if (icon === 'none') {
      return [];
    }

    let shapes: THREE.Shape[] = [];
    switch (icon) {
      case 'star':
        shapes = [createStarShape(0.34)];
        break;
      case 'heart':
        shapes = [createHeartShape(0.64)];
        break;
      case 'bolt':
        shapes = [createBoltShape(0.66)];
        break;
      case 'crown':
        shapes = [createCrownShape(0.66)];
        break;
      case 'paw': {
        const paw = createPawShapes(0.66);
        shapes = [paw.pad, ...paw.toes];
        break;
      }
    }

    return shapes.map((shape) => {
      const geom = new THREE.ExtrudeGeometry(shape, {
        depth: 0.1,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 3,
        curveSegments: 20,
      });
      geom.translate(0, 0, -0.05);
      return geom;
    });
  }, [icon]);

  useEffect(() => {
    return () => {
      geometries.forEach((geom) => geom.dispose());
    };
  }, [geometries]);

  if (icon === 'none' || geometries.length === 0) {
    return null;
  }

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {geometries.map((geometry, idx) => (
        <mesh key={idx} geometry={geometry} castShadow receiveShadow>
          <FilamentMaterial color={color} finish={finish} />
        </mesh>
      ))}
    </group>
  );
}
