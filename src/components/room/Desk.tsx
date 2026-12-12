import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Ball, Box, Cylinder } from "../town/parts";
import { SPOTS, SURFACE_Y, type DeskAction } from "./deskLayout";
import { Hotspot } from "./Hotspot";
import type { RoomLook } from "./variants";

/** Draws text onto a small texture, so no font file is ever downloaded. */
function useLabelTexture(text: string): THREE.CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 64;
    const context = canvas.getContext("2d");
    if (context) {
      context.fillStyle = "#d9b25a";
      context.fillRect(0, 0, 256, 64);
      context.fillStyle = "#3b2614";
      context.font = "bold 34px 'Segoe UI', Arial, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(text, 128, 34);
    }
    const created = new THREE.CanvasTexture(canvas);
    created.colorSpace = THREE.SRGBColorSpace;
    return created;
  }, [text]);

  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

// The objects below are drawn around their own centre, standing on the desk top (y = 0).
// Their places on the desk come from deskLayout.ts.

function Lamp() {
  return (
    <group>
      <Cylinder radius={0.17} height={0.05} position={[0, 0.025, 0]} color="#d9b25a" />
      <Cylinder radius={0.03} height={0.55} segments={8} position={[0, 0.3, 0]} color="#d9b25a" />
      <Cylinder
        radius={0.14}
        height={0.4}
        segments={16}
        position={[0.05, 0.62, 0]}
        rotation={[0, 0, Math.PI / 2]}
        color="#1f7a3c"
        emissive="#2f9a50"
        emissiveIntensity={0.25}
      />
      <Ball radius={0.06} position={[0.05, 0.52, 0]} color="#ffe08a" emissive="#ffe08a" emissiveIntensity={1.2} />
      <pointLight position={[0.05, 0.5, 0.1]} color="#ffd9a0" intensity={6} distance={7} decay={2} />
    </group>
  );
}

function Ledger() {
  const lines = [0, 1, 2, 3, 4, 5];
  return (
    <group>
      <Box size={[1.3, 0.03, 0.86]} position={[0, 0.015, 0]} color="#7a2e2e" />
      <Box size={[0.6, 0.03, 0.78]} position={[-0.31, 0.045, 0]} rotation={[0, 0, 0.035]} color="#fffaf0" />
      <Box size={[0.6, 0.03, 0.78]} position={[0.31, 0.045, 0]} rotation={[0, 0, -0.035]} color="#fffaf0" />
      <Box size={[0.03, 0.05, 0.78]} position={[0, 0.04, 0]} color="#5e1f1f" />
      {lines.map((line) => (
        <group key={line}>
          <Box size={[0.42, 0.004, 0.012]} position={[-0.31, 0.066, -0.3 + line * 0.11]} color="#9a8f7a" />
          <Box size={[0.42, 0.004, 0.012]} position={[0.31, 0.066, -0.3 + line * 0.11]} color="#9a8f7a" />
        </group>
      ))}
    </group>
  );
}

function Calculator() {
  const rows = [0, 1, 2, 3];
  const cols = [0, 1, 2];
  return (
    <group>
      <Box size={[0.42, 0.06, 0.6]} position={[0, 0.03, 0]} color="#2b2b2b" />
      <Box
        size={[0.34, 0.012, 0.12]}
        position={[0, 0.066, -0.2]}
        color="#6fa57a"
        emissive="#9ad1a0"
        emissiveIntensity={0.5}
      />
      {rows.map((row) =>
        cols.map((col) => (
          <Box
            key={`${row}-${col}`}
            size={[0.08, 0.015, 0.08]}
            position={[-0.1 + col * 0.1, 0.068, -0.05 + row * 0.1]}
            color="#cfc7b5"
          />
        )),
      )}
    </group>
  );
}

function Laptop() {
  return (
    <group>
      <Box size={[0.8, 0.03, 0.55]} position={[0, 0.015, 0]} color="#8d8d92" />
      <group position={[0, 0.03, -0.26]} rotation={[-0.3, 0, 0]}>
        <Box size={[0.8, 0.5, 0.025]} position={[0, 0.25, 0]} color="#8d8d92" />
        <Box
          size={[0.72, 0.42, 0.012]}
          position={[0, 0.25, 0.015]}
          color="#243b55"
          emissive="#3b6ea5"
          emissiveIntensity={0.5}
        />
      </group>
    </group>
  );
}

