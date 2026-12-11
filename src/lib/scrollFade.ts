export interface ScrollMetrics {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
  fadeDistancePx?: number;
  edgeTolerancePx?: number;
}

export interface ScrollFadeState {
  isScrollable: boolean;
  canScrollUp: boolean;
  canScrollDown: boolean;
  topFade: number;
  bottomFade: number;
}

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

export function computeScrollFadeState({
  scrollTop,
  clientHeight,
  scrollHeight,
  fadeDistancePx = 28,
  edgeTolerancePx = 3,
}: ScrollMetrics): ScrollFadeState {
  const maxScroll = Math.max(0, scrollHeight - clientHeight);
  const isScrollable = maxScroll > edgeTolerancePx;

  if (!isScrollable) {
    return {
      isScrollable: false,
      canScrollUp: false,
      canScrollDown: false,
      topFade: 0,
      bottomFade: 0,
    };
  }

  const clampedTop = Math.max(0, Math.min(maxScroll, scrollTop));
  const remainingBottom = Math.max(0, maxScroll - clampedTop);
  const safeDistance = Math.max(1, fadeDistancePx);

  const canScrollUp = clampedTop > edgeTolerancePx;
  const canScrollDown = remainingBottom > edgeTolerancePx;

  const topFade = canScrollUp ? clamp01(clampedTop / safeDistance) : 0;
  const bottomFade = canScrollDown ? clamp01(remainingBottom / safeDistance) : 0;

  return {
    isScrollable,
    canScrollUp,
    canScrollDown,
    topFade: Math.round(topFade * 100) / 100,
    bottomFade: Math.round(bottomFade * 100) / 100,
  };
}

export function buildScrollMaskImage(
  topFade: number,
  bottomFade: number,
  topHeightPx = 44,
  bottomHeightPx = 56
): string {
  const topPx = Math.round(clamp01(topFade) * topHeightPx);
  const bottomPx = Math.round(clamp01(bottomFade) * bottomHeightPx);

  if (topPx <= 0 && bottomPx <= 0) {
    return "none";
  }

  const topStop = topPx > 0 ? `transparent 0px, black ${topPx}px` : "black 0px";
  const bottomStop =
    bottomPx > 0
      ? `black calc(100% - ${bottomPx}px), transparent 100%`
      : "black 100%";

  return `linear-gradient(to bottom, ${topStop}, ${bottomStop})`;
}
