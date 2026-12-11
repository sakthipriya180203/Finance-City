import type { AccountView } from "../../types";

/** Distance between the centres of two neighbouring building lots along the road. */
export const LOT = 5;
/** Distance of a building's centre from the road's centre line. */
export const ROW_OFFSET = 3.6;
const MIN_HALF_WIDTH = 8;
export const HALF_DEPTH = 8;

export interface Placement {
  account: AccountView;
  x: number;
  z: number;
  /** Buildings on the north side face south and vice versa, so every door faces the road. */
  rotationY: number;
}

export interface TownLayout {
  placements: Placement[];
  /** Number of building columns along the road. */
  cols: number;
  halfWidth: number;
  halfDepth: number;
}

/** Two rows of buildings along a central road, filled alternately north, south, north... */
export function layoutTown(accounts: AccountView[]): TownLayout {
  const cols = Math.max(1, Math.ceil(accounts.length / 2));
  const placements = accounts.map((account, index) => {
    const north = index % 2 === 0;
    const col = Math.floor(index / 2);
    return {
      account,
      x: (col - (cols - 1) / 2) * LOT,
      z: north ? -ROW_OFFSET : ROW_OFFSET,
      rotationY: north ? 0 : Math.PI,
    };
  });
  return {
    placements,
    cols,
    halfWidth: Math.max((cols * LOT) / 2 + 3, MIN_HALF_WIDTH),
    halfDepth: HALF_DEPTH,
  };
}