import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const FOV_DEG = 38;
const FLIGHT_OPEN_MS = 430;
const FLIGHT_CLOSE_MS = 420;
const DOCK_MS = 420;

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

const createPokeballMesh = () => {
  const group = new THREE.Group();
  const R = 42;

  const redMat = new THREE.MeshStandardMaterial({
    color: 0xea2b2b,
    roughness: 0.22,
    metalness: 0.12
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4f6fa,
    roughness: 0.26,
    metalness: 0.08
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0x121018,
    roughness: 0.4,
    metalness: 0.2
  });
  const buttonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xff6b5a,
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.15
  });

  // Top red dome
  const topGeo = new THREE.SphereGeometry(R, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.465);
  const topMesh = new THREE.Mesh(topGeo, redMat);

  // Bottom white dome
  const botGeo = new THREE.SphereGeometry(R, 40, 20, 0, Math.PI * 2, Math.PI * 0.535, Math.PI * 0.465);
  const botMesh = new THREE.Mesh(botGeo, whiteMat);

  // Inner dark core sphere (fills equator seam cleanly)
  const coreGeo = new THREE.SphereGeometry(R * 0.96, 32, 20);
  const coreMesh = new THREE.Mesh(coreGeo, bandMat);

  // Front center button outer ring + inner glowing button
  const ringGeo = new THREE.CylinderGeometry(R * 0.28, R * 0.28, 6, 32);
  ringGeo.rotateX(Math.PI / 2);
  const ringMesh = new THREE.Mesh(ringGeo, bandMat);
  ringMesh.position.z = R * 0.93;

  const btnGeo = new THREE.CylinderGeometry(R * 0.17, R * 0.17, 7.5, 32);
  btnGeo.rotateX(Math.PI / 2);
  const btnMesh = new THREE.Mesh(btnGeo, buttonMat);
  btnMesh.position.z = R * 0.94;

  group.add(coreMesh, topMesh, botMesh, ringMesh, btnMesh);

  const dispose = () => {
    topGeo.dispose();
    botGeo.dispose();
    coreGeo.dispose();
    ringGeo.dispose();
    btnGeo.dispose();
    redMat.dispose();
    whiteMat.dispose();
    bandMat.dispose();
    buttonMat.dispose();
  };

  return { group, buttonMat, dispose };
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

