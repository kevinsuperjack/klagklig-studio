import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

import { getOwnMapValue, SWITCH_SPEC_MAP } from '../../../data/catalog';
import type { CustomConfig, SwitchType } from '../../../types/customizer';
import { createRoundedRectShape } from '../../../utils/geometry';
import { playSwitchSound } from '../../../utils/sound';
import { FilamentMaterial } from './parts/FilamentMaterial';
import { KeycapMesh } from './parts/KeycapMesh';
import { KeyringMesh } from './parts/KeyringMesh';
import { RaisedText3D } from './parts/RaisedText3D';

export interface FidgetBarModelProps {
  config: CustomConfig;
  testClickSignal?: number;
  interactive?: boolean;
}

const KEY_X_POSITIONS = [-1.425, -0.475, 0.475, 1.425] as const;

export function FidgetBarModel({
  config,
  testClickSignal = 0,
  interactive = true,
}: FidgetBarModelProps) {
  const [pressedKeys, setPressedKeys] = useState<boolean[]>([false, false, false, false]);
  const prevSignalRef = useRef<number>(testClickSignal);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const switchTypeRef = useRef<SwitchType>(config.switchType);
  switchTypeRef.current = config.switchType;

  const baseGeometry = useMemo(() => {
    const shape = createRoundedRectShape(4.1, 1.2, 0.2);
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
    const shape = createRoundedRectShape(4.14, 1.24, 0.22);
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
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (testClickSignal <= 0 || testClickSignal === prevSignalRef.current) {
      prevSignalRef.current = testClickSignal;
      return;
    }
    prevSignalRef.current = testClickSignal;

    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
    setPressedKeys([false, false, false, false]);

    KEY_X_POSITIONS.forEach((_, index) => {
      const pressTimer = setTimeout(() => {
        setPressedKeys((prev) => prev.map((val, i) => (i === index ? true : val)));
        playSwitchSound(switchTypeRef.current);
      }, index * 90);

      const releaseTimer = setTimeout(() => {
        setPressedKeys((prev) => prev.map((val, i) => (i === index ? false : val)));
      }, index * 90 + 150);

      timersRef.current.push(pressTimer, releaseTimer);
    });
  }, [testClickSignal]);

  const switchSpec = getOwnMapValue(
    SWITCH_SPEC_MAP,
    config.switchType,
    SWITCH_SPEC_MAP['clicky-blue'],
  );

  const handleKeyPress = () => {
    playSwitchSound(config.switchType);
  };

  return (
    <group>
      {/* 4-key housing */}
      <mesh geometry={baseGeometry} position={[0, -0.68, 0]} castShadow receiveShadow>
        <FilamentMaterial color={config.baseColor} finish={config.finish} />
      </mesh>

      {/* Stepped top accent rim */}
      <mesh geometry={rimGeometry} position={[0, 0.06, 0]} castShadow receiveShadow>
        <FilamentMaterial color={config.rimColor} finish={config.finish} />
      </mesh>

      {/* 4 independent switch sockets, stems & keycaps */}
      {KEY_X_POSITIONS.map((xPos, index) => {
        const capColor =
          config.keycapColors[index] ?? config.keycapColors[0] ?? config.baseColor;
        return (
          <group key={index} position={[xPos, 0, 0]}>
            <mesh position={[0, 0.17, 0]} receiveShadow>
              <boxGeometry args={[0.74, 0.05, 0.74]} />
              <meshStandardMaterial color="#0F172A" roughness={0.9} metalness={0.05} />
            </mesh>

            <mesh position={[0, 0.26, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.16, 0.16, 16]} />
              <meshStandardMaterial
                color={switchSpec.stemColor}
                roughness={0.4}
                metalness={0.1}
              />
            </mesh>
            <mesh position={[0, 0.33, 0]}>
              <boxGeometry args={[0.18, 0.1, 0.05]} />
              <meshStandardMaterial
                color={switchSpec.stemColor}
                roughness={0.4}
                metalness={0.1}
              />
            </mesh>
            <mesh position={[0, 0.33, 0]}>
              <boxGeometry args={[0.05, 0.1, 0.18]} />
              <meshStandardMaterial
                color={switchSpec.stemColor}
                roughness={0.4}
                metalness={0.1}
              />
            </mesh>

            <KeycapMesh
              shape={config.keycapShape}
              color={capColor}
              finish={config.finish}
              position={[0, 0.4, 0]}
              pressed={pressedKeys[index]}
              interactive={interactive}
              onPress={handleKeyPress}
            />
          </group>
        );
      })}

      {/* Raised 3D front text */}
      <RaisedText3D
        text={config.text}
        fontId={config.fontId}
        color={config.textColor}
        position={[0, -0.3, 0.648]}
        fontSize={0.22}
        maxWidth={3.6}
      />

      {/* Optional left eyelet + split keyring */}
      {config.includeKeyring && (
        <group>
          <mesh position={[-2.1, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.11, 0.04, 12, 24]} />
            <FilamentMaterial color={config.rimColor} finish={config.finish} />
          </mesh>
          <KeyringMesh
            hardwareFinish={config.hardwareFinish}
            position={[-2.36, -0.1, 0]}
            rotation={[0.18, 0, 0]}
          />
        </group>
      )}
    </group>
  );
}
