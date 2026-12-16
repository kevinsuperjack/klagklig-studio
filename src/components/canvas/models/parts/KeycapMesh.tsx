import { useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

import type { FilamentFinish, KeycapShape } from '../../../../types/customizer';
import { createHeartShape, createRoundedRectShape } from '../../../../utils/geometry';
import { FilamentMaterial } from './FilamentMaterial';

export interface KeycapMeshProps {
  shape: KeycapShape;
  color: string;
  finish: FilamentFinish;
  position?: [number, number, number];
  scale?: number;
  pressed?: boolean;
  interactive?: boolean;
  onPress?: () => void;
}

export function KeycapMesh({
  shape,
  color,
  finish,
  position = [0, 0, 0],
  scale = 1,
  pressed = false,
  interactive = true,
  onPress,
}: KeycapMeshProps) {
  const innerGroupRef = useRef<THREE.Group | null>(null);
  const offsetRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const [isPointerDown, setIsPointerDown] = useState(false);

  const mainGeometry = useMemo(() => {
    if (shape === 'heart') {
      const heartShape = createHeartShape(0.82);
      const geom = new THREE.ExtrudeGeometry(heartShape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 3,
        curveSegments: 20,
      });
      geom.rotateX(-Math.PI / 2);
      geom.translate(0, 0.04, 0);
      return geom;
    }

    if (shape === 'flat') {
      const rectShape = createRoundedRectShape(0.8, 0.8, 0.08);
      const geom = new THREE.ExtrudeGeometry(rectShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.03,
        bevelSegments: 2,
        curveSegments: 16,
      });
      geom.rotateX(-Math.PI / 2);
      geom.translate(0, 0.03, 0);
      return geom;
    }

    const dsaShape = createRoundedRectShape(0.74, 0.74, 0.14);
    const geom = new THREE.ExtrudeGeometry(dsaShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 4,
      curveSegments: 16,
    });
    geom.rotateX(-Math.PI / 2);
    geom.translate(0, 0.06, 0);
    return geom;
  }, [shape]);

  const earGeometry = useMemo(() => {
    if (shape !== 'cat-ear') {
      return null;
    }
    const earShape = new THREE.Shape();
    earShape.moveTo(-0.12, 0);
    earShape.lineTo(0.12, 0);
    earShape.quadraticCurveTo(0.06, 0.22, 0, 0.24);
    earShape.quadraticCurveTo(-0.06, 0.22, -0.12, 0);

    const geom = new THREE.ExtrudeGeometry(earShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 3,
      curveSegments: 12,
    });
    geom.translate(0, 0, -0.045);
    return geom;
  }, [shape]);

  useEffect(() => {
    return () => {
      mainGeometry.dispose();
    };
  }, [mainGeometry]);

  useEffect(() => {
    if (!earGeometry) return;
    return () => {
      earGeometry.dispose();
    };
  }, [earGeometry]);

  useEffect(() => {
    if (!interactive) {
      setIsPointerDown(false);
      if (typeof document !== 'undefined' && document.body) {
        document.body.style.cursor = 'auto';
      }
    }
  }, [interactive]);

  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined' && document.body) {
        document.body.style.cursor = 'auto';
      }
    };
  }, []);

  useFrame((_, delta) => {
    if (!innerGroupRef.current?.position) return;

    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    const targetY = pressed || isPointerDown ? -0.14 : 0;
    const stiffness = 280;
    const damping = 18;
    const force = (targetY - offsetRef.current) * stiffness;

    velocityRef.current += (force - velocityRef.current * damping) * dt;
    offsetRef.current += velocityRef.current * dt;
    offsetRef.current = Math.max(-0.16, Math.min(0.03, offsetRef.current));

    if (
      Math.abs(targetY - offsetRef.current) < 0.0005 &&
      Math.abs(velocityRef.current) < 0.001
    ) {
      offsetRef.current = targetY;
      velocityRef.current = 0;
    }

    innerGroupRef.current.position.y = offsetRef.current;
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive) return;
    if (typeof e.delta === 'number' && e.delta > 4) return;
    e.stopPropagation?.();
    velocityRef.current = -2.4;
    offsetRef.current = Math.min(offsetRef.current, -0.02);
    onPress?.();
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation?.();
    setIsPointerDown(true);
  };

  const handlePointerUp = () => {
    setIsPointerDown(false);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation?.();
    if (typeof document !== 'undefined' && document.body) {
      document.body.style.cursor = 'pointer';
    }
  };

  const handlePointerOut = () => {
    setIsPointerDown(false);
    if (typeof document !== 'undefined' && document.body) {
      document.body.style.cursor = 'auto';
    }
  };

  return (
    <group position={position} scale={scale}>
      <group
        ref={innerGroupRef}
        onClick={handleClick}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <mesh geometry={mainGeometry} castShadow receiveShadow>
          <FilamentMaterial color={color} finish={finish} />
        </mesh>

        {(shape === 'dsa' || shape === 'cat-ear') && (
          <mesh position={[0, 0.363, 0]} receiveShadow>
            <cylinderGeometry args={[0.26, 0.28, 0.024, 24]} />
            <FilamentMaterial color={color} finish={finish} roughnessOffset={0.08} />
          </mesh>
        )}

        {shape === 'cat-ear' && earGeometry && (
          <>
            <mesh
              geometry={earGeometry}
              position={[-0.24, 0.31, -0.2]}
              rotation={[0.12, 0, 0.22]}
              castShadow
              receiveShadow
            >
              <FilamentMaterial color={color} finish={finish} />
            </mesh>
            <mesh
              geometry={earGeometry}
              position={[0.24, 0.31, -0.2]}
              rotation={[0.12, 0, -0.22]}
              castShadow
              receiveShadow
            >
              <FilamentMaterial color={color} finish={finish} />
            </mesh>
          </>
        )}
      </group>
    </group>
  );
}
