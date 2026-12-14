import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { entrance, filterWeight, updateFilter } from './lib/galleryMotion';
import { TYPE_COLORS } from './SearchHighlightBar';
import './GalleryCanvas.css';

const SQRT3 = Math.sqrt(3);
const BASE_CELL_PX = 78;
const MIN_ZOOM = 1.0;
const MAX_ZOOM = 3.6;
const DWELL_MS = 1100;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const num = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const posMod = (n, m) => ((n % m) + m) % m;

const layoutFor = (variant, size) => {
  if (variant === 'hex') {
    const radius = size / SQRT3;
    return { stepX: radius * 1.5, stepY: size, radius };
  }
  return { stepX: size, stepY: size };
};

const centerOf = (variant, layout, i, j) => {
  const { stepX, stepY } = layout;
  if (variant === 'hex') {
    return [i * stepX, j * stepY + (Math.abs(i) % 2 === 1 ? stepY * 0.5 : 0)];
  }
  return [(i + 0.5) * stepX, (j + 0.5) * stepY];
};

const traceHex = (ctx, x, y, r) => {
  for (let k = 0; k < 6; k += 1) {
    const angle = (Math.PI / 3) * k;
    const px = x + r * Math.cos(angle);
    const py = y + r * Math.sin(angle);
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
};

export default function GalleryCanvas({
  variant = 'lines', // 'lines' | 'hex' | 'glass'
  atlasCanvas = null,
  atlasCols = 0,
  atlasRows = 0,
  atlasReady = false,
  atlasVersion = 0,
  revealActive = false,
  cameraRef,
  pointerOutRef = null,
  pokemonItems = null,
  onTileClick = null,
  onTilePrefetch = null,
  activeType = 'all',
  highlightedId = null,
  focusNonce = 0,
  zoom = 1,
  lightMode = false,
  modalOpen = false,
  blurActive = false,
  className = '',
  ...rest
}) {
  const initialZoom = useRef(zoom);
  const lastFocus = useRef(focusNonce);
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const labelRef = useRef(null);
  const wakeRef = useRef(null);
  const drawNowRef = useRef(null);
  const startRevealRef = useRef(null);
  const focusPokemonRef = useRef(null);
  const setZoomRef = useRef(null);
  const filterMapRef = useRef({ active: false, matchSet: null, highlightIdx: -1 });
  const [hoveredTile, setHoveredTile] = useState(null);

  const settingsRef = useRef({});
  settingsRef.current = {
    variant,
    atlasCanvas,
    atlasCols: num(atlasCols, 0),
    atlasRows: num(atlasRows, 0),
    atlasReady,
    revealActive,
    pointerOutRef,
    pokemonItems,
    onTileClick,
    onTilePrefetch,
    lightMode,
    modalOpen
  };

  useEffect(() => {
    if (!revealActive) return;
    startRevealRef.current?.();
  }, [revealActive]);

  useEffect(() => {
    filterMapRef.current = updateFilter(filterMapRef.current, pokemonItems || [], activeType, highlightedId);
    wakeRef.current?.();
  }, [pokemonItems, atlasReady, atlasVersion, activeType, highlightedId]);

  useEffect(() => {
    if (!highlightedId || !focusNonce || !revealActive) return;
    if (lastFocus.current === focusNonce) return;
    lastFocus.current = focusNonce;
    focusPokemonRef.current?.(highlightedId);
  }, [highlightedId, focusNonce, revealActive]);

  useEffect(() => {
    setZoomRef.current?.(zoom);
  }, [zoom]);

  useLayoutEffect(() => {
    drawNowRef.current?.();
  }, [variant, lightMode, atlasReady, atlasVersion]);

  useEffect(() => {
    wakeRef.current?.();
  }, [variant, lightMode, atlasReady, atlasVersion, modalOpen]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const revealMs = cameraRef.current ? 580 : 900;
    const state = {
      alive: true,
      raf: 0,
      last: 0,
      visible: true,
      width: 1,
      height: 1,
      rectLeft: 0,
      rectTop: 0,
      ratio: 1,
      offsetX: 0,
      offsetY: 0,
      targetOffsetX: 0,
      targetOffsetY: 0,
      vx: 0,
      vy: 0,
      zoomCurrent: clamp(num(initialZoom.current, 1), MIN_ZOOM, MAX_ZOOM),
      zoomTarget: clamp(num(initialZoom.current, 1), MIN_ZOOM, MAX_ZOOM),
      revealStart: performance.now(),
      revealReady: Boolean(settingsRef.current.revealActive),
      revealProgress: reduce && settingsRef.current.revealActive ? 1 : 0,
      revealFinished: reduce && settingsRef.current.revealActive,
      inside: false,
      pointerX: 0,
      pointerY: 0,
      spotX: 0,
      spotY: 0,
      spotPower: 0,
      drag: { active: false, pointerId: null, startX: 0, startY: 0, lastX: 0, lastY: 0, lastTime: 0, moved: false }
    };

    let dwellTimer = 0;
    let prefetchTimer = 0;
    let dwellAnchor = { x: 0, y: 0 };

    const activeCellSize = () => BASE_CELL_PX * state.zoomCurrent;

    const resize = () => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      const rect = container.getBoundingClientRect();
      state.rectLeft = rect.left;
      state.rectTop = rect.top;
      state.ratio = Math.min(window.devicePixelRatio || 1, 2);
      state.width = width;
      state.height = height;
      const pw = Math.max(1, Math.round(width * state.ratio));
      const ph = Math.max(1, Math.round(height * state.ratio));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
    };

    const nearestCell = (v, layout, wx, wy) => {
      const ci = Math.round(wx / layout.stepX);
      const cj = Math.round(wy / layout.stepY);
      let best = Infinity;
      let cell = [ci, cj];
      for (let i = ci - 2; i <= ci + 2; i += 1) {
        for (let j = cj - 2; j <= cj + 2; j += 1) {
          const [x, y] = centerOf(v, layout, i, j);
          const d = (x - wx) ** 2 + (y - wy) ** 2;
          if (d < best) {
            best = d;
            cell = [i, j];
          }
        }
      }
      return cell;
    };

    const extractTileCanvas = (gx, gy, cols) => {
      const src = settingsRef.current.atlasCanvas;
      if (!src || !cols) return null;
      const cellPx = Math.floor(src.width / cols);
      if (cellPx <= 0) return null;
      const tileCanvas = document.createElement('canvas');
      tileCanvas.width = cellPx;
      tileCanvas.height = cellPx;
      const tctx = tileCanvas.getContext('2d');
      if (!tctx) return null;
      tctx.drawImage(src, gx * cellPx, gy * cellPx, cellPx, cellPx, 0, 0, cellPx, cellPx);
      return tileCanvas;
    };

    const getTileAtPoint = (px, py, includeTileCanvas = false) => {
      const s = settingsRef.current;
      const cols = s.atlasCols;
      const rows = s.atlasRows;
      const items = s.pokemonItems;
      if (!cols || !rows || !items?.length) return null;
      const cellSz = activeCellSize();
      const layout = layoutFor(s.variant, cellSz);
      const wx = px + state.offsetX;
      const wy = py + state.offsetY;
      const [ci, cj] = nearestCell(s.variant, layout, wx, wy);
      const gx = posMod(ci + cj * 11, cols);
      const gy = posMod(cj, rows);
      const idx = gy * cols + gx;
      const item = items[idx];
      if (!item) return null;
      const [cx, cy] = centerOf(s.variant, layout, ci, cj);
      const half = cellSz * 0.44;
      return {
        item,
        tileCanvas: includeTileCanvas ? extractTileCanvas(gx, gy, cols) : null,
        rect: {
          left: cx - state.offsetX - half,
          top: cy - state.offsetY - half,
          size: half * 2
        }
      };
    };

    const draw = () => {
      const s = settingsRef.current;
      const v = s.variant;
      const size = activeCellSize();
      const layout = layoutFor(v, size);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(state.ratio, 0, 0, state.ratio, 0, 0);

      const isLight = Boolean(s.lightMode);
      // Background: White (light) | Dull Violet Black (dark)
      ctx.fillStyle = isLight ? '#ffffff' : '#171321';
      ctx.fillRect(0, 0, state.width, state.height);

      const midX = state.width / 2;
      const midY = state.height / 2;
      const [ci, cj] = nearestCell(v, layout, state.offsetX + midX, state.offsetY + midY);
      const [mx, my] = centerOf(v, layout, ci, cj);
      cameraRef.current = { i: ci, j: cj, dx: (state.offsetX + midX - mx) / layout.stepX,
        dy: (state.offsetY + midY - my) / layout.stepY };
      const radius = Math.hypot(midX, midY);
      const now = performance.now();
      const i0 = Math.floor((state.offsetX - size) / layout.stepX) - 1;
      const i1 = Math.ceil((state.offsetX + state.width + size) / layout.stepX) + 1;
      const j0 = Math.floor((state.offsetY - size) / layout.stepY) - 1;
      const j1 = Math.ceil((state.offsetY + state.height + size) / layout.stepY) + 1;

      const atlas = s.atlasCanvas;
      const cols = s.atlasCols;
      const rows = s.atlasRows;
      const hasAtlas = Boolean(atlas && cols > 0 && rows > 0 && s.atlasReady);
      const srcCell = hasAtlas ? Math.floor(atlas.width / cols) : 0;
      const filterState = filterMapRef.current;

      const pop = reduce ? 0 : Math.sin(Math.PI * clamp((now - filterState.start) / 240, 0, 1));
      const drawArt = (gx, gy, x, y, amount, artSize, hover) => {
        if (amount <= 0) return;
        const weight = filterWeight(filterState, gy * cols + gx, now);
        const scale = (0.58 + 0.42 * amount) * (1 + 0.09 * hover + 0.07 * weight * pop);
        const w = artSize * scale;
        const lift = (1 - amount) * size * 0.14 - hover * size * 0.045;
        ctx.globalAlpha = amount * (0.2 + 0.8 * weight);
        ctx.drawImage(atlas, gx * srcCell, gy * srcCell, srcCell, srcCell,
          x - w / 2, y - w / 2 + lift, w, w);
        ctx.globalAlpha = 1;
      };
      if (v === 'lines') {
        if (hasAtlas && (state.revealReady || state.revealFinished)) {
          const artPad = size * 0.11;
          const artSize = Math.max(4, size - artPad * 2);
          for (let i = i0; i <= i1; i += 1) {
            for (let j = j0; j <= j1; j += 1) {
              const [cx, cy] = centerOf(v, layout, i, j);
              const x = cx - state.offsetX;
              const y = cy - state.offsetY;
              const gx = posMod(i + j * 11, cols);
              const gy = posMod(j, rows);
              const idx = gy * cols + gx;
              const focused = filterState.highlightIdx >= 0 && idx === filterState.highlightIdx;

              if (focused) {
                ctx.fillStyle = isLight ? 'rgba(179, 75, 105, 0.14)' : 'rgba(198, 92, 124, 0.2)';
                ctx.fillRect(x - size * 0.5, y - size * 0.5, size, size);
              }
              const order = clamp(0.38 * x / state.width + 0.62 * y / state.height, 0, 1);
              const amount = entrance(state.revealProgress, order);
              const distance = Math.hypot(x - state.spotX, y - state.spotY);
              const hover = reduce ? 0 : state.spotPower * clamp(1 - distance / size, 0, 1) ** 2;
              drawArt(gx, gy, x, y, amount, artSize, hover);
              if (focused) {
                ctx.strokeStyle = isLight ? 'rgba(173, 69, 99, 0.92)' : 'rgba(218, 114, 145, 0.94)';
                ctx.lineWidth = 2;
                ctx.shadowColor = ctx.strokeStyle;
                ctx.shadowBlur = 10;
                ctx.strokeRect(x - size * 0.5 + 1, y - size * 0.5 + 1, size - 2, size - 2);
                ctx.shadowBlur = 0;
              }
            }
          }
          ctx.globalAlpha = 1;
        }

        // Crisp continuous horizontal & vertical intersecting lines across the full screen
        ctx.beginPath();
        ctx.strokeStyle = isLight ? 'rgba(173, 69, 99, 0.13)' : 'rgba(218, 174, 192, 0.14)';
        ctx.lineWidth = 1;
        for (let i = i0; i <= i1; i += 1) {
          const lx = Math.round(i * layout.stepX - state.offsetX) + 0.5;
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, state.height * Math.min(1, state.revealProgress * 1.6));
        }
        for (let j = j0; j <= j1; j += 1) {
          const ly = Math.round(j * layout.stepY - state.offsetY) + 0.5;
          ctx.moveTo(0, ly);
          ctx.lineTo(state.width * Math.min(1, state.revealProgress * 1.6), ly);
        }
        ctx.stroke();
        return;
      }

      if (v === 'hex') {
        const r = layout.radius - 1.5;
        const artSize = Math.max(4, size * 0.72);
        const spotReach = size * 2.1;

        for (let i = i0; i <= i1; i += 1) {
          for (let j = j0; j <= j1; j += 1) {
            const [cx, cy] = centerOf(v, layout, i, j);
            const x = cx - state.offsetX;
            const y = cy - state.offsetY;
            const dist = Math.hypot(x - state.spotX, y - state.spotY);
            const proximity = state.spotPower > 0.01 ? clamp(1 - dist / spotReach, 0, 1) * state.spotPower : 0;

            const amount = entrance(state.revealProgress, Math.hypot(x - midX, y - midY) / radius);
            if (!amount) continue;
            let focused = false;
            let gx = 0;
            let gy = 0;
            if (hasAtlas) {
              gx = posMod(i + j * 11, cols);
              gy = posMod(j, rows);
              const idx = gy * cols + gx;
              focused = filterState.highlightIdx >= 0 && idx === filterState.highlightIdx;
            }

            ctx.save();
            ctx.beginPath();
            traceHex(ctx, x, y, r * (0.72 + amount * 0.28));
            ctx.fillStyle = focused
              ? isLight
                ? 'rgba(179, 75, 105, 0.14)'
                : 'rgba(198, 92, 124, 0.2)'
              : isLight
                ? `rgba(179, 75, 105, ${(0.02 + proximity * 0.065).toFixed(3)})`
                : `rgba(216, 134, 160, ${(0.022 + proximity * 0.08).toFixed(3)})`;
            ctx.fill();

            if (hasAtlas && (state.revealReady || state.revealFinished)) {
              ctx.clip();
              drawArt(gx, gy, x, y, amount, artSize, reduce ? 0 : proximity ** 3);
            }
            ctx.restore();

            ctx.beginPath();
            traceHex(ctx, x, y, r * (0.72 + amount * 0.28));
            ctx.strokeStyle = focused
              ? isLight
                ? 'rgba(173, 69, 99, 0.92)'
                : 'rgba(218, 114, 145, 0.94)'
              : isLight
                ? `rgba(173, 69, 99, ${(0.14 + proximity * 0.44).toFixed(3)})`
                : `rgba(216, 152, 174, ${(0.15 + proximity * 0.48).toFixed(3)})`;
            ctx.lineWidth = focused ? 2 : 1 + proximity * 0.6;
            ctx.globalAlpha = amount;
            if (focused) {
              ctx.shadowColor = ctx.strokeStyle;
              ctx.shadowBlur = 10;
            }
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.globalAlpha = 1;
          }
        }
        return;
      }

      // v === 'glass': Minimalist Frosted Glass Cards with soft cursor spotlight
      const gapPx = Math.max(6, size * 0.12);
      const cardSize = size - gapPx;
      const cardHalf = cardSize * 0.5;
      const cardRadius = Math.min(16, cardSize * 0.2);
      const artSize = Math.max(4, cardSize * 0.8);
      const artHalf = artSize * 0.5;
      const spotReach = size * 2.3;

      if (state.spotPower > 0.01) {
        const bgGlow = ctx.createRadialGradient(state.spotX, state.spotY, 0, state.spotX, state.spotY, spotReach);
        bgGlow.addColorStop(
          0,
          isLight
            ? `rgba(179, 75, 105, ${(0.1 * state.spotPower).toFixed(3)})`
            : `rgba(198, 92, 124, ${(0.14 * state.spotPower).toFixed(3)})`
        );
        bgGlow.addColorStop(
          0.6,
          isLight
            ? `rgba(179, 75, 105, ${(0.03 * state.spotPower).toFixed(3)})`
            : `rgba(179, 75, 105, ${(0.045 * state.spotPower).toFixed(3)})`
        );
        bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bgGlow;
        ctx.fillRect(0, 0, state.width, state.height);
      }

      for (let i = i0; i <= i1; i += 1) {
        for (let j = j0; j <= j1; j += 1) {
          const [cx, cy] = centerOf(v, layout, i, j);
          const x = cx - state.offsetX;
          const y = cy - state.offsetY;
          const left = x - cardHalf;
          const top = y - cardHalf;
          const dist = Math.hypot(x - state.spotX, y - state.spotY);
          const proximity = state.spotPower > 0.01 ? clamp(1 - dist / spotReach, 0, 1) * state.spotPower : 0;

          let dimmed = false;
          let focused = false;
          let gx = 0;
          let gy = 0;
          if (hasAtlas) {
            gx = posMod(i + j * 11, cols);
            gy = posMod(j, rows);
            const idx = gy * cols + gx;
            dimmed = filterState.active && filterState.matchSet && !filterState.matchSet[idx];
            focused = filterState.highlightIdx >= 0 && idx === filterState.highlightIdx;
          }

          ctx.save();
          ctx.beginPath();
          ctx.roundRect(left, top, cardSize, cardSize, cardRadius);
          ctx.fillStyle = focused
            ? isLight
              ? 'rgba(179, 75, 105, 0.14)'
              : 'rgba(198, 92, 124, 0.2)'
            : isLight
              ? `rgba(255, 255, 255, ${(0.88 + proximity * 0.11).toFixed(3)})`
              : `rgba(218, 152, 174, ${(0.035 + proximity * 0.075).toFixed(3)})`;
          ctx.fill();

          if (hasAtlas && (state.revealReady || state.revealFinished)) {
            ctx.clip();
            ctx.globalAlpha = dimmed ? 0.2 : 1;
            ctx.drawImage(
              atlas,
              gx * srcCell,
              gy * srcCell,
              srcCell,
              srcCell,
              x - artHalf,
              y - artHalf,
              artSize,
              artSize
            );
          }
          ctx.restore();

          // Outer card border
          ctx.beginPath();
          ctx.roundRect(left, top, cardSize, cardSize, cardRadius);
          ctx.strokeStyle = focused
            ? isLight
              ? 'rgba(173, 69, 99, 0.92)'
              : 'rgba(218, 114, 145, 0.94)'
            : isLight
              ? `rgba(173, 69, 99, ${(0.12 + proximity * 0.28).toFixed(3)})`
              : `rgba(216, 152, 174, ${(0.13 + proximity * 0.34).toFixed(3)})`;
          ctx.lineWidth = focused ? 2 : 1;
          ctx.stroke();

          // Subtle top specular highlight
          ctx.beginPath();
          ctx.moveTo(left + cardRadius, top + 1);
          ctx.lineTo(left + cardSize - cardRadius, top + 1);
          ctx.strokeStyle = isLight
            ? `rgba(255, 255, 255, ${(0.85 + proximity * 0.15).toFixed(3)})`
            : `rgba(248, 224, 234, ${(0.12 + proximity * 0.24).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    };

    const frame = now => {
      state.raf = 0;
      if (!state.alive) return;
      const s = settingsRef.current;
      const dt = state.last ? Math.min(0.05, (now - state.last) / 1000) : 1 / 60;
      state.last = now;

      if (state.revealReady && !state.revealFinished) {
        state.revealProgress = reduce ? 1 : clamp((now - state.revealStart) / revealMs, 0, 1);
        state.revealFinished = state.revealProgress === 1;
      }

      if (!state.drag.active && dt > 0) {
        if (Math.abs(state.zoomTarget - state.zoomCurrent) > 0.001) {
          const prevZoom = state.zoomCurrent;
          const zGlide = reduce ? 1 : 1 - Math.exp(-dt * 14);
          const nextZoom = prevZoom + (state.zoomTarget - prevZoom) * zGlide;
          const settled = Math.abs(state.zoomTarget - nextZoom) < 0.001 ? state.zoomTarget : nextZoom;
          const ratio = settled / Math.max(prevZoom, 0.001);
          state.zoomCurrent = settled;
          const cx = state.width * 0.5;
          const cy = state.height * 0.5;
          state.offsetX = (state.offsetX + cx) * ratio - cx;
          state.offsetY = (state.offsetY + cy) * ratio - cy;
          state.targetOffsetX = state.offsetX;
          state.targetOffsetY = state.offsetY;
        }
        if (Math.hypot(state.vx, state.vy) > 4) {
          state.targetOffsetX += state.vx * dt;
          state.targetOffsetY += state.vy * dt;
          const decay = Math.exp(-dt * 6.5);
          state.vx *= decay;
          state.vy *= decay;
        } else {
          state.vx = 0;
          state.vy = 0;
        }
        const panDx = state.targetOffsetX - state.offsetX;
        const panDy = state.targetOffsetY - state.offsetY;
        if (Math.hypot(panDx, panDy) > 0.1) {
          const glide = reduce ? 1 : 1 - Math.exp(-dt * 14);
          state.offsetX += panDx * glide;
          state.offsetY += panDy * glide;
        } else {
          state.offsetX = state.targetOffsetX;
          state.offsetY = state.targetOffsetY;
        }
      }

      if (dt > 0) {
        const want = state.inside && !s.modalOpen ? 1 : 0;
        state.spotPower += (want - state.spotPower) * (1 - Math.exp(-(want ? 12 : 6) * dt));
        const glide = 1 - Math.exp(-dt * 18);
        state.spotX += (state.pointerX - state.spotX) * glide;
        state.spotY += (state.pointerY - state.spotY) * glide;
      }

      draw();

      const coasting =
        !state.drag.active &&
        (Math.hypot(state.vx, state.vy) > 4 ||
          Math.hypot(state.targetOffsetX - state.offsetX, state.targetOffsetY - state.offsetY) > 0.1 ||
          Math.abs(state.zoomTarget - state.zoomCurrent) > 0.001);
      const spotting =
        (Math.abs((state.inside && !s.modalOpen ? 1 : 0) - state.spotPower) > 0.005 ||
          (state.inside && Math.hypot(state.pointerX - state.spotX, state.pointerY - state.spotY) > 0.5));

      const animating = (state.revealReady && !state.revealFinished) || performance.now() - filterMapRef.current.start < 240;
      if ((coasting || spotting || animating) && state.visible) {
        state.raf = requestAnimationFrame(frame);
      } else {
        state.last = 0;
      }
    };

    const wake = () => {
      if (!state.raf && state.alive && state.visible) state.raf = requestAnimationFrame(frame);
    };
    wakeRef.current = wake;

    startRevealRef.current = () => {
      state.revealReady = true;
      state.revealStart = performance.now();
      state.revealProgress = reduce ? 1 : 0;
      state.revealFinished = reduce;
      wake();
    };

    setZoomRef.current = nextZoom => {
      const clamped = clamp(num(nextZoom, 1), MIN_ZOOM, MAX_ZOOM);
      if (Math.abs(clamped - state.zoomTarget) < 0.0005) return;
      state.zoomTarget = clamped;
      wake();
    };

    focusPokemonRef.current = targetId => {
      const s = settingsRef.current;
      const cols = s.atlasCols;
      const rows = s.atlasRows;
      const items = s.pokemonItems;
      if (!cols || !rows || !items?.length) return;
      const index = items.findIndex(item => item && String(item.id) === String(targetId));
      if (index < 0) return;
      const gx = index % cols;
      const gy = Math.floor(index / cols);
      state.zoomCurrent = state.zoomTarget;
      const cellSz = BASE_CELL_PX * state.zoomTarget;
      const layout = layoutFor(s.variant, cellSz);
      const curJ = Math.round((state.offsetY + state.height * 0.5) / layout.stepY);
      const kY = Math.round((curJ - gy) / rows);
      const j = gy + kY * rows;
      const curI = Math.round((state.offsetX + state.width * 0.5) / layout.stepX);
      const xBase = posMod(gx - j * 11, cols);
      const kX = Math.round((curI - xBase) / cols);
      const i = xBase + kX * cols;
      const [cx, cy] = centerOf(s.variant, layout, i, j);
      state.targetOffsetX = cx - state.width * 0.5;
      state.targetOffsetY = cy - state.height * 0.5;
      state.vx = 0;
      state.vy = 0;
      wake();
    };

    const locate = event => {
      const x = event.clientX - state.rectLeft;
      const y = event.clientY - state.rectTop;
      return { x, y, inside: x >= 0 && y >= 0 && x <= state.width && y <= state.height };
    };

    const hideLabel = () => {
      clearTimeout(dwellTimer);
      clearTimeout(prefetchTimer);
      dwellTimer = 0;
      prefetchTimer = 0;
      setHoveredTile(prev => (prev ? null : prev));
    };

    const positionLabel = (x, y) => {
      const labelEl = labelRef.current;
      if (!labelEl) return;
      const flipLeft = x > state.width - 175;
      labelEl.style.transform = flipLeft
        ? `translate3d(${x - 24}px, ${y}px, 0) translate(-100%, -50%)`
        : `translate3d(${x + 24}px, ${y}px, 0) translate(0, -50%)`;
    };

    const scheduleDwell = (x, y) => {
      hideLabel();
      if (settingsRef.current.modalOpen || !state.revealFinished) return;
      dwellAnchor = { x, y };
      prefetchTimer = setTimeout(() => {
        if (!state.alive || !state.inside || state.drag.active || settingsRef.current.modalOpen) return;
        const tile = getTileAtPoint(x, y);
        if (tile) settingsRef.current.onTilePrefetch?.(tile.item);
      }, 80);
      dwellTimer = setTimeout(() => {
        if (!state.alive || !state.inside || state.drag.active || settingsRef.current.modalOpen) return;
        const tile = getTileAtPoint(x, y);
        if (!tile) return;
        positionLabel(x, y);
        setHoveredTile({
          name: tile.item.formattedName,
          id: tile.item.id,
          type: tile.item.types?.[0] || 'normal'
        });
      }, DWELL_MS);
    };

    const onMove = event => {
      const s = settingsRef.current;
      const spot = locate(event);
      if (s.pointerOutRef) {
        s.pointerOutRef.current = { x: spot.x, y: spot.y, inside: spot.inside };
      }
      if (!state.inside && spot.inside && state.spotPower < 0.02) {
        state.spotX = spot.x;
        state.spotY = spot.y;
      }
      state.inside = spot.inside || state.drag.active;
      state.pointerX = spot.x;
      state.pointerY = spot.y;

      if (s.modalOpen || !s.revealActive) {
        hideLabel();
        wake();
        return;
      }
      if (state.drag.active) {
        if (state.drag.pointerId != null && event.pointerId !== state.drag.pointerId) return;
        hideLabel();
        const nowMove = performance.now();
        const dtMove = Math.max(4, nowMove - (state.drag.lastTime || nowMove - 16)) / 1000;
        const dx = spot.x - state.drag.lastX;
        const dy = spot.y - state.drag.lastY;
        const moveThreshold = event.pointerType === 'touch' ? 9 : 5;
        if (!state.drag.moved && Math.hypot(spot.x - state.drag.startX, spot.y - state.drag.startY) > moveThreshold) {
          state.drag.moved = true;
        }
        if (state.drag.moved) {
          state.offsetX -= dx;
          state.offsetY -= dy;
          state.targetOffsetX = state.offsetX;
          state.targetOffsetY = state.offsetY;
          const instVx = clamp(-dx / dtMove, -2600, 2600);
          const instVy = clamp(-dy / dtMove, -2600, 2600);
          state.vx = state.vx * 0.55 + instVx * 0.45;
          state.vy = state.vy * 0.55 + instVy * 0.45;
        }
        state.drag.lastX = spot.x;
        state.drag.lastY = spot.y;
        state.drag.lastTime = nowMove;
      } else if (!spot.inside) {
        hideLabel();
      } else if (Math.hypot(spot.x - dwellAnchor.x, spot.y - dwellAnchor.y) > 8 || !dwellTimer) {
        scheduleDwell(spot.x, spot.y);
      }
      wake();
    };

    const onLeave = () => {
      if (state.drag.active) return;
      state.inside = false;
      if (settingsRef.current.pointerOutRef) {
        settingsRef.current.pointerOutRef.current = { x: 0, y: 0, inside: false };
      }
      hideLabel();
      wake();
    };

    const onDown = event => {
      const s = settingsRef.current;
      if (s.modalOpen || !state.revealFinished) return;
      if (!event.isPrimary) return;
      if (event.pointerType !== 'touch' && event.button !== 0) return;
      if (state.drag.active) return;
      if (
        event.target instanceof Element &&
        event.target.closest('a, button, input, textarea, select, label, [role="button"], [role="dialog"]')
      ) {
        return;
      }
      const rect = container.getBoundingClientRect();
      state.rectLeft = rect.left;
      state.rectTop = rect.top;
      const spotX = event.clientX - rect.left;
      const spotY = event.clientY - rect.top;
      if (spotX < 0 || spotY < 0 || spotX > state.width || spotY > state.height) return;
      state.drag.active = true;
      state.drag.pointerId = event.pointerId;
      state.zoomTarget = state.zoomCurrent;
      state.drag.startX = spotX;
      state.drag.startY = spotY;
      state.drag.lastX = spotX;
      state.drag.lastY = spotY;
      state.drag.lastTime = performance.now();
      state.drag.moved = false;
      state.vx = 0;
      state.vy = 0;
      state.targetOffsetX = state.offsetX;
      state.targetOffsetY = state.offsetY;
      wake();
    };

    const onUp = event => {
      if (!state.drag.active) return;
      if (state.drag.pointerId != null && event.pointerId !== state.drag.pointerId) return;
      const wasDrag = state.drag.moved;
      const staleDrag = performance.now() - state.drag.lastTime > 90;
      state.drag.active = false;
      state.drag.pointerId = null;
      if (staleDrag || reduce) {
        state.vx = 0;
        state.vy = 0;
      }
      const spot = locate(event);
      const s = settingsRef.current;
      if (!wasDrag && spot.inside && !s.modalOpen) {
        hideLabel();
        const tile = getTileAtPoint(spot.x, spot.y, true);
        if (tile) s.onTileClick?.(tile);
      }
      wake();
    };

    const onCancel = event => {
      if (!state.drag.active) return;
      if (state.drag.pointerId != null && event.pointerId !== state.drag.pointerId) return;
      state.drag.active = false;
      state.drag.pointerId = null;
      state.vx = 0;
      state.vy = 0;
      wake();
    };

    const onWheel = event => {
      if (settingsRef.current.modalOpen || !state.revealFinished) return;
      event.preventDefault();
      hideLabel();
      state.targetOffsetX += event.deltaX;
      state.targetOffsetY += event.deltaY;
      state.vx = 0;
      state.vy = 0;
      if (state.inside) scheduleDwell(state.pointerX, state.pointerY);
      wake();
    };

    const resizeObserver = new ResizeObserver(() => {
      resize();
      draw();
    });
    resizeObserver.observe(container);

    const visibility = new IntersectionObserver(entries => {
      state.visible = entries.some(entry => entry.isIntersecting);
      if (state.visible) wake();
    });
    visibility.observe(container);

    window.addEventListener('pointermove', onMove, { passive: true });
    container.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    container.addEventListener('wheel', onWheel, { passive: false });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);

    resize();
    if (cameraRef.current) {
      const { i, j, dx, dy } = cameraRef.current;
      const layout = layoutFor(variant, activeCellSize());
      const [cx, cy] = centerOf(variant, layout, i, j);
      state.offsetX = state.targetOffsetX = cx + dx * layout.stepX - state.width / 2;
      state.offsetY = state.targetOffsetY = cy + dy * layout.stepY - state.height / 2;
    }
    draw();
    drawNowRef.current = () => {
      resize();
      draw();
    };

    return () => {
      state.alive = false;
      clearTimeout(dwellTimer);
      clearTimeout(prefetchTimer);
      cancelAnimationFrame(state.raf);
      resizeObserver.disconnect();
      visibility.disconnect();
      window.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      container.removeEventListener('wheel', onWheel);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      wakeRef.current = null;
      drawNowRef.current = null;
      startRevealRef.current = null;
      focusPokemonRef.current = null;
      setZoomRef.current = null;
    };
  }, [cameraRef, variant]);

  return (
    <div
      ref={containerRef}
      className={`gallery-canvas-container${className ? ` ${className}` : ''}`}
      {...rest}
    >
      <canvas
        ref={canvasRef}
        className={`gallery-canvas${blurActive ? ' gallery-canvas--blurred' : ''}`}
        aria-hidden="true"
      />
      <div
        ref={labelRef}
        className={`pokeball-label${hoveredTile && !modalOpen && revealActive ? ' pokeball-label--visible' : ''}`}
        aria-hidden="true"
      >
        <span
          className="pokeball-label-dot"
          style={{ background: TYPE_COLORS[hoveredTile?.type] || '#ff6b4a' }}
        />
        <span className="pokeball-label-name">{hoveredTile?.name}</span>
      </div>
    </div>
  );
}
