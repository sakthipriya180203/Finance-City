import { Html } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useState, type WheelEvent as ReactWheelEvent } from "react";
import * as THREE from "three";
import { ACCOUNT_TYPE_LABELS } from "../../labels";
import { formatMoney } from "../../lib/format";
import type { AccountView } from "../../types";
import { Ball, Box, Cone, Cylinder } from "./parts";

interface Colors {
  wall: string;
  roof: string;
  accent: string;
}

// Four looks, chosen by the account's saved building style (0 to 3).
const PALETTES: Colors[] = [
  { wall: "#f3e6c8", roof: "#b5382f", accent: "#e8b84a" }, // classic bank with columns
  { wall: "#8fb8c4", roof: "#3f5560", accent: "#e8f2f5" }, // modern glass tower
  { wall: "#b8664a", roof: "#4f6b4a", accent: "#f3e6c8" }, // clock tower
  { wall: "#e9c79a", roof: "#4f9a86", accent: "#e8b84a" }, // domed bank
];
const SIGN_HEIGHT = [3.3, 4.3, 4.5, 4.0];
const DOOR_Z = [0.98, 1.03, 1.23, 1.23];
const ARCHIVED_GREY = new THREE.Color("#9d968a");

function fade(hex: string): string {
  return `#${new THREE.Color(hex).lerp(ARCHIVED_GREY, 0.7).getHexString()}`;
}

