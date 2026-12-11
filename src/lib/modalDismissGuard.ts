export interface BackdropDismissCheck {
  phase: "idle" | "opening" | "ready" | "closing";
  pointerStartedOnBackdrop: boolean;
  targetIsBackdrop: boolean;
  elapsedSinceOpenMs: number;
  minOpenGraceMs?: number;
}

/**
 * Prevents mobile touch ghost clicks (where a tile opens on `pointerup` and the
 * browser's trailing synthetic `click` lands on the freshly mounted backdrop)
 * and prevents accidental closes while the open animation is still running or
 * when a drag started inside the card and ended on the backdrop.
 */
export function shouldDismissModalOnBackdropClick({
  phase,
  pointerStartedOnBackdrop,
  targetIsBackdrop,
  elapsedSinceOpenMs,
  minOpenGraceMs = 180,
}: BackdropDismissCheck): boolean {
  if (phase !== "ready") return false;
  if (!targetIsBackdrop) return false;
  if (!pointerStartedOnBackdrop) return false;
  if (elapsedSinceOpenMs < minOpenGraceMs) return false;
  return true;
}
