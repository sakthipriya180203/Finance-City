import { invoke } from "@tauri-apps/api/core";
import type {
  AccountView,
  AppInfo,
  BusinessProfile,
  Category,
  CategoryKind,
  NewAccountInput,
  NewTransactionInput,
  NewTransferInput,
  Summary,
  SummaryRequest,
  TransactionFilter,
  TransactionPage,
  TransactionRecord,
  TransferResult,
  UpdateAccountInput,
  UpdateTransactionInput,
} from "./types";

export type ErrorCode =
  | "validation"
  | "notFound"
  | "duplicate"
  | "rule"
  | "database"
  | "io"
  | "migration"
  | "unknown";

export class AppError extends Error {
  code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

// Backend errors arrive as { code, message }. This turns anything thrown into an AppError.
export function asAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err && typeof err === "object" && "message" in err) {
    const e = err as { code?: unknown; message: unknown };
    const code = typeof e.code === "string" ? (e.code as ErrorCode) : "unknown";
    return new AppError(code, String(e.message));
  }
  return new AppError("unknown", String(err));
}

export function errorMessage(err: unknown): string {
  return asAppError(err).message;
}

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (err) {
    throw asAppError(err);
  }
}

export const api = {
  appInfo: () => call<AppInfo>("get_app_info"),
  integrityCheck: () => call<string[]>("run_integrity_check"),
  parseAmount: (input: string) => call<number>("parse_amount", { input }),

  getBusiness: () => call<BusinessProfile>("get_business"),
  updateBusiness: (businessName: string, currencyCode: string) =>
    call<BusinessProfile>("update_business", { businessName, currencyCode }),

  listCategories: () => call<Category[]>("list_categories"),
  addCategory: (name: string, kind: CategoryKind) => call<Category>("add_category", { name, kind }),
  renameCategory: (id: number, name: string) => call<Category>("rename_category", { id, name }),
  deleteCategory: (id: number) => call<void>("delete_category", { id }),

  listAccounts: (includeArchived: boolean) =>
    call<AccountView[]>("list_accounts", { includeArchived }),
  getAccount: (id: number) => call<AccountView>("get_account", { id }),
  createAccount: (input: NewAccountInput) => call<AccountView>("create_account", { input }),
  updateAccount: (id: number, input: UpdateAccountInput) =>
    call<AccountView>("update_account", { id, input }),
  setAccountArchived: (id: number, archived: boolean) =>
    call<AccountView>("set_account_archived", { id, archived }),
  deleteAccount: (id: number) => call<void>("delete_account", { id }),

  createTransaction: (input: NewTransactionInput) =>
    call<TransactionRecord>("create_transaction", { input }),
  updateTransaction: (id: number, input: UpdateTransactionInput) =>
    call<TransactionRecord>("update_transaction", { id, input }),
  deleteTransaction: (id: number) => call<number>("delete_transaction", { id }),
  createTransfer: (input: NewTransferInput) => call<TransferResult>("create_transfer", { input }),
  listTransactions: (filter: TransactionFilter) =>
    call<TransactionPage>("list_transactions", { filter }),

  getSummary: (request: SummaryRequest) => call<Summary>("get_summary", { request }),
};