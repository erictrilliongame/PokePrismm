import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const FOV_DEG = 38;
const FLIGHT_CLOSE_MS = 420;

const TYPE_AURA = {
  fire: 'rgba(255, 107, 74, 0.28)',
  water: 'rgba(74, 163, 255, 0.28)',
  grass: 'rgba(86, 204, 114, 0.28)',
  electric: 'rgba(255, 212, 71, 0.28)',
  psychic: 'rgba(255, 105, 180, 0.28)',
  ice: 'rgba(116, 224, 240, 0.28)',
  dragon: 'rgba(130, 108, 255, 0.3)',
  dark: 'rgba(120, 105, 145, 0.3)',
  fairy: 'rgba(255, 150, 210, 0.28)',
  fighting: 'rgba(230, 92, 70, 0.28)',
  poison: 'rgba(176, 98, 235, 0.28)',
  ground: 'rgba(218, 175, 98, 0.28)',
  rock: 'rgba(190, 166, 110, 0.28)',
  bug: 'rgba(154, 206, 68, 0.28)',
  ghost: 'rgba(132, 108, 204, 0.3)',
  steel: 'rgba(175, 192, 212, 0.28)',
  flying: 'rgba(145, 180, 255, 0.28)'
};

const createRoundedRectGeo = (width, height, radius) => {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);

  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  const geo = new THREE.ShapeGeometry(shape, 14);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    uvs[i * 2] = (pos.getX(i) + width / 2) / width;
    uvs[i * 2 + 1] = (pos.getY(i) + height / 2) / height;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
};

const roundRectPath = (ctx, x, y, w, h, r) => {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
};

