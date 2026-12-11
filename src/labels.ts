import type { AccountType, CategoryKind, TransactionType } from "./types";

export const ACCOUNT_TYPES: AccountType[] = ["current", "savings", "overdraft", "cash"];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  current: "Current",
  savings: "Savings",
  overdraft: "Overdraft / Cash Credit",
  cash: "Cash",
};

// The four building designs, in the same order as the palettes in town/Building.tsx.
export const THEME_LABELS: string[] = [
  "Classic bank (red roof)",
  "Glass tower (blue-grey)",
  "Clock tower (green roof)",
  "Domed bank (teal dome)",
];

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  payment: "Payment",
  expense: "Expense",
  transfer_in: "Transfer in",
  transfer_out: "Transfer out",
};

export const CATEGORY_KIND_LABELS: Record<CategoryKind, string> = {
  income: "Income",
  expense: "Expense",
  both: "Income & expense",
};