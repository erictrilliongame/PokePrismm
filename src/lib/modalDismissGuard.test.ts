import test from "node:test";
import assert from "node:assert/strict";
import { shouldDismissModalOnBackdropClick } from "./modalDismissGuard";

test("blocks mobile ghost click when modal is still opening", () => {
  assert.equal(
    shouldDismissModalOnBackdropClick({
      phase: "opening",
      pointerStartedOnBackdrop: false,
      targetIsBackdrop: true,
      elapsedSinceOpenMs: 25,
    }),
    false
  );
});

test("blocks trailing synthetic click even if ready when pointerdown did not start on backdrop", () => {
  assert.equal(
    shouldDismissModalOnBackdropClick({
      phase: "ready",
      pointerStartedOnBackdrop: false,
      targetIsBackdrop: true,
      elapsedSinceOpenMs: 500,
    }),
    false
  );
});

test("blocks click within open grace window", () => {
  assert.equal(
    shouldDismissModalOnBackdropClick({
      phase: "ready",
      pointerStartedOnBackdrop: true,
      targetIsBackdrop: true,
      elapsedSinceOpenMs: 120,
    }),
    false
  );
});

test("blocks click bubbling from card or inner controls", () => {
  assert.equal(
    shouldDismissModalOnBackdropClick({
      phase: "ready",
      pointerStartedOnBackdrop: true,
      targetIsBackdrop: false,
      elapsedSinceOpenMs: 600,
    }),
    false
  );
});

test("allows legitimate backdrop tap after modal is ready", () => {
  assert.equal(
    shouldDismissModalOnBackdropClick({
      phase: "ready",
      pointerStartedOnBackdrop: true,
      targetIsBackdrop: true,
      elapsedSinceOpenMs: 500,
    }),
    true
  );
});