const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const easeOutQuint = t => 1 - Math.pow(1 - t, 5);
const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const ThreeCardFlight = ({
  flight,
  onFlightComplete,
  loaderPhase = 'done', // 'spinning' | 'docking' | 'done'
  getDockTarget,
  onDockComplete
}) => {
  const hostRef = useRef(null);
  const engineRef = useRef(null);
  const onCompleteRef = useRef(onFlightComplete);
  onCompleteRef.current = onFlightComplete;
  const onDockRef = useRef(onDockComplete);
  onDockRef.current = onDockComplete;
  const getDockTargetRef = useRef(getDockTarget);
  getDockTargetRef.current = getDockTarget;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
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

    // Lighting for 3D Pokeball loader
    const ambient = new THREE.AmbientLight(0xffffff, 1.15);
    const keyLight = new THREE.DirectionalLight(0xfff5ee, 2.1);
    keyLight.position.set(160, 220, 320);
    const rimLight = new THREE.DirectionalLight(0x90b8ff, 0.9);
    rimLight.position.set(-200, -120, 140);
    scene.add(ambient, keyLight, rimLight);

    const pokeball = createPokeballMesh();
    pokeball.group.visible = false;
    scene.add(pokeball.group);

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
    let loaderMode = 'done';
    let dockStart = null;
    let spinAngle = 0;
    let lastSpinTime = 0;

    const renderIdle = () => {
      cardGroup.visible = false;
      pokeball.group.visible = false;
      renderer.clear();
      renderer.domElement.style.visibility = 'hidden';
    };

    const tick = now => {
      raf = 0;
      renderer.domElement.style.visibility = 'visible';

      // 1) 3D Pokeball Loader / Docking
      if (!activeJob && loaderMode !== 'done') {
        const dt = lastSpinTime ? Math.min(0.05, (now - lastSpinTime) / 1000) : 0;
        lastSpinTime = now;
        cardGroup.visible = false;
        pokeball.group.visible = true;

        if (loaderMode === 'spinning') {
          spinAngle += dt * 2.9;
          pokeball.group.position.set(0, Math.sin(now * 0.0032) * 5, 110);
          pokeball.group.scale.set(0.88, 0.88, 0.88);
          pokeball.group.rotation.set(0.24 + Math.sin(now * 0.0022) * 0.1, spinAngle, Math.sin(now * 0.0018) * 0.08);
          pokeball.buttonMat.emissiveIntensity = 0.25 + 0.25 * (Math.sin(now * 0.005) * 0.5 + 0.5);
          renderer.render(scene, camera);
          raf = requestAnimationFrame(tick);
          return;
        }

        if (loaderMode === 'docking') {
          if (dockStart == null) dockStart = now;
          const u = Math.min(1, (now - dockStart) / DOCK_MS);
          const p = easeOutQuint(u);
          const vw = viewW;
          const vh = viewH;
          const target = getDockTargetRef.current?.() || { x: vw / 2, y: vh / 2, inside: false };
          const endX = target.inside ? target.x - vw / 2 : 0;
          const endY = target.inside ? vh / 2 - target.y : 0;
          const targetScale = target.inside ? 19 / 42 : 0.02;

          pokeball.group.position.set(endX * p, endY * p, 110 * (1 - p));
          const s = 0.88 + (targetScale - 0.88) * p;
          pokeball.group.scale.set(s, s, s);
          const targetRotY = Math.round(spinAngle / (Math.PI * 2)) * (Math.PI * 2);
          pokeball.group.rotation.set(0.24 * (1 - p), spinAngle + (targetRotY - spinAngle) * p, 0);
          renderer.render(scene, camera);

          if (u < 1) {
            raf = requestAnimationFrame(tick);
          } else {
            loaderMode = 'done';
            pokeball.group.visible = false;
            renderer.clear();
            onDockRef.current?.();
          }
          return;
        }
      }

      // 2) 3D Card Flight
      if (!activeJob) {
        renderIdle();
        return;
      }

      pokeball.group.visible = false;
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

      if (job.mode === 'open') {
        const p = easeOutCubic(rawT);
        const arc = Math.sin(rawT * Math.PI);
        cardGroup.position.set(
          startX + (endX - startX) * p,
          startY + (endY - startY) * p,
          arc * 95
        );
        cardGroup.scale.set(
          (tileScaleX + (1 - tileScaleX) * p) * targetScaleX,
          (tileScaleY + (1 - tileScaleY) * p) * targetScaleY,
          1
        );
        cardGroup.rotation.set(arc * 0.12, -arc * 0.18, 0);
        const op = Math.min(1, 0.55 + rawT * 2.5);
        frontMat.opacity = op;
        backMat.opacity = op;
      } else {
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
      }

      cardGroup.visible = true;
      renderer.render(scene, camera);

      if (rawT < 1) {
        raf = requestAnimationFrame(tick);
      } else if (job.mode === 'open') {
        // Hold final settled frame on canvas until PokemonModal reveals DOM card (zero 1-frame blink)
        activeJob = null;
        onCompleteRef.current?.(job);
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

    const updateJobDetails = (jobId, details, artworkImg) => {
      if (!activeJob || activeJob.id !== jobId) return;
      if (details) activeJob.details = details;
      if (artworkImg) activeJob.artworkImg = artworkImg;
      drawCardTexture(
        frontCanvas,
        activeJob.item,
        activeJob.details,
        activeJob.artworkImg || null,
        activeJob.cardW,
        activeJob.cardH,
        false,
        Boolean(activeJob.lightMode)
      );
      frontTex.needsUpdate = true;
    };

    const stopFlight = () => {
      activeJob = null;
      if (loaderMode === 'done') {
        cancelAnimationFrame(raf);
        raf = 0;
        renderIdle();
      }
    };

    const setLoader = nextMode => {
      loaderMode = nextMode;
      if (nextMode === 'spinning') {
        lastSpinTime = 0;
        if (!raf) raf = requestAnimationFrame(tick);
      } else if (nextMode === 'docking') {
        dockStart = null;
        if (!raf) raf = requestAnimationFrame(tick);
      } else if (!activeJob) {
        cancelAnimationFrame(raf);
        raf = 0;
        renderIdle();
      }
    };

    engineRef.current = { startFlight, stopFlight, setLoader, updateJobDetails };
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
      pokeball.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setLoader(loaderPhase);
  }, [loaderPhase]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !flight) return;
    engine.updateJobDetails(flight.id, flight.details, flight.artworkImg);
  }, [flight?.details, flight?.artworkImg]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!flight) {
      engine.stopFlight();
      return;
    }
    engine.startFlight({
      ...flight,
      duration: flight.mode === 'open' ? FLIGHT_OPEN_MS : FLIGHT_CLOSE_MS
    });
  }, [flight?.id]);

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
