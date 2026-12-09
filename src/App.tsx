import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

// Shape of the data returned by the Rust command `get_app_info`.
interface AppInfo {
  appName: string;
  version: string;
  dataDir: string;
  networkPolicy: string;
}

type Status =
  | { kind: "loading" }
  | { kind: "browser" }
  | { kind: "ready"; info: AppInfo }
  | { kind: "error"; message: string };

// True only when running inside the Tauri desktop window (not a plain browser tab).
function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export default function App() {
  const [status, setStatus] = useState<Status>({ kind: "loading" });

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
        if (!cancelled) setStatus({ kind: "error", message: String(err) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="shell">
      <header className="hero">
        <h1>Finance City</h1>
        <p className="tagline">Your business accounts, as a cozy miniature town.</p>
      </header>

      <section className="card" aria-labelledby="status-heading">
        <h2 id="status-heading">Stage 1: Desktop shell check</h2>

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
          <dl className="facts">
            <dt>Backend connection</dt>
            <dd className="ok">Connected</dd>
            <dt>Application</dt>
            <dd>
              {status.info.appName} v{status.info.version}
            </dd>
            <dt>Data folder (future home of your data)</dt>
            <dd>
              <code>{status.info.dataDir}</code>
            </dd>
            <dt>Network policy</dt>
            <dd>{status.info.networkPolicy}</dd>
          </dl>
        )}
      </section>

      <footer className="footnote">
        Finance City is a manual bookkeeping tool. It is not a bank feed and not a statutory tax
        or accounting system.
      </footer>
    </main>
  );
}