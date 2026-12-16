import { getOwnMapValue, HARDWARE_FINISH_MAP } from '../../../../data/catalog';
import type { HardwareFinish } from '../../../../types/customizer';

export interface KeyringMeshProps {
  hardwareFinish: HardwareFinish;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}

export function KeyringMesh({
  hardwareFinish,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}: KeyringMeshProps) {
  const spec = getOwnMapValue(
    HARDWARE_FINISH_MAP,
    hardwareFinish,
    HARDWARE_FINISH_MAP.silver,
  );

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Connecting jump ring on +X side to interlock with product eyelet */}
      <mesh position={[0.25, 0, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <torusGeometry args={[0.1, 0.026, 12, 24]} />
        <meshStandardMaterial
          color={spec.hex}
          metalness={spec.metalness}
          roughness={spec.roughness}
          envMapIntensity={1.2}
        />
      </mesh>

      {/* Double-coil split keyring */}
      <mesh position={[0, 0, -0.015]} rotation={[0.04, 0, 0]} castShadow receiveShadow>
        <torusGeometry args={[0.28, 0.034, 16, 40]} />
        <meshStandardMaterial
          color={spec.hex}
          metalness={spec.metalness}
          roughness={spec.roughness}
          envMapIntensity={1.2}
        />
      </mesh>
      <mesh position={[0, 0, 0.015]} rotation={[-0.04, 0, 0]} castShadow receiveShadow>
        <torusGeometry args={[0.28, 0.034, 16, 40]} />
        <meshStandardMaterial
          color={spec.hex}
          metalness={spec.metalness}
          roughness={spec.roughness}
          envMapIntensity={1.2}
        />
      </mesh>
    </group>
  );
}
