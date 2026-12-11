import { useId, type ReactNode } from "react";

interface FieldProps {
  /** Visible label text. */
  label: string;
  /** Validation message shown under the input. */
  error?: string | null;
  /** Optional helper text shown under the input. */
  hint?: string;
  /** Adds a * to the label. */
  required?: boolean;
  /**
   * Render prop. Receives the generated input id and a string for aria-describedby
   * (undefined when there is no hint or error).
   */
  children: (id: string, describedBy: string | undefined) => ReactNode;
}

export function Field({ label, error, hint, required, children }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {children(id, describedBy)}
      {hint ? (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
export default Field;