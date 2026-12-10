import { useEffect, useState } from "react";
import { api, errorMessage } from "../api";
import type { AppInfo } from "../types";

type CheckState =
  | { kind: "idle" }
  | { kind: "running" }
  | { kind: "done"; problems: string[] }
  | { kind: "error"; message: string };

export function DataHealth({ refreshKey }: { refreshKey: number }) {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [check, setCheck] = useState<CheckState>({ kind: "idle" });

  useEffect(() => {
    let cancelled = false;
    api
      .appInfo()
      .then((value) => {
        if (!cancelled) setInfo(value);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  async function runCheck() {
    setCheck({ kind: "running" });
    try {
      setCheck({ kind: "done", problems: await api.integrityCheck() });
    } catch (err) {
      setCheck({ kind: "error", message: errorMessage(err) });
    }
  }

  return (
    <section className="card" aria-labelledby="health-heading">
      <h2 id="health-heading">Your data</h2>
      {error ? <p className="error">{error}</p> : null}
      {info ? (
        <dl className="facts">
          <dt>Stored on this computer</dt>
          <dd>
            <code>{info.databasePath}</code>
          </dd>
          <dt>Contents</dt>
          <dd>
            {info.accountCount} accounts · {info.transactionCount} transactions · {info.categoryCount} categories
          </dd>
          <dt>Network</dt>
          <dd>{info.networkPolicy}</dd>
        </dl>
      ) : null}
      <div className="actions">
        <button type="button" className="btn secondary" onClick={() => void runCheck()} disabled={check.kind === "running"}>
          {check.kind === "running" ? "Checking…" : "Run database integrity check"}
        </button>
      </div>
      <div role="status" aria-live="polite" className="result">
        {check.kind === "done" && check.problems.length === 0 ? (
          <p className="ok">No problems found. All balances and transfers are consistent.</p>
        ) : null}
        {check.kind === "done" && check.problems.length > 0 ? (
          <ul className="error">
            {check.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        ) : null}
        {check.kind === "error" ? <p className="error">Check failed: {check.message}</p> : null}
      </div>
    </section>
  );
}