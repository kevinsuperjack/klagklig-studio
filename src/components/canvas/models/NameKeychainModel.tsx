import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

import { sanitizeLoneSurrogates } from '../../../data/catalog';
import type { CustomConfig } from '../../../types/customizer';
import { createPillShape } from '../../../utils/geometry';
import { CharmMesh } from './parts/CharmMesh';
import { FilamentMaterial } from './parts/FilamentMaterial';
import { KeyringMesh } from './parts/KeyringMesh';
import { RaisedText3D } from './parts/RaisedText3D';

export interface NameKeychainModelProps {
  config: CustomConfig;
}

const PILL_HEIGHT = 1.36;

export function NameKeychainModel({ config }: NameKeychainModelProps) {
  const cleanedText = sanitizeLoneSurrogates(config.text).trim();
  const charCount = Array.from(cleanedText).length;
  const hasCharm = config.charmIcon !== 'none';

  const pillWidth =
    Math.max(2.3, Math.min(4.6, 1.55 + charCount * 0.25)) + (hasCharm ? 0.45 : 0);

  const rimGeometry = useMemo(() => {
    const shape = createPillShape(pillWidth, PILL_HEIGHT);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 3,
      curveSegments: 24,
    });
  }, [pillWidth]);

  const baseGeometry = useMemo(() => {
    const shape = createPillShape(pillWidth - 0.24, PILL_HEIGHT - 0.24);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 3,
      curveSegments: 24,
    });
  }, [pillWidth]);

  useEffect(() => {
    return () => {
      rimGeometry.dispose();
    };
  }, [rimGeometry]);

  useEffect(() => {
    return () => {
      baseGeometry.dispose();
    };
  }, [baseGeometry]);

  const textMaxWidth = Math.max(1.1, pillWidth - (hasCharm ? 1.25 : 0.7));

  return (
    <group rotation={[-0.15, 0, 0]}>
      {/* Outer pill rim */}
      <mesh geometry={rimGeometry} position={[0, 0, -0.11]} castShadow receiveShadow>
        <FilamentMaterial color={config.rimColor} finish={config.finish} />
      </mesh>

      {/* Inner raised pill plateau */}
      <mesh geometry={baseGeometry} position={[0, 0, 0.05]} castShadow receiveShadow>
        <FilamentMaterial color={config.baseColor} finish={config.finish} />
      </mesh>

      {/* Raised 3D name lettering */}
      <RaisedText3D
        text={config.text}
        fontId={config.fontId}
        color={config.textColor}
        position={[hasCharm ? -0.24 : 0.04, 0, 0.248]}
        fontSize={0.4}
        maxWidth={textMaxWidth}
      />

      {/* Optional right-side charm accent */}
      {hasCharm && (
        <CharmMesh
          icon={config.charmIcon}
          color={config.rimColor}
          finish={config.finish}
          position={[pillWidth / 2 - 0.48, 0, 0.255]}
          scale={0.78}
        />
      )}

      {/* Optional left eyelet + split keyring */}
      {config.includeKeyring && (
        <group>
          <mesh
            position={[-pillWidth / 2 - 0.04, 0, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
          >
            <torusGeometry args={[0.14, 0.05, 14, 28]} />
            <FilamentMaterial color={config.rimColor} finish={config.finish} />
          </mesh>
          <KeyringMesh
            hardwareFinish={config.hardwareFinish}
            position={[-pillWidth / 2 - 0.3, 0, 0]}
            rotation={[0.18, 0, 0]}
          />
        </group>
      )}
    </group>
  );
}
