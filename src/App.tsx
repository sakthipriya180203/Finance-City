import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "./api";
import { AccountPage } from "./components/AccountPage";
import { BusinessDialog } from "./components/BusinessDialog";
import { CategoriesDialog } from "./components/CategoriesDialog";
import { Dashboard } from "./components/Dashboard";
import type { BusinessProfile, Category } from "./types";

type View = { kind: "home" } | { kind: "account"; id: number };

// True only when running inside the Tauri desktop window (not a plain browser tab).
function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export default function App() {
  const [view, setView] = useState<View>({ kind: "home" });
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inBrowser, setInBrowser] = useState(false);
  const [showBusiness, setShowBusiness] = useState(false);
  const [showCategories, setShowCategories] = useState(false);

  const reloadCategories = useCallback(() => {
    api
      .listCategories()
      .then(setCategories)
      .catch((err: unknown) => setLoadError(errorMessage(err)));
  }, []);

  useEffect(() => {
    if (!isTauri()) {
      setInBrowser(true);
      return;
    }
    let cancelled = false;
    Promise.all([api.getBusiness(), api.listCategories()])
      .then(([profile, list]) => {
        if (cancelled) return;
        setBusiness(profile);
        setCategories(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <h1>Finance City</h1>
          <p className="business-name">{business ? business.businessName : "Your business accounts"}</p>
        </div>
        {business ? (
          <nav className="topnav" aria-label="Main">
            <button
              type="button"
              className="btn secondary"
              onClick={() => setView({ kind: "home" })}
              aria-current={view.kind === "home" ? "page" : undefined}
            >
              Home
            </button>
            <button type="button" className="btn secondary" onClick={() => setShowCategories(true)}>
              Categories
            </button>
            <button type="button" className="btn secondary" onClick={() => setShowBusiness(true)}>
              Business details
            </button>
          </nav>
        ) : null}
      </header>

      <main>
        {inBrowser ? (
          <p className="warn banner">
            You are viewing this page in a normal web browser. Open the Finance City desktop window (run{" "}
            <code>npm run tauri dev</code>) to use the app.
          </p>
        ) : null}
        {loadError ? (
          <p className="error banner" role="alert">
            Could not load your data: {loadError}
          </p>
        ) : null}

        {business && view.kind === "home" ? (
          <Dashboard
            currencyCode={business.currencyCode}
            onOpenAccount={(id) => setView({ kind: "account", id })}
          />
        ) : null}
        {business && view.kind === "account" ? (
          <AccountPage
            accountId={view.id}
            currencyCode={business.currencyCode}
            categories={categories}
            onBack={() => setView({ kind: "home" })}
          />
        ) : null}
      </main>

      <footer className="footnote">
        Finance City is a manual bookkeeping tool. It is not a bank feed and not a statutory tax or accounting
        system. Your data stays on this computer.
      </footer>

      {showBusiness && business ? (
        <BusinessDialog
          business={business}
          onClose={() => setShowBusiness(false)}
          onSaved={(updated) => {
            setBusiness(updated);
            setShowBusiness(false);
          }}
        />
      ) : null}
      {showCategories ? (
        <CategoriesDialog categories={categories} onChanged={reloadCategories} onClose={() => setShowCategories(false)} />
      ) : null}
    </div>
  );
}