/** A triangular prism: the pointed front of a classic bank. */
function Gable({ width, height, depth, position, color }: {
  width: number;
  height: number;
  depth: number;
  position: [number, number, number];
  color: string;
}) {
  const args = useMemo<[THREE.Shape, THREE.ExtrudeGeometryOptions]>(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2, 0);
    shape.lineTo(width / 2, 0);
    shape.lineTo(0, height);
    shape.closePath();
    return [shape, { depth, bevelEnabled: false }];
  }, [width, height, depth]);
  return (
    <mesh position={position} castShadow receiveShadow>
      <extrudeGeometry args={args} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

function Classic({ c }: { c: Colors }) {
  return (
    <>
      <Box size={[3.3, 0.15, 2.7]} position={[0, 0.075, 0]} color={c.wall} />
      <Box size={[2.8, 1.5, 2.1]} position={[0, 0.9, -0.1]} color={c.wall} />
      {[-1.05, -0.35, 0.35, 1.05].map((x) => (
        <Cylinder key={x} radius={0.12} height={1.5} segments={10} position={[x, 0.9, 1.2]} color="#fffaf0" />
      ))}
      <Box size={[3.1, 0.2, 0.5]} position={[0, 1.75, 1.15]} color={c.wall} />
      <Gable width={3.2} height={0.9} depth={2.6} position={[0, 1.85, -1.3]} color={c.roof} />
      <Cylinder radius={0.22} height={0.06} position={[0, 2.2, 1.33]} rotation={[Math.PI / 2, 0, 0]} color={c.accent} />
    </>
  );
}

function Modern({ c }: { c: Colors }) {
  return (
    <>
      <Box size={[2.6, 3.0, 2.2]} position={[0, 1.5, -0.1]} color={c.wall} />
      {[0.7, 1.3, 1.9, 2.5].map((y) => (
        <Box
          key={y}
          size={[2.4, 0.28, 0.06]}
          position={[0, y, 1.03]}
          color={c.accent}
          emissive="#bfe3ee"
          emissiveIntensity={0.25}
        />
      ))}
      <Box size={[2.8, 0.15, 2.4]} position={[0, 3.075, -0.1]} color={c.roof} />
      <Box size={[0.8, 0.4, 0.8]} position={[0.6, 3.35, -0.4]} color={c.roof} />
    </>
  );
}

function ClockTower({ c }: { c: Colors }) {
  return (
    <>
      <Box size={[3.0, 1.4, 2.2]} position={[0, 0.7, -0.1]} color={c.wall} />
      <Box size={[3.2, 0.15, 2.4]} position={[0, 1.475, -0.1]} color={c.roof} />
      <Box size={[1.1, 2.8, 1.1]} position={[0, 1.4, 0.65]} color={c.wall} />
      <Cone radius={0.92} height={1.0} segments={4} position={[0, 3.3, 0.65]} rotation={[0, Math.PI / 4, 0]} color={c.roof} />
      <Cylinder radius={0.35} height={0.06} position={[0, 2.2, 1.23]} rotation={[Math.PI / 2, 0, 0]} color={c.accent} />
    </>
  );
}

function Domed({ c }: { c: Colors }) {
  return (
    <>
      <Box size={[3.0, 1.3, 2.4]} position={[0, 0.65, 0]} color={c.wall} />
      <Box size={[3.2, 0.12, 2.6]} position={[0, 1.36, 0]} color={c.accent} />
      <Cylinder radius={1.0} height={0.35} position={[0, 1.595, 0]} color={c.wall} />
      <mesh position={[0, 1.77, 0]} castShadow receiveShadow>
        <sphereGeometry args={[1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={c.roof} flatShading />
      </mesh>
      <Ball radius={0.16} position={[0, 2.85, 0]} color={c.accent} />
    </>
  );
}

interface Props {
  account: AccountView;
  x: number;
  z: number;
  rotationY: number;
  currencyCode: string;
  /** When false, a nameplate (name only) appears only while its building is hovered or focused. */
  showLabels: boolean;
  onOpen: (id: number) => void;
  /** Lets the mouse wheel zoom the town even while the pointer is over a sign. */
  onWheel: (event: ReactWheelEvent) => void;
}

export function Building({ account, x, z, rotationY, currencyCode, showLabels, onOpen, onWheel }: Props) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const plateVisible = showLabels || active;
  const archived = account.isArchived;
  const style = ((account.theme % 4) + 4) % 4;

  const colors = useMemo<Colors>(() => {
    const base = PALETTES[style];
    return archived
      ? { wall: fade(base.wall), roof: fade(base.roof), accent: fade(base.accent) }
      : base;
  }, [style, archived]);

  useEffect(() => {
    document.body.style.cursor = hovered ? "pointer" : "auto";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hovered]);

  const balance = formatMoney(account.balanceMinor, currencyCode);
  const typeLabel = ACCOUNT_TYPE_LABELS[account.accountType];

  return (
    <group
      position={[x, 0, z]}
      rotation={[0, rotationY, 0]}
      onPointerOver={(event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        // A drag that moved the map must not open the account.
        if (event.delta <= 4) onOpen(account.id);
      }}
    >
      {/* Glowing lot marker while hovered or focused */}
      {active ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0.2]}>
          <planeGeometry args={[3.9, 3.2]} />
          <meshBasicMaterial color="#ffe08a" transparent opacity={0.6} depthWrite={false} />
        </mesh>
      ) : null}

      {/* Path from the door to the road */}
      <Box size={[0.9, 0.03, 1.2]} position={[0, 0.015, 1.8]} color="#dcc9a0" />

      <group position={[0, active ? 0.12 : 0, 0]}>
        {style === 0 ? <Classic c={colors} /> : null}
        {style === 1 ? <Modern c={colors} /> : null}
        {style === 2 ? <ClockTower c={colors} /> : null}
        {style === 3 ? <Domed c={colors} /> : null}
        <Box size={[0.55, 0.85, 0.06]} position={[0, 0.55, DOOR_Z[style]]} color="#4a2c14" />
      </group>

      <Html position={[0, SIGN_HEIGHT[style], 0]} center zIndexRange={[5, 0]}>
        <button
          type="button"
          className={`town-sign${active ? " active" : ""}${archived ? " archived" : ""}${plateVisible ? "" : " concealed"}`}
          aria-label={`${account.accountLabel}, ${account.bankName}, ${typeLabel}${
            archived ? ", archived" : ""
          }, balance ${balance}. Open account.`}
          onClick={() => onOpen(account.id)}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onWheel={onWheel}
        >
          <span className="town-sign-name">{account.accountLabel}</span>
          {showLabels ? <span className="town-sign-bank">{account.bankName}</span> : null}
          {showLabels ? (
            <span className={account.balanceMinor < 0 ? "town-sign-balance neg" : "town-sign-balance"}>{balance}</span>
          ) : null}
          {archived ? <span className="badge">Archived</span> : null}
        </button>
      </Html>
    </group>
  );
}