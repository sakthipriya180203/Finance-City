export type AccountType = "current" | "savings" | "overdraft" | "cash";
export type TransactionType = "payment" | "expense" | "transfer_in" | "transfer_out";
export type CategoryKind = "income" | "expense" | "both";

export interface AppInfo {
  appName: string;
  version: string;
  dataDir: string;
  databasePath: string;
  schemaVersion: number;
  accountCount: number;
  transactionCount: number;
  categoryCount: number;
  networkPolicy: string;
}

export interface BusinessProfile {
  id: number;
  businessName: string;
  currencyCode: string;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  kind: CategoryKind;
  isDefault: boolean;
  usageCount: number;
}

export interface AccountView {
  id: number;
  bankName: string;
  accountLabel: string;
  accountType: AccountType;
  openingBalanceMinor: number;
  openingDate: string;
  theme: number;
  isArchived: boolean;
  createdAt: string;
  totalPaymentsMinor: number;
  totalExpensesMinor: number;
  transfersInMinor: number;
  transfersOutMinor: number;
  totalCreditsMinor: number;
  totalDebitsMinor: number;
  balanceMinor: number;
  transactionCount: number;
}

export interface TransactionRecord {
  id: number;
  accountId: number;
  accountLabel: string;
  type: TransactionType;
  amountMinor: number;
  transactionDate: string;
  description: string;
  categoryId: number | null;
  categoryName: string | null;
  reference: string;
  linkedTransferId: number | null;
  counterpartAccountId: number | null;
  counterpartAccountLabel: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionPage {
  items: TransactionRecord[];
  total: number;
}

export interface TransferResult {
  outId: number;
  inId: number;
}

export interface CategoryTotal {
  categoryId: number;
  categoryName: string;
  type: TransactionType;
  totalMinor: number;
}

export interface Summary {
  from: string | null;
  to: string | null;
  includeArchived: boolean;
  combinedBalanceMinor: number;
  totalIncomeMinor: number;
  totalExpensesMinor: number;
  netMinor: number;
  accountCount: number;
  accounts: AccountView[];
  byCategory: CategoryTotal[];
}

export interface NewAccountInput {
  bankName: string;
  accountLabel: string;
  accountType: AccountType;
  openingBalanceMinor: number;
  openingDate: string;
  theme?: number;
}

export interface UpdateAccountInput {
  bankName: string;
  accountLabel: string;
  accountType: AccountType;
  openingBalanceMinor: number;
  openingDate: string;
  theme: number;
}

export interface NewTransactionInput {
  accountId: number;
  type: "payment" | "expense";
  amountMinor: number;
  transactionDate: string;
  description: string;
  categoryId: number;
  reference?: string;
  allowDuplicate?: boolean;
}

export interface UpdateTransactionInput {
  amountMinor: number;
  transactionDate: string;
  description: string;
  categoryId?: number | null;
  reference?: string;
}

export interface NewTransferInput {
  fromAccountId: number;
  toAccountId: number;
  amountMinor: number;
  transactionDate: string;
  description: string;
  reference?: string;
  allowDuplicate?: boolean;
}

export interface TransactionFilter {
  accountId?: number;
  dateFrom?: string;
  dateTo?: string;
  categoryId?: number;
  type?: TransactionType;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface SummaryRequest {
  from?: string | null;
  to?: string | null;
  includeArchived?: boolean;
}