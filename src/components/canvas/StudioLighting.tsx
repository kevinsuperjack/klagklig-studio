import { useLayoutEffect, useRef } from 'react';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';

export interface StudioLightingProps {
  shadowY?: number;
  shadowKey?: string;
  compact?: boolean;
}

export function StudioLighting({
  shadowY = -1.12,
  shadowKey = 'default',
  compact = false,
}: StudioLightingProps) {
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);

  useLayoutEffect(() => {
    const light = keyLightRef.current;
    if (!light?.shadow) return;

    light.shadow.mapSize.set(1024, 1024);
    light.shadow.bias = -0.0004;

    const shadowCam = light.shadow.camera;
    if (shadowCam) {
      shadowCam.near = 0.5;
      shadowCam.far = 20;
      shadowCam.left = -4;
      shadowCam.right = 4;
      shadowCam.top = 4;
      shadowCam.bottom = -4;
      shadowCam.updateProjectionMatrix();
    }
  }, []);

  return (
    <>
      <Environment resolution={256} frames={1} environmentIntensity={0.85}>
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#FFFDF7"
          position={[0, 5, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[8, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#FFF4E0"
          position={[4, 2, 3]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[5, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.3}
          color="#D8EAFF"
          position={[-4, 2, -2]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[5, 4, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.1}
          color="#FFFFFF"
          position={[0, 3, -4]}
          target={[0, 0, 0]}
          scale={3}
        />
        <Lightformer
          form="rect"
          intensity={0.6}
          color="#FFF8E7"
          position={[0, -3, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[8, 8, 1]}
        />
      </Environment>

      <ambientLight intensity={0.45} color="#FFFDF7" />

      <directionalLight
        ref={keyLightRef}
        position={[4.5, 6.5, 5]}
        intensity={1.5}
        color="#FFF9F0"
        castShadow
      />

      <directionalLight position={[-4, 3, -3]} intensity={0.65} color="#DCEBFF" />

      <pointLight
        position={[0, 2.5, -4.5]}
        intensity={0.7}
        color="#FFFFFF"
        distance={14}
        decay={2}
      />

      <ContactShadows
        key={`${shadowKey}-${compact ? 'c' : 'f'}`}
        position={[0, shadowY, 0]}
        opacity={0.35}
        scale={8}
        blur={2.2}
        far={4}
        resolution={256}
        frames={1}
        color="#1E293B"
      />
    </>
  );
}
