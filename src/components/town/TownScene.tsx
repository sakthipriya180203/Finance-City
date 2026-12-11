import { OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, type WheelEvent as ReactWheelEvent } from "react";
import * as THREE from "three";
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

interface PanTarget {
  target: THREE.Vector3;
  object: THREE.Object3D;
}

/** Fits the whole town into the window, and limits how far the person can pan and zoom. */
function CameraControls({ halfWidth, halfDepth }: { halfWidth: number; halfDepth: number }) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);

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
      const controls = event?.target as PanTarget | undefined;
      if (!controls) return;
      const x = THREE.MathUtils.clamp(controls.target.x, -limitX, limitX);
      const z = THREE.MathUtils.clamp(controls.target.z, -limitZ, limitZ);
      const dx = x - controls.target.x;
      const dz = z - controls.target.z;
      if (dx !== 0 || dz !== 0) {
        controls.target.x = x;
        controls.target.z = z;
        controls.object.position.x += dx;
        controls.object.position.z += dz;
      }
    },
    [limitX, limitZ],
  );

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
  const layout = useMemo(() => layoutTown(accounts), [accounts]);
  const { halfWidth, halfDepth } = layout;

  // A sign sits on top of the canvas and would swallow the mouse wheel, so pass it on.
  const forwardWheel = useCallback(
    (event: ReactWheelEvent) => {
      gl.domElement.dispatchEvent(new WheelEvent("wheel", event.nativeEvent));
    },
    [gl],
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
          onOpen={onOpenAccount}
          onWheel={forwardWheel}
        />
      ))}
      <CameraControls halfWidth={halfWidth} halfDepth={halfDepth} />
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