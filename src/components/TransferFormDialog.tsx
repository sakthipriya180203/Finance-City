import { useState, type FormEvent } from "react";
import { api, asAppError } from "../api";
import { todayIso } from "../lib/dates";
import type { AccountView } from "../types";
import { Field } from "./Field";
import { Modal } from "./Modal";

interface Props {
  from: AccountView;
  /** Other active accounts that can receive the money. */
  targets: AccountView[];
  onSaved: () => void;
  onClose: () => void;
}

export function TransferFormDialog({ from, targets, onSaved, onClose }: Props) {
  const [toId, setToId] = useState(String(targets[0]?.id ?? ""));
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayIso());
  const [description, setDescription] = useState("Transfer");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState(false);
  const [busy, setBusy] = useState(false);

  const target = targets.find((t) => String(t.id) === toId);
  const earliest = target && target.openingDate > from.openingDate ? target.openingDate : from.openingDate;

  async function submit(allowDuplicate: boolean) {
    setError(null);
    setDuplicate(false);
    setBusy(true);
    try {
      const amountMinor = await api.parseAmount(amount);
      await api.createTransfer({
        fromAccountId: from.id,
        toAccountId: Number(toId),
        amountMinor,
        transactionDate: date,
        description,
        reference,
        allowDuplicate,
      });
      onSaved();
    } catch (err) {
      const appError = asAppError(err);
      setDuplicate(appError.code === "duplicate");
      setError(appError.message);
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(false);
  }

  return (
    <Modal title="Transfer between your accounts" onClose={onClose}>
      <p className="sub">
        From: {from.accountLabel}. Transfers are not counted as income or expenses.
      </p>
      <form onSubmit={handleSubmit} className="form">
        <Field label="To account">
          {(id) => (
            <select id={id} value={toId} onChange={(e) => setToId(e.target.value)} required>
              {targets.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.accountLabel} ({t.bankName})
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Amount (₹)">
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
            <input id={id} type="date" value={date} min={earliest} onChange={(e) => setDate(e.target.value)} required />
          )}
        </Field>
        <Field label="Description">
          {(id) => (
            <input id={id} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} required />
          )}
        </Field>
        <Field label="Reference (optional)">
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
              Transfer anyway
            </button>
          ) : null}
          <button type="submit" className="btn" disabled={busy}>
            {busy ? "Saving…" : "Transfer"}
          </button>
        </div>
      </form>
    </Modal>
  );
}