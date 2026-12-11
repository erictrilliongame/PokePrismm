import test from "node:test";
import assert from "node:assert/strict";
import { buildScrollMaskImage, computeScrollFadeState } from "./scrollFade";

test("non-scrollable content disables both fades and arrow affordance", () => {
  const state = computeScrollFadeState({
    scrollTop: 0,
    clientHeight: 400,
    scrollHeight: 400,
  });

  assert.deepEqual(state, {
    isScrollable: false,
    canScrollUp: false,
    canScrollDown: false,
    topFade: 0,
    bottomFade: 0,
  });
  assert.equal(buildScrollMaskImage(state.topFade, state.bottomFade), "none");
});

test("at scrollTop=0 with overflow, only bottom fade and scroll-down arrow are active", () => {
  const state = computeScrollFadeState({
    scrollTop: 0,
    clientHeight: 320,
    scrollHeight: 520,
  });

  assert.equal(state.isScrollable, true);
  assert.equal(state.canScrollUp, false);
  assert.equal(state.canScrollDown, true);
  assert.equal(state.topFade, 0);
  assert.equal(state.bottomFade, 1);
  assert.equal(
    buildScrollMaskImage(state.topFade, state.bottomFade),
    "linear-gradient(to bottom, black 0px, black calc(100% - 56px), transparent 100%)"
  );
});

test("mid-scroll activates both top and bottom fades smoothly", () => {
  const state = computeScrollFadeState({
    scrollTop: 80,
    clientHeight: 320,
    scrollHeight: 520,
  });

  assert.equal(state.canScrollUp, true);
  assert.equal(state.canScrollDown, true);
  assert.equal(state.topFade, 1);
  assert.equal(state.bottomFade, 1);
  assert.equal(
    buildScrollMaskImage(state.topFade, state.bottomFade),
    "linear-gradient(to bottom, transparent 0px, black 44px, black calc(100% - 56px), transparent 100%)"
  );
});

test("at the bottom edge, bottom fade and arrow turn off while top fade stays active", () => {
  const state = computeScrollFadeState({
    scrollTop: 199,
    clientHeight: 320,
    scrollHeight: 520,
  });

  assert.equal(state.canScrollUp, true);
  assert.equal(state.canScrollDown, false);
  assert.equal(state.topFade, 1);
  assert.equal(state.bottomFade, 0);
  assert.equal(
    buildScrollMaskImage(state.topFade, state.bottomFade),
    "linear-gradient(to bottom, transparent 0px, black 44px, black 100%)"
  );
});

test("partial scroll near top ramps topFade proportionally", () => {
  const state = computeScrollFadeState({
    scrollTop: 14,
    clientHeight: 320,
    scrollHeight: 520,
    fadeDistancePx: 28,
  });

  assert.equal(state.canScrollUp, true);
  assert.equal(state.topFade, 0.5);
  assert.equal(state.bottomFade, 1);
});
