import { useLayoutEffect, useRef, useState } from 'react';
import { playCardSweep } from '@/lib/cardSweep';
import './image-generation-loader.css';

const DRAW_MS = 1300;
const REVEAL_MS = 260;
// A slow remote image must never prevent access to the bundled preview.
const PREVIEW_MS = 6500;

// Mounted inside the newly visible face, including on a cache hit.
// Data readiness never restarts the sweep or the minimum display interval.
export function ImageGenerationLoader({ ready }: { ready: boolean }) {
  const surface = useRef<HTMLDivElement>(null);
  const [reduce] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [drawn, setDrawn] = useState(reduce);
  const [expired, setExpired] = useState(false);
  const [finished, setFinished] = useState(false);
  const revealing = drawn && (ready || expired);

  useLayoutEffect(() => {
    if (finished) return;
    const stop = surface.current ? playCardSweep(surface.current, reduce) : undefined;
    const draw = window.setTimeout(() => setDrawn(true), DRAW_MS);
    const limit = window.setTimeout(() => setExpired(true), PREVIEW_MS);
    return () => {
      stop?.();
      window.clearTimeout(draw);
      window.clearTimeout(limit);
    };
  }, [finished, reduce]);

  useLayoutEffect(() => {
    if (!revealing) return;
    const timer = window.setTimeout(() => setFinished(true), reduce ? 0 : REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [revealing, reduce]);

  if (finished || (reduce && revealing)) return null;
  return (
    <div className="card-sweep" data-reveal={revealing} role="status" aria-label="Preparing card"
      style={{ transitionDuration: REVEAL_MS + 'ms' }}>
      <div ref={surface} className="card-sweep-field" aria-hidden="true" />
    </div>
  );
}
