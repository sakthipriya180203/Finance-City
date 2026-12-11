import { describe, expect, it } from "vitest";
import { lookFor, pseudo, ROOM_LOOKS } from "./variants";

describe("ROOM_LOOKS", () => {
  it("has four looks with valid colours", () => {
    expect(ROOM_LOOKS).toHaveLength(4);
    const hex = /^#[0-9a-f]{6}$/i;
    for (const look of ROOM_LOOKS) {
      for (const value of [
        look.wallUpper,
        look.wainscot,
        look.trim,
        look.floorA,
        look.floorB,
        look.rug,
        look.rugInner,
        look.desk,
        look.deskDark,
        look.chair,
        look.cushion,
      ]) {
        expect(value).toMatch(hex);
      }
    }
  });

  it("gives every look its own rug colour", () => {
    expect(new Set(ROOM_LOOKS.map((look) => look.rug)).size).toBe(4);
  });

  it("uses both chair styles", () => {
    const styles = new Set(ROOM_LOOKS.map((look) => look.chairStyle));
    expect(styles.has("wood")).toBe(true);
    expect(styles.has("leather")).toBe(true);
  });
});

describe("lookFor", () => {
  it("picks the look for each style and wraps other numbers", () => {
    expect(lookFor(0)).toBe(ROOM_LOOKS[0]);
    expect(lookFor(3)).toBe(ROOM_LOOKS[3]);
    expect(lookFor(4)).toBe(ROOM_LOOKS[0]);
    expect(lookFor(5)).toBe(ROOM_LOOKS[1]);
    expect(lookFor(-1)).toBe(ROOM_LOOKS[3]);
  });
});

describe("pseudo", () => {
  it("is repeatable and stays between 0 and 1", () => {
    for (let n = 0; n < 200; n++) {
      const value = pseudo(n);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      expect(pseudo(n)).toBe(value);
    }
  });
});