/** The four bank-room looks. They match the four town building styles (0 to 3). */

export interface RoomLook {
  wallUpper: string;
  wainscot: string;
  trim: string;
  floorA: string;
  floorB: string;
  rug: string;
  rugInner: string;
  desk: string;
  deskDark: string;
  chair: string;
  cushion: string;
  chairStyle: "wood" | "leather";
  /** Small rotation of the chair, in radians, so it does not look stiff. */
  chairTurn: number;
  laptop: boolean;
  clock: boolean;
}

export const ROOM_LOOKS: RoomLook[] = [
  {
    // 0: classic bank, red roof
    wallUpper: "#d2b07a",
    wainscot: "#6b4423",
    trim: "#3b2614",
    floorA: "#8a5a2b",
    floorB: "#7d5026",
    rug: "#7a2e2e",
    rugInner: "#a24a3a",
    desk: "#9a6a35",
    deskDark: "#7a4f27",
    chair: "#8a5a2b",
    cushion: "#8a3b2f",
    chairStyle: "wood",
    chairTurn: 0.18,
    laptop: false,
    clock: false,
  },
  {
    // 1: glass tower, blue-grey
    wallUpper: "#bf9d70",
    wainscot: "#5a3a1c",
    trim: "#2f1d0e",
    floorA: "#94622f",
    floorB: "#865529",
    rug: "#3f5560",
    rugInner: "#6a8794",
    desk: "#a4733b",
    deskDark: "#815429",
    chair: "#96622d",
    cushion: "#3f5560",
    chairStyle: "wood",
    chairTurn: -0.12,
    laptop: false,
    clock: false,
  },
  {
    // 2: clock tower, green roof
    wallUpper: "#9c8060",
    wainscot: "#4a2c14",
    trim: "#2a1a0d",
    floorA: "#7b4d24",
    floorB: "#6f4420",
    rug: "#4f6b4a",
    rugInner: "#7a9a6c",
    desk: "#6e4421",
    deskDark: "#533318",
    chair: "#4a2c14",
    cushion: "#4a2c14",
    chairStyle: "leather",
    chairTurn: 0.06,
    laptop: false,
    clock: false,
  },
  {
    // 3: domed bank, teal dome
    wallUpper: "#c4a67e",
    wainscot: "#5e3d20",
    trim: "#34200f",
    floorA: "#8d5c2c",
    floorB: "#7f5127",
    rug: "#2f7a6a",
    rugInner: "#5ea898",
    desk: "#a0703a",
    deskDark: "#7d5629",
    chair: "#5a3418",
    cushion: "#5a3418",
    chairStyle: "leather",
    chairTurn: -0.08,
    laptop: true,
    clock: true,
  },
];

/** The look for an account's building style. Any whole number is accepted and wraps around. */
export function lookFor(theme: number): RoomLook {
  const index = ((Math.trunc(theme) % ROOM_LOOKS.length) + ROOM_LOOKS.length) % ROOM_LOOKS.length;
  return ROOM_LOOKS[index];
}

/** A fixed pseudo-random number in [0, 1), so decorations never change between redraws. */
export function pseudo(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}