import { prefersReducedMotion } from "./motion";

/** Scrolls to the element with this id and moves keyboard focus to it. The element needs tabIndex={-1}. */
export function scrollToAndFocus(id: string): void {
  const element = document.getElementById(id);
  if (!element) return;
  element.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  element.focus({ preventScroll: true });
}