const drawCardTexture = (canvas, item, details, img, cardW, cardH, isBack = false, lightMode = false) => {
  const w = canvas.width;
  const h = canvas.height;
  const scaleX = w / cardW;
  const scaleY = h / cardH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isLightFront = Boolean(lightMode && !isBack);

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.scale(scaleX, scaleY);

  ctx.fillStyle = isLightFront ? '#ffffff' : '#14111b';
  ctx.fillRect(0, 0, cardW, cardH);

  const primaryType = details?.types?.[0];
  const auraColor = TYPE_AURA[primaryType] || 'rgba(232, 235, 241, 0.18)';
  const grad = ctx.createRadialGradient(cardW / 2, cardH * 0.42, 10, cardW / 2, cardH * 0.42, 175);
  grad.addColorStop(0, auraColor);
  grad.addColorStop(1, isLightFront ? 'rgba(255, 255, 255, 0)' : 'rgba(20, 17, 27, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cardW, cardH);

  if (!isBack) {
    // Match exact PokemonModal front layout:
    // Top bar: #ID badge (left 22, top 20) + Type pills (right 22, top 20)
    const paddedId = `#${String(item.id).padStart(4, '0')}`;
    ctx.font = '600 12px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const idTextW = ctx.measureText(paddedId).width;
    const badgeW = idTextW + 34;
    roundRectPath(ctx, 22, 20, badgeW, 25, 12.5);
    ctx.fillStyle = isLightFront ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.strokeStyle = isLightFront ? 'rgba(15, 23, 42, 0.12)' : 'rgba(232, 235, 241, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(34.5, 32.5, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ff6358';
    ctx.fill();

    ctx.fillStyle = isLightFront ? '#334155' : 'rgba(244, 245, 248, 0.9)';
    ctx.textBaseline = 'middle';
    ctx.fillText(paddedId, 45, 33);

    const displayTypes = details?.types?.length ? details.types : item?.types;
    if (displayTypes?.length) {
      let rx = cardW - 22;
      for (let i = displayTypes.length - 1; i >= 0; i -= 1) {
        const type = displayTypes[i];
        const label = type[0].toUpperCase() + type.slice(1);
        ctx.font = '600 11px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        const pw = ctx.measureText(label).width + 20;
        rx -= pw;
        roundRectPath(ctx, rx, 21, pw, 22, 11);
        ctx.fillStyle = TYPE_AURA[type] || (isLightFront ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.08)');
        ctx.fill();
        ctx.strokeStyle = isLightFront ? 'rgba(15, 23, 42, 0.14)' : 'rgba(232, 235, 241, 0.22)';
        ctx.stroke();
        ctx.fillStyle = isLightFront ? '#0f172a' : '#f4f5f8';
        ctx.fillText(label, rx + 10, 32.5);
        rx -= 6;
      }
    }

    // Exact artwork box matching .pokemon-artwork-wrap (inset: 62px 30px 106px)
    const imgW = img?.naturalWidth || img?.width || 0;
    const imgH = img?.naturalHeight || img?.height || 0;
    if (img && imgW > 0 && imgH > 0) {
      const boxX = 30;
      const boxY = 62;
      const boxW = cardW - 60;
      const boxH = cardH - 62 - 106;
      const s = Math.min(boxW / imgW, boxH / imgH);
      const dw = imgW * s;
      const dh = imgH * s;
      const dx = boxX + (boxW - dw) / 2;
      const dy = boxY + (boxH - dh) / 2;
      const shGrad = ctx.createRadialGradient(cardW / 2, dy + dh * 0.9, 6, cardW / 2, dy + dh * 0.9, dw * 0.48);
      shGrad.addColorStop(0, isLightFront ? 'rgba(15, 23, 42, 0.18)' : 'rgba(0, 0, 0, 0.45)');
      shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shGrad;
      ctx.fillRect(dx - 20, dy + dh * 0.72, dw + 40, 56);
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    // Bottom bar matching .pokemon-front-bottom (left 22, right 22, bottom 22)
    ctx.font = '500 11px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const hintText = 'Click to flip ↻';
    const hintW = ctx.measureText(hintText).width + 20;
    roundRectPath(ctx, cardW - 22 - hintW, cardH - 22 - 24, hintW, 24, 12);
    ctx.fillStyle = isLightFront ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.07)';
    ctx.fill();
    ctx.strokeStyle = isLightFront ? 'rgba(15, 23, 42, 0.12)' : 'rgba(232, 235, 241, 0.16)';
    ctx.stroke();
    ctx.fillStyle = isLightFront ? '#475569' : 'rgba(232, 235, 241, 0.78)';
    ctx.textBaseline = 'middle';
    ctx.fillText(hintText, cardW - 22 - hintW + 10, cardH - 22 - 11.5);

    const maxNameW = cardW - 44 - hintW - 12;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = isLightFront ? '#0f172a' : '#f8f9fc';
    ctx.font = '700 24px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const hasGenus = Boolean(details?.genus);
    ctx.fillText(item.formattedName, 22, cardH - (hasGenus ? 40 : 24), maxNameW);

    if (hasGenus) {
      ctx.fillStyle = isLightFront ? '#64748b' : 'rgba(232, 235, 241, 0.66)';
      ctx.font = '400 12.5px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(details.genus, 22, cardH - 22, maxNameW);
    }
  } else {
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f8f9fc';
    ctx.font = '700 21px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(item.formattedName, 22, 42, cardW - 110);

    ctx.strokeStyle = 'rgba(232, 235, 241, 0.14)';
    ctx.beginPath();
    ctx.moveTo(22, 62);
    ctx.lineTo(cardW - 22, 62);
    ctx.stroke();

    if (details?.stats) {
      details.stats.forEach((stat, idx) => {
        const y = 250 + idx * 24;
        ctx.fillStyle = 'rgba(232, 235, 241, 0.65)';
        ctx.font = '600 11px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.fillText(stat.label, 22, y);
        roundRectPath(ctx, 114, y - 7, cardW - 136, 6, 3);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.fill();
        roundRectPath(ctx, 114, y - 7, Math.max(8, (cardW - 136) * Math.min(1, stat.value / 160)), 6, 3);
        ctx.fillStyle = 'rgba(255, 160, 90, 0.85)';
        ctx.fill();
      });
    }
  }

  // Single crisp outer border matching --tc-rim-color
  roundRectPath(ctx, 0.5, 0.5, cardW - 1, cardH - 1, 22);
  ctx.strokeStyle = lightMode && !isBack ? 'rgba(15, 23, 42, 0.14)' : 'rgba(232, 235, 241, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
};

const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const ThreeCardFlight = ({
  flight,
  onFlightComplete
}) => {
  const hostRef = useRef(null);
  const engineRef = useRef(null);
  const onCompleteRef = useRef(onFlightComplete);
  onCompleteRef.current = onFlightComplete;
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!context) return;
    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV_DEG, window.innerWidth / Math.max(1, window.innerHeight), 1, 4000);

    let viewW = window.innerWidth;
    let viewH = Math.max(1, window.innerHeight);

    const syncCamera = () => {
      viewW = window.innerWidth;
      viewH = Math.max(1, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      renderer.setSize(viewW, viewH);
      camera.aspect = viewW / viewH;
      camera.position.set(0, 0, (viewH / 2) / Math.tan((FOV_DEG * Math.PI) / 360));
      camera.updateProjectionMatrix();
    };
    syncCamera();

    // Card flight mesh
    const frontCanvas = document.createElement('canvas');
    frontCanvas.width = 720;
    frontCanvas.height = 920;
    const frontTex = new THREE.CanvasTexture(frontCanvas);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.generateMipmaps = false;
    frontTex.minFilter = THREE.LinearFilter;

    const backCanvas = document.createElement('canvas');
    backCanvas.width = 720;
    backCanvas.height = 920;
    const backTex = new THREE.CanvasTexture(backCanvas);
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.generateMipmaps = false;
    backTex.minFilter = THREE.LinearFilter;

    const cardGeo = createRoundedRectGeo(360, 460, 22);
    const frontMat = new THREE.MeshBasicMaterial({ map: frontTex, transparent: true, opacity: 1 });
    const backMat = new THREE.MeshBasicMaterial({ map: backTex, transparent: true, opacity: 1 });

    const cardGroup = new THREE.Group();
    const frontMesh = new THREE.Mesh(cardGeo, frontMat);
    const backMesh = new THREE.Mesh(cardGeo, backMat);
    backMesh.rotation.y = Math.PI;
    cardGroup.add(frontMesh, backMesh);
    cardGroup.visible = false;
    scene.add(cardGroup);
    renderer.compile(scene, camera);

    let raf = 0;
    let activeJob = null;
    const renderIdle = () => {
      cardGroup.visible = false;
      renderer.clear();
      renderer.domElement.style.visibility = 'hidden';
    };

    const tick = now => {
      raf = 0;
      renderer.domElement.style.visibility = 'visible';

      if (!activeJob) {
        renderIdle();
        return;
      }

      const job = activeJob;
      if (job.startTime == null) job.startTime = now;
      const elapsed = now - job.startTime;
      const rawT = Math.min(1, elapsed / job.duration);

      const vw = viewW;
      const vh = viewH;
      const startX = job.rect.left + job.rect.size / 2 - vw / 2;
      const startY = vh / 2 - (job.rect.top + job.rect.size / 2);
      const endX = job.targetCenterOffsetX || 0;
      const endY = job.targetCenterOffsetY || 0;

      const tileScaleX = job.rect.size / job.cardW;
      const tileScaleY = job.rect.size / job.cardH;
      const targetScaleX = job.cardW / 360;
      const targetScaleY = job.cardH / 460;

      const p = easeInOutCubic(rawT);
      const arc = Math.sin(rawT * Math.PI);
      cardGroup.position.set(
        endX + (startX - endX) * p,
        endY + (startY - endY) * p,
        arc * 75
      );
      cardGroup.scale.set(
        (1 + (tileScaleX - 1) * p) * targetScaleX,
        (1 + (tileScaleY - 1) * p) * targetScaleY,
        1
      );
      const startRy = job.startFlipped ? Math.PI : 0;
      cardGroup.rotation.set(-arc * 0.14, startRy * (1 - p) + arc * 0.18, 0);
      const op = rawT > 0.72 ? Math.max(0, 1 - (rawT - 0.72) / 0.28) : 1;
      frontMat.opacity = op;
      backMat.opacity = op;

      cardGroup.visible = true;
      renderer.render(scene, camera);

      if (rawT < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        activeJob = null;
        renderIdle();
        onCompleteRef.current?.(job);
      }
    };

    const startFlight = job => {
      cancelAnimationFrame(raf);
      activeJob = { ...job, startTime: null };
      drawCardTexture(
        frontCanvas,
        job.item,
        job.details,
        job.artworkImg || null,
        job.cardW,
        job.cardH,
        false,
        Boolean(job.lightMode)
      );
      frontTex.needsUpdate = true;
      if (job.startFlipped) {
        if (job.customBackCanvas) {
          const bctx = backCanvas.getContext('2d');
          if (bctx) {
            const bw = backCanvas.width;
            const bh = backCanvas.height;
            const r = Math.round((22 / Math.max(1, job.cardW)) * bw);
            bctx.clearRect(0, 0, bw, bh);
            bctx.save();
            roundRectPath(bctx, 0, 0, bw, bh, r);
            bctx.clip();
            bctx.drawImage(job.customBackCanvas, 0, 0, bw, bh);
            bctx.restore();
          }
        } else {
          drawCardTexture(
            backCanvas,
            job.item,
            job.details,
            job.artworkImg || null,
            job.cardW,
            job.cardH,
            true,
            Boolean(job.lightMode)
          );
        }
        backTex.needsUpdate = true;
      }
      if (!job.artworkImg) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (activeJob && activeJob.id === job.id) {
            drawCardTexture(
              frontCanvas,
              job.item,
              job.details,
              img,
              job.cardW,
              job.cardH,
              false,
              Boolean(activeJob.lightMode)
            );
            frontTex.needsUpdate = true;
          }
        };
        img.src = job.item.artworkUrl;
      }
      raf = requestAnimationFrame(tick);
    };

    const stopFlight = () => {
      activeJob = null;
      cancelAnimationFrame(raf);
      raf = 0;
      renderIdle();
    };

    engineRef.current = { startFlight, stopFlight };
    window.addEventListener('resize', syncCamera);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncCamera);
      engineRef.current = null;
      cardGeo.dispose();
      frontTex.dispose();
      backTex.dispose();
      frontMat.dispose();
      backMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (flight && (!engine || window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      onCompleteRef.current?.(flight);
      return;
    }
    if (!engine) return;
    if (!flight) {
      engine.stopFlight();
      return;
    }
    engine.startFlight({
      ...flight,
      duration: FLIGHT_CLOSE_MS
    });
  }, [flight]);

  return (
    <div
      ref={hostRef}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 45,
        pointerEvents: 'none'
      }}
      aria-hidden="true"
    />
  );
};

export default ThreeCardFlight;
