import { useState, type FormEvent } from "react";
import { api, errorMessage } from "../api";
import { CATEGORY_KIND_LABELS } from "../labels";
import type { Category, CategoryKind } from "../types";
import { Field } from "./Field";
import { ConfirmDialog, Modal } from "./Modal";

interface Props {
  categories: Category[];
  onChanged: () => void;
  onClose: () => void;
}

export function CategoriesDialog({ categories, onChanged, onClose }: Props) {
  const [newName, setNewName] = useState("");
  const [newKind, setNewKind] = useState<CategoryKind>("expense");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      await api.addCategory(newName, newKind);
      setNewName("");
    });
  }

  return (
    <>
      <Modal title="Categories" onClose={onClose} wide>
        <p className="sub">
          Default categories are fixed. You can add your own and rename or delete them while they are unused.
        </p>
        <ul className="plain-list">
          {categories.map((category) => (
            <li key={category.id} className="list-row">
              {editingId === category.id ? (
                <>
                  <input
                    aria-label={`New name for ${category.name}`}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={40}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="btn small"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await api.renameCategory(category.id, editName);
                        setEditingId(null);
                      })
                    }
                  >
                    Save
                  </button>
                  <button type="button" className="btn small secondary" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <span className="grow">
                    <strong>{category.name}</strong>
                    <span className="sub">
                      {" "}
                      · {CATEGORY_KIND_LABELS[category.kind]} · used {category.usageCount}×
                      {category.isDefault ? " · default" : ""}
                    </span>
                  </span>
                  {!category.isDefault ? (
                    <>
                      <button
                        type="button"
                        className="btn small secondary"
                        onClick={() => {
                          setEditingId(category.id);
                          setEditName(category.name);
                        }}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="btn small danger"
                        onClick={() => {
                          setError(null);
                          setDeleting(category);
                        }}
                      >
                        Delete
                      </button>
                    </>
                  ) : null}
                </>
              )}
            </li>
          ))}
        </ul>

        <h3>Add a category</h3>
        <form onSubmit={handleAdd} className="form inline-form">
          <Field label="Name">
            {(id) => (
              <input id={id} value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} required />
            )}
          </Field>
          <Field label="Used for">
            {(id) => (
              <select id={id} value={newKind} onChange={(e) => setNewKind(e.target.value as CategoryKind)}>
                <option value="expense">Expenses</option>
                <option value="income">Payments (income)</option>
                <option value="both">Both</option>
              </select>
            )}
          </Field>
          <button type="submit" className="btn" disabled={busy}>
            Add
          </button>
        </form>

        {error && !deleting ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="form-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </Modal>

      {deleting ? (
        <ConfirmDialog
          title="Delete category"
          message={<p>Delete the category “{deleting.name}”? This cannot be undone.</p>}
          confirmLabel="Delete"
          danger
          busy={busy}
          error={error}
          onCancel={() => setDeleting(null)}
          onConfirm={() =>
            void run(async () => {
              await api.deleteCategory(deleting.id);
              setDeleting(null);
            })
          }
        />
      ) : null}
    </>
  );
}