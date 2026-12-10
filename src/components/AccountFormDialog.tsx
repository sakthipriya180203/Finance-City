import { useState, type FormEvent } from "react";
import { api, errorMessage } from "../api";
import { ACCOUNT_TYPES, ACCOUNT_TYPE_LABELS, THEME_LABELS } from "../labels";
import { financialYearStart } from "../lib/dates";
import { minorToPlain } from "../lib/format";
import type { AccountType, AccountView } from "../types";
import { Field } from "./Field";
import { Modal } from "./Modal";

interface Props {
  /** Pass an account to edit it; omit to create a new one. */
  account?: AccountView;
  onSaved: () => void;
  onClose: () => void;
}

export function AccountFormDialog({ account, onSaved, onClose }: Props) {
  const editing = account !== undefined;
  const [bankName, setBankName] = useState(account?.bankName ?? "");
  const [accountLabel, setAccountLabel] = useState(account?.accountLabel ?? "");
  const [accountType, setAccountType] = useState<AccountType>(account?.accountType ?? "current");
  const [opening, setOpening] = useState(account ? minorToPlain(account.openingBalanceMinor) : "");
  const [openingDate, setOpeningDate] = useState(account?.openingDate ?? financialYearStart());
  const [theme, setTheme] = useState(account ? String(account.theme) : "auto");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const openingBalanceMinor = opening.trim() === "" ? 0 : await api.parseAmount(opening);
      if (account) {
        await api.updateAccount(account.id, {
          bankName,
          accountLabel,
          accountType,
          openingBalanceMinor,
          openingDate,
          theme: Number(theme),
        });
      } else {
        await api.createAccount({
          bankName,
          accountLabel,
          accountType,
          openingBalanceMinor,
          openingDate,
          theme: theme === "auto" ? undefined : Number(theme),
        });
      }
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={editing ? "Edit bank account" : "Add bank account"} onClose={onClose}>
      <form onSubmit={(event) => void handleSubmit(event)} className="form">
        <Field label="Bank name">
          {(id) => (
            <input
              id={id}
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="e.g. HDFC Bank"
              maxLength={60}
              required
              autoFocus
            />
          )}
        </Field>
        <Field label="Account name" hint="The nickname shown on the building sign.">
          {(id) => (
            <input
              id={id}
              value={accountLabel}
              onChange={(e) => setAccountLabel(e.target.value)}
              placeholder="e.g. Main Current Account"
              maxLength={60}
              required
            />
          )}
        </Field>
        <Field label="Account type">
          {(id) => (
            <select id={id} value={accountType} onChange={(e) => setAccountType(e.target.value as AccountType)}>
              {ACCOUNT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {ACCOUNT_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          label="Opening balance (₹)"
          hint="Leave empty for zero. A negative balance is only allowed for Overdraft / Cash Credit accounts."
        >
          {(id) => (
            <input
              id={id}
              inputMode="decimal"
              value={opening}
              onChange={(e) => setOpening(e.target.value)}
              placeholder="0.00"
            />
          )}
        </Field>
        <Field label="Opening date" hint="No transaction can be dated before this day.">
          {(id) => (
            <input id={id} type="date" value={openingDate} onChange={(e) => setOpeningDate(e.target.value)} required />
          )}
        </Field>
        <Field label="Building style" hint="Used for this account's building in the town (Stage 4).">
          {(id) => (
            <select id={id} value={theme} onChange={(e) => setTheme(e.target.value)}>
              {!editing ? <option value="auto">Automatic</option> : null}
              {THEME_LABELS.map((label, index) => (
                <option key={label} value={String(index)}>
                  {label}
                </option>
              ))}
            </select>
          )}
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
          <button type="submit" className="btn" disabled={busy}>
            {busy ? "Saving…" : editing ? "Save changes" : "Add account"}
          </button>
        </div>
      </form>
    </Modal>
  );
}