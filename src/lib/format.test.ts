import { describe, expect, it } from "vitest";
import { formatDate, formatMoney, groupIndian, groupWestern, minorToPlain, transactionSign } from "./format";

describe("groupIndian", () => {
  it("groups digits the Indian way", () => {
    expect(groupIndian("0")).toBe("0");
    expect(groupIndian("999")).toBe("999");
    expect(groupIndian("1000")).toBe("1,000");
    expect(groupIndian("12345")).toBe("12,345");
    expect(groupIndian("100000")).toBe("1,00,000");
    expect(groupIndian("1234567")).toBe("12,34,567");
    expect(groupIndian("1000000")).toBe("10,00,000");
    expect(groupIndian("123456789")).toBe("12,34,56,789");
  });
});

describe("groupWestern", () => {
  it("groups digits in threes", () => {
    expect(groupWestern("123")).toBe("123");
    expect(groupWestern("1234")).toBe("1,234");
    expect(groupWestern("1234567")).toBe("1,234,567");
  });
});

describe("formatMoney", () => {
  it("formats rupees with Indian grouping", () => {
    expect(formatMoney(123456700, "INR")).toBe("₹12,34,567.00");
    expect(formatMoney(5, "INR")).toBe("₹0.05");
    expect(formatMoney(0, "INR")).toBe("₹0.00");
    expect(formatMoney(100000000, "INR")).toBe("₹10,00,000.00");
    expect(formatMoney(-150000, "INR")).toBe("-₹1,500.00");
    expect(formatMoney(10000000000000, "INR")).toBe("₹10,00,00,00,00,000.00");
  });

  it("formats other currencies with western grouping", () => {
    expect(formatMoney(123456789, "USD")).toBe("USD 1,234,567.89");
  });
});

describe("minorToPlain", () => {
  it("returns editable text", () => {
    expect(minorToPlain(123450)).toBe("1234.50");
    expect(minorToPlain(-5)).toBe("-0.05");
    expect(minorToPlain(0)).toBe("0.00");
  });
});

describe("formatDate", () => {
  it("turns ISO dates into DD/MM/YYYY", () => {
    expect(formatDate("2026-02-01")).toBe("01/02/2026");
    expect(formatDate("2026-12-31")).toBe("31/12/2026");
  });
});

describe("transactionSign", () => {
  it("is positive for money in and negative for money out", () => {
    expect(transactionSign("payment")).toBe(1);
    expect(transactionSign("transfer_in")).toBe(1);
    expect(transactionSign("expense")).toBe(-1);
    expect(transactionSign("transfer_out")).toBe(-1);
  });
});