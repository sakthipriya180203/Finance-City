import { Component, lazy, Suspense, useState, type ReactNode } from "react";
import type { DeskAction } from "./room/deskLayout";
import "../styles/room.css";

// The 3D code (three.js) is only downloaded when a room is first shown.
const RoomScene = lazy(() => import("./room/RoomScene").then((module) => ({ default: module.RoomScene })));

/** If the computer cannot draw 3D, show a clear message instead of a blank box. */
class RoomBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state: { failed: boolean } = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <p className="warn room-fallback" role="alert">
          The 3D room could not start on this computer (graphics acceleration may be unavailable). Everything
          else on this page works normally.
        </p>
      );
    }
    return this.props.children;
  }
}

interface Props {
  /** The account's building style (0 to 3). It also chooses the room's look. */
  theme: number;
  /** Which desk object is lit up (the pointer is over it, or its matching button is hovered or focused). */
  active: DeskAction | null;
  /** Which desk actions are allowed right now. */
  enabled: Record<DeskAction, boolean>;
  onActiveChange: (action: DeskAction | null) => void;
  /** A desk object was clicked. */
  onAction: (action: DeskAction) => void;
}

export function BankRoomView({ theme, active, enabled, onActiveChange, onAction }: Props) {
  const [plays, setPlays] = useState(0);

  return (
    <>
      <div className="room-wrap">
        <div
          className="room"
          role="img"
          aria-label="Illustration of this bank's room: a wooden desk with an in-tray, out-tray, ledger and calculator or laptop, a chair, bookshelf, window and plant. The desk objects can be clicked as a shortcut, but every action is also available with the buttons and tables on this page."
        >
          <RoomBoundary>
            <Suspense fallback={<p className="room-status">Furnishing the room…</p>}>
              <RoomScene
                key={plays}
                theme={theme}
                active={active}
                enabled={enabled}
                onHover={onActiveChange}
                onChoose={onAction}
              />
            </Suspense>
          </RoomBoundary>
        </div>
        <div className="room-toolbar">
          <button type="button" className="room-toggle" onClick={() => setPlays((count) => count + 1)}>
            Replay entrance
          </button>
        </div>
      </div>
      <p className="room-hint">
        Drag to look around. Click the in-tray to add a payment, the out-tray to add an expense, the ledger to see the
        history, or the calculator (or laptop) for the summary. The buttons on this page do the same.
      </p>
    </>
  );
}