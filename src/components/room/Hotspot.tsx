import { Html } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, type ReactNode } from "react";
import { ACTION_LABELS, SURFACE_Y, type DeskAction, type Spot } from "./deskLayout";

/** A little extra clickable space around an object, so small things are easy to hit. */
const PAD = 0.06;

interface Props {
  action: DeskAction;
  spot: Spot;
  /** Height of the clickable box above the desk top. */
  height: number;
  /** Lit up: the pointer is over it, or its matching button is hovered or focused. */
  active: boolean;
  /** False when the action is not allowed (for example, the account is archived). */
  enabled: boolean;
  /** False while the entrance animation is still running. */
  ready: boolean;
  onHover: (action: DeskAction | null) => void;
  onChoose: (action: DeskAction) => void;
  children: ReactNode;
}

/** Makes a desk object clickable. The object itself is drawn by its children. */
export function Hotspot({ action, spot, height, active, enabled, ready, onHover, onChoose, children }: Props) {
  useEffect(
    () => () => {
      document.body.style.cursor = "auto";
    },
    [],
  );

  const label = enabled ? ACTION_LABELS[action] : `${ACTION_LABELS[action]} (archived: read only)`;

  return (
    <group position={[spot.x, SURFACE_Y, spot.z]}>
      {active ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
          <planeGeometry args={[spot.width + 0.14, spot.depth + 0.14]} />
          <meshBasicMaterial color={enabled ? "#ffe08a" : "#c9c1b0"} transparent opacity={0.7} depthWrite={false} />
        </mesh>
      ) : null}

      <group position={[0, active && enabled ? 0.03 : 0, 0]}>{children}</group>

      {/* An invisible box that catches the pointer */}
      <mesh
        position={[0, height / 2, 0]}
        onPointerOver={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          onHover(action);
          document.body.style.cursor = ready && enabled ? "pointer" : "default";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          // A drag that turned the camera must not count as a click.
          if (ready && enabled && event.delta <= 4) onChoose(action);
        }}
      >
        <boxGeometry args={[spot.width + PAD, height, spot.depth + PAD]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {active ? (
        <Html position={[0, height + 0.25, 0]} center zIndexRange={[5, 0]}>
          <span className={enabled ? "desk-tip" : "desk-tip disabled"}>{label}</span>
        </Html>
      ) : null}
    </group>
  );
}