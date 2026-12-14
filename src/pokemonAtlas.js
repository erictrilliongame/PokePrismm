const POKEAPI_URL = 'https://pokeapi.co/api/v2/pokemon?limit=850';
export const ATLAS_COLS = 24;
export const ATLAS_ROWS = 24;
const TOTAL_CELLS = ATLAS_COLS * ATLAS_ROWS;
const CELL_PX = 64;
const POOL_CONCURRENCY = 12;
const IMAGE_TIMEOUT_MS = 10000;
const PROGRESSIVE_UNLOCK_MS = 1800;
const PROGRESSIVE_MIN_CELLS = 72;
const IDB_NAME = 'pokimon-atlas-db';
const IDB_STORE = 'atlases';
const IDB_KEY = `v3-${ATLAS_COLS}x${ATLAS_ROWS}`;
const CACHE_TTL_MS = 1000 * 60 * 60 * 24;

let pokemonListPromise = null;

const fetchPokemonList = () => {
  if (!pokemonListPromise) {
    pokemonListPromise = fetch(POKEAPI_URL)
      .then(res => {
        if (!res.ok) throw new Error(`PokeAPI error: ${res.status}`);
        return res.json();
      })
      .then(data => data.results || [])
      .catch(err => {
        pokemonListPromise = null;
        throw err;
      });
  }
  return pokemonListPromise;
};

const openAtlasDb = () =>
  new Promise(resolve => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

const readCachedAtlas = async () => {
  const db = await openAtlasDb();
  if (!db) return null;
  try {
    const entry = await new Promise(resolve => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (!entry || !entry.blob || !Array.isArray(entry.items)) return null;
    if (Date.now() - (entry.savedAt || 0) > CACHE_TTL_MS) return null;
    return entry;
  } catch {
    db.close();
    return null;
  }
};

const writeCachedAtlas = async (canvas, items) => {
  const db = await openAtlasDb();
  if (!db) return;
  try {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.9));
    if (!blob) {
      db.close();
      return;
    }
    await new Promise(resolve => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put({ blob, items, savedAt: Date.now() }, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Non-fatal storage error
  } finally {
    db.close();
  }
};

const loadImage = (src, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      img.src = '';
      reject(new Error(`Timed out ${src}`));
    }, IMAGE_TIMEOUT_MS);

    const cleanup = () => {
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
    };

    img.onload = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (img.naturalWidth > 0) resolve(img);
      else reject(new Error('Empty image'));
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Failed to load ${src}`));
    };
    img.src = src;
  });

const extractId = url => {
  const parts = url.split('/').filter(Boolean);
  return parts[parts.length - 1];
};

const formatPokemonName = raw =>
  String(raw || '')
    .split('-')
    .map(part => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');

const toPokemonItem = entry => {
  const id = extractId(entry.url);
  return {
    id,
    name: entry.name,
    formattedName: formatPokemonName(entry.name),
    artworkUrl: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
    spriteUrl: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`
  };
};

