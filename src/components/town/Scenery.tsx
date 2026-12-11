import { useMemo } from "react";
import { LOT } from "./layout";
import { Ball, Box, Cone, Cylinder } from "./parts";

interface Props {
  halfWidth: number;
  halfDepth: number;
  cols: number;
}

// A fixed pseudo-random number between 0 and 1, so the trees never move between redraws.
function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

interface TreeSpot {
  x: number;
  z: number;
  scale: number;
  dark: boolean;
}

function makeTrees(halfWidth: number, halfDepth: number): TreeSpot[] {
  const trees: TreeSpot[] = [];
  let n = 1;
  // Rows along the far and near edges.
  for (let x = -halfWidth + 1.2; x <= halfWidth - 1.2; x += 2.3) {
    for (const side of [-1, 1]) {
      trees.push({
        x: x + (hash(n++) - 0.5) * 0.8,
        z: side * (halfDepth - 1.1 - hash(n++) * 0.6),
        scale: 0.8 + hash(n++) * 0.6,
        dark: hash(n++) > 0.5,
      });
    }
  }
  // A few at each end of the road, leaving the road itself clear.
  for (const side of [-1, 1]) {
    for (const z of [-4.5, -3, 3, 4.5]) {
      trees.push({
        x: side * (halfWidth - 1),
        z,
        scale: 0.8 + hash(n++) * 0.5,
        dark: hash(n++) > 0.5,
      });
    }
  }
  return trees;
}

function Tree({ x, z, scale, dark }: TreeSpot) {
  const leaves = dark ? "#4f8a4b" : "#6aa557";
  return (
    <group position={[x, 0, z]} scale={scale}>
      <Cylinder radius={0.12} height={0.5} segments={6} position={[0, 0.25, 0]} color="#6b4423" />
      <Cone radius={0.62} height={1.1} position={[0, 1.0, 0]} color={leaves} />
      <Cone radius={0.42} height={0.8} position={[0, 1.6, 0]} color={leaves} />
    </group>
  );
}

function Lamp({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <Cylinder radius={0.05} height={1.3} segments={6} position={[0, 0.65, 0]} color="#3b2614" />
      <Ball radius={0.16} position={[0, 1.38, 0]} color="#ffe9b0" emissive="#ffd98a" emissiveIntensity={0.9} />
    </group>
  );
}

function Fountain() {
  return (
    <group>
      <Cylinder radius={1.7} height={0.06} segments={20} position={[0, 0.03, 0]} color="#cfc7b5" />
      <Cylinder radius={0.9} height={0.35} segments={16} position={[0, 0.2, 0]} color="#bdb4a0" />
      <Cylinder radius={0.74} height={0.05} segments={16} position={[0, 0.38, 0]} color="#6fb5d6" />
      <Cylinder radius={0.12} height={0.7} segments={8} position={[0, 0.7, 0]} color="#bdb4a0" />
      <Ball radius={0.2} position={[0, 1.1, 0]} color="#8fcbe6" />
    </group>
  );
}

/** Ground, road, fountain, lamps and trees. Purely decorative. */
export function Scenery({ halfWidth, halfDepth, cols }: Props) {
  const trees = useMemo(() => makeTrees(halfWidth, halfDepth), [halfWidth, halfDepth]);
  const lamps = useMemo(() => {
    const spots: { x: number; z: number }[] = [];
    for (let k = 0; k <= cols; k += 1) {
      const x = (k - cols / 2) * LOT;
      if (Math.abs(x) < 2.2) continue;
      spots.push({ x, z: -1.55 }, { x, z: 1.55 });
    }
    return spots;
  }, [cols]);

  return (
    <group>
      {/* Wooden base board, grass, and the road */}
      <Box size={[2 * halfWidth + 0.8, 0.5, 2 * halfDepth + 0.8]} position={[0, -0.55, 0]} color="#5a3a1c" />
      <Box size={[2 * halfWidth, 0.3, 2 * halfDepth]} position={[0, -0.15, 0]} color="#9cc47a" />
      <Box size={[2 * halfWidth, 0.04, 2.4]} position={[0, 0.02, 0]} color="#dcc9a0" />
      <Fountain />
      {lamps.map((lamp) => (
        <Lamp key={`${lamp.x}:${lamp.z}`} x={lamp.x} z={lamp.z} />
      ))}
      {trees.map((tree) => (
        <Tree key={`${tree.x}:${tree.z}`} {...tree} />
      ))}
    </group>
  );
}