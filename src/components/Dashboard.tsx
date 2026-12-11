import { useEffect, useState } from "react";
import { api, errorMessage } from "../api";
import { ACCOUNT_TYPE_LABELS } from "../labels";
import { presetRange, type DateRange, type RangePreset } from "../lib/dates";
import { formatDate, formatMoney } from "../lib/format";
import type { AccountView, Summary } from "../types";
import { AccountFormDialog } from "./AccountFormDialog";
import { DataHealth } from "./DataHealth";
import { ConfirmDialog } from "./Modal";
import { TownView } from "./TownView";

interface Props {
  currencyCode: string;
  onOpenAccount: (id: number) => void;
}

type Dialog =
  | { kind: "add" }
  | { kind: "edit"; account: AccountView }
  | { kind: "archive"; account: AccountView }
  | { kind: "delete"; account: AccountView }
  | null;

type HomeMode = "town" | "list";

// Only the screen layout choice is remembered here (never any financial data).
const MODE_KEY = "financeCity.homeView";

function loadMode(): HomeMode {
  try {
    return window.localStorage.getItem(MODE_KEY) === "list" ? "list" : "town";
  } catch {
    return "town";
  }
}

function saveMode(mode: HomeMode) {
  try {
    window.localStorage.setItem(MODE_KEY, mode);
  } catch {
    // The choice just will not be remembered. Nothing else is affected.
  }
}

function periodLabel(range: DateRange): string {
  if (!range.from && !range.to) return "All time";
  const from = range.from ? formatDate(range.from) : "the beginning";
  const to = range.to ? formatDate(range.to) : "now";
  return `${from} to ${to}`;
}

