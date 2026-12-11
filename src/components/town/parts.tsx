// Small building blocks for the procedural (code-drawn) 3D town. No model files are used.

export type V3 = [number, number, number];

interface Look {
  position?: V3;
  rotation?: V3;
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
}

function Material({ color, emissive, emissiveIntensity }: Pick<Look, "color" | "emissive" | "emissiveIntensity">) {
  return <meshStandardMaterial color={color} flatShading emissive={emissive} emissiveIntensity={emissiveIntensity} />;
}

export function Box({ size, position, rotation, ...look }: Look & { size: V3 }) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <boxGeometry args={size} />
      <Material {...look} />
    </mesh>
  );
}

export function Cylinder({
  radius,
  height,
  segments = 12,
  position,
  rotation,
  ...look
}: Look & { radius: number; height: number; segments?: number }) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <cylinderGeometry args={[radius, radius, height, segments]} />
      <Material {...look} />
    </mesh>
  );
}

export function Cone({
  radius,
  height,
  segments = 6,
  position,
  rotation,
  ...look
}: Look & { radius: number; height: number; segments?: number }) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <coneGeometry args={[radius, height, segments]} />
      <Material {...look} />
    </mesh>
  );
}

export function Ball({ radius, position, ...look }: Look & { radius: number }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <sphereGeometry args={[radius, 12, 8]} />
      <Material {...look} />
    </mesh>
  );
}