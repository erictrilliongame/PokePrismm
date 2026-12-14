// Gallery and card adaptation of the supplied HalftoneGlassSquircle shader.
const VERTEX_SHADER = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_light;
uniform float u_dotScale;
uniform float u_dispersion;
uniform float u_bevel;
uniform float u_intensity;

const float TAU = 6.28318530718;
const float INV_SQRT2 = 0.70710678118;

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution.xy;
  vec2 p = (uv - 0.5) * 2.0;

  if (u_resolution.x > u_resolution.y) {
    p.x *= u_resolution.x / u_resolution.y;
  } else {
    p.y *= u_resolution.y / u_resolution.x;
  }

  // Rounded-squircle SDF matching the pillowed CRT tile silhouette
  vec2 boxHalf = u_resolution / min(u_resolution.x, u_resolution.y);
  float cornerRadius = 0.125;
  vec2 q = abs(p) - boxHalf + cornerRadius;
  float d = min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - cornerRadius;

  float px = 2.0 / min(u_resolution.x, u_resolution.y);
  float shapeMask = 1.0 - smoothstep(-px * 1.25, px * 1.25, d);
  // Smooth C-infinity continuous-curvature outward bevel normal
  vec2 gradD = normalize(sign(p) * pow(abs(p / boxHalf) + 0.0001, vec2(3.0)) + 0.00001);

  float edgeDist = max(-d, 0.0);
  float vignette = smoothstep(0.0, 0.095, edgeDist) * shapeMask;
  float bevelZone = 1.0 - smoothstep(0.0, 0.30, edgeDist);
  float bevelPull = pow(bevelZone, 2.1) * 0.42 * u_bevel;

  // Seamless 5.00-second cycle: 3x horizontal sweep + 1x orbital tilt & refraction
  float tau = TAU * fract(u_time / 5.0);
  float orbitAngle = tau + 0.73;

  vec2 pSample = p;
  vec2 pRefract = pSample + gradD * bevelPull;

  float kx = 1.95;
  float ky = 0.42 + 1.62 * cos(orbitAngle);

  vec2 orbitPos = vec2(cos(orbitAngle - 0.35), sin(orbitAngle + 0.45)) * 0.55;
  float distOrbit = length(pRefract - orbitPos);
  float liquidWarp = 0.28 * sin(pRefract.x * 2.1 - pRefract.y * 1.6 + tau)
                   + 0.22 * exp(-distOrbit * distOrbit * 2.2);

  float basePhi = kx * pRefract.x + ky * pRefract.y + liquidWarp - 3.0 * tau + 0.72;

  // Optical prism chromatic dispersion magnified along the curved glass rim
  float disp = (0.055 + 0.46 * pow(bevelZone, 1.5)) * u_dispersion;
  float radialDisp = dot(gradD, vec2(0.35, 0.65)) * 0.16 * bevelZone * u_dispersion;

  float phiR = basePhi + disp + radialDisp;
  float phiG = basePhi;
  float phiB = basePhi - disp - radialDisp;

  vec3 wave = 0.5 + 0.5 * cos(vec3(phiR, phiG, phiB));
  vec3 lum = pow(wave, vec3(2.35));
  vec3 spec = pow(wave, vec3(7.5)) * 0.20;
  vec3 energy = clamp((lum * 0.86 + spec) * u_intensity, 0.0, 1.15);

  // 45-degree rotated RGB phosphor halftone lattice
  vec2 g = vec2(
    (p.x - p.y) * INV_SQRT2,
    (p.x + p.y) * INV_SQRT2
  ) * u_dotScale;

  vec2 cell = fract(g) - 0.5;
  // Evaluate the motif once per lattice cell. Its edge, seam and centre
  // can only change whole dots on the same grid as the moving highlights.
  vec2 grid = floor(g) + 0.5;
  vec2 site = vec2(grid.x + grid.y, grid.y - grid.x) * INV_SQRT2 / u_dotScale;
  vec2 ball = site / 0.335;
  float r = length(ball);
  float equator = dot(ball, vec2(-0.208, 0.978));
  float shell = (1.0 - smoothstep(0.955, 1.03, r))
              * smoothstep(0.064, 0.133, abs(equator))
              * smoothstep(0.301, 0.375, r);
  float button = 1.0 - smoothstep(0.166, 0.236, r);

  // The first passing wave lights the dots in sequence. Subsequent waves
  // modulate their size and colour without erasing the silhouette.
  float scan = dot(ball, vec2(0.86, 0.5));
  float arrival = smoothstep(-0.3, 0.30, 3.45 * u_time - 1.49 - scan);
  float pulse = 0.5 + 0.5 * cos(basePhi + scan * 1.65);
  vec3 tint = mix(vec3(0.78, 0.9, 1.0), vec3(1.0, 0.39, 0.46), step(0.0, equator));
  vec3 motif = shell * tint * (0.65 + 0.48 * pulse) + button * vec3(1.0);
  float surround = smoothstep(1.0, 1.9, r);
  energy *= mix(0.12, 1.0, surround);
  energy += motif * arrival;
  float aa = clamp(px * u_dotScale * 0.82, 0.045, 0.19);

  float dR = length(cell - vec2(-0.105, -0.035));
  float dG = length(cell - vec2( 0.000,  0.055));
  float dB = length(cell - vec2( 0.105, -0.035));

  vec3 radii = mix(vec3(0.22), vec3(0.41), clamp(energy, 0.0, 1.0));
  vec3 dots = vec3(
    1.0 - smoothstep(radii.r - aa, radii.r + aa, dR),
    1.0 - smoothstep(radii.g - aa, radii.g + aa, dG),
    1.0 - smoothstep(radii.b - aa, radii.b + aa, dB)
  );

  vec3 interDotGlow = energy * mix(0.015, 0.16, surround);
  vec3 glassFloor = vec3(0.014, 0.015, 0.018) * smoothstep(0.0, 0.22, edgeDist);
  vec3 color = (dots * energy * 0.94 + interDotGlow + glassFloor) * vignette;

  color *= vec3(0.97, 0.98, 1.02);
  color += vec3(0.032, 0.027, 0.056);
  color = clamp(color, 0.0, 1.0);

  if (u_light > 0.5) {
    // Old Rose ink on pearl, using the same moving lattice and ball mask.
    vec3 paper = vec3(1.0, 0.985, 0.991) - vec3(0.027, 0.075, 0.055) * bevelZone;
    vec3 ink = mix(vec3(0.68,0.73,0.60), vec3(0.33,0.94,0.76), step(0.0,equator));
    vec3 mark = ink * shell * (0.76 + 0.4 * pulse) + vec3(0.87,0.9,0.82) * button;
    vec3 wash = vec3(0.33,0.61,0.51) * energy * surround;
    float printDot = 1.0 - smoothstep(0.39 - aa, 0.39 + aa, length(cell));
    color = paper - (dots + 0.1) * wash - printDot * mark * arrival;
  }
  gl_FragColor = vec4(color, 1.0);
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

