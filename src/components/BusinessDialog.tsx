import { useState, type FormEvent } from "react";
import { api, errorMessage } from "../api";
import type { BusinessProfile } from "../types";
import { Field } from "./Field";
import { Modal } from "./Modal";

interface Props {
  business: BusinessProfile;
  onSaved: (business: BusinessProfile) => void;
  onClose: () => void;
}

export function BusinessDialog({ business, onSaved, onClose }: Props) {
  const [name, setName] = useState(business.businessName);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const updated = await api.updateBusiness(name, business.currencyCode);
      onSaved(updated);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="Business details" onClose={onClose}>
      <form onSubmit={(event) => void handleSubmit(event)} className="form">
        <Field label="Business name">
          {(id) => (
            <input id={id} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required autoFocus />
          )}
        </Field>
        <p className="sub">Currency: {business.currencyCode}</p>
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
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}