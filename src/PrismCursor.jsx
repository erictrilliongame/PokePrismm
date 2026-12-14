import { useEffect, useRef } from 'react';
import './PrismCursor.css';

const outline = 'M4 5 Q4 2 6.5 4.5 L35 33 Q39 39 32 39 H24 L30 53 C33 60 23 63 20 57 L13.5 42 L8.5 47 Q4 50 4 44 Z';

export default function PrismCursor({ visible, pointerRef }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let x, y, targetX, targetY, previous;
    let frame = 0;
    const paint = () => {
      // The tip of the arrow is at (4,4) in a 64-unit viewBox.
      el.style.transform = `translate3d(${x}px,${y}px,0) translate(-6.25%,-6.25%)`;
    };
    const follow = now => {
      frame = 0;
      const dt = Math.max(1, now - previous);
      previous = now;
      const distance = Math.hypot(targetX - x, targetY - y);
      // Limit the trailing distance during fast sweeps across the screen.
      const lag = motion.matches || distance < 0.25 ? 0 : Math.min(Math.exp(-dt / 46), 44 / distance);
      x = targetX + (x - targetX) * lag;
      y = targetY + (y - targetY) * lag;
      paint();
      if (lag) frame = requestAnimationFrame(follow);
    };
    const hide = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      x = undefined;
      el.style.opacity = '0';
      el.removeAttribute('data-pressed');
      pointerRef.current.inside = false;
    };
    const move = event => {
      if (event.pointerType === 'touch') return hide();
      targetX = event.clientX;
      targetY = event.clientY;
      pointerRef.current = { x: targetX, y: targetY, inside: true };
      if (!visible) return;
      if (x === undefined || motion.matches || event.type === 'pointerdown') {
        x = targetX;
        y = targetY;
        paint();
        el.style.opacity = '1';
      } else if (!frame) {
        previous = performance.now() - 8;
        frame = requestAnimationFrame(follow);
      }
    };
    const press = event => {
      move(event);
      if (event.button === 0 && event.pointerType !== 'touch') el.dataset.pressed = 'true';
    };
    const release = () => el.removeAttribute('data-pressed');
    const latest = pointerRef.current;
    if (visible && latest.inside) {
      x = latest.x;
      y = latest.y;
      paint();
      el.style.opacity = '1';
    } else el.style.opacity = '0';
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerdown', press, true);
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', hide);
    window.addEventListener('blur', hide);
    document.documentElement.addEventListener('pointerleave', hide);
    return () => {
      cancelAnimationFrame(frame);
      release();
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerdown', press, true);
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', hide);
      window.removeEventListener('blur', hide);
      document.documentElement.removeEventListener('pointerleave', hide);
    };
  }, [visible, pointerRef]);

  return (
    <div ref={ref} className="prism-cursor" aria-hidden="true">
      <svg viewBox="0 0 64 64" strokeLinejoin="round">
        <defs>
          <linearGradient id="rim" x2=".9" y2="1">
            <stop stopColor="white"/><stop offset=".27" stopColor="#c9acce"/>
            <stop offset=".48" stopColor="#fff"/><stop offset=".63" stopColor="#8a77aa"/>
            <stop offset=".8" stopColor="#ccf5e2"/><stop offset="1" stopColor="#fbfdff"/>
          </linearGradient>
          <linearGradient id="pearl" x2=".28" y2="1">
            <stop stopColor="#999da4"/><stop offset=".55" stopColor="white"/>
            <stop offset=".8" stopColor="#dadbd3"/><stop offset="1" stopColor="#aeb7b7"/>
          </linearGradient>
          <linearGradient id="ruby" x2=".46" y2="1">
            <stop stopColor="#ffb7b5"/><stop offset=".44" stopColor="#ff5657"/>
            <stop offset=".77" stopColor="#eb182a"/><stop offset="1" stopColor="#ab0c23"/>
          </linearGradient>
        </defs>
        <path d={outline} transform="translate(0 1.6)" stroke="#352539" strokeWidth="5"/>
        <path d={outline} fill="url(#pearl)" stroke="url(#rim)" strokeWidth="5"/>
        <path d={outline} fill="none" stroke="#28212c" strokeWidth="1.6"/>
        <path d="M5 5.5 L25.5 26 L5 34.5 Z" fill="url(#ruby)" stroke="#761426"/>
        <path d="M4.8 34.5 L26.5 25.5" stroke="#17141a" strokeWidth="4.5"/>
        <path d="M7.5 11 L7.5 27" stroke="#fff" strokeOpacity=".6" strokeLinecap="round"/>
        <circle cx="15.5" cy="30" r="6.8" fill="url(#pearl)" stroke="#16141a" strokeWidth="3"/>
        <circle cx="15.5" cy="30" r="3.8" fill="#fffef5" stroke="#94918f" strokeWidth="1.2"/>
      </svg>
    </div>
  );
}
