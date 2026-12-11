import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type RefObject,
  type WheelEvent as ReactWheelEvent,
} from "react";
import * as THREE from "three";
import { lerp, prefersReducedMotion, smoothstep } from "../../lib/motion";
import type { AccountView } from "../../types";
import { Building } from "./Building";
import { layoutTown } from "./layout";
import { Scenery } from "./Scenery";

interface Props {
  accounts: AccountView[];
  currencyCode: string;
  showLabels: boolean;
  onOpenAccount: (id: number) => void;
}

interface ControlsLike {
  target: THREE.Vector3;
  object: THREE.Object3D;
  update: () => void;
}

/** A short camera move toward the building that was chosen, before its account opens. */
interface Flight {
  id: number;
  x: number;
  z: number;
  elapsed: number;
  started: boolean;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  startZoom: number;
  endZoom: number;
}

const FLIGHT_SECONDS = 0.75;

interface CameraProps {
  halfWidth: number;
  halfDepth: number;
  flight: RefObject<Flight | null>;
  onArrive: (id: number) => void;
}

/** Fits the whole town into the window, limits panning and zooming, and runs the fly-in. */
function CameraControls({ halfWidth, halfDepth, flight, onArrive }: CameraProps) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const controls = useThree((state) => state.controls) as unknown as ControlsLike | null;

  const fitZoom = useMemo(() => {
    const span = (2 * halfWidth + 2 * halfDepth) * Math.SQRT1_2; // width of the town on screen, in world units
    const height = span * 0.58 + 5; // rough height on screen, including the buildings
    const zoom = Math.min((size.width * 0.94) / span, (size.height * 0.94) / height);
    return THREE.MathUtils.clamp(zoom, 14, 70);
  }, [halfWidth, halfDepth, size.width, size.height]);

  useEffect(() => {
    camera.zoom = fitZoom;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, fitZoom, invalidate]);

  const limitX = halfWidth * 0.5;
  const limitZ = halfDepth * 0.5;
  const keepInside = useCallback(
    (event?: { target: unknown }) => {
      // The fly-in moves the camera on purpose, so the pan limits must not fight it.
      if (flight.current) return;
      const active = event?.target as ControlsLike | undefined;
      if (!active) return;
      const x = THREE.MathUtils.clamp(active.target.x, -limitX, limitX);
      const z = THREE.MathUtils.clamp(active.target.z, -limitZ, limitZ);
      const dx = x - active.target.x;
      const dz = z - active.target.z;
      if (dx !== 0 || dz !== 0) {
        active.target.x = x;
        active.target.z = z;
        active.object.position.x += dx;
        active.object.position.z += dz;
      }
    },
    [limitX, limitZ, flight],
  );

  useFrame((_, delta) => {
    const current = flight.current;
    if (!current || !controls) return;
    if (!current.started) {
      current.started = true;
      current.startTarget.copy(controls.target);
      current.endTarget.set(current.x, 0.8, current.z);
      current.startZoom = camera.zoom;
      current.endZoom = fitZoom * 2.4;
    }
    current.elapsed += Math.min(delta, 0.05);
    const t = Math.min(1, current.elapsed / FLIGHT_SECONDS);
    const e = smoothstep(t);
    controls.target.lerpVectors(current.startTarget, current.endTarget, e);
    camera.zoom = lerp(current.startZoom, current.endZoom, e);
    camera.updateProjectionMatrix();
    controls.update();
    if (t >= 1) {
      flight.current = null;
      onArrive(current.id);
    } else {
      invalidate();
    }
  });

  return (
    <OrbitControls
      makeDefault
      enableRotate={false}
      enableDamping={false}
      screenSpacePanning={false}
      minZoom={fitZoom * 0.7}
      maxZoom={fitZoom * 2.6}
      mouseButtons={{ LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
      touches={{ ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN }}
      onChange={keepInside}
    />
  );
}

function Town({ accounts, currencyCode, showLabels, onOpenAccount }: Props) {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const layout = useMemo(() => layoutTown(accounts), [accounts]);
  const { halfWidth, halfDepth } = layout;
  const flight = useRef<Flight | null>(null);

  // A sign sits on top of the canvas and would swallow the mouse wheel, so pass it on.
  const forwardWheel = useCallback(
    (event: ReactWheelEvent) => {
      gl.domElement.dispatchEvent(new WheelEvent("wheel", event.nativeEvent));
    },
    [gl],
  );

  // Choosing a building zooms toward it first, then opens its account.
  const startFlight = useCallback(
    (id: number) => {
      if (flight.current) return;
      const place = layout.placements.find((p) => p.account.id === id);
      if (!place || prefersReducedMotion()) {
        onOpenAccount(id);
        return;
      }
      flight.current = {
        id,
        x: place.x,
        z: place.z,
        elapsed: 0,
        started: false,
        startTarget: new THREE.Vector3(),
        endTarget: new THREE.Vector3(),
        startZoom: 1,
        endZoom: 1,
      };
      invalidate();
    },
    [layout, onOpenAccount, invalidate],
  );

  return (
    <>
      <hemisphereLight args={["#fff4e0", "#6b4423", 0.9]} />
      <directionalLight
        position={[9, 14, 7]}
        intensity={1.5}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-halfWidth - 2}
        shadow-camera-right={halfWidth + 2}
        shadow-camera-top={halfDepth + 2}
        shadow-camera-bottom={-halfDepth - 2}
        shadow-camera-near={1}
        shadow-camera-far={60}
      />
      <Scenery halfWidth={halfWidth} halfDepth={halfDepth} cols={layout.cols} />
      {layout.placements.map((place) => (
        <Building
          key={place.account.id}
          account={place.account}
          x={place.x}
          z={place.z}
          rotationY={place.rotationY}
          currencyCode={currencyCode}
          showLabels={showLabels}
          onOpen={startFlight}
          onWheel={forwardWheel}
        />
      ))}
      <CameraControls halfWidth={halfWidth} halfDepth={halfDepth} flight={flight} onArrive={onOpenAccount} />
    </>
  );
}

/** The 3D town. Loaded on demand so the list view starts without the 3D code. */
export function TownScene(props: Props) {
  return (
    <Canvas
      orthographic
      shadows
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: [15, 15, 15], zoom: 40, near: -60, far: 200 }}
      gl={{ antialias: true, alpha: true }}
    >
      <Town {...props} />
    </Canvas>
  );
}