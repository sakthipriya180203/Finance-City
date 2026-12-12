import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Vector3 } from "three";
import { easeOutCubic, prefersReducedMotion } from "../../lib/motion";
import type { V3 } from "../town/parts";
import type { DeskAction } from "./deskLayout";
import { Chair, Desk } from "./Desk";
import { Room } from "./Room";
import { lookFor } from "./variants";

const TARGET: V3 = [0, 1.0, 0];
const REST: V3 = [5.2, 4.0, 6.4];
/** The entrance starts this many times farther away than the resting spot. */
const FLY_BACK = 1.9;
const START: V3 = [
  TARGET[0] + (REST[0] - TARGET[0]) * FLY_BACK,
  TARGET[1] + (REST[1] - TARGET[1]) * FLY_BACK,
  TARGET[2] + (REST[2] - TARGET[2]) * FLY_BACK,
];
const FLY_SECONDS = 1.3;

interface ControlsLike {
  target: Vector3;
  update: () => void;
}

/** Swoops the camera from far away to the desk, then hands control to the person. */
function CameraRig({ onSettled }: { onSettled: () => void }) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls) as unknown as ControlsLike | null;
  const invalidate = useThree((state) => state.invalidate);
  const elapsed = useRef(0);
  const finished = useRef(false);

  useEffect(() => {
    if (prefersReducedMotion()) {
      camera.position.set(REST[0], REST[1], REST[2]);
      camera.lookAt(TARGET[0], TARGET[1], TARGET[2]);
      finished.current = true;
      onSettled();
    } else {
      invalidate();
    }
  }, [camera, invalidate, onSettled]);

  useFrame((_, delta) => {
    if (finished.current) return;
    elapsed.current += Math.min(delta, 0.05);
    const t = Math.min(1, elapsed.current / FLY_SECONDS);
    const e = easeOutCubic(t);
    camera.position.set(
      START[0] + (REST[0] - START[0]) * e,
      START[1] + (REST[1] - START[1]) * e,
      START[2] + (REST[2] - START[2]) * e,
    );
    if (controls) {
      controls.target.set(TARGET[0], TARGET[1], TARGET[2]);
      controls.update();
    } else {
      camera.lookAt(TARGET[0], TARGET[1], TARGET[2]);
    }
    if (t >= 1) {
      finished.current = true;
      onSettled();
    } else {
      invalidate();
    }
  });

  return null;
}

interface Props {
  theme: number;
  /** Which desk object is lit up. */
  active: DeskAction | null;
  /** Which desk actions are allowed right now. */
  enabled: Record<DeskAction, boolean>;
  onHover: (action: DeskAction | null) => void;
  onChoose: (action: DeskAction) => void;
}

/** The 3D bank room. Loaded on demand and drawn only when something changes. */
export function RoomScene({ theme, active, enabled, onHover, onChoose }: Props) {
  const look = lookFor(theme);
  const [settled, setSettled] = useState(false);
  const handleSettled = useCallback(() => setSettled(true), []);

  return (
    <Canvas
      shadows
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: START, fov: 38, near: 0.1, far: 120 }}
      gl={{ antialias: true }}
    >
      <hemisphereLight args={["#fff0d6", "#6b4423", 0.8]} />
      <directionalLight
        position={[6, 9, 6]}
        intensity={1.2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={1}
        shadow-camera-far={30}
      />
      <Room look={look} />
      <Desk look={look} active={active} enabled={enabled} ready={settled} onHover={onHover} onChoose={onChoose} />
      <Chair look={look} />
      <OrbitControls
        makeDefault
        enabled={settled}
        target={TARGET}
        enablePan={false}
        enableZoom={false}
        enableDamping={false}
        minPolarAngle={0.6}
        maxPolarAngle={1.45}
        minAzimuthAngle={0.15}
        maxAzimuthAngle={1.3}
      />
      <CameraRig onSettled={handleSettled} />
    </Canvas>
  );
}