export function Dashboard({ currencyCode, onOpenAccount }: Props) {
  const [mode, setMode] = useState<HomeMode>(loadMode);
  const [preset, setPreset] = useState<RangePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const range: DateRange =
    preset === "custom" ? { from: customFrom || null, to: customTo || null } : presetRange(preset);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getSummary({ from: range.from, to: range.to, includeArchived })
      .then((value) => {
        if (!cancelled) {
          setSummary(value);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range.from, range.to, includeArchived, reloadKey]);

  const reload = () => setReloadKey((key) => key + 1);
  const money = (minor: number) => formatMoney(minor, currencyCode);

  function chooseMode(next: HomeMode) {
    setMode(next);
    saveMode(next);
  }

  function closeDialog() {
    setDialog(null);
    setDialogError(null);
    setBusy(false);
  }

  async function confirmArchive(account: AccountView) {
    setBusy(true);
    setDialogError(null);
    try {
      await api.setAccountArchived(account.id, true);
      closeDialog();
      reload();
    } catch (err) {
      setDialogError(errorMessage(err));
      setBusy(false);
    }
  }

  async function confirmDelete(account: AccountView) {
    setBusy(true);
    setDialogError(null);
    try {
      await api.deleteAccount(account.id);
      closeDialog();
      reload();
    } catch (err) {
      setDialogError(errorMessage(err));
      setBusy(false);
    }
  }

  async function restore(account: AccountView) {
    try {
      await api.setAccountArchived(account.id, false);
      reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const incomeRows = summary?.byCategory.filter((c) => c.type === "payment") ?? [];
  const expenseRows = summary?.byCategory.filter((c) => c.type === "expense") ?? [];

  return (
    <>
      <section className="toolbar" aria-label="Summary period">
        <div className="field">
          <label htmlFor="period">Summary period</label>
          <select id="period" value={preset} onChange={(e) => setPreset(e.target.value as RangePreset)}>
            <option value="all">All time</option>
            <option value="month">This month</option>
            <option value="lastMonth">Last month</option>
            <option value="fy">This financial year (Apr–Mar)</option>
            <option value="custom">Custom range…</option>
          </select>
        </div>
        {preset === "custom" ? (
          <>
            <div className="field">
              <label htmlFor="custom-from">From</label>
              <input id="custom-from" type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="custom-to">To</label>
              <input id="custom-to" type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
            </div>
          </>
        ) : null}
        <label className="check">
          <input type="checkbox" checked={includeArchived} onChange={(e) => setIncludeArchived(e.target.checked)} />
          Show archived accounts
        </label>
      </section>

      {error ? (
        <p className="error banner" role="alert">
          {error}
        </p>
      ) : null}

      <section className="cards" aria-label="Summary" aria-busy={loading}>
        <div className="stat">
          <span className="stat-label">
            {includeArchived ? "Combined balance (incl. archived)" : "Combined balance (active accounts)"}
          </span>
          <span className={summary && summary.combinedBalanceMinor < 0 ? "stat-value neg" : "stat-value"}>
            {summary ? money(summary.combinedBalanceMinor) : "…"}
          </span>
          <span className="stat-note">Today, across {summary ? summary.accountCount : "…"} account(s)</span>
        </div>
        <div className="stat">
          <span className="stat-label">Total income</span>
          <span className="stat-value pos">{summary ? money(summary.totalIncomeMinor) : "…"}</span>
          <span className="stat-note">{periodLabel(range)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Total expenses</span>
          <span className="stat-value neg">{summary ? money(summary.totalExpensesMinor) : "…"}</span>
          <span className="stat-note">{periodLabel(range)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Net (income − expenses)</span>
          <span className={summary && summary.netMinor < 0 ? "stat-value neg" : "stat-value"}>
            {summary ? money(summary.netMinor) : "…"}
          </span>
          <span className="stat-note">Transfers are never counted</span>
        </div>
      </section>

      <section className="card" aria-labelledby="accounts-heading">
        <div className="card-head">
          <h2 id="accounts-heading">Bank accounts</h2>
          <div className="card-head-actions">
            <div className="view-toggle" role="group" aria-label="How to show your accounts">
              <button type="button" aria-pressed={mode === "town"} onClick={() => chooseMode("town")}>
                Town
              </button>
              <button type="button" aria-pressed={mode === "list"} onClick={() => chooseMode("list")}>
                List
              </button>
            </div>
            <button type="button" className="btn" onClick={() => setDialog({ kind: "add" })}>
              Add bank account
            </button>
          </div>
        </div>

        {mode === "town" && summary ? (
          <TownView
            accounts={summary.accounts}
            currencyCode={currencyCode}
            onOpenAccount={onOpenAccount}
            onAddAccount={() => setDialog({ kind: "add" })}
          />
        ) : null}

        {mode === "list" && summary && summary.accounts.length === 0 ? (
          <p className="empty">
            {includeArchived
              ? "There are no accounts yet."
              : "There are no active accounts yet. Add your first bank account to get started."}
          </p>
        ) : null}

        {mode === "list" && summary && summary.accounts.length > 0 ? (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Bank accounts and their balances</caption>
              <thead>
                <tr>
                  <th scope="col">Account</th>
                  <th scope="col">Type</th>
                  <th scope="col" className="num">
                    Balance
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {summary.accounts.map((account) => (
                  <tr key={account.id} className={account.isArchived ? "archived" : undefined}>
                    <td>
                      <button type="button" className="link" onClick={() => onOpenAccount(account.id)}>
                        {account.accountLabel}
                      </button>
                      <div className="sub">{account.bankName}</div>
                    </td>
                    <td>{ACCOUNT_TYPE_LABELS[account.accountType]}</td>
                    <td className={account.balanceMinor < 0 ? "num neg" : "num"}>{money(account.balanceMinor)}</td>
                    <td>{account.isArchived ? <span className="badge">Archived</span> : "Active"}</td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="btn small" onClick={() => onOpenAccount(account.id)}>
                          Open
                        </button>
                        {!account.isArchived ? (
                          <>
                            <button
                              type="button"
                              className="btn small secondary"
                              onClick={() => setDialog({ kind: "edit", account })}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn small secondary"
                              onClick={() => setDialog({ kind: "archive", account })}
                            >
                              Archive
                            </button>
                          </>
                        ) : (
                          <button type="button" className="btn small secondary" onClick={() => void restore(account)}>
                            Restore
                          </button>
                        )}
                        {account.transactionCount === 0 ? (
                          <button
                            type="button"
                            className="btn small danger"
                            onClick={() => setDialog({ kind: "delete", account })}
                          >
                            Delete
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <p className="sub">
          {mode === "town"
            ? "To edit, archive, restore or delete an account, switch to List view. "
            : ""}
          Accounts with transactions can only be archived, which keeps their history. Only empty accounts can be
          deleted.
        </p>
      </section>

      {summary && (incomeRows.length > 0 || expenseRows.length > 0) ? (
        <section className="two-col" aria-label="Breakdown by category">
          <div className="card">
            <h2>Income by category</h2>
            <p className="sub">{periodLabel(range)}</p>
            {incomeRows.length === 0 ? <p className="empty">No payments in this period.</p> : null}
            <ul className="plain-list">
              {incomeRows.map((row) => (
                <li key={`p-${row.categoryId}`} className="list-row">
                  <span className="grow">{row.categoryName}</span>
                  <span className="pos">{money(row.totalMinor)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h2>Expenses by category</h2>
            <p className="sub">{periodLabel(range)}</p>
            {expenseRows.length === 0 ? <p className="empty">No expenses in this period.</p> : null}
            <ul className="plain-list">
              {expenseRows.map((row) => (
                <li key={`e-${row.categoryId}`} className="list-row">
                  <span className="grow">{row.categoryName}</span>
                  <span className="neg">{money(row.totalMinor)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <DataHealth refreshKey={reloadKey} />

      {dialog?.kind === "add" ? (
        <AccountFormDialog
          onClose={closeDialog}
          onSaved={() => {
            closeDialog();
            reload();
          }}
        />
      ) : null}
      {dialog?.kind === "edit" ? (
        <AccountFormDialog
          account={dialog.account}
          onClose={closeDialog}
          onSaved={() => {
            closeDialog();
            reload();
          }}
        />
      ) : null}
      {dialog?.kind === "archive" ? (
        <ConfirmDialog
          title="Archive account"
          message={
            <p>
              Archive “{dialog.account.accountLabel}”? It will disappear from the active balance and totals and
              become read-only. All its history is kept, and you can restore it at any time.
            </p>
          }
          confirmLabel="Archive"
          busy={busy}
          error={dialogError}
          onCancel={closeDialog}
          onConfirm={() => void confirmArchive(dialog.account)}
        />
      ) : null}
      {dialog?.kind === "delete" ? (
        <ConfirmDialog
          title="Delete account"
          message={
            <p>
              Permanently delete “{dialog.account.accountLabel}”? It has no transactions. This cannot be undone.
            </p>
          }
          confirmLabel="Delete permanently"
          danger
          busy={busy}
          error={dialogError}
          onCancel={closeDialog}
          onConfirm={() => void confirmDelete(dialog.account)}
        />
      ) : null}
    </>
  );
}