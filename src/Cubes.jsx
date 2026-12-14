'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cubeCamera, cubePan, filterWeight, updateFilter } from './lib/galleryMotion';
import { TYPE_COLORS } from './SearchHighlightBar';
import './Cubes.css';

const CELL_PX = 76;
const MIN_ZOOM = 1.0;
const MAX_ZOOM = 3.6;
const DWELL_MS = 1100;
const INTRO_SECONDS = 0.32;

const STYLES = { solid: 0, dashed: 1, dotted: 2, none: 3 };

const FACES = [
  [0, 0, 1, 1, 0, 0, 0, 1, 0],
  [0, 0, -1, -1, 0, 0, 0, 1, 0],
  [1, 0, 0, 0, 0, -1, 0, 1, 0],
  [-1, 0, 0, 0, 0, 1, 0, 1, 0],
  [0, 1, 0, 1, 0, 0, 0, 0, -1],
  [0, -1, 0, 1, 0, 0, 0, 0, 1]
];

const VERTEX = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUv;
in vec2 aCenter;
in vec4 aRotation;
in vec2 aState;
in vec4 aMeta;

uniform mat4 uProjection;
uniform float uSize;

out vec3 vNormal;
out vec2 vUv;
out float vFlash;
out float vIsFront;
out vec2 vAtlasCell;
out float vReveal;
out float vFilter;

