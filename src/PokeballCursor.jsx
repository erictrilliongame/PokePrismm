import { useEffect, useRef } from 'react';
import './PokeballCursor.css';

const PokeballCursor = ({ visible, isOpen = false, pointerRef }) => {
  const elRef = useRef(null);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return undefined;

    const latest = pointerRef?.current;
    if (visible && latest?.inside) {
      el.style.opacity = '1';
      el.style.transform = `translate3d(${latest.x - 19}px, ${latest.y - 19}px, 0)`;
    } else if (!visible) {
      el.style.opacity = '0';
    }

    let downPos = null;
    let isDragging = false;
    let clickTimer = 0;

    const place = (x, y, show) => {
      el.style.opacity = visible && show ? '1' : '0';
      el.style.transform = `translate3d(${x - 19}px, ${y - 19}px, 0)`;
    };

    const onMove = event => {
      const x = event.clientX;
      const y = event.clientY;
      const inside = x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight;
      if (pointerRef) pointerRef.current = { x, y, inside };
      place(x, y, inside);
      const overUi =
        event.target instanceof Element &&
        Boolean(event.target.closest('button, a, input, select, [role="button"], [role="menuitemradio"]'));
      el.classList.toggle('global-pokeball-cursor--ui', overUi);
      if (downPos && !isDragging && Math.hypot(x - downPos.x, y - downPos.y) > 5) {
        isDragging = true;
        el.classList.add('global-pokeball-cursor--dragging');
      }
    };

    const onDown = event => {
      if (event.button !== 0) return;
      downPos = { x: event.clientX, y: event.clientY };
      el.classList.add('global-pokeball-cursor--clicking');
      clearTimeout(clickTimer);
      clickTimer = setTimeout(() => {
        el.classList.remove('global-pokeball-cursor--clicking');
      }, 130);
    };

    const onUp = () => {
      downPos = null;
      if (isDragging) {
        isDragging = false;
        el.classList.remove('global-pokeball-cursor--dragging');
      }
    };

    const onLeave = () => {
      if (pointerRef) pointerRef.current = { ...pointerRef.current, inside: false };
      el.style.opacity = '0';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    return () => {
      clearTimeout(clickTimer);
      el.classList.remove('global-pokeball-cursor--dragging', 'global-pokeball-cursor--clicking');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, [visible, pointerRef]);

  const cls = isOpen ? 'global-pokeball-cursor global-pokeball-cursor--open' : 'global-pokeball-cursor';

  return (
    <div ref={elRef} className={cls} data-open={isOpen ? 'true' : 'false'} aria-hidden="true">
      <svg className="global-pokeball-svg" viewBox="0 0 64 64">
        <defs>
          <radialGradient id="pbBeam" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="45%" stopColor="#7dd3fc" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="pbRed" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#ff5f56" />
            <stop offset="55%" stopColor="#e62828" />
            <stop offset="100%" stopColor="#b91c1c" />
          </linearGradient>
        </defs>

        {/* Glowing energy core visible when Pokeball opens */}
        <circle className="pokeball-inner-core" cx="32" cy="32" r="17" fill="url(#pbBeam)" />

        {/* Bottom white shell */}
        <g className="pokeball-bot-shell">
          <path d="M 6 32 A 26 26 0 0 0 58 32 Z" fill="#f4f6fa" stroke="#111016" strokeWidth="3.2" />
          <path d="M 10 34 A 22 22 0 0 0 54 34" fill="none" stroke="#d4d8e2" strokeWidth="2" opacity="0.6" />
        </g>

        {/* Top red shell + center button */}
        <g className="pokeball-top-shell">
          <path d="M 6 32 A 26 26 0 0 1 58 32 Z" fill="url(#pbRed)" stroke="#111016" strokeWidth="3.2" />
          <path d="M 14 21 A 18 18 0 0 1 42 13" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" opacity="0.55" />
          <line x1="6" y1="32" x2="58" y2="32" stroke="#111016" strokeWidth="4.2" />
          <circle cx="32" cy="32" r="8.2" fill="#ffffff" stroke="#111016" strokeWidth="3.2" />
          <circle cx="32" cy="32" r="4" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1" />
        </g>
      </svg>
    </div>
  );
};

export default PokeballCursor;
