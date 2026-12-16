import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

import type { CustomConfig } from '../../../types/customizer';
import { createRoundedRectShape } from '../../../utils/geometry';
import { CharmMesh } from './parts/CharmMesh';
import { DeskStandMesh } from './parts/DeskStandMesh';
import { FilamentMaterial } from './parts/FilamentMaterial';
import { KeyringMesh } from './parts/KeyringMesh';
import { RaisedText3D } from './parts/RaisedText3D';

export interface NfcBadgeModelProps {
  config: CustomConfig;
}

const NFC_ARC_RADII = [0.18, 0.32, 0.46] as const;

export function NfcBadgeModel({ config }: NfcBadgeModelProps) {
  const rimGeometry = useMemo(() => {
    const shape = createRoundedRectShape(2.04, 2.04, 0.45);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 24,
    });
  }, []);

  const bodyGeometry = useMemo(() => {
    const shape = createRoundedRectShape(1.96, 1.96, 0.42);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 3,
      curveSegments: 24,
    });
  }, []);

  useEffect(() => {
    return () => {
      rimGeometry.dispose();
    };
  }, [rimGeometry]);

  useEffect(() => {
    return () => {
      bodyGeometry.dispose();
    };
  }, [bodyGeometry]);

  const badgeY = config.includeDeskStand ? 0.13 : 0;
  const badgeRotX = config.includeDeskStand ? -0.14 : 0;

  return (
    <group>
      <group position={[0, badgeY, 0]} rotation={[badgeRotX, 0, 0]}>
        {/* Accent back rim */}
        <mesh geometry={rimGeometry} position={[0, 0, -0.14]} castShadow receiveShadow>
          <FilamentMaterial color={config.rimColor} finish={config.finish} />
        </mesh>

        {/* Squircle NFC badge body */}
        <mesh geometry={bodyGeometry} position={[0, 0, -0.11]} castShadow receiveShadow>
          <FilamentMaterial color={config.baseColor} finish={config.finish} />
        </mesh>

        {/* NFC emitter center dot */}
        <mesh position={[0, 0.08, 0.158]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 0.04, 20]} />
          <FilamentMaterial color={config.rimColor} finish={config.finish} />
        </mesh>

        {/* 3 concentric NFC wave arcs */}
        {NFC_ARC_RADII.map((radius, idx) => (
          <mesh
            key={radius}
            position={[0, 0.08, 0.162]}
            rotation={[0, 0, Math.PI * 0.225]}
            castShadow
          >
            <torusGeometry args={[radius, 0.026, 12, 24 + idx * 4, Math.PI * 0.55]} />
            <FilamentMaterial color={config.rimColor} finish={config.finish} />
          </mesh>
        ))}

        {/* Raised handle / label text */}
        <RaisedText3D
          text={config.text}
          fontId={config.fontId}
          color={config.textColor}
          position={[0, -0.34, 0.158]}
          fontSize={0.24}
          maxWidth={1.65}
        />

        {/* Optional top-right charm */}
        {config.charmIcon !== 'none' && (
          <CharmMesh
            icon={config.charmIcon}
            color={config.rimColor}
            finish={config.finish}
            position={[0.66, 0.64, 0.16]}
            scale={0.62}
          />
        )}

        {/* Optional top-left corner eyelet + keyring */}
        {config.includeKeyring && (
          <group>
            <mesh
              position={[-0.84, 0.84, 0]}
              rotation={[Math.PI / 2, -Math.PI / 4, 0]}
              castShadow
            >
              <torusGeometry args={[0.12, 0.042, 12, 24]} />
              <FilamentMaterial color={config.rimColor} finish={config.finish} />
            </mesh>
            <KeyringMesh
              hardwareFinish={config.hardwareFinish}
              position={[-1.04, 1.04, 0]}
              rotation={[0, 0, -Math.PI / 4]}
            />
          </group>
        )}
      </group>

      {/* Optional angled desk stand */}
      {config.includeDeskStand && (
        <DeskStandMesh
          color={config.rimColor}
          finish={config.finish}
          position={[0, -1.1, -0.21]}
          width={1.55}
          depth={1.5}
          height={0.82}
          slotWidth={0.4}
        />
      )}
    </group>
  );
}
