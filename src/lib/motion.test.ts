import { describe, expect, it } from "vitest";
import { clamp01, easeOutCubic, lerp, prefersReducedMotion, smoothstep } from "./motion";

describe("clamp01", () => {
  it("keeps values between 0 and 1", () => {
    expect(clamp01(-3)).toBe(0);
    expect(clamp01(0.4)).toBe(0.4);
    expect(clamp01(7)).toBe(1);
  });
});

describe("lerp", () => {
  it("blends between two values", () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 1)).toBe(20);
    expect(lerp(10, 20, 0.5)).toBe(15);
  });
});

describe("smoothstep", () => {
  it("starts at 0, ends at 1 and is symmetric", () => {
    expect(smoothstep(0)).toBe(0);
    expect(smoothstep(1)).toBe(1);
    expect(smoothstep(0.5)).toBeCloseTo(0.5, 10);
    expect(smoothstep(-1)).toBe(0);
    expect(smoothstep(2)).toBe(1);
  });
});

describe("easeOutCubic", () => {
  it("starts at 0, ends at 1 and only ever rises", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    let previous = 0;
    for (let i = 1; i <= 20; i++) {
      const value = easeOutCubic(i / 20);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });
});

describe("prefersReducedMotion", () => {
  it("is false when there is no browser window", () => {
    expect(prefersReducedMotion()).toBe(false);
  });
});