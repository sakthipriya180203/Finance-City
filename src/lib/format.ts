import type { TransactionType } from "../types";

/** Indian digit grouping: "1234567" -> "12,34,567". */
export function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const lastThree = digits.slice(-3);
  let rest = digits.slice(0, -3);
  const parts: string[] = [];
  while (rest.length > 2) {
    parts.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest.length > 0) parts.unshift(rest);
  parts.push(lastThree);
  return parts.join(",");
}

/** Western digit grouping: "1234567" -> "1,234,567". */
export function groupWestern(digits: string): string {
  let out = "";
  for (let i = 0; i < digits.length; i++) {
    const fromEnd = digits.length - i;
    out += digits[i];
    if (fromEnd > 1 && fromEnd % 3 === 1) out += ",";
  }
  return out;
}

function splitMinor(minor: number): { sign: string; whole: string; fraction: string } {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const cents = abs % 100;
  const whole = ((abs - cents) / 100).toString();
  return { sign, whole, fraction: cents.toString().padStart(2, "0") };
}

/** Integer paise -> display text. INR: "₹12,34,567.00". Uses integer arithmetic only. */
export function formatMoney(minor: number, currencyCode: string): string {
  const { sign, whole, fraction } = splitMinor(minor);
  if (currencyCode === "INR") return `${sign}₹${groupIndian(whole)}.${fraction}`;
  return `${sign}${currencyCode} ${groupWestern(whole)}.${fraction}`;
}

/** Integer paise -> plain editable text such as "1234.50" (no symbol or commas). */
export function minorToPlain(minor: number): string {
  const { sign, whole, fraction } = splitMinor(minor);
  return `${sign}${whole}.${fraction}`;
}

/** "2026-02-01" -> "01/02/2026". */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

/** +1 for money in (payment, transfer in), -1 for money out. */
export function transactionSign(type: TransactionType): 1 | -1 {
  return type === "payment" || type === "transfer_in" ? 1 : -1;
}