function Nameplate() {
  const texture = useLabelTexture("Accounts");
  return (
    <group rotation={[-0.2, 0, 0]}>
      <Box size={[0.72, 0.18, 0.04]} position={[0, 0.09, 0]} color="#3b2614" />
      <mesh position={[0, 0.09, 0.022]}>
        <planeGeometry args={[0.64, 0.16]} />
        <meshBasicMaterial map={texture} />
      </mesh>
    </group>
  );
}

function CoffeeCup() {
  return (
    <group>
      <Cylinder radius={0.13} height={0.02} segments={16} position={[0, 0.01, 0]} color="#fffaf0" />
      <Cylinder radius={0.075} height={0.1} segments={16} position={[0, 0.07, 0]} color="#fffaf0" />
      <Cylinder radius={0.065} height={0.01} segments={16} position={[0, 0.12, 0]} color="#4a2c14" />
      <Box size={[0.03, 0.05, 0.02]} position={[0.1, 0.07, 0]} color="#fffaf0" />
    </group>
  );
}

interface TrayProps {
  width: number;
  depth: number;
  papers: number;
  /** Colour of the small tab on the top sheet: green for money in, red for money out. */
  tab: string;
}

/** A wooden paper tray. The in-tray (money in) and out-tray (money out) differ in size and tab colour. */
function Tray({ width, depth, papers, tab }: TrayProps) {
  const sheets = Array.from({ length: papers }, (_, index) => index);
  const top = 0.045 + papers * 0.014;
  return (
    <group>
      <Box size={[width, 0.04, depth]} position={[0, 0.02, 0]} color="#4a2c14" />
      {[-1, 1].map((side) => (
        <Box key={`f${side}`} size={[width, 0.1, 0.03]} position={[0, 0.07, side * (depth / 2 - 0.015)]} color="#6b4423" />
      ))}
      {[-1, 1].map((side) => (
        <Box
          key={`s${side}`}
          size={[0.03, 0.1, depth - 0.06]}
          position={[side * (width / 2 - 0.015), 0.07, 0]}
          color="#6b4423"
        />
      ))}
      {sheets.map((index) => (
        <Box
          key={index}
          size={[width - 0.16, 0.012, depth - 0.14]}
          position={[0, 0.05 + index * 0.014, 0]}
          rotation={[0, (index - papers / 2) * 0.05, 0]}
          color={index % 2 === 0 ? "#fffaf0" : "#f1e7cc"}
        />
      ))}
      <Box size={[0.12, 0.015, 0.2]} position={[width / 2 - 0.2, top + 0.01, 0]} color={tab} />
    </group>
  );
}

interface DeskProps {
  look: RoomLook;
  /** Which desk object is lit up (hovered here, or its matching button is hovered or focused). */
  active: DeskAction | null;
  /** Which actions are allowed right now. */
  enabled: Record<DeskAction, boolean>;
  /** False while the entrance animation runs. */
  ready: boolean;
  onHover: (action: DeskAction | null) => void;
  onChoose: (action: DeskAction) => void;
}

/** The wooden desk and everything on it. Its front (drawers and kneehole) faces the camera. */
export function Desk({ look, active, enabled, ready, onHover, onChoose }: DeskProps) {
  const shared = { ready, onHover, onChoose };
  const summarySpot = look.laptop ? SPOTS.laptop : SPOTS.calculator;

  return (
    <group position={[0, 0, -0.6]}>
      <Box size={[3.4, 0.12, 1.5]} position={[0, 1.0, 0]} color={look.desk} />
      <Box size={[3.46, 0.04, 1.56]} position={[0, 0.94, 0]} color={look.deskDark} />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 1.15, 0, 0]}>
          <Box size={[0.95, 0.94, 1.3]} position={[0, 0.47, 0]} color={look.deskDark} />
          {[0.2, 0.5, 0.78].map((y) => (
            <group key={y}>
              <Box size={[0.82, 0.24, 0.04]} position={[0, y, 0.66]} color={look.desk} />
              <Ball radius={0.035} position={[0, y, 0.7]} color="#d9b25a" />
            </group>
          ))}
        </group>
      ))}
      <Box size={[1.4, 0.72, 0.05]} position={[0, 0.58, -0.6]} color={look.deskDark} />

      {/* Decoration */}
      <group position={[SPOTS.lamp.x, SURFACE_Y, SPOTS.lamp.z]}>
        <Lamp />
      </group>
      <group position={[SPOTS.nameplate.x, SURFACE_Y, SPOTS.nameplate.z]}>
        <Nameplate />
      </group>
      <group position={[SPOTS.cup.x, SURFACE_Y, SPOTS.cup.z]}>
        <CoffeeCup />
      </group>

      {/* Clickable objects: each one does a real job on the account page */}
      <Hotspot
        action="payment"
        spot={SPOTS.inTray}
        height={0.3}
        active={active === "payment"}
        enabled={enabled.payment}
        {...shared}
      >
        <Tray width={SPOTS.inTray.width} depth={SPOTS.inTray.depth} papers={5} tab="#3f7a4a" />
      </Hotspot>
      <Hotspot
        action="expense"
        spot={SPOTS.outTray}
        height={0.3}
        active={active === "expense"}
        enabled={enabled.expense}
        {...shared}
      >
        <Tray width={SPOTS.outTray.width} depth={SPOTS.outTray.depth} papers={2} tab="#a4262c" />
      </Hotspot>
      <Hotspot
        action="history"
        spot={SPOTS.ledger}
        height={0.2}
        active={active === "history"}
        enabled={enabled.history}
        {...shared}
      >
        <Ledger />
      </Hotspot>
      <Hotspot
        action="summary"
        spot={summarySpot}
        height={look.laptop ? 0.6 : 0.2}
        active={active === "summary"}
        enabled={enabled.summary}
        {...shared}
      >
        {look.laptop ? <Laptop /> : <Calculator />}
      </Hotspot>
    </group>
  );
}

