import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

import { getOwnMapValue, SWITCH_SPEC_MAP } from '../../../data/catalog';
import type { CustomConfig, SwitchType } from '../../../types/customizer';
import { createRoundedRectShape } from '../../../utils/geometry';
import { playSwitchSound } from '../../../utils/sound';
import { CharmMesh } from './parts/CharmMesh';
import { FilamentMaterial } from './parts/FilamentMaterial';
import { KeycapMesh } from './parts/KeycapMesh';
import { KeyringMesh } from './parts/KeyringMesh';
import { RaisedText3D } from './parts/RaisedText3D';

export interface SingleClickerModelProps {
  config: CustomConfig;
  testClickSignal?: number;
  interactive?: boolean;
}

export function SingleClickerModel({
  config,
  testClickSignal = 0,
  interactive = true,
}: SingleClickerModelProps) {
  const [isTestPressed, setIsTestPressed] = useState(false);
  const prevSignalRef = useRef<number>(testClickSignal);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const switchTypeRef = useRef<SwitchType>(config.switchType);
  switchTypeRef.current = config.switchType;

  const baseGeometry = useMemo(() => {
    const shape = createRoundedRectShape(1.2, 1.2, 0.18);
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 3,
      curveSegments: 20,
    });
    geom.rotateX(-Math.PI / 2);
    return geom;
  }, []);

  const rimGeometry = useMemo(() => {
    const shape = createRoundedRectShape(1.24, 1.24, 0.2);
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 20,
    });
    geom.rotateX(-Math.PI / 2);
    return geom;
  }, []);

  useEffect(() => {
    return () => {
      baseGeometry.dispose();
    };
  }, [baseGeometry]);

  useEffect(() => {
    return () => {
      rimGeometry.dispose();
    };
  }, [rimGeometry]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (testClickSignal <= 0 || testClickSignal === prevSignalRef.current) {
      prevSignalRef.current = testClickSignal;
      return;
    }
    prevSignalRef.current = testClickSignal;

    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setIsTestPressed(true);
    playSwitchSound(switchTypeRef.current);

    timerRef.current = setTimeout(() => {
      setIsTestPressed(false);
      timerRef.current = null;
    }, 160);
  }, [testClickSignal]);

  const switchSpec = getOwnMapValue(
    SWITCH_SPEC_MAP,
    config.switchType,
    SWITCH_SPEC_MAP['clicky-blue'],
  );
  const keycapColor = config.keycapColors[0] ?? config.baseColor;

  const handleKeyPress = () => {
    playSwitchSound(config.switchType);
  };

  return (
    <group>
      {/* Lower switch housing */}
      <mesh geometry={baseGeometry} position={[0, -0.68, 0]} castShadow receiveShadow>
        <FilamentMaterial color={config.baseColor} finish={config.finish} />
      </mesh>

      {/* Stepped top accent rim */}
      <mesh geometry={rimGeometry} position={[0, 0.06, 0]} castShadow receiveShadow>
        <FilamentMaterial color={config.rimColor} finish={config.finish} />
      </mesh>

      {/* Dark switch socket recess */}
      <mesh position={[0, 0.17, 0]} receiveShadow>
        <boxGeometry args={[0.74, 0.05, 0.74]} />
        <meshStandardMaterial color="#0F172A" roughness={0.9} metalness={0.05} />
      </mesh>

      {/* Switch stem collar and MX cross */}
      <mesh position={[0, 0.26, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.16, 0.16, 16]} />
        <meshStandardMaterial color={switchSpec.stemColor} roughness={0.4} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.33, 0]}>
        <boxGeometry args={[0.18, 0.1, 0.05]} />
        <meshStandardMaterial color={switchSpec.stemColor} roughness={0.4} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.33, 0]}>
        <boxGeometry args={[0.05, 0.1, 0.18]} />
        <meshStandardMaterial color={switchSpec.stemColor} roughness={0.4} metalness={0.1} />
      </mesh>

      {/* Sculpted clickable keycap */}
      <KeycapMesh
        shape={config.keycapShape}
        color={keycapColor}
        finish={config.finish}
        position={[0, 0.4, 0]}
        pressed={isTestPressed}
        interactive={interactive}
        onPress={handleKeyPress}
      />

      {/* Raised 3D front text */}
      <RaisedText3D
        text={config.text}
        fontId={config.fontId}
        color={config.textColor}
        position={[0, -0.3, 0.648]}
        fontSize={0.2}
        maxWidth={1.04}
      />

      {/* Optional side charm */}
      {config.charmIcon !== 'none' && (
        <CharmMesh
          icon={config.charmIcon}
          color={config.rimColor}
          finish={config.finish}
          position={[0.665, -0.24, 0]}
          rotation={[0, Math.PI / 2, 0]}
          scale={0.72}
        />
      )}

      {/* Optional left eyelet + split keyring */}
      {config.includeKeyring && (
        <group>
          <mesh position={[-0.65, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.11, 0.04, 12, 24]} />
            <FilamentMaterial color={config.rimColor} finish={config.finish} />
          </mesh>
          <KeyringMesh
            hardwareFinish={config.hardwareFinish}
            position={[-0.91, -0.1, 0]}
            rotation={[0.18, 0, 0]}
          />
        </group>
      )}
    </group>
  );
}