const shuffle = array => {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const createTrimmer = () => {
  const scratch = document.createElement('canvas');
  scratch.width = 96;
  scratch.height = 96;
  const sctx = scratch.getContext('2d', { willReadFrequently: true });

  return (ctx, img, col, row) => {
    const x0 = col * CELL_PX;
    const y0 = row * CELL_PX;
    const pad = CELL_PX * 0.08;
    const box = CELL_PX - pad * 2;

    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (sctx && sw <= 128 && sh <= 128) {
      try {
        if (scratch.width !== sw || scratch.height !== sh) {
          scratch.width = sw;
          scratch.height = sh;
        }
        sctx.clearRect(0, 0, sw, sh);
        sctx.drawImage(img, 0, 0);
        const data = sctx.getImageData(0, 0, sw, sh).data;
        let minX = sw;
        let minY = sh;
        let maxX = -1;
        let maxY = -1;
        for (let y = 0; y < sh; y += 3) {
          const rowOff = y * sw;
          for (let x = 0; x < sw; x += 3) {
            if (data[(rowOff + x) * 4 + 3] > 12) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX >= minX && maxY >= minY) {
          sx = Math.max(0, minX - 2);
          sy = Math.max(0, minY - 2);
          sw = Math.min(img.naturalWidth - sx, maxX - sx + 4);
          sh = Math.min(img.naturalHeight - sy, maxY - sy + 4);
        }
      } catch {
        // Fallback to full bounds
      }
    }

    const scale = Math.min(box / sw, box / sh);
    const w = sw * scale;
    const h = sh * scale;
    const dx = x0 + (CELL_PX - w) / 2;
    const dy = y0 + (CELL_PX - h) / 2;
    ctx.clearRect(x0, y0, CELL_PX, CELL_PX);
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, w, h);
  };
};

const runPool = async (items, concurrency, worker, signal) => {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length && !signal?.aborted) {
      const idx = cursor;
      cursor += 1;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
};

const tryLoadStaticBundle = async (canvas, ctx, signal) => {
  try {
    const [itemsRes, imgRes] = await Promise.all([
      fetch('/pokemon-items.json', { signal }),
      fetch('/pokemon-atlas.webp', { signal })
    ]);
    if (!itemsRes.ok || !imgRes.ok) return null;

    const [rawItems, imgBlob] = await Promise.all([itemsRes.json(), imgRes.blob()]);
    if (signal?.aborted || !Array.isArray(rawItems) || rawItems.length === 0) return null;

    const bitmap = await createImageBitmap(imgBlob);
    if (signal?.aborted) {
      bitmap.close?.();
      return null;
    }

    // Resize target canvas dynamically to match static atlas cell resolution (104px HD Official Artwork)
    const cellPx = Math.max(CELL_PX, Math.floor(bitmap.width / ATLAS_COLS));
    canvas.width = ATLAS_COLS * cellPx;
    canvas.height = ATLAS_ROWS * cellPx;

    // Shuffle cells in one fast drawImage pass (~4ms) so every session looks fresh
    const count = Math.min(TOTAL_CELLS, rawItems.length);
    const order = shuffle(Array.from({ length: count }, (_, i) => i));
    const items = new Array(count);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let dstIdx = 0; dstIdx < count; dstIdx += 1) {
      const srcIdx = order[dstIdx];
      items[dstIdx] = rawItems[srcIdx];
      const sc = srcIdx % ATLAS_COLS;
      const sr = Math.floor(srcIdx / ATLAS_COLS);
      const dc = dstIdx % ATLAS_COLS;
      const dr = Math.floor(dstIdx / ATLAS_COLS);
      ctx.drawImage(
        bitmap,
        sc * cellPx,
        sr * cellPx,
        cellPx,
        cellPx,
        dc * cellPx,
        dr * cellPx,
        cellPx,
        cellPx
      );
    }
    bitmap.close?.();

    return {
      canvas,
      cols: ATLAS_COLS,
      rows: ATLAS_ROWS,
      items,
      count
    };
  } catch {
    return null;
  }
};