// Only one face is visible at a time. Reuse a single precompiled program across
// cards, and only request frames while its canvas is attached to a loader.
function createSweep() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!vs || !fs || !program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    gl.deleteProgram(program);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const resolution = uniform('u_resolution');
  const time = uniform('u_time');
  const light = uniform('u_light');
  gl.uniform1f(uniform('u_dotScale'), 40);
  gl.uniform1f(uniform('u_bevel'), 0.85);
  gl.uniform1f(uniform('u_dispersion'), 1.18);
  gl.uniform1f(uniform('u_intensity'), 0.86);

  const size = (width: number, height: number) => {
    const ratio = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(2400000 / Math.max(1, width * height)));
    const w = Math.max(1, Math.round(width * ratio));
    const h = Math.max(1, Math.round(height * ratio));
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(resolution, w, h);
  };
  const draw = (seconds: number) => {
    gl.uniform1f(time, seconds);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  size(350, 490);
  draw(0);
  canvas.addEventListener('webglcontextlost', () => {
    canvas.remove();
    sweep = undefined;
  });
  return { canvas, size, draw, theme: (isLight: boolean) => gl.uniform1f(light, Number(isLight)) };
}

let sweep: ReturnType<typeof createSweep> | undefined;

export function warmCardSweep() {
  if (sweep === undefined) sweep = createSweep();
}

// Keep the same dotted motif on devices without WebGL or with reduced motion.
function playDotFallback(host: HTMLElement, still: boolean, light: boolean) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const unit = 480 / Math.max(1, Math.min(host.clientWidth, host.clientHeight));
  canvas.width = Math.round(unit * host.clientWidth);
  canvas.height = Math.round(unit * host.clientHeight);
  const cols = 2 * Math.ceil(canvas.width / 16.96);
  host.appendChild(canvas);
  const start = performance.now();
  let frame = 0;
  const draw = (now: number) => {
    const time = still ? 1 : (now - start) / 1000;
    ctx.fillStyle = light ? '#fff9fb' : '#0d0b15';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const half = canvas.height / 2;
    for (let j = -Math.ceil(half / 4.24); j <= half / 4.24; j++) {
      for (let i = -cols + Math.abs(j % 2); i <= cols; i += 2) {
        const x = i / 19, y = -j / 19;
        const radius = Math.hypot(x, y);
        const seam = y - 0.21 * x;
        const lit = radius < 0.21 || (radius > 0.34 && radius < 1 && Math.abs(seam) > 0.1);
        const wave = 0.5 + 0.5 * Math.cos(x + 0.52 * y - time * 3.8);
        const reveal = Math.max(0, Math.min(1, 5 * time - 1.8 - x - 0.5 * y));
        const power = lit ? reveal * (0.7 + 0.3 * wave) : wave ** 3 * (radius < 1 ? 0.06 : 0.56);
        if (power < 0.03) continue;
        const upper = lit && seam > 0 && radius > 0.34;
        ctx.fillStyle = light ? (upper ? '#ad3558' : '#625369') : (upper ? '#ff768b' : '#dbe8ff');
        ctx.globalAlpha = power;
        ctx.beginPath();
        ctx.arc(canvas.width / 2 + i * 4.24, half + j * 4.24, 1.25 + power, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (!still) frame = requestAnimationFrame(draw);
  };
  draw(start);
  return () => { cancelAnimationFrame(frame); canvas.remove(); };
}

export function playCardSweep(host: HTMLElement, reduce: boolean) {
  const light = document.documentElement.dataset.theme === 'light';
  if (reduce) return playDotFallback(host, true, light);
  warmCardSweep();
  const renderer = sweep;
  if (!renderer) return playDotFallback(host, false, light);
  renderer.theme(light);
  const resize = () => renderer.size(host.clientWidth, host.clientHeight);
  resize();
  host.appendChild(renderer.canvas);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  const start = performance.now();
  let frame: number;
  const animate = (now: number) => {
    if (renderer.canvas.parentNode !== host) return;
    renderer.draw(Math.max(0, now - start) / 1000);
    frame = requestAnimationFrame(animate);
  };
  animate(start);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    if (renderer.canvas.parentNode === host) renderer.canvas.remove();
  };
}