vec3 turn(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

void main() {
  vec3 local = turn(aRotation, aPosition * uSize * aState.y);
  vNormal = turn(aRotation, aNormal);
  vUv = aUv;
  vFlash = aState.x;
  vIsFront = step(0.5, aNormal.z);
  vAtlasCell = aMeta.xy;
  vReveal = aMeta.z;
  vFilter = aMeta.w;
  gl_Position = uProjection * vec4(vec3(aCenter, 0.0) + local, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;

in vec3 vNormal;
in vec2 vUv;
in float vFlash;
in float vIsFront;
in vec2 vAtlasCell;
in float vReveal;
in float vFilter;

uniform sampler2D uAtlas;
uniform vec2 uAtlasSize;
uniform float uHasAtlas;
uniform vec3 uFace;
uniform vec3 uEdge;
uniform vec3 uRipple;
uniform vec3 uLight;
uniform float uShading;
uniform float uEdgeWidth;
uniform float uStyle;
uniform float uMarks;
uniform float uOpacity;
uniform float uClock;
uniform float uLightMode;

out vec4 outColor;

void main() {
  vec2 span = max(fwidth(vUv), vec2(0.00001));
  vec2 border = min(vUv, 1.0 - vUv) / span;
  bool vertical = border.x < border.y;
  float distance = min(border.x, border.y);
  float halfWidth = uEdgeWidth * 0.5;
  float cover = 1.0 - smoothstep(halfWidth - 0.5, halfWidth + 0.5, distance);
  float along = vertical ? vUv.y : vUv.x;
  float phase = along * uMarks;
  float stepVal = max(vertical ? span.y : span.x, 0.00001) * uMarks;
  float offset = abs(fract(phase + 0.5) - 0.5);
  if (uStyle > 0.5 && uStyle < 1.5) {
    cover *= 1.0 - smoothstep(0.25 - stepVal, 0.25 + stepVal, offset);
  } else if (uStyle > 1.5 && uStyle < 2.5) {
    float radius = max(uEdgeWidth * 0.9, 1.0);
    float dotDist = length(vec2(offset / stepVal, distance));
    cover = 1.0 - smoothstep(radius - 0.75, radius + 0.75, dotDist);
  } else if (uStyle > 2.5) {
    cover = 0.0;
  }

  vec3 normal = normalize(vNormal);
  cover *= smoothstep(0.06, 0.28, abs(normal.z));
  float side = clamp(1.0 - normal.z, 0.0, 1.0);
  float toward = clamp(0.6 + 0.6 * dot(normalize(normal.xy + vec2(0.00001)), normalize(uLight.xy)), 0.0, 1.0);

  vec3 face = mix(uFace, uEdge, side * mix(0.12, 0.42, toward) * uShading);

  if (vIsFront > 0.5 && uHasAtlas > 0.5 && vReveal > 0.001) {
    vec2 padUv = (vec2(vUv.x, 1.0 - vUv.y) - 0.055) / 0.89;
    float inArt = step(0.0, padUv.x) * step(padUv.x, 1.0) * step(0.0, padUv.y) * step(padUv.y, 1.0);
    vec2 atlasUv = (vAtlasCell + clamp(padUv, 0.002, 0.998)) / uAtlasSize;
    vec4 art = texture(uAtlas, atlasUv);

    float artMask = art.a * inArt * vReveal;
    float dimFactor = mix(0.22, 1.0, min(vFilter, 1.0));
    vec3 artRgb = art.rgb;
    if (uLightMode > 0.5) {
      // Fade into the white face instead of multiplying the artwork toward black.
      artMask *= mix(0.2, 1.0, min(vFilter, 1.0));
      dimFactor = 1.0;
    } else if (vFilter < 1.0) {
      float lum = dot(artRgb, vec3(0.299, 0.587, 0.114));
      artRgb = mix(vec3(lum), artRgb, mix(0.28, 1.0, vFilter));
    }

    // Subtle directional lighting on cube face so 3D tilt catches light cleanly
    float nDotL = clamp(dot(normal, normalize(uLight)), 0.0, 1.0);
    float sheen = uLightMode > 0.5 ? (0.94 + 0.08 * nDotL) : (0.88 + 0.22 * nDotL);
    vec3 litArt = artRgb * sheen * dimFactor;
    vec3 backing = uLightMode > 0.5
      ? mix(uFace * 0.96, uFace, nDotL)
      : uFace + vec3(0.025, 0.022, 0.036) * (0.5 + 0.5 * nDotL) * dimFactor;
    face = mix(backing, litArt, artMask);

    if (vFilter > 1.5) {
      float pulse = 0.55 + 0.45 * sin(uClock * 4.0);
      float rim = smoothstep(0.32, 0.5, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)));
      face += vec3(0.38, 0.86, 1.0) * rim * (0.35 + 0.35 * pulse);
    }
  }

  float flashBoost = vFilter > 1.5 ? max(vFlash, 0.45 + 0.35 * sin(uClock * 4.0)) : vFlash;
  face = mix(face, uRipple, vFlash * 0.22);
  vec3 edgeColor = vFilter > 1.5 ? mix(uEdge, vec3(0.45, 0.9, 1.0), flashBoost) : mix(uEdge, uRipple, vFlash);
  if (vFilter < 1.0 && vIsFront > 0.5) {
    edgeColor = uLightMode > 0.5
      ? mix(uFace, edgeColor, mix(0.2, 1.0, vFilter))
      : edgeColor * mix(0.38, 1.0, vFilter);
  }

  vec3 color = mix(face, edgeColor, cover);
  float alpha = mix(uOpacity, 1.0, cover);
  outColor = vec4(color * alpha, alpha);
}`;

const buildCube = () => {
  const vertices = [];
  const indices = [];
  FACES.forEach(([nx, ny, nz, ux, uy, uz, vx, vy, vz], face) => {
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1]
    ].forEach(([u, v]) => {
      vertices.push(
        nx * 0.5 + (u - 0.5) * ux + (v - 0.5) * vx,
        ny * 0.5 + (u - 0.5) * uy + (v - 0.5) * vy,
        nz * 0.5 + (u - 0.5) * uz + (v - 0.5) * vz,
        nx,
        ny,
        nz,
        u,
        v
      );
    });
    const base = face * 4;
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const num = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const posMod = (n, m) => ((n % m) + m) % m;

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  console.error(gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);
  return null;
};

const link = gl => {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  ['aPosition', 'aNormal', 'aUv', 'aCenter', 'aRotation', 'aState', 'aMeta'].forEach((name, index) =>
    gl.bindAttribLocation(program, index, name)
  );
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i += 1) {
    const info = gl.getActiveUniform(program, i);
    if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
  }
  return { program, uniforms };
};

const toRotation = (rx, ry, out, offset) => {
  const angle = Math.hypot(rx, ry);
  if (angle < 0.000001) {
    out[offset] = 0;
    out[offset + 1] = 0;
    out[offset + 2] = 0;
    out[offset + 3] = 1;
    return;
  }
  const s = Math.sin(angle / 2) / angle;
  out[offset] = rx * s;
  out[offset + 1] = ry * s;
  out[offset + 2] = 0;
  out[offset + 3] = Math.cos(angle / 2);
};

const multiply = (a, b, out, offset) => {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  out[offset] = aw * bx + ax * bw + ay * bz - az * by;
  out[offset + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out[offset + 2] = aw * bz + ax * by - ay * bx + az * bw;
  out[offset + 3] = aw * bw - ax * bx - ay * by - az * bz;
};

const projection = (width, height, scale, perspective) => {
  const halfWidth = width / 2 / scale;
  const halfHeight = height / 2 / scale;
  const depth = Math.max(halfWidth, halfHeight) * 4 + 4;
  if (perspective <= 0.001) {
    return new Float32Array([1 / halfWidth, 0, 0, 0, 0, 1 / halfHeight, 0, 0, 0, 0, -1 / depth, 0, 0, 0, 0, 1]);
  }
  const fov = ((8 + perspective * 52) * Math.PI) / 180;
  const distance = halfHeight / Math.tan(fov / 2);
  const near = Math.max(0.1, distance - depth);
  const far = distance + depth;
  const f = 1 / Math.tan(fov / 2);
  const aspect = halfWidth / halfHeight;
  return new Float32Array([
    f / aspect,
    0,
    0,
    0,
    0,
    f,
    0,
    0,
    0,
    0,
    (far + near) / (near - far),
    -1,
    0,
    0,
    (2 * far * near) / (near - far) - ((far + near) / (near - far)) * distance,
    distance
  ]);
};

export const Cubes = ({
  gap = 0.16,
  faceColor = '#120F17',
  edgeColor = 'rgba(232, 235, 241, 0.34)',
  edgeWidth = 1.15,
  edgeStyle = 'solid',
  faceOpacity = 1,
  shading = 0.72,
  maxAngle = 42,
  radius = 3.2,
  speed = 1,
  bounce = 0.42,
  brush = 1,
  perspective = 0.32,
  autoAnimate = true,
  rippleOnClick = true,
  rippleColor = '#ffffff',
  rippleSpeed = 1,
  intro = true,
  paused = false,
  dpr,
  atlasCanvas = null,
  atlasCols = 0,
  atlasRows = 0,
  atlasReady = false,
  atlasVersion = 0,
  revealActive = false,
  cameraRef,
  onUnsupported,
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
}) => {
  const initialZoom = useRef(zoom);
  const lastFocus = useRef(focusNonce);
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const labelRef = useRef(null);
  const wakeRef = useRef(null);
  const renderNowRef = useRef(null);
  const uploadAtlasRef = useRef(null);
  const startRevealRef = useRef(null);
  const focusPokemonRef = useRef(null);
  const setZoomRef = useRef(null);
  const filterMapRef = useRef({ active: false, matchSet: null, highlightIdx: -1 });
  const [hoveredTile, setHoveredTile] = useState(null);

  const settings = {
    gap: clamp(gap, 0, 0.9),
    faceColor: String(faceColor),
    edgeColor: String(edgeColor),
    edgeWidth: Math.max(0, edgeWidth),
    edgeStyle,
    faceOpacity: clamp(faceOpacity, 0, 1),
    shading: Math.max(0, shading),
    maxAngle,
    radius: Math.max(0.5, radius),
    speed: Math.max(0.05, speed),
    bounce: clamp(bounce, 0, 1),
    brush: Math.max(0, brush),
    perspective: clamp(perspective, 0, 1),
    autoAnimate,
    rippleOnClick,
    rippleColor: String(rippleColor),
    rippleSpeed: Math.max(0.05, rippleSpeed),
    intro,
    onUnsupported,
    paused,
    dpr,
    atlasCanvas,
    atlasCols: num(atlasCols, 0),
    atlasRows: num(atlasRows, 0),
    atlasReady,
    revealActive,
    pointerOutRef,
    pokemonItems,
    onTileClick,
    onTilePrefetch,
    activeType,
    highlightedId,
    focusNonce,
    lightMode,
    modalOpen,
    blurActive
  };
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    if (!atlasReady || !atlasCanvas) return;
    uploadAtlasRef.current?.(atlasCanvas, atlasCols, atlasRows);
  }, [atlasReady, atlasVersion, atlasCanvas, atlasCols, atlasRows]);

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

  useEffect(() => {
    wakeRef.current?.();
  }, [autoAnimate]);

  useLayoutEffect(() => {
    renderNowRef.current?.();
  }, [lightMode, faceColor, edgeColor, rippleColor, activeType, highlightedId]);

  useEffect(() => {
    wakeRef.current?.();
  });

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const gl = canvas?.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      depth: true,
      stencil: false
    });
    const shader = gl && link(gl);
    if (!shader) {
      settingsRef.current.onUnsupported?.();
      return;
    }

    const cube = buildCube();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, cube.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);

    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cube.indices, gl.STATIC_DRAW);

    const instanceBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
    const STRIDE = 48; // 12 floats: center(2) + rot(4) + state(2) + meta(4)
    [
      [3, 2, 0],
      [4, 4, 8],
      [5, 2, 24],
      [6, 4, 32]
    ].forEach(([location, size, offset]) => {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, STRIDE, offset);
      gl.vertexAttribDivisor(location, 1);
    });
    gl.bindVertexArray(null);

    const atlasTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlasTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));

    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const colorCache = new Map();
    const toRgb = value => {
      if (colorCache.has(value)) return colorCache.get(value);
      let rgb = [1, 1, 1];
      if (probe) {
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = '#ffffff';
        probe.fillStyle = value;
        probe.fillRect(0, 0, 1, 1);
        const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
        rgb = [r / 255, g / 255, b / 255];
      }
      colorCache.set(value, rgb);
      return rgb;
    };

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const view = { width: 1, height: 1, ratio: 1, scale: CELL_PX, rectLeft: 0, rectTop: 0 };
    const pointer = { x: 0, y: 0, inside: false, moved: 0 };
    const cursor = { x: 0, y: 0, vx: 0, vy: 0, weight: 0, primed: false };
    const pan = { x: 0, y: 0, targetX: 0, targetY: 0, vx: 0, vy: 0 };
    const drag = { active: false, startX: 0, startY: 0, lastX: 0, lastY: 0, lastTime: 0, moved: false };
    const atlasState = { hasAtlas: false, cols: 0, rows: 0 };

    // Sparse map of active cube spring states keyed by `${idX},${idY}`
    const springs = new Map();
    const rings = [];
    let instances = new Float32Array(0);
    let instanceCount = 0;

    let clock = 0;
    let introClock = settingsRef.current.intro && !reduce ? 0 : 99;
    let revealReady = Boolean(settingsRef.current.revealActive);
    let revealProgress = reduce && revealReady ? 1 : 0;
    let revealFinished = revealProgress >= 1;
    let zoomCurrent = clamp(num(initialZoom.current, 1), MIN_ZOOM, MAX_ZOOM);
    let zoomTarget = zoomCurrent;
    if (cameraRef.current) {
      const { x, y } = cubePan(cameraRef.current, CELL_PX * zoomCurrent);
      Object.assign(pan, { x, y, targetX: x, targetY: y });
    }
    let raf = 0;
    let last = 0;
    let visible = true;
    let alive = true;
    let dwellTimer = 0;
    let prefetchTimer = 0;
    let dwellAnchor = { x: 0, y: 0 };

    const wake = () => {
      if (!raf && alive && visible && !document.hidden) raf = requestAnimationFrame(frame);
    };
    wakeRef.current = wake;

    const uploadAtlas = (src, cols, rows) => {
      if (!src || !cols || !rows) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      atlasState.hasAtlas = true;
      atlasState.cols = cols;
      atlasState.rows = rows;
      wake();
    };
    uploadAtlasRef.current = uploadAtlas;

    startRevealRef.current = () => {
      revealReady = true;
      wake();
    };

    setZoomRef.current = nextZoom => {
      const clamped = clamp(num(nextZoom, 1), MIN_ZOOM, MAX_ZOOM);
      if (Math.abs(clamped - zoomTarget) < 0.0005) return;
      zoomTarget = clamped;
      wake();
    };

    const toWorld = (x, y) => [(x - view.width / 2) / view.scale, (view.height / 2 - y) / view.scale];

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
      const cols = atlasState.cols;
      const rows = atlasState.rows;
      const items = s.pokemonItems;
      if (!cols || !rows || !items?.length) return null;
      const cellPx = CELL_PX * zoomCurrent;
      const wx = (px - 0.5 * view.width) / cellPx;
      const wy = (0.5 * view.height - py) / cellPx;
      const idX = Math.floor(wx - pan.x / cellPx);
      const idY = Math.floor(wy + pan.y / cellPx);
      const gx = posMod(idX - (idY + 1) * 11, cols);
      const gy = posMod(-idY - 1, rows);
      const idx = gy * cols + gx;
      const item = items[idx];
      if (!item) return null;
      const halfGap = s.gap * 0.5 * cellPx;
      return {
        item,
        tileCanvas: includeTileCanvas ? extractTileCanvas(gx, gy, cols) : null,
        rect: {
          left: 0.5 * view.width + (idX + pan.x / cellPx) * cellPx + halfGap,
          top: 0.5 * view.height - (idY + 1 - pan.y / cellPx) * cellPx + halfGap,
          size: cellPx * (1 - s.gap)
        }
      };
    };

    focusPokemonRef.current = targetId => {
      const s = settingsRef.current;
      const cols = atlasState.cols || s.atlasCols;
      const rows = atlasState.rows || s.atlasRows;
      const items = s.pokemonItems;
      if (!cols || !rows || !items?.length) return;
      const index = items.findIndex(item => item && String(item.id) === String(targetId));
      if (index < 0) return;
      const gx = index % cols;
      const gy = -Math.floor(index / cols) - 1;
      zoomCurrent = zoomTarget;
      const cellPx = CELL_PX * zoomTarget;
      const curIdX = -pan.x / cellPx;
      const curIdY = pan.y / cellPx;
      const kY = Math.round((curIdY - gy) / rows);
      const idY = gy + kY * rows;
      const xBase = posMod(gx + (idY + 1) * 11, cols);
      const kX = Math.round((curIdX - xBase) / cols);
      const idX = xBase + kX * cols;
      pan.targetX = -(idX + 0.5) * cellPx;
      pan.targetY = (idY + 0.5) * cellPx;
      pan.vx = 0;
      pan.vy = 0;
      if (!reduce) rings.push({ x: 0, y: 0, born: clock });
      if (rings.length > 6) rings.shift();
      wake();
    };

    const ripple = (x, y) => {
      const s = settingsRef.current;
      if (!s.rippleOnClick || reduce) return;
      const [ox, oy] = toWorld(x, y);
      rings.push({ x: ox, y: oy, born: clock });
      if (rings.length > 6) rings.shift();
      wake();
    };

    const render = () => {
      const s = settingsRef.current;
      const width = canvas.width;
      const height = canvas.height;
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!instanceCount) return;

      gl.useProgram(shader.program);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);

      gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, instances.subarray(0, instanceCount * 12), gl.DYNAMIC_DRAW);

      const u = shader.uniforms;
      gl.uniformMatrix4fv(u.uProjection, false, projection(view.width, view.height, view.scale, s.perspective));
      gl.uniform1f(u.uSize, 1 - s.gap);
      gl.uniform1i(u.uAtlas, 0);
      gl.uniform2f(u.uAtlasSize, Math.max(1, atlasState.cols), Math.max(1, atlasState.rows));
      gl.uniform1f(u.uHasAtlas, atlasState.hasAtlas ? 1 : 0);
      gl.uniform3fv(u.uFace, toRgb(s.faceColor));
      gl.uniform3fv(u.uEdge, toRgb(s.edgeColor));
      gl.uniform3fv(u.uRipple, toRgb(s.rippleColor));
      const light = [-0.42, 0.55, 0.72];
      const length = Math.hypot(...light);
      gl.uniform3f(u.uLight, light[0] / length, light[1] / length, light[2] / length);
      gl.uniform1f(u.uShading, s.shading);
      gl.uniform1f(u.uEdgeWidth, s.edgeWidth * view.ratio);
      gl.uniform1f(u.uStyle, STYLES[s.edgeStyle] ?? 0);
      const cubePixels = (1 - s.gap) * view.scale;
      const spacing = s.edgeStyle === 'dotted' ? Math.max(4, s.edgeWidth * 4) : Math.max(6, s.edgeWidth * 6);
      gl.uniform1f(u.uMarks, Math.max(1, Math.round(cubePixels / spacing)));
      gl.uniform1f(u.uOpacity, s.faceOpacity);
      gl.uniform1f(u.uClock, clock);
      gl.uniform1f(u.uLightMode, s.lightMode ? 1 : 0);

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (s.faceOpacity >= 0.999) {
        gl.depthMask(true);
        gl.cullFace(gl.BACK);
        gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, instanceCount);
      } else {
        gl.depthMask(false);
        gl.cullFace(gl.FRONT);
        gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, instanceCount);
        gl.cullFace(gl.BACK);
        gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, instanceCount);
        gl.depthMask(true);
      }
      gl.bindVertexArray(null);
    };

    const step = dt => {
      const s = settingsRef.current;
      clock += dt;
      if (introClock < 99) introClock += dt;

      if (revealReady && !revealFinished) {
        revealProgress = Math.min(1, revealProgress + dt / 0.65);
        if (revealProgress >= 0.996) {
          revealProgress = 1;
          revealFinished = true;
          if (s.rippleOnClick && !reduce) {
            rings.push({ x: 0, y: 0, born: clock });
            if (rings.length > 6) rings.shift();
          }
        }
      }

      if (!drag.active && dt > 0) {
        if (Math.abs(zoomTarget - zoomCurrent) > 0.001) {
          const prevZoom = zoomCurrent;
          const zGlide = reduce ? 1 : 1 - Math.exp(-dt * 14);
          const nextZoom = prevZoom + (zoomTarget - prevZoom) * zGlide;
          const settled = Math.abs(zoomTarget - nextZoom) < 0.001 ? zoomTarget : nextZoom;
          const ratio = settled / Math.max(prevZoom, 0.001);
          zoomCurrent = settled;
          pan.x *= ratio;
          pan.y *= ratio;
          pan.targetX = pan.x;
          pan.targetY = pan.y;
        }
        if (Math.hypot(pan.vx, pan.vy) > 4) {
          pan.targetX += pan.vx * dt;
          pan.targetY += pan.vy * dt;
          const decay = Math.exp(-dt * 6.5);
          pan.vx *= decay;
          pan.vy *= decay;
        } else {
          pan.vx = 0;
          pan.vy = 0;
        }
        const panDx = pan.targetX - pan.x;
        const panDy = pan.targetY - pan.y;
        if (Math.hypot(panDx, panDy) > 0.1) {
          const glide = reduce ? 1 : 1 - Math.exp(-dt * 14);
          pan.x += panDx * glide;
          pan.y += panDy * glide;
        } else {
          pan.x = pan.targetX;
          pan.y = pan.targetY;
        }
      }

      view.scale = CELL_PX * zoomCurrent;
      cameraRef.current = cubeCamera(pan.x, pan.y, view.scale);
      const panCellX = pan.x / view.scale;
      const panCellY = pan.y / view.scale;
      const halfCols = view.width / (2 * view.scale);
      const halfRows = view.height / (2 * view.scale);
      const minCol = Math.floor(-halfCols - panCellX) - 1;
      const maxCol = Math.ceil(halfCols - panCellX) + 1;
      const minRow = Math.floor(-halfRows + panCellY) - 1;
      const maxRow = Math.ceil(halfRows + panCellY) + 1;

      const colsCount = Math.max(1, maxCol - minCol + 1);
      const rowsCount = Math.max(1, maxRow - minRow + 1);
      const needed = colsCount * rowsCount;
      if (instances.length < needed * 12) {
        instances = new Float32Array(needed * 12);
      }

      const activeHover = !reduce && !s.modalOpen && (pointer.inside || s.autoAnimate);
      const live = s.autoAnimate && !reduce && !s.modalOpen && (!pointer.inside || clock - pointer.moved > 3);
      let goalX = cursor.x;
      let goalY = cursor.y;
      let engaged = false;
      if (!s.modalOpen && pointer.inside && clock - pointer.moved <= 3) {
        [goalX, goalY] = toWorld(pointer.x, pointer.y);
        engaged = true;
      } else if (live) {
        const reachX = halfCols * 0.58;
        const reachY = halfRows * 0.58;
        goalX = Math.sin(clock * 0.37) * reachX * Math.cos(clock * 0.11);
        goalY = Math.sin(clock * 0.53 + 1.2) * reachY;
        engaged = true;
      }
      if (!cursor.primed && engaged) {
        cursor.x = goalX;
        cursor.y = goalY;
        cursor.primed = true;
      }
      const follow = 1 - Math.exp(-dt * 18);
      const prevX = cursor.x;
      const prevY = cursor.y;
      cursor.x += (goalX - cursor.x) * follow;
      cursor.y += (goalY - cursor.y) * follow;
      const blend = 1 - Math.exp(-dt * 10);
      cursor.vx += ((cursor.x - prevX) / Math.max(dt, 0.001) - cursor.vx) * blend;
      cursor.vy += ((cursor.y - prevY) / Math.max(dt, 0.001) - cursor.vy) * blend;
      cursor.weight += ((engaged ? 1 : 0) - cursor.weight) * (1 - Math.exp(-dt * (engaged ? 6 : 2.5)));

      const stiffness = 160 * s.speed * s.speed;
      const damping = 2 * (1 - 0.82 * s.bounce) * Math.sqrt(stiffness);
      const maxRad = (s.maxAngle * Math.PI) / 180;
      const lift = 0.8;
      const travel = 8 * s.rippleSpeed;
      const fade = Math.exp(-dt * 3.2);
      const reachLimit = Math.hypot(halfCols, halfRows) * 2 + 4;
      for (let k = rings.length - 1; k >= 0; k -= 1) {
        if ((clock - rings[k].born) * travel > reachLimit) rings.splice(k, 1);
      }

      const speedNow = Math.hypot(cursor.vx, cursor.vy);
      const sweepX = speedNow > 0.0001 ? -cursor.vy / speedNow : 0;
      const sweepY = speedNow > 0.0001 ? cursor.vx / speedNow : 0;
      const sweep = reduce || s.modalOpen ? 0 : Math.min(speedNow, 40) * s.brush * 1.6;
      let moving = false;

      const atlasColsNum = atlasState.cols || 1;
      const atlasRowsNum = atlasState.rows || 1;
      const filterState = filterMapRef.current;
      const now = performance.now();
      const tiltBuf = [0, 0, 0, 1];
      const turnBuf = [0, 0, 0, 1];
      let outIdx = 0;

      for (let idY = minRow; idY <= maxRow; idY += 1) {
        const cy = idY + 0.5 - panCellY;
        const rowNorm = clamp(1 - (cy + halfRows) / Math.max(1, halfRows * 2), 0, 1);

        for (let idX = minCol; idX <= maxCol; idX += 1) {
          const cx = idX + 0.5 + panCellX;
          const dx = cx - cursor.x;
          const dy = cy - cursor.y;
          const distance = Math.hypot(dx, dy);
          const t = distance / s.radius;
          const falloff = activeHover && t < 1 ? (1 - t * t) * (1 - t * t) * cursor.weight : 0;

          let targetX = 0;
          let targetY = 0;
          if (falloff > 0 && distance > 0.0001) {
            const tilt = maxRad * falloff * (distance / Math.hypot(distance, lift));
            targetX = (dy / distance) * tilt;
            targetY = (-dx / distance) * tilt;
          }

          const key = (idX + 32768) * 65536 + (idY + 32768);
          let sp = springs.get(key);
          const needsSpring = falloff > 0 || rings.length > 0 || sp !== undefined;
          let crx = 0;
          let cry = 0;
          let cglow = 0;

          if (needsSpring) {
            if (!sp) {
              sp = { rx: 0, ry: 0, wx: 0, wy: 0, glow: 0 };
              springs.set(key, sp);
            }
            if (falloff > 0 && sweep > 0) {
              sp.wx += sweepX * sweep * falloff * dt * 4;
              sp.wy += sweepY * sweep * falloff * dt * 4;
            }
            sp.glow *= fade;
            for (let k = 0; k < rings.length; k += 1) {
              const ring = rings[k];
              const ox = cx - ring.x;
              const oy = cy - ring.y;
              const reach = Math.hypot(ox, oy);
              const nowDist = (clock - ring.born) * travel;
              if (reach > nowDist || reach <= nowDist - travel * dt || reach < 0.0001) continue;
              const strength = Math.exp(-reach / Math.max(4, Math.min(halfCols, halfRows) * 0.9));
              sp.wx -= (oy / reach) * 13 * strength;
              sp.wy += (ox / reach) * 13 * strength;
              sp.glow = Math.max(sp.glow, strength);
            }
            if (sp.glow > 0.01) moving = true;

            if (reduce) {
              sp.rx = targetX;
              sp.ry = targetY;
              sp.wx = 0;
              sp.wy = 0;
            } else {
              sp.wx += (stiffness * (targetX - sp.rx) - damping * sp.wx) * dt;
              sp.wy += (stiffness * (targetY - sp.ry) - damping * sp.wy) * dt;
              sp.rx += sp.wx * dt;
              sp.ry += sp.wy * dt;
            }

            const deltaSum = Math.abs(targetX - sp.rx) + Math.abs(targetY - sp.ry) + Math.abs(sp.wx) + Math.abs(sp.wy);
            if (deltaSum > 0.0005) {
              moving = true;
            } else if (targetX === 0 && targetY === 0 && sp.glow <= 0.005) {
              springs.delete(key);
            }
            crx = sp.rx;
            cry = sp.ry;
            cglow = sp.glow;
          }

          let grow = 1;
          let tumble = 0;
          if (introClock < 99) {
            const delay = 0.65 * rowNorm + 0.35 * clamp((cx + halfCols) / (2 * halfCols), 0, 1);
            const local = clamp((introClock - delay * 0.33) / INTRO_SECONDS, 0, 1);
            const eased = 1 - Math.pow(1 - local, 3);
            grow = eased;
            tumble = (1 - eased) * (Math.PI / 2);
            if (local < 1) moving = true;
          }

          let revealAlpha = 0;
          if (revealFinished) {
            revealAlpha = 1;
          } else if (revealReady) {
            const colNorm = clamp((cx + halfCols) / Math.max(1, halfCols * 2), 0, 1);
            const order = rowNorm * 0.72 + colNorm * 0.28;
            revealAlpha = clamp((revealProgress * 1.32 - order * 0.92) / 0.36, 0, 1);
            revealAlpha = revealAlpha * revealAlpha * (3 - 2 * revealAlpha);
          }

          const gx = posMod(idX - (idY + 1) * 11, atlasColsNum);
          const gy = posMod(-idY - 1, atlasRowsNum);
          const idx = gy * atlasColsNum + gx;

          let filterMode = 1;
          if (filterState.highlightIdx >= 0 && idx === filterState.highlightIdx) {
            filterMode = 2;
          } else if (filterState.active || now - filterState.start < 240) {
            filterMode = filterWeight(filterState, idx, now);
          }

          toRotation(crx, cry, tiltBuf, 0);
          turnBuf[0] = Math.sin(tumble * 0.5);
          turnBuf[3] = Math.cos(tumble * 0.5);
          const base = outIdx * 12;
          instances[base] = cx;
          instances[base + 1] = cy;
          multiply(tiltBuf, turnBuf, instances, base + 2);
          instances[base + 6] = cglow;
          instances[base + 7] = grow;
          instances[base + 8] = gx;
          instances[base + 9] = gy;
          instances[base + 10] = revealAlpha;
          instances[base + 11] = filterMode;
          outIdx += 1;
        }
      }

      instanceCount = outIdx;
      if (introClock >= INTRO_SECONDS + 0.6 && introClock < 99) introClock = 99;

      const coasting =
        !drag.active &&
        (Math.hypot(pan.vx, pan.vy) > 4 ||
          Math.hypot(pan.targetX - pan.x, pan.targetY - pan.y) > 0.1 ||
          Math.abs(zoomTarget - zoomCurrent) > 0.001);

      return (
        now - filterState.start < 240 ||
        moving ||
        coasting ||
        (revealReady && !revealFinished) ||
        live ||
        rings.length > 0 ||
        (!reduce && filterState.highlightIdx >= 0 && !s.modalOpen) ||
        (engaged && speedNow > 0.01) ||
        Math.abs((engaged ? 1 : 0) - cursor.weight) > 0.002
      );
    };

    const frame = now => {
      raf = 0;
      if (!alive || !visible || document.hidden) return;
      const s = settingsRef.current;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const active = s.paused ? false : step(dt);
      render();
      if (active) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const resize = () => {
      const s = settingsRef.current;
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      const rect = container.getBoundingClientRect();
      view.rectLeft = rect.left;
      view.rectTop = rect.top;
      view.ratio = Math.min(s.dpr || window.devicePixelRatio || 1, 2);
      view.width = width;
      view.height = height;
      view.scale = CELL_PX * zoomCurrent;
      canvas.width = Math.max(1, Math.round(width * view.ratio));
      canvas.height = Math.max(1, Math.round(height * view.ratio));
      step(0);
      render();
      wake();
    };

    const locate = event => {
      const x = event.clientX - view.rectLeft;
      const y = event.clientY - view.rectTop;
      return { x, y, inside: x >= 0 && y >= 0 && x <= view.width && y <= view.height };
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
      const flipLeft = x > view.width - 175;
      labelEl.style.transform = flipLeft
        ? `translate3d(${x - 24}px, ${y}px, 0) translate(-100%, -50%)`
        : `translate3d(${x + 24}px, ${y}px, 0) translate(0, -50%)`;
    };

    const scheduleDwell = (x, y) => {
      hideLabel();
      if (settingsRef.current.modalOpen || !revealFinished) return;
      dwellAnchor = { x, y };
      prefetchTimer = setTimeout(() => {
        if (!alive || !pointer.inside || drag.active || settingsRef.current.modalOpen) return;
        const tile = getTileAtPoint(x, y);
        if (tile) settingsRef.current.onTilePrefetch?.(tile.item);
      }, 80);
      dwellTimer = setTimeout(() => {
        if (!alive || !pointer.inside || drag.active || settingsRef.current.modalOpen) return;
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

    const onPointerMove = event => {
      const s = settingsRef.current;
      const spot = locate(event);
      pointer.x = spot.x;
      pointer.y = spot.y;
      pointer.inside = spot.inside || drag.active;
      if (pointer.inside) pointer.moved = clock;
      if (s.pointerOutRef) {
        s.pointerOutRef.current = { x: spot.x, y: spot.y, inside: spot.inside };
      }
      if (s.modalOpen || !s.revealActive) {
        hideLabel();
        wake();
        return;
      }
      if (drag.active) {
        if (drag.pointerId != null && event.pointerId !== drag.pointerId) return;
        hideLabel();
        const nowMove = performance.now();
        const dtMove = Math.max(4, nowMove - (drag.lastTime || nowMove - 16)) / 1000;
        const dx = spot.x - drag.lastX;
        const dy = spot.y - drag.lastY;
        const moveThreshold = event.pointerType === 'touch' ? 9 : 5;
        if (!drag.moved && Math.hypot(spot.x - drag.startX, spot.y - drag.startY) > moveThreshold) {
          drag.moved = true;
        }
        if (drag.moved) {
          pan.x += dx;
          pan.y += dy;
          pan.targetX = pan.x;
          pan.targetY = pan.y;
          const instVx = clamp(dx / dtMove, -2600, 2600);
          const instVy = clamp(dy / dtMove, -2600, 2600);
          pan.vx = pan.vx * 0.55 + instVx * 0.45;
          pan.vy = pan.vy * 0.55 + instVy * 0.45;
        }
        drag.lastX = spot.x;
        drag.lastY = spot.y;
        drag.lastTime = nowMove;
      } else if (!spot.inside) {
        hideLabel();
      } else if (Math.hypot(spot.x - dwellAnchor.x, spot.y - dwellAnchor.y) > 8 || !dwellTimer) {
        scheduleDwell(spot.x, spot.y);
      }
      wake();
    };

    const onPointerDown = event => {
      const s = settingsRef.current;
      if (s.modalOpen || !revealFinished) return;
      if (!event.isPrimary) return;
      if (event.pointerType !== 'touch' && event.button !== 0) return;
      if (drag.active) return;
      if (
        event.target instanceof Element &&
        event.target.closest('a, button, input, textarea, select, label, [role="button"], [role="dialog"]')
      ) {
        return;
      }
      const rect = container.getBoundingClientRect();
      view.rectLeft = rect.left;
      view.rectTop = rect.top;
      const spotX = event.clientX - rect.left;
      const spotY = event.clientY - rect.top;
      if (spotX < 0 || spotY < 0 || spotX > view.width || spotY > view.height) return;
      drag.active = true;
      drag.pointerId = event.pointerId;
      zoomTarget = zoomCurrent;
      drag.startX = spotX;
      drag.startY = spotY;
      drag.lastX = spotX;
      drag.lastY = spotY;
      drag.lastTime = performance.now();
      drag.moved = false;
      pan.vx = 0;
      pan.vy = 0;
      pan.targetX = pan.x;
      pan.targetY = pan.y;
      wake();
    };

    const onPointerUp = event => {
      if (!drag.active) return;
      if (drag.pointerId != null && event.pointerId !== drag.pointerId) return;
      const wasDrag = drag.moved;
      const staleDrag = performance.now() - drag.lastTime > 90;
      drag.active = false;
      drag.pointerId = null;
      if (staleDrag || reduce) {
        pan.vx = 0;
        pan.vy = 0;
      }
      const spot = locate(event);
      const s = settingsRef.current;
      if (!wasDrag && !s.paused && spot.inside && !s.modalOpen) {
        ripple(spot.x, spot.y);
        hideLabel();
        const tile = getTileAtPoint(spot.x, spot.y, true);
        if (tile) s.onTileClick?.(tile);
      }
      wake();
    };

    const onPointerCancel = event => {
      if (!drag.active) return;
      if (drag.pointerId != null && event.pointerId !== drag.pointerId) return;
      drag.active = false;
      drag.pointerId = null;
      pan.vx = 0;
      pan.vy = 0;
      wake();
    };

    const onWheel = event => {
      if (settingsRef.current.modalOpen || !revealFinished) return;
      event.preventDefault();
      hideLabel();
      pan.targetX -= event.deltaX;
      pan.targetY -= event.deltaY;
      pan.vx = 0;
      pan.vy = 0;
      if (pointer.inside) scheduleDwell(pointer.x, pointer.y);
      wake();
    };

    const onPointerLeave = () => {
      if (drag.active) return;
      pointer.inside = false;
      if (settingsRef.current.pointerOutRef) {
        settingsRef.current.pointerOutRef.current = { ...pointer, inside: false };
      }
      hideLabel();
      wake();
    };

    const onVisibility = () => {
      last = 0;
      wake();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    const intersection = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) {
        last = 0;
        wake();
      }
    });
    intersection.observe(container);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    container.addEventListener('wheel', onWheel, { passive: false });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibility);
    if (settingsRef.current.atlasReady && settingsRef.current.atlasCanvas) {
      uploadAtlas(settingsRef.current.atlasCanvas, settingsRef.current.atlasCols, settingsRef.current.atlasRows);
    }
    resize();
    renderNowRef.current = () => {
      render();
    };

    return () => {
      alive = false;
      clearTimeout(dwellTimer);
      clearTimeout(prefetchTimer);
      cancelAnimationFrame(raf);
      wakeRef.current = null;
      renderNowRef.current = null;
      uploadAtlasRef.current = null;
      startRevealRef.current = null;
      focusPokemonRef.current = null;
      setZoomRef.current = null;
      resizeObserver.disconnect();
      intersection.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      container.removeEventListener('wheel', onWheel);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      gl.deleteTexture(atlasTex);
      gl.deleteBuffer(vertexBuffer);
      gl.deleteBuffer(indexBuffer);
      gl.deleteBuffer(instanceBuffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(shader.program);
    };
  }, [cameraRef]);

  return (
    <div
      ref={containerRef}
      className={`cubes-container${className ? ` ${className}` : ''}`}
      {...rest}
    >
      <canvas
        ref={canvasRef}
        className={`cubes-canvas${blurActive ? ' cubes-canvas--blurred' : ''}`}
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
};

export default Cubes;
