import { Component, lazy, Suspense, useState, type ReactNode } from "react";
import type { AccountView } from "../types";
import "../styles/town.css";

// The 3D code (three.js) is only downloaded when the Town view is first shown.
const TownScene = lazy(() => import("./town/TownScene").then((module) => ({ default: module.TownScene })));

// Only this screen choice is remembered (never any financial data).
const LABELS_KEY = "financeCity.townLabels";

function loadLabels(): boolean {
  try {
    return window.localStorage.getItem(LABELS_KEY) === "on";
  } catch {
    return false;
  }
}

function saveLabels(on: boolean) {
  try {
    window.localStorage.setItem(LABELS_KEY, on ? "on" : "off");
  } catch {
    // The choice just will not be remembered.
  }
}

interface Props {
  accounts: AccountView[];
  currencyCode: string;
  onOpenAccount: (id: number) => void;
  onAddAccount: () => void;
}

/** If the computer cannot draw 3D, show a clear message instead of a blank screen. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state: { failed: boolean } = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <p className="warn banner town-fallback" role="alert">
          The 3D town could not start on this computer (graphics acceleration may be unavailable). Switch to List
          view to keep working. Nothing is lost.
        </p>
      );
    }
    return this.props.children;
  }
}

export function TownView({ accounts, currencyCode, onOpenAccount, onAddAccount }: Props) {
  const [showLabels, setShowLabels] = useState(loadLabels);

  function toggleLabels() {
    const next = !showLabels;
    setShowLabels(next);
    saveLabels(next);
  }

  return (
    <>
      <div
        className="town"
        role="group"
        aria-label="Town view. Each bank account is a building. Press Tab to move between buildings and Enter to open one."
      >
        <SceneBoundary>
          <Suspense fallback={<p className="town-status">Building the town…</p>}>
            <TownScene
              accounts={accounts}
              currencyCode={currencyCode}
              showLabels={showLabels}
              onOpenAccount={onOpenAccount}
            />
          </Suspense>
        </SceneBoundary>
        <div className="town-toolbar">
          <button type="button" className="town-toggle" aria-pressed={showLabels} onClick={toggleLabels}>
            Show names and balances
          </button>
        </div>
        {accounts.length === 0 ? (
          <div className="town-empty">
            <p>Your town is empty. Every bank account becomes a building.</p>
            <button type="button" className="btn" onClick={onAddAccount}>
              Add your first bank account
            </button>
          </div>
        ) : null}
      </div>
      <p className="town-hint">
        Drag to move around, scroll to zoom, click a building to open its account. Point at a building to see its
        name, or turn on “Show names and balances” to label every building.
      </p>
    </>
  );
}