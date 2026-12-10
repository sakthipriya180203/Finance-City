import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

// Shape of the data returned by the Rust command `get_app_info`.
interface AppInfo {
  appName: string;
  version: string;
  dataDir: string;
  databasePath: string;
  schemaVersion: number;
  accountCount: number;
  transactionCount: number;
  categoryCount: number;
  networkPolicy: string;
}

type Status =
  | { kind: "loading" }
  | { kind: "browser" }
  | { kind: "ready"; info: AppInfo }
  | { kind: "error"; message: string };

type CheckState =
  | { kind: "idle" }
  | { kind: "running" }
  | { kind: "done"; problems: string[] }
  | { kind: "error"; message: string };

// True only when running inside the Tauri desktop window (not a plain browser tab).
function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

// Backend errors arrive as { code, message }. This turns any error into readable text.
function describeError(err: unknown): string {
  if (typeof err === "string") return err;
  if (err && typeof err === "object" && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}

export default function App() {
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [check, setCheck] = useState<CheckState>({ kind: "idle" });

  useEffect(() => {
    if (!isTauri()) {
      setStatus({ kind: "browser" });
      return;
    }
    let cancelled = false;
    invoke<AppInfo>("get_app_info")
      .then((info) => {
        if (!cancelled) setStatus({ kind: "ready", info });
      })
      .catch((err: unknown) => {
        if (!cancelled) setStatus({ kind: "error", message: describeError(err) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function runCheck() {
    setCheck({ kind: "running" });
    try {
      const problems = await invoke<string[]>("run_integrity_check");
      setCheck({ kind: "done", problems });
    } catch (err: unknown) {
      setCheck({ kind: "error", message: describeError(err) });
    }
  }

  return (
    <main className="shell">
      <header className="hero">
        <h1>Finance City</h1>
        <p className="tagline">Your business accounts, as a cozy miniature town.</p>
      </header>

      <section className="card" aria-labelledby="status-heading">
        <h2 id="status-heading">Stage 2: Database check</h2>

        {status.kind === "loading" && <p>Connecting to the desktop backend…</p>}

        {status.kind === "browser" && (
          <p className="warn">
            You are viewing this page in a normal web browser. Open the Finance City desktop
            window (run <code>npm run tauri dev</code>) to see the backend status.
          </p>
        )}

        {status.kind === "error" && (
          <p className="error" role="alert">
            Could not reach the backend: {status.message}
          </p>
        )}

        {status.kind === "ready" && (
          <>
            <dl className="facts">
              <dt>Backend connection</dt>
              <dd className="ok">Connected</dd>
              <dt>Application</dt>
              <dd>
                {status.info.appName} v{status.info.version}
              </dd>
              <dt>Data folder</dt>
              <dd>
                <code>{status.info.dataDir}</code>
              </dd>
              <dt>Database file</dt>
              <dd>
                <code>{status.info.databasePath}</code>
              </dd>
              <dt>Database schema version</dt>
              <dd>{status.info.schemaVersion}</dd>
              <dt>Bank accounts</dt>
              <dd>{status.info.accountCount}</dd>
              <dt>Transactions</dt>
              <dd>{status.info.transactionCount}</dd>
              <dt>Categories</dt>
              <dd>{status.info.categoryCount}</dd>
              <dt>Network policy</dt>
              <dd>{status.info.networkPolicy}</dd>
            </dl>

            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => void runCheck()}
                disabled={check.kind === "running"}
              >
                {check.kind === "running" ? "Checking…" : "Run database integrity check"}
              </button>
            </div>

            <div role="status" aria-live="polite" className="result">
              {check.kind === "done" && check.problems.length === 0 && (
                <p className="ok">No problems found. All balances and transfers are consistent.</p>
              )}
              {check.kind === "done" && check.problems.length > 0 && (
                <ul className="error">
                  {check.problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              )}
              {check.kind === "error" && (
                <p className="error">Check failed: {check.message}</p>
              )}
            </div>
          </>
        )}
      </section>

      <footer className="footnote">
        Finance City is a manual bookkeeping tool. It is not a bank feed and not a statutory tax
        or accounting system.
      </footer>
    </main>
  );
}