function WoodChair({ look }: { look: RoomLook }) {
  const spindles = [-0.26, -0.13, 0, 0.13, 0.26];
  const corners: [number, number][] = [
    [-0.34, -0.32],
    [0.34, -0.32],
    [-0.34, 0.32],
    [0.34, 0.32],
  ];
  return (
    <group>
      <Box size={[0.8, 0.08, 0.78]} position={[0, 0.55, 0]} color={look.chair} />
      <Box size={[0.7, 0.06, 0.68]} position={[0, 0.62, 0]} color={look.cushion} />
      {corners.map(([x, z]) => (
        <Cylinder key={`${x}:${z}`} radius={0.04} height={0.55} segments={8} position={[x, 0.275, z]} color={look.chair} />
      ))}
      {[-0.34, 0.34].map((x) => (
        <Cylinder key={x} radius={0.035} height={0.8} segments={8} position={[x, 0.95, 0.34]} color={look.chair} />
      ))}
      <Box size={[0.8, 0.1, 0.05]} position={[0, 1.32, 0.34]} color={look.chair} />
      <Box size={[0.7, 0.06, 0.04]} position={[0, 0.8, 0.34]} color={look.chair} />
      {spindles.map((x) => (
        <Cylinder key={x} radius={0.016} height={0.45} segments={6} position={[x, 1.05, 0.34]} color={look.chair} />
      ))}
    </group>
  );
}

function LeatherChair({ look }: { look: RoomLook }) {
  const buttons: [number, number][] = [
    [-0.25, 0.95],
    [0, 0.95],
    [0.25, 0.95],
    [-0.25, 1.3],
    [0, 1.3],
    [0.25, 1.3],
  ];
  return (
    <group>
      <Cylinder radius={0.06} height={0.4} segments={8} position={[0, 0.2, 0]} color="#2a1a0d" />
      <Box size={[0.9, 0.05, 0.09]} position={[0, 0.05, 0]} color="#2a1a0d" />
      <Box size={[0.9, 0.05, 0.09]} position={[0, 0.05, 0]} rotation={[0, Math.PI / 2, 0]} color="#2a1a0d" />
      <Box size={[0.9, 0.16, 0.85]} position={[0, 0.5, 0]} color={look.chair} />
      <Box size={[0.9, 0.95, 0.16]} position={[0, 1.1, 0.4]} rotation={[0.12, 0, 0]} color={look.chair} />
      {[-0.5, 0.5].map((x) => (
        <group key={x}>
          <Box size={[0.1, 0.12, 0.6]} position={[x, 0.78, 0.05]} color={look.chair} />
          <Box size={[0.08, 0.28, 0.08]} position={[x, 0.62, 0.2]} color="#2a1a0d" />
        </group>
      ))}
      {buttons.map(([x, y]) => (
        <Ball key={`${x}:${y}`} radius={0.03} position={[x, y, 0.3]} color="#d9b25a" />
      ))}
    </group>
  );
}

/** The visitor's chair, in front of the desk and turned toward it. */
export function Chair({ look }: { look: RoomLook }) {
  return (
    <group position={[0, 0, 1.35]} rotation={[0, look.chairTurn, 0]}>
      {look.chairStyle === "wood" ? <WoodChair look={look} /> : <LeatherChair look={look} />}
    </group>
  );
}