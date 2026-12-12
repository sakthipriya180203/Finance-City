import { describe, expect, it } from "vitest";
import { ACTION_LABELS, DESK_ACTIONS, isOnDesk, overlaps, SPOTS, spotNames } from "./deskLayout";

describe("desk layout", () => {
  for (const laptop of [false, true]) {
    const names = spotNames(laptop);

    it(`keeps every object on the desk top (${laptop ? "laptop" : "calculator"} room)`, () => {
      for (const name of names) {
        expect(isOnDesk(SPOTS[name]), `${name} hangs over the edge`).toBe(true);
      }
    });

    it(`never puts two objects on the same spot (${laptop ? "laptop" : "calculator"} room)`, () => {
      for (let i = 0; i < names.length; i++) {
        for (let j = i + 1; j < names.length; j++) {
          expect(overlaps(SPOTS[names[i]], SPOTS[names[j]]), `${names[i]} overlaps ${names[j]}`).toBe(false);
        }
      }
    });
  }

  it("has a calculator or a laptop, never both", () => {
    expect(spotNames(false)).toContain("calculator");
    expect(spotNames(false)).not.toContain("laptop");
    expect(spotNames(true)).toContain("laptop");
    expect(spotNames(true)).not.toContain("calculator");
  });

  it("has a tray for money in and a tray for money out", () => {
    expect(SPOTS.inTray.x).toBeLessThan(SPOTS.outTray.x);
  });
});

describe("overlaps", () => {
  const base = { x: 0, z: 0, width: 1, depth: 1 };

  it("detects objects that share space", () => {
    expect(overlaps(base, { x: 0.5, z: 0.5, width: 1, depth: 1 })).toBe(true);
    expect(overlaps(base, base)).toBe(true);
  });

  it("allows objects that only touch or are apart", () => {
    expect(overlaps(base, { x: 1, z: 0, width: 1, depth: 1 })).toBe(false);
    expect(overlaps(base, { x: 3, z: 3, width: 1, depth: 1 })).toBe(false);
  });
});

describe("isOnDesk", () => {
  it("rejects an object that sticks out", () => {
    expect(isOnDesk({ x: 1.6, z: 0, width: 0.5, depth: 0.2 })).toBe(false);
    expect(isOnDesk({ x: 0, z: 0.7, width: 0.2, depth: 0.2 })).toBe(false);
    expect(isOnDesk({ x: 0, z: 0, width: 0.2, depth: 0.2 })).toBe(true);
  });
});

describe("actions", () => {
  it("has a readable label for every action", () => {
    expect(DESK_ACTIONS).toHaveLength(4);
    for (const action of DESK_ACTIONS) {
      expect(ACTION_LABELS[action].length).toBeGreaterThan(3);
    }
  });
});