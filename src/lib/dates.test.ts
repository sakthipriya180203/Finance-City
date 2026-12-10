import { describe, expect, it } from "vitest";
import { financialYearStart, presetRange, toIsoDate } from "./dates";

describe("toIsoDate", () => {
  it("formats local dates with zero padding", () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(toIsoDate(new Date(2026, 11, 31))).toBe("2026-12-31");
  });
});

describe("financialYearStart", () => {
  it("starts on 1 April", () => {
    expect(financialYearStart(new Date(2026, 11, 10))).toBe("2026-04-01");
    expect(financialYearStart(new Date(2026, 3, 1))).toBe("2026-04-01");
    expect(financialYearStart(new Date(2026, 2, 31))).toBe("2025-04-01");
    expect(financialYearStart(new Date(2026, 1, 10))).toBe("2025-04-01");
  });
});

describe("presetRange", () => {
  const now = new Date(2026, 11, 10);

  it("all time has no limits", () => {
    expect(presetRange("all", now)).toEqual({ from: null, to: null });
  });

  it("this month", () => {
    expect(presetRange("month", now)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  it("last month, including year boundary", () => {
    expect(presetRange("lastMonth", now)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(presetRange("lastMonth", new Date(2026, 0, 15))).toEqual({ from: "2025-12-01", to: "2025-12-31" });
  });

  it("leap-year February", () => {
    expect(presetRange("month", new Date(2024, 1, 10))).toEqual({ from: "2024-02-01", to: "2024-02-29" });
  });

  it("financial year runs April to March", () => {
    expect(presetRange("fy", now)).toEqual({ from: "2026-04-01", to: "2027-03-31" });
    expect(presetRange("fy", new Date(2026, 1, 10))).toEqual({ from: "2025-04-01", to: "2026-03-31" });
  });
});