export const buildPokemonAtlas = async ({ onProgress, onComplete, onUpdate, signal } = {}) => {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * CELL_PX;
  canvas.height = ATLAS_ROWS * CELL_PX;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  onProgress?.(0.05);

  // 1) Fastest path: local pre-trimmed static atlas bundle (< 80ms even on brand-new cold session)
  const bundled = await tryLoadStaticBundle(canvas, ctx, signal);
  if (bundled && !signal?.aborted) {
    onProgress?.(1);
    onComplete?.(bundled);
    return bundled;
  }

  // 2) Fallback: warm IndexedDB atlas cache
  const cached = await readCachedAtlas();
  if (cached && !signal?.aborted) {
    try {
      const bitmap = await createImageBitmap(cached.blob);
      if (!signal?.aborted) {
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close?.();
        const result = {
          canvas,
          cols: ATLAS_COLS,
          rows: ATLAS_ROWS,
          items: cached.items,
          count: cached.items.length
        };
        onProgress?.(1);
        onComplete?.(result);
        return result;
      }
      bitmap.close?.();
    } catch {
      // Cache corrupt, rebuild cleanly
    }
  }

  if (signal?.aborted) return null;

  // 2) Cold path: parallel sprite fetch with progressive early unlock
  const rawResults = await fetchPokemonList();
  if (signal?.aborted) return null;

  const allEntries = shuffle(rawResults);
  const list = allEntries.slice(0, TOTAL_CELLS);
  const reserve = allEntries.slice(TOTAL_CELLS);
  const items = list.map(toPokemonItem);
  const drawCell = createTrimmer();

  onProgress?.(0.06);

  let loadedCount = 0;
  let unlocked = false;
  let dirtySinceUnlock = 0;
  const startedAt = performance.now();

  const tryUnlock = () => {
    if (unlocked || signal?.aborted) return;
    const elapsed = performance.now() - startedAt;
    if (loadedCount >= PROGRESSIVE_MIN_CELLS && elapsed >= PROGRESSIVE_UNLOCK_MS) {
      unlocked = true;
      onComplete?.({ canvas, cols: ATLAS_COLS, rows: ATLAS_ROWS, items, count: loadedCount });
    }
  };

  const loadEntrySprite = async entry => {
    const id = extractId(entry.url);
    const spriteUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
    try {
      return await loadImage(spriteUrl, signal);
    } catch {
      return null;
    }
  };

  const usedIds = new Set(list.map(entry => extractId(entry.url)));
  const failedIndices = [];
  const slotOrder = shuffle(Array.from({ length: TOTAL_CELLS }, (_, i) => i));
  const unlockTimer = setTimeout(tryUnlock, PROGRESSIVE_UNLOCK_MS + 150);

  await runPool(
    slotOrder,
    POOL_CONCURRENCY,
    async index => {
      if (signal?.aborted) return;
      const entry = list[index];
      const img = await loadEntrySprite(entry);
      if (signal?.aborted) return;
      if (!img) {
        failedIndices.push(index);
        return;
      }
      const col = index % ATLAS_COLS;
      const row = Math.floor(index / ATLAS_COLS);
      drawCell(ctx, img, col, row);
      loadedCount += 1;
      onProgress?.(0.06 + (loadedCount / TOTAL_CELLS) * 0.92);

      if (!unlocked) {
        tryUnlock();
      } else {
        dirtySinceUnlock += 1;
        if (dirtySinceUnlock >= 24) {
          dirtySinceUnlock = 0;
          onUpdate?.({ canvas, cols: ATLAS_COLS, rows: ATLAS_ROWS, items, count: loadedCount });
        }
      }
    },
    signal
  );

  clearTimeout(unlockTimer);

  if (failedIndices.length > 0 && reserve.length > 0 && !signal?.aborted) {
    let reserveCursor = 0;
    await runPool(
      failedIndices,
      16,
      async index => {
        if (signal?.aborted) return;
        let img = null;
        while (reserveCursor < reserve.length && !img && !signal?.aborted) {
          const candidate = reserve[reserveCursor];
          reserveCursor += 1;
          const cid = extractId(candidate.url);
          if (usedIds.has(cid)) continue;
          usedIds.add(cid);
          img = await loadEntrySprite(candidate);
          if (img && !signal?.aborted) {
            list[index] = candidate;
            items[index] = toPokemonItem(candidate);
            const col = index % ATLAS_COLS;
            const row = Math.floor(index / ATLAS_COLS);
            drawCell(ctx, img, col, row);
            loadedCount += 1;
          }
        }
      },
      signal
    );
  }

  if (!signal?.aborted) {
    onProgress?.(1);
    const finalResult = { canvas, cols: ATLAS_COLS, rows: ATLAS_ROWS, items, count: loadedCount };
    if (!unlocked) {
      unlocked = true;
      onComplete?.(finalResult);
    } else {
      onUpdate?.(finalResult);
    }
    if (loadedCount >= TOTAL_CELLS - 8) {
      writeCachedAtlas(canvas, items);
    }
    return finalResult;
  }

  return null;
};
