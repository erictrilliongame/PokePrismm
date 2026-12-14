// Camera coordinates are expressed in cells, relative to the centre of a tile.
// Cubes uses an upward Y axis. The canvas modes use screen coordinates.
export function cubePan({ i, j, dx, dy }, size) {
  return { x: -(i + 0.5 + dx) * size, y: -(j + 0.5 + dy) * size };
}

export function cubeCamera(x, y, size) {
  const u = -x / size, v = -y / size;
  const i = Math.floor(u), j = Math.floor(v);
  return { i, j, dx: u - i - 0.5, dy: v - j - 0.5 };
}

export function entrance(progress, order) {
  const t = Math.max(0, Math.min(1, (progress - Math.min(1, order) * 0.65) / 0.35));
  return 1 - (1 - t) ** 3;
}

export function filterWeight(filter, index, now) {
  if (filter.highlightIdx === index) return 1;
  const target = filter.matchSet?.[index] ?? 1;
  const t = Math.min(1, Math.max(0, (now - filter.start) / 240));
  if (t === 1) return target;
  const from = filter.from?.[index] ?? 1;
  return from + (target - from) * t * t * (3 - 2 * t);
}

export function updateFilter(previous, items, type, id) {
  const active = Boolean(type && type !== 'all');
  const matchSet = active ? Uint8Array.from(items, item => item?.types?.includes(type) ? 1 : 0) : null;
  const highlightIdx = id == null ? -1 : items.findIndex(item => item && String(item.id) === String(id));
  const now = performance.now();
  const animate = previous.type && previous.type !== type && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const from = animate ? Float32Array.from(items, (_, i) => filterWeight(previous, i, now)) : null;
  return { type, active, matchSet, highlightIdx, from, start: animate ? now : -Infinity };
}
