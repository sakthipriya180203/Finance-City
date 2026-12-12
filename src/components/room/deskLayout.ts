/**
 * Where things stand on the desk top, and what the clickable ones do.
 * Units are the same as the 3D scene. The desk top is centred on the desk's own middle.
 */

export type DeskAction = "payment" | "expense" | "history" | "summary";

export const DESK_ACTIONS: DeskAction[] = ["payment", "expense", "history", "summary"];

export const ACTION_LABELS: Record<DeskAction, string> = {
  payment: "Add payment",
  expense: "Add expense",
  history: "Transaction history",
  summary: "Account summary",
};

/** The desk top is 3.4 wide (x) and 1.5 deep (z). */
export const DESK_TOP = { halfWidth: 1.7, halfDepth: 0.75 } as const;

/** Height of the desk top's surface, where objects stand. */
export const SURFACE_Y = 1.06;

/** The floor space an object takes on the desk top (centre and size). */
export interface Spot {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export const SPOTS = {
  lamp: { x: -1.25, z: -0.4, width: 0.4, depth: 0.4 },
  inTray: { x: -1.3, z: 0.2, width: 0.7, depth: 0.5 },
  nameplate: { x: -0.5, z: 0.42, width: 0.72, depth: 0.1 },
  ledger: { x: 0.1, z: -0.1, width: 1.3, depth: 0.86 },
  cup: { x: 0.7, z: 0.48, width: 0.26, depth: 0.26 },
  calculator: { x: 1.0, z: 0, width: 0.42, depth: 0.6 },
  laptop: { x: 1.2, z: 0, width: 0.8, depth: 0.55 },
  outTray: { x: 1.4, z: 0.52, width: 0.5, depth: 0.4 },
} satisfies Record<string, Spot>;

export type SpotName = keyof typeof SPOTS;

/** The objects on a desk. A room has a calculator or a laptop, never both. */
export function spotNames(laptop: boolean): SpotName[] {
  const names = Object.keys(SPOTS) as SpotName[];
  return names.filter((name) => (laptop ? name !== "calculator" : name !== "laptop"));
}

/** True when two objects share floor space. Touching edges do not count. */
export function overlaps(a: Spot, b: Spot): boolean {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2;
}

/** True when an object lies fully on the desk top. */
export function isOnDesk(spot: Spot): boolean {
  return (
    Math.abs(spot.x) + spot.width / 2 <= DESK_TOP.halfWidth && Math.abs(spot.z) + spot.depth / 2 <= DESK_TOP.halfDepth
  );
}