import { useEffect, useState } from "react";
import { api, errorMessage } from "../api";
import { ACCOUNT_TYPE_LABELS, TRANSACTION_TYPE_LABELS } from "../labels";
import { formatDate, formatMoney, transactionSign } from "../lib/format";
import { scrollToAndFocus } from "../lib/scroll";
import type { AccountView, Category, TransactionFilter, TransactionPage, TransactionRecord, TransactionType } from "../types";
import { BankRoomView } from "./BankRoomView";
import { Field } from "./Field";
import { ConfirmDialog } from "./Modal";
import type { DeskAction } from "./room/deskLayout";
import { TransactionFormDialog } from "./TransactionFormDialog";
import { TransferFormDialog } from "./TransferFormDialog";

const PAGE_SIZE = 50;

interface Props {
  accountId: number;
  currencyCode: string;
  categories: Category[];
  onBack: () => void;
}

interface Filters {
  search: string;
  categoryId: string;
  type: "" | TransactionType;
  dateFrom: string;
  dateTo: string;
}

const EMPTY_FILTERS: Filters = { search: "", categoryId: "", type: "", dateFrom: "", dateTo: "" };

type Dialog =
  | { kind: "new"; txKind: "payment" | "expense" }
  | { kind: "transfer" }
  | { kind: "edit"; record: TransactionRecord }
  | { kind: "delete"; record: TransactionRecord }
  | null;

export function AccountPage({ accountId, currencyCode, categories, onBack }: Props) {
  const [account, setAccount] = useState<AccountView | null>(null);
  const [targets, setTargets] = useState<AccountView[]>([]);
  const [page, setPage] = useState<TransactionPage>({ items: [], total: 0 });
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [searchInput, setSearchInput] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deskActive, setDeskActive] = useState<DeskAction | null>(null);

  const money = (minor: number) => formatMoney(minor, currencyCode);
  const reload = () => setReloadKey((key) => key + 1);

  // Account details and the other active accounts (transfer destinations).
  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getAccount(accountId), api.listAccounts(false)])
      .then(([current, active]) => {
        if (cancelled) return;
        setAccount(current);
        setTargets(active.filter((a) => a.id !== accountId));
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [accountId, reloadKey]);

  // Search box: wait briefly after typing stops.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((previous) => (previous.search === searchInput ? previous : { ...previous, search: searchInput }));
      setLimit(PAGE_SIZE);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Transaction history.
  useEffect(() => {
    let cancelled = false;
    const filter: TransactionFilter = { accountId, limit, offset: 0 };
    if (filters.search) filter.search = filters.search;
    if (filters.categoryId) filter.categoryId = Number(filters.categoryId);
    if (filters.type) filter.type = filters.type;
    if (filters.dateFrom) filter.dateFrom = filters.dateFrom;
    if (filters.dateTo) filter.dateTo = filters.dateTo;
    api
      .listTransactions(filter)
      .then((value) => {
        if (!cancelled) {
          setPage(value);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [accountId, filters, limit, reloadKey]);

  function changeFilter(patch: Partial<Filters>) {
    setFilters((previous) => ({ ...previous, ...patch }));
    setLimit(PAGE_SIZE);
  }

  function clearFilters() {
    setSearchInput("");
    setFilters(EMPTY_FILTERS);
    setLimit(PAGE_SIZE);
  }

  function closeDialog() {
    setDialog(null);
    setDialogError(null);
    setBusy(false);
  }

  function saved() {
    closeDialog();
    reload();
  }

  async function confirmDelete(record: TransactionRecord) {
    setBusy(true);
    setDialogError(null);
    try {
      await api.deleteTransaction(record.id);
      saved();
    } catch (err) {
      setDialogError(errorMessage(err));
      setBusy(false);
    }
  }

  if (!account) {
    return (
      <>
        <button type="button" className="btn secondary" onClick={onBack}>
          ← All accounts
        </button>
        {error ? (
          <p className="error banner" role="alert">
            {error}
          </p>
        ) : (
          <p>Loading account…</p>
        )}
      </>
    );
  }

  const canChange = !account.isArchived;
  const filtersActive = Object.values(filters).some((value) => value !== "") || searchInput !== "";
  const deskEnabled: Record<DeskAction, boolean> = {
    payment: canChange,
    expense: canChange,
    history: true,
    summary: true,
  };

  // The desk objects in the 3D room are shortcuts to things this page already does.
  function handleDeskAction(action: DeskAction) {
    if (action === "payment") setDialog({ kind: "new", txKind: "payment" });
    else if (action === "expense") setDialog({ kind: "new", txKind: "expense" });
    else if (action === "history") scrollToAndFocus("history-heading");
    else scrollToAndFocus("account-summary");
  }

  return (
    <>
      <button type="button" className="btn secondary" onClick={onBack}>
        ← All accounts
      </button>

      <section className="card" aria-labelledby="account-heading">
        <div className="card-head">
          <div>
            <h2 id="account-heading">{account.accountLabel}</h2>
            <p className="sub">
              {account.bankName} · {ACCOUNT_TYPE_LABELS[account.accountType]} · opened{" "}
              {formatDate(account.openingDate)}{" "}
              {account.isArchived ? <span className="badge">Archived</span> : null}
            </p>
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="btn"
              disabled={!canChange}
              onClick={() => setDialog({ kind: "new", txKind: "payment" })}
              onMouseEnter={() => setDeskActive("payment")}
              onMouseLeave={() => setDeskActive(null)}
              onFocus={() => setDeskActive("payment")}
              onBlur={() => setDeskActive(null)}
            >
              Add payment
            </button>
            <button
              type="button"
              className="btn"
              disabled={!canChange}
              onClick={() => setDialog({ kind: "new", txKind: "expense" })}
              onMouseEnter={() => setDeskActive("expense")}
              onMouseLeave={() => setDeskActive(null)}
              onFocus={() => setDeskActive("expense")}
              onBlur={() => setDeskActive(null)}
            >
              Add expense
            </button>
            <button
              type="button"
              className="btn secondary"
              disabled={!canChange || targets.length === 0}
              onClick={() => setDialog({ kind: "transfer" })}
            >
              Transfer
            </button>
          </div>
        </div>
        {!canChange ? (
          <p className="warn">This account is archived and read-only. Restore it from the home screen to make changes.</p>
        ) : null}
        {canChange && targets.length === 0 ? (
          <p className="sub">Transfers become available once you have another active account.</p>
        ) : null}

        <BankRoomView
          theme={account.theme}
          active={deskActive}
          enabled={deskEnabled}
          onActiveChange={setDeskActive}
          onAction={handleDeskAction}
        />

        <div className="cards inner" id="account-summary" tabIndex={-1} role="group" aria-label="Account summary">
          <div className="stat">
            <span className="stat-label">Current balance</span>
            <span className={account.balanceMinor < 0 ? "stat-value neg" : "stat-value"}>
              {money(account.balanceMinor)}
            </span>
          </div>
          <div className="stat">
            <span className="stat-label">Opening balance</span>
            <span className="stat-value small">{money(account.openingBalanceMinor)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Total credits</span>
            <span className="stat-value small pos">{money(account.totalCreditsMinor)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Total debits</span>
            <span className="stat-value small neg">{money(account.totalDebitsMinor)}</span>
          </div>
        </div>
        <p className="sub">
          Payments {money(account.totalPaymentsMinor)} · Expenses {money(account.totalExpensesMinor)} · Transfers in{" "}
          {money(account.transfersInMinor)} · Transfers out {money(account.transfersOutMinor)}
        </p>
      </section>

      {error ? (
        <p className="error banner" role="alert">
          {error}
        </p>
      ) : null}

      <section className="card" aria-labelledby="history-heading">
        <h2 id="history-heading" tabIndex={-1}>
          Transaction history
        </h2>

        <form className="filters" onSubmit={(event) => event.preventDefault()} aria-label="Filter transactions">
          <Field label="Search">
            {(id) => (
              <input
                id={id}
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Description, reference or category"
              />
            )}
          </Field>
          <Field label="Category">
            {(id) => (
              <select id={id} value={filters.categoryId} onChange={(e) => changeFilter({ categoryId: e.target.value })}>
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Type">
            {(id) => (
              <select
                id={id}
                value={filters.type}
                onChange={(e) => changeFilter({ type: e.target.value as "" | TransactionType })}
              >
                <option value="">All types</option>
                <option value="payment">Payments</option>
                <option value="expense">Expenses</option>
                <option value="transfer_in">Transfers in</option>
                <option value="transfer_out">Transfers out</option>
              </select>
            )}
          </Field>
          <Field label="From date">
            {(id) => (
              <input id={id} type="date" value={filters.dateFrom} onChange={(e) => changeFilter({ dateFrom: e.target.value })} />
            )}
          </Field>
          <Field label="To date">
            {(id) => (
              <input id={id} type="date" value={filters.dateTo} onChange={(e) => changeFilter({ dateTo: e.target.value })} />
            )}
          </Field>
          <button type="button" className="btn small secondary" onClick={clearFilters} disabled={!filtersActive}>
            Clear filters
          </button>
        </form>

        {page.items.length === 0 ? (
          <p className="empty">
            {filtersActive
              ? "No transactions match these filters."
              : "No transactions yet. Use Add payment, Add expense or Transfer."}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Transactions for {account.accountLabel}, newest first</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Description</th>
                  <th scope="col">Category</th>
                  <th scope="col">Type</th>
                  <th scope="col" className="num">
                    Amount
                  </th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {page.items.map((record) => {
                  const positive = transactionSign(record.type) === 1;
                  return (
                    <tr key={record.id}>
                      <td>{formatDate(record.transactionDate)}</td>
                      <td>
                        {record.description}
                        {record.reference ? <div className="sub">Ref: {record.reference}</div> : null}
                        {record.type === "transfer_out" && record.counterpartAccountLabel ? (
                          <div className="sub">To {record.counterpartAccountLabel}</div>
                        ) : null}
                        {record.type === "transfer_in" && record.counterpartAccountLabel ? (
                          <div className="sub">From {record.counterpartAccountLabel}</div>
                        ) : null}
                      </td>
                      <td>{record.categoryName ?? "—"}</td>
                      <td>{TRANSACTION_TYPE_LABELS[record.type]}</td>
                      <td className={positive ? "num pos" : "num neg"}>
                        {positive ? "+" : "-"}
                        {money(record.amountMinor)}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn small secondary"
                            disabled={!canChange}
                            onClick={() => setDialog({ kind: "edit", record })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn small danger"
                            disabled={!canChange}
                            onClick={() => setDialog({ kind: "delete", record })}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="sub">
          Showing {page.items.length} of {page.total} transaction(s).
        </p>
        {page.items.length < page.total ? (
          <button type="button" className="btn secondary" onClick={() => setLimit((value) => value + PAGE_SIZE)}>
            Show more
          </button>
        ) : null}
      </section>

      {dialog?.kind === "new" ? (
        <TransactionFormDialog
          account={account}
          categories={categories}
          kind={dialog.txKind}
          onClose={closeDialog}
          onSaved={saved}
        />
      ) : null}
      {dialog?.kind === "edit" ? (
        <TransactionFormDialog
          account={account}
          categories={categories}
          kind="payment"
          existing={dialog.record}
          onClose={closeDialog}
          onSaved={saved}
        />
      ) : null}
      {dialog?.kind === "transfer" ? (
        <TransferFormDialog from={account} targets={targets} onClose={closeDialog} onSaved={saved} />
      ) : null}
      {dialog?.kind === "delete" ? (
        <ConfirmDialog
          title="Delete transaction"
          message={
            <>
              <p>
                Delete “{dialog.record.description}” ({money(dialog.record.amountMinor)} on{" "}
                {formatDate(dialog.record.transactionDate)})? This cannot be undone and the balance is recalculated
                immediately.
              </p>
              {dialog.record.type === "transfer_in" || dialog.record.type === "transfer_out" ? (
                <p className="warn">
                  This is a transfer. Deleting it removes the matching entry in the other account too.
                </p>
              ) : null}
            </>
          }
          confirmLabel="Delete"
          danger
          busy={busy}
          error={dialogError}
          onCancel={closeDialog}
          onConfirm={() => void confirmDelete(dialog.record)}
        />
      ) : null}
    </>
  );
}