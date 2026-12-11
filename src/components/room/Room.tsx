import { useMemo } from "react";
import { Ball, Box, Cylinder } from "../town/parts";
import { pseudo, type RoomLook } from "./variants";

// The room is 8 wide (x), 6 deep (z) and 3.3 high. The front and right walls are left out
// so the camera can look in, like a dolls' house.

function Floor({ look }: { look: RoomLook }) {
  const planks = useMemo(() => Array.from({ length: 11 }, (_, index) => index), []);
  return (
    <group>
      <Box size={[8.4, 0.2, 6.4]} position={[0, -0.2, 0]} color="#3b2614" />
      {planks.map((index) => (
        <Box
          key={index}
          size={[8, 0.1, 0.56]}
          position={[0, -0.05, -2.8 + index * 0.56]}
          color={index % 2 === 0 ? look.floorA : look.floorB}
        />
      ))}
    </group>
  );
}

function Walls({ look }: { look: RoomLook }) {
  return (
    <group>
      {/* Back wall */}
      <Box size={[8.4, 3.3, 0.2]} position={[0, 1.65, -3.1]} color={look.wallUpper} />
      <Box size={[8, 1.05, 0.1]} position={[0, 0.525, -2.95]} color={look.wainscot} />
      <Box size={[8, 0.06, 0.14]} position={[0, 1.08, -2.93]} color={look.trim} />
      <Box size={[8, 0.14, 0.05]} position={[0, 0.07, -2.9]} color={look.trim} />
      {/* Left wall */}
      <Box size={[0.2, 3.3, 6.4]} position={[-4.1, 1.65, 0]} color={look.wallUpper} />
      <Box size={[0.1, 1.05, 6]} position={[-3.95, 0.525, 0]} color={look.wainscot} />
      <Box size={[0.14, 0.06, 6]} position={[-3.93, 1.08, 0]} color={look.trim} />
      <Box size={[0.05, 0.14, 6]} position={[-3.9, 0.07, 0]} color={look.trim} />
    </group>
  );
}

function Window({ look }: { look: RoomLook }) {
  return (
    <group position={[-1.7, 2.1, -2.93]}>
      <Box size={[1.7, 1.4, 0.12]} color={look.trim} />
      <Box
        size={[1.5, 1.2, 0.06]}
        position={[0, 0, 0.06]}
        color="#cfe9f2"
        emissive="#cfe9f2"
        emissiveIntensity={0.55}
      />
      <Box size={[0.05, 1.2, 0.08]} position={[0, 0, 0.1]} color={look.trim} />
      <Box size={[1.5, 0.05, 0.08]} position={[0, 0, 0.1]} color={look.trim} />
      <Box size={[1.9, 0.06, 0.26]} position={[0, -0.73, 0.1]} color={look.wainscot} />
    </group>
  );
}

function Picture({ look }: { look: RoomLook }) {
  return (
    <group position={[1.9, 2.1, -2.95]}>
      <Box size={[1.5, 1.05, 0.08]} color={look.trim} />
      <Box size={[1.3, 0.85, 0.05]} position={[0, 0, 0.04]} color="#a9d0dc" />
      <Box size={[1.3, 0.4, 0.06]} position={[0, -0.22, 0.05]} color="#6aa557" />
      <Ball radius={0.1} position={[0.35, 0.2, 0.08]} color="#f2c94c" />
    </group>
  );
}

function WallClock() {
  return (
    <group position={[3.1, 2.55, -2.9]}>
      <Cylinder radius={0.38} height={0.06} segments={24} rotation={[Math.PI / 2, 0, 0]} color="#3b2614" />
      <Cylinder
        radius={0.33}
        height={0.06}
        segments={24}
        position={[0, 0, 0.02]}
        rotation={[Math.PI / 2, 0, 0]}
        color="#fffaf0"
      />
      <Box size={[0.03, 0.24, 0.02]} position={[0, 0.1, 0.06]} color="#2a1a0d" />
      <Box
        size={[0.03, 0.17, 0.02]}
        position={[0.07, 0.03, 0.06]}
        rotation={[0, 0, -Math.PI / 2 + 0.3]}
        color="#2a1a0d"
      />
    </group>
  );
}

const BOOK_COLORS = ["#8a2f2f", "#2f5d8a", "#3f7a4a", "#c9a44a", "#5a3a7a", "#7a4a2a", "#d8cbb0"];

interface Book {
  key: string;
  y: number;
  z: number;
  height: number;
  width: number;
  color: string;
}

function Bookshelf({ look }: { look: RoomLook }) {
  const books = useMemo(() => {
    const list: Book[] = [];
    let n = 1;
    for (let row = 0; row < 4; row++) {
      const top = 0.1 + row * 0.65 + 0.025;
      let z = -0.8;
      while (z < 0.78) {
        const width = 0.1 + pseudo(n++) * 0.08;
        if (z + width > 0.82) break;
        const height = 0.38 + pseudo(n++) * 0.18;
        const color = BOOK_COLORS[Math.floor(pseudo(n++) * BOOK_COLORS.length) % BOOK_COLORS.length];
        list.push({ key: `${row}-${list.length}`, y: top + height / 2, z: z + width / 2, height, width, color });
        z += width + 0.012;
      }
    }
    return list;
  }, []);

  return (
    <group position={[-3.65, 0, -0.6]}>
      <Box size={[0.04, 2.75, 1.8]} position={[-0.23, 1.375, 0]} color={look.trim} />
      <Box size={[0.5, 2.75, 0.05]} position={[0, 1.375, -0.9]} color={look.wainscot} />
      <Box size={[0.5, 2.75, 0.05]} position={[0, 1.375, 0.9]} color={look.wainscot} />
      {[0, 1, 2, 3, 4].map((row) => (
        <Box key={row} size={[0.5, 0.05, 1.8]} position={[0, 0.1 + row * 0.65, 0]} color={look.wainscot} />
      ))}
      {books.map((book) => (
        <Box
          key={book.key}
          size={[0.32, book.height, book.width]}
          position={[0.04, book.y, book.z]}
          color={book.color}
        />
      ))}
    </group>
  );
}

function Plant() {
  return (
    <group position={[3.3, 0, -2.3]}>
      <Cylinder radius={0.3} height={0.5} position={[0, 0.25, 0]} color="#a0522d" />
      <Cylinder radius={0.27} height={0.02} position={[0, 0.5, 0]} color="#3b2614" />
      <Cylinder radius={0.04} height={0.6} segments={6} position={[0, 0.8, 0]} color="#6b4423" />
      <Ball radius={0.45} position={[0, 1.1, 0]} color="#4f8a4b" />
      <Ball radius={0.35} position={[0.2, 1.5, 0.05]} color="#6aa557" />
      <Ball radius={0.3} position={[-0.22, 1.35, -0.1]} color="#5d9a52" />
    </group>
  );
}

function Rug({ look }: { look: RoomLook }) {
  return (
    <group>
      <Box size={[4.8, 0.025, 3.4]} position={[0, 0.012, 0.35]} color={look.rug} />
      <Box size={[4.4, 0.03, 3]} position={[0, 0.014, 0.35]} color={look.rugInner} />
    </group>
  );
}

export function Room({ look }: { look: RoomLook }) {
  return (
    <group>
      <Floor look={look} />
      <Walls look={look} />
      <Window look={look} />
      <Picture look={look} />
      {look.clock ? <WallClock /> : null}
      <Bookshelf look={look} />
      <Plant />
      <Rug look={look} />
    </group>
  );
}