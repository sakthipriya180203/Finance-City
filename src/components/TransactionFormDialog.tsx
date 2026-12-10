import { useState, type FormEvent } from "react";
import { api, asAppError } from "../api";
import { todayIso } from "../lib/dates";
import { minorToPlain } from "../lib/format";
import type { AccountView, Category, CategoryKind, TransactionRecord } from "../types";
import { Field } from "./Field";
import { Modal } from "./Modal";

interface Props {
  account: AccountView;
  categories: Category[];
  /** Which kind of entry to add (ignored when editing). */
  kind: "payment" | "expense";
  /** Pass an existing entry to edit it. */
  existing?: TransactionRecord;
  onSaved: () => void;
  onClose: () => void;
}

export function TransactionFormDialog({ account, categories, kind, existing, onSaved, onClose }: Props) {
  const isTransfer =
    existing !== undefined && (existing.type === "transfer_in" || existing.type === "transfer_out");
  const effectiveKind: "payment" | "expense" =
    existing && !isTransfer ? (existing.type === "payment" ? "payment" : "expense") : kind;

  const wanted: CategoryKind = effectiveKind === "payment" ? "income" : "expense";
  const options = categories.filter((c) => c.kind === "both" || c.kind === wanted);

  const [date, setDate] = useState(existing?.transactionDate ?? todayIso());
  const [amount, setAmount] = useState(existing ? minorToPlain(existing.amountMinor) : "");
  const [categoryId, setCategoryId] = useState(
    existing?.categoryId ? String(existing.categoryId) : String(options[0]?.id ?? ""),
  );
  const [description, setDescription] = useState(existing?.description ?? "");
  const [reference, setReference] = useState(existing?.reference ?? "");
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState(false);
  const [busy, setBusy] = useState(false);

  let title: string;
  if (existing) {
    title = isTransfer ? "Edit transfer" : effectiveKind === "payment" ? "Edit payment" : "Edit expense";
  } else {
    title = effectiveKind === "payment" ? "Add payment (money in)" : "Add expense (money out)";
  }

  async function submit(allowDuplicate: boolean) {
    setError(null);
    setDuplicate(false);
    setBusy(true);
    try {
      const amountMinor = await api.parseAmount(amount);
      if (existing) {
        await api.updateTransaction(existing.id, {
          amountMinor,
          transactionDate: date,
          description,
          categoryId: isTransfer ? null : Number(categoryId),
          reference,
        });
      } else {
        await api.createTransaction({
          accountId: account.id,
          type: effectiveKind,
          amountMinor,
          transactionDate: date,
          description,
          categoryId: Number(categoryId),
          reference,
          allowDuplicate,
        });
      }
      onSaved();
    } catch (err) {
      const appError = asAppError(err);
      setDuplicate(appError.code === "duplicate" && !existing);
      setError(appError.message);
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(false);
  }

  return (
    <Modal title={title} onClose={onClose}>
      <p className="sub">Account: {account.accountLabel}</p>
      <form onSubmit={handleSubmit} className="form">
        <Field label="Amount (₹)" hint="Up to 2 decimal places, for example 12,500.50">
          {(id) => (
            <input
              id={id}
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              required
              autoFocus
            />
          )}
        </Field>
        <Field label="Date">
          {(id) => (
            <input
              id={id}
              type="date"
              value={date}
              min={account.openingDate}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          )}
        </Field>
        {!isTransfer ? (
          <Field label="Category">
            {(id) => (
              <select id={id} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                {options.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : null}
        <Field label="Description">
          {(id) => (
            <input
              id={id}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={effectiveKind === "payment" ? "e.g. Invoice 101" : "e.g. Office rent"}
              maxLength={200}
              required
            />
          )}
        </Field>
        <Field label="Reference (optional)" hint="Cheque number, invoice number, UTR…">
          {(id) => <input id={id} value={reference} onChange={(e) => setReference(e.target.value)} maxLength={60} />}
        </Field>

        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="form-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            Cancel
          </button>
          {duplicate ? (
            <button type="button" className="btn warnbtn" disabled={busy} onClick={() => void submit(true)}>
              Add anyway
            </button>
          ) : null}
          <button type="submit" className="btn" disabled={busy}>
            {busy ? "Saving…" : existing ? "Save changes" : effectiveKind === "payment" ? "Add payment" : "Add expense"}
          </button>
        </div>
      </form>
    </Modal>
  );
}