export type RangePreset = "all" | "month" | "lastMonth" | "fy" | "custom";

export interface DateRange {
  from: string | null;
  to: string | null;
}

function pad(value: number): string {
  return value.toString().padStart(2, "0");
}

/** Local calendar date as YYYY-MM-DD (not affected by time zones). */
export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayIso(now: Date = new Date()): string {
  return toIsoDate(now);
}

/** First day of the current Indian financial year (1 April). */
export function financialYearStart(now: Date = new Date()): string {
  const year = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${year}-04-01`;
}

export function presetRange(preset: Exclude<RangePreset, "custom">, now: Date = new Date()): DateRange {
  const year = now.getFullYear();
  const month = now.getMonth();
  switch (preset) {
    case "all":
      return { from: null, to: null };
    case "month":
      return { from: toIsoDate(new Date(year, month, 1)), to: toIsoDate(new Date(year, month + 1, 0)) };
    case "lastMonth":
      return { from: toIsoDate(new Date(year, month - 1, 1)), to: toIsoDate(new Date(year, month, 0)) };
    case "fy": {
      const startYear = month >= 3 ? year : year - 1;
      return { from: `${startYear}-04-01`, to: `${startYear + 1}-03-31` };
    }
  }
}