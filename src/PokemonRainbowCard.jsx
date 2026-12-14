'use client';

import { useEffect, useRef, useState } from 'react';
import { ImageGenerationLoader } from '@/components/ui/image-generation-loader';
import './PokemonRainbowCard.css';

/* ============================================================================
   1. POKEMON TYPE PALETTES & HELPERS (PokéAPI टाइप को TCG कार्ड कलर में बदलना)
   ============================================================================ */
const RAW_TO_TCG = {
  electric: 'lightning', fire: 'fire', water: 'water', ice: 'water',
  grass: 'grass', bug: 'grass', psychic: 'psychic', ghost: 'psychic',
  fairy: 'psychic', fighting: 'fighting', rock: 'fighting', ground: 'fighting',
  dark: 'darkness', poison: 'darkness', steel: 'metal', dragon: 'dragon',
  normal: 'colorless', flying: 'colorless',
};

const WEAKNESS = {
  lightning: 'fighting', fire: 'water', water: 'lightning', grass: 'fire',
  psychic: 'darkness', fighting: 'psychic', darkness: 'grass',
  metal: 'fire', dragon: null, colorless: 'fighting',
};

const THEMES = {
  lightning: { orb: '#F7D02C', edge: '#9A6B00', sym: '#141418', sky1: '#0B1330', sky2: '#1C3670', sky3: '#3B6CB8', glow: '#FDE047', aura: 'rgba(253,224,71,0.58)', far: '#16244A', near: '#0D152C' },
  fire:      { orb: '#EA4A26', edge: '#8A1909', sym: '#141418', sky1: '#1A0810', sky2: '#6E1718', sky3: '#D94B1A', glow: '#FDBA74', aura: 'rgba(251,146,60,0.62)', far: '#3B1115', near: '#1C090C' },
  water:     { orb: '#2E95E0', edge: '#124B85', sym: '#141418', sky1: '#051530', sky2: '#0D437D', sky3: '#2382C7', glow: '#7DD3FC', aura: 'rgba(125,211,252,0.55)', far: '#0A2B52', near: '#061933' },
  grass:     { orb: '#4EB044', edge: '#225E1E', sym: '#141418', sky1: '#071F17', sky2: '#185038', sky3: '#429B56', glow: '#D9F99D', aura: 'rgba(163,230,53,0.52)', far: '#123826', near: '#091E15' },
  psychic:   { orb: '#A855C2', edge: '#5B1F70', sym: '#141418', sky1: '#100626', sky2: '#3C1566', sky3: '#8834A8', glow: '#F5D0FE', aura: 'rgba(232,121,249,0.58)', far: '#260E45', near: '#130724' },
  fighting:  { orb: '#CB6329', edge: '#78330D', sym: '#141418', sky1: '#1F0E08', sky2: '#6E2F15', sky3: '#C9682A', glow: '#FDE68A', aura: 'rgba(251,146,60,0.56)', far: '#4A1F10', near: '#210D07' },
  darkness:  { orb: '#183746', edge: '#67A0B8', sym: '#F8FAFC', sky1: '#050A18', sky2: '#0F2544', sky3: '#1D496B', glow: '#FDE047', aura: 'rgba(250,204,21,0.48)', far: '#0C1B30', near: '#060D1A' },
  metal:     { orb: '#9AA6B3', edge: '#4F5863', sym: '#141418', sky1: '#0F141D', sky2: '#313D4D', sky3: '#68798E', glow: '#E2E8F0', aura: 'rgba(226,232,240,0.54)', far: '#232C38', near: '#12171F' },
  dragon:    { orb: '#BF9930', edge: '#694F0D', sym: '#141418', sky1: '#0B1726', sky2: '#1F4B43', sky3: '#9E852C', glow: '#FEF08A', aura: 'rgba(250,204,21,0.56)', far: '#163030', near: '#0A161A' },
  colorless: { orb: '#ECEAE2', edge: '#918D80', sym: '#141418', sky1: '#152442', sky2: '#3B6399', sky3: '#A8BFE0', glow: '#FFF7D6', aura: 'rgba(255,248,220,0.58)', far: '#274066', near: '#142238' },
};

const formatName = (s = '') =>
  s.split('-').filter(Boolean).map((p) => p[0].toUpperCase() + p.slice(1)).join(' ');

const cleanText = (t = '') => t.replace(/[\n\r\f\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();

const artworkUrl = (id, shiny = false) =>
  shiny
    ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${id}.png`
    : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;

export const CARD_COLLECTIONS = [
  {
    id: 'sir-ex',
    name: 'Special Illustration Rare',
    shortName: 'SIR ex',
    dot: '#a5b4fc',
    setCode: 'SVP EN',
    stars: '★★',
    shaderMode: 0,
    intensity: 0.40,
    edge: 0.72,
    glare: 0.34,
    frame: 0.036,
    shiny: false,
    frameStops: ['#E4E9F1', '#C8D0DC', '#EFF3F8'],
    exBadge: 'ex',
    exColor: '#FDE047',
  },
  {
    id: 'ir-art',
    name: 'Illustration Rare',
    shortName: 'IR / Art',
    dot: '#93c5fd',
    setCode: 'SVI EN',
    stars: '★',
    shaderMode: 0,
    intensity: 0.32,
    edge: 0.56,
    glare: 0.30,
    frame: 0.018,
    shiny: false,
    frameStops: ['#E2E8F0', '#CBD5E1', '#F1F5F9'],
    exBadge: '',
    exColor: '#FFFFFF',
  },
  {
    id: 'base-1999',
    name: '1999 Base Set Holo',
    shortName: 'Vintage 99',
    dot: '#facc15',
    setCode: 'BS 1st',
    stars: '★',
    shaderMode: 5,
    intensity: 0.42,
    edge: 0.25,
    glare: 0.32,
    frame: 0.050,
    shiny: false,
    frameStops: ['#FBE04C', '#E8BD1A', '#FCE45E'],
    exBadge: '',
    exColor: '#111827',
  },
  {
    id: 'hyper-gold',
    name: 'Hyper Rare Gold',
    shortName: 'Full Gold',
    dot: '#fbbf24',
    setCode: 'OBF EN',
    stars: '★★★',
    shaderMode: 1,
    intensity: 0.46,
    edge: 0.84,
    glare: 0.36,
    frame: 0.038,
    shiny: false,
    frameStops: ['#FEF08A', '#D49B27', '#FFF3B0'],
    exBadge: 'ex',
    exColor: '#FEF08A',
  },
  {
    id: 'vmax-alt',
    name: 'Sword & Shield VMAX',
    shortName: 'VMAX Alt',
    dot: '#f43f5e',
    setCode: 'EVS EN',
    stars: '★★★',
    shaderMode: 7,
    intensity: 0.44,
    edge: 0.78,
    glare: 0.36,
    frame: 0.036,
    shiny: false,
    frameStops: ['#1E293B', '#475569', '#0F172A'],
    exBadge: 'VMAX',
    exColor: '#FB7185',
  },
  {
    id: 'tera-ex',
    name: 'Tera ex Crystal',
    shortName: 'Terastal',
    dot: '#67e8f9',
    setCode: 'PRE EN',
    stars: '★★',
    shaderMode: 4,
    intensity: 0.44,
    edge: 0.80,
    glare: 0.36,
    frame: 0.042,
    shiny: false,
    frameStops: ['#FCE7F3', '#DDD6FE', '#BAE6FD'],
    exBadge: 'tera ex',
    exColor: '#67E8F9',
  },
  {
    id: 'gx-rainbow',
    name: 'Sun & Moon GX Rainbow',
    shortName: 'GX Secret',
    dot: '#e879f9',
    setCode: 'UNM EN',
    stars: '★Rainbow',
    shaderMode: 3,
    intensity: 0.42,
    edge: 0.76,
    glare: 0.34,
    frame: 0.036,
    shiny: false,
    frameStops: ['#FBCFE8', '#BAE6FD', '#FDE68A'],
    exBadge: 'GX',
    exColor: '#F8FAFC',
  },
  {
    id: 'gold-star',
    name: 'Vintage Gold Star ★',
    shortName: '2006 Grail',
    dot: '#fde047',
    setCode: 'EX DF',
    stars: '★',
    shaderMode: 6,
    intensity: 0.44,
    edge: 0.60,
    glare: 0.34,
    frame: 0.042,
    shiny: true,
    frameStops: ['#D8DEE6', '#94A3B8', '#E2E8F0'],
    exBadge: '★',
    exColor: '#FACC15',
  },
];

export const getCollectionMeta = (id) =>
  CARD_COLLECTIONS.find((c) => c.id === id) || CARD_COLLECTIONS[0];

const loadImg = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/* ============================================================================
   2. POKEAPI DATA FETCHER (Pokémon, Species, Evolution, Ability और 2 Moves लाना)
   ============================================================================ */
const cardCache = new Map();
const cardFetchInflight = new Map();

const fetchJsonWithRetry = async (url, retries = 2) => {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 220 * (attempt + 1)));
    }
  }
  return null;
};

const safeFetchJson = (url) => fetchJsonWithRetry(url, 1).catch(() => null);

const buildFallbackCard = (idOrName, fallbackName = '') => {
  const numId = Number(idOrName) || 25;
  const label = fallbackName || (Number.isFinite(Number(idOrName)) ? `Pokémon #${numId}` : formatName(String(idOrName)));
  return {
    id: numId,
    name: label,
    hp: 220,
    baseHp: 90,
    energyType: 'colorless',
    stage: 'BASIC',
    evolvesFrom: null,
    evolvesFromId: null,
    varieties: [],
    flavorText: 'Discovered across the holographic Pokémon mosaic.',
    genus: 'Collectible Pokémon',
    height: `2'08"`,
    weight: '48.5 lbs.',
    ability: null,
    attacks: [
      { name: 'Quick Strike', cost: ['colorless'], damage: '60', description: 'Flip a coin. If heads, this attack does 30 more damage.' },
      { name: 'Prismatic Impact', cost: ['colorless', 'colorless', 'colorless'], damage: '180', description: 'Draws radiant holo energy from the mosaic.' },
    ],
    weakness: 'fighting',
    retreat: 1,
    collectorNumber: `${165 + 12 + (numId % 50)}/165`,
  };
};

async function fetchPokemonCardData(idOrName, fallbackName = '') {
  const key = String(idOrName).toLowerCase();
  if (cardCache.has(key)) return cardCache.get(key);
  if (cardFetchInflight.has(key)) return cardFetchInflight.get(key);

  const task = (async () => {
    let pokemon = null;
    try {
      pokemon = await fetchJsonWithRetry(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(key)}`, 2);
    } catch {
      return buildFallbackCard(idOrName, fallbackName);
    }

    const movePool = (pokemon.moves || []).slice(0, 30);
    const picks = [
      movePool[Math.floor(movePool.length * 0.25)],
      movePool[Math.floor(movePool.length * 0.75)],
    ].filter(Boolean);

    const primaryAbility = (pokemon.abilities || []).find((a) => !a.is_hidden) || pokemon.abilities?.[0];

    const [species, abilityData, ...moveDetails] = await Promise.all([
      pokemon.species?.url ? safeFetchJson(pokemon.species.url) : null,
      primaryAbility?.ability?.url ? safeFetchJson(primaryAbility.ability.url) : null,
      ...picks.map((m) => (m.move?.url ? safeFetchJson(m.move.url) : null)),
    ]);

    let stage = 'BASIC';
    let evolvesFrom = null;
    let evolvesFromId = null;
    if (species?.evolution_chain?.url) {
      const chainRes = await safeFetchJson(species.evolution_chain.url);
      const findInChain = (node, depth = 0, parent = null) => {
        if (!node) return null;
        const nodeId = Number(node.species.url.match(/\/(\d+)\/?$/)?.[1] || 0);
        if (node.species.name === species.name) {
          return {
            stage: depth === 0 ? 'BASIC' : depth === 1 ? 'STAGE 1' : 'STAGE 2',
            evolvesFrom: parent ? formatName(parent.name) : null,
            evolvesFromId: parent ? parent.id : null,
          };
        }
        for (const child of node.evolves_to || []) {
          const res = findInChain(child, depth + 1, { name: node.species.name, id: nodeId });
          if (res) return res;
        }
        return null;
      };
      const evo = findInChain(chainRes?.chain);
      if (evo) ({ stage, evolvesFrom, evolvesFromId } = evo);
    }

    const rawType = pokemon.types?.[0]?.type?.name || 'normal';
    const energyType = RAW_TO_TCG[rawType] || 'colorless';
    const baseHp = pokemon.stats?.find((s) => s.stat.name === 'hp')?.base_stat || 60;
    const stageFloor = stage === 'STAGE 2' ? 280 : stage === 'STAGE 1' ? 230 : 180;
    const hp = Math.round(Math.min(340, Math.max(190, stageFloor + (baseHp - 40) * 0.55 + (species?.is_legendary ? 30 : 0))) / 10) * 10;

    const attacks = moveDetails.filter(Boolean).map((m, idx) => {
      const power = m.power || (idx === 0 ? 50 : 110);
      const mult = stage === 'STAGE 2' ? 1.8 : stage === 'STAGE 1' ? 1.5 : 1.3;
      const dmg = Math.max(30, Math.min(300, Math.round((power * mult) / 10) * 10));
      const desc = cleanText(
        m.effect_entries?.find((e) => e.language.name === 'en')?.short_effect ||
        m.flavor_text_entries?.find((f) => f.language.name === 'en')?.flavor_text || ''
      ).replace(/\$effect_chance%?/g, '30%');
      const cost = idx === 0 && dmg <= 90 ? [energyType] : dmg <= 150 ? [energyType, 'colorless'] : [energyType, energyType, 'colorless'];
      return { name: formatName(m.name), cost, damage: `${dmg}${idx === 1 && dmg >= 180 ? '+' : ''}`, description: desc };
    });

    const ability = abilityData
      ? {
          name: formatName(abilityData.name),
          description: cleanText(
            abilityData.effect_entries?.find((e) => e.language.name === 'en')?.short_effect ||
            abilityData.flavor_text_entries?.find((f) => f.language.name === 'en')?.flavor_text || ''
          ),
        }
      : null;

    const totalIn = Math.round((pokemon.height || 10) * 3.937);
    const varieties = (species?.varieties || [])
      .map((v) => {
        const vid = Number(v.pokemon?.url?.match(/\/(\d+)\/?$/)?.[1] || 0);
        const rawName = v.pokemon?.name || '';
        return {
          id: vid || rawName,
          name: rawName,
          label: formatName(rawName),
          isDefault: Boolean(v.is_default),
        };
      })
      .filter((v) => v.id);

    const flavorRaw = species?.flavor_text_entries?.find((f) => f.language?.name === 'en')?.flavor_text || '';
    const card = {
      id: pokemon.id,
      name: formatName(pokemon.name),
      hp,
      baseHp: Math.round(Math.max(40, Math.min(180, baseHp * 1.1)) / 10) * 10,
      energyType,
      stage,
      evolvesFrom,
      evolvesFromId,
      varieties,
      flavorText: cleanText(flavorRaw),
      genus: species?.genera?.find((g) => g.language.name === 'en')?.genus || 'Pokémon',
      height: `${Math.floor(totalIn / 12)}'${String(totalIn % 12).padStart(2, '0')}"`,
      weight: `${((pokemon.weight || 100) * 0.220462).toFixed(1)} lbs.`,
      ability,
      attacks: attacks.length ? attacks : [{ name: 'Hyper Strike', cost: [energyType, 'colorless'], damage: '160', description: 'A powerful elemental surge.' }],
      weakness: WEAKNESS[energyType],
      retreat: (pokemon.weight || 100) < 220 ? 1 : (pokemon.weight || 100) < 800 ? 2 : 3,
      collectorNumber: `${165 + 12 + (pokemon.id % 50)}/165`,
    };

    cardCache.set(key, card);
    cardCache.set(String(card.id), card);
    return card;
  })();

  cardFetchInflight.set(key, task);
  try {
    return await task;
  } finally {
    cardFetchInflight.delete(key);
  }
}

/* ============================================================================
   3. HIGH-RES CANVAS RENDERER (1050x1468 SIR ex कार्ड फ्रंट और क्लासिक बैक बनाना)
   ============================================================================ */
const CARD_W = 1050;
const CARD_H = 1468;
const BORDER = 38;

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawText(ctx, text, x, y, fill, strokeW = 5) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = strokeW;
  ctx.strokeStyle = 'rgba(6,9,16,0.92)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function wrapLines(ctx, text, maxW, maxLines) {
  if (!text) return [];
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width <= maxW) {
      line = test;
    } else {
      if (line) lines.push(line);
      line = words[i];
      if (lines.length === maxLines - 1) {
        for (let j = i + 1; j < words.length; j++) {
          if (ctx.measureText(`${line} ${words[j]}…`).width <= maxW) line += ` ${words[j]}`;
          else { line += '…'; break; }
        }
        lines.push(line);
        return lines;
      }
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

function drawOrb(ctx, cx, cy, r, type) {
  const t = THEMES[type] || THEMES.colorless;
  ctx.save();
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#FFF');
  g.addColorStop(0.25, t.orb);
  g.addColorStop(1, t.edge);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.stroke();

  ctx.fillStyle = t.sym;
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const rad = i % 2 === 0 ? r * 0.58 : r * 0.24;
    const a = (i * Math.PI) / 6 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const VINTAGE_PAPER = {
  lightning: ['#F7DE6A', '#E7B924'],
  fire: ['#E57A52', '#BA4324'],
  water: ['#74B6E2', '#3F7AB5'],
  grass: ['#8BCB73', '#4B9648'],
  psychic: ['#BD8FD6', '#7B4FA0'],
  fighting: ['#D4935A', '#A55B2B'],
  darkness: ['#4E6478', '#293847'],
  metal: ['#B8C2CC', '#7E8A97'],
  dragon: ['#D6B554', '#9E7D28'],
  colorless: ['#E8E3D5', '#C7BFA9'],
};

function drawGoldStarSymbol(ctx, cx, cy, outerR) {
  ctx.save();
  ctx.translate(cx, cy);
  const g = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
  g.addColorStop(0, '#FEF9C3');
  g.addColorStop(0.5, '#FACC15');
  g.addColorStop(1, '#CA8A04');
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : outerR * 0.42;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#713F12';
  ctx.stroke();
  ctx.restore();
}

function renderVintageBase1999(canvas, ctx, card, artImg, preEvoImg, collection) {
  const font = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const serif = 'Georgia, "Times New Roman", serif';
  const [pTop, pBot] = VINTAGE_PAPER[card.energyType] || VINTAGE_PAPER.colorless;
  const B = 52;

  // Classic thick 1999 yellow border
  const yb = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  yb.addColorStop(0, '#FBE04C');
  yb.addColorStop(0.5, '#ECC21D');
  yb.addColorStop(1, '#FCE76A');
  ctx.fillStyle = yb;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Inner parchment cardstock body
  const ix = B, iy = B, iw = CARD_W - B * 2, ih = CARD_H - B * 2;
  ctx.save();
  rrect(ctx, ix, iy, iw, ih, 14);
  ctx.clip();
  const bodyGrad = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
  bodyGrad.addColorStop(0, pTop);
  bodyGrad.addColorStop(0.5, pBot);
  bodyGrad.addColorStop(1, pTop);
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(ix, iy, iw, ih);

  // Subtle vintage paper mottling lines
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 42; i++) {
    const px = ix + ((Math.sin(i * 61.7 + card.id) * 0.5 + 0.5) * iw);
    const py = iy + ((Math.cos(i * 39.3 + card.id) * 0.5 + 0.5) * ih);
    ctx.beginPath();
    ctx.ellipse(px, py, 60 + (i % 5) * 18, 28 + (i % 4) * 12, i * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Header strip
  const stageText = card.stage === 'STAGE 2' ? 'Stage 2 Pokémon' : card.stage === 'STAGE 1' ? 'Stage 1 Pokémon' : 'Basic Pokémon';
  ctx.fillStyle = '#111827';
  ctx.font = `italic 700 20px ${font}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(stageText, 92, 92);

  if (card.evolvesFrom && preEvoImg) {
    ctx.font = `italic 600 17px ${font}`;
    ctx.fillText(`Evolves from ${card.evolvesFrom}`, 280, 92);
  }

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 50px ${serif}`;
  ctx.fillText(card.name, 92, 146, 540);

  // Classic red HP + Energy Orb
  drawOrb(ctx, 928, 128, 30, card.energyType);
  ctx.fillStyle = '#B91C1C';
  ctx.textAlign = 'right';
  ctx.font = `800 46px ${font}`;
  ctx.fillText(`${card.baseHp} HP`, 884, 144);

  // Beveled Gold Picture Box
  const ax = 92, ay = 166, aw = CARD_W - 184, ah = 540;
  const bevel = ctx.createLinearGradient(ax - 12, ay - 12, ax + aw + 12, ay + ah + 12);
  bevel.addColorStop(0, '#FEF08A');
  bevel.addColorStop(0.5, '#B45309');
  bevel.addColorStop(1, '#FDE047');
  ctx.fillStyle = bevel;
  ctx.fillRect(ax - 10, ay - 10, aw + 20, ah + 20);

  ctx.save();
  ctx.beginPath();
  ctx.rect(ax, ay, aw, ah);
  ctx.clip();
  const t = THEMES[card.energyType] || THEMES.colorless;
  const holoBg = ctx.createRadialGradient(CARD_W / 2, ay + ah * 0.45, 24, CARD_W / 2, ay + ah * 0.45, 420);
  holoBg.addColorStop(0, '#FFFBEB');
  holoBg.addColorStop(0.35, t.sky3);
  holoBg.addColorStop(1, t.sky1);
  ctx.fillStyle = holoBg;
  ctx.fillRect(ax, ay, aw, ah);

  // Vintage cosmos sparkles inside art box
  for (let s = 0; s < 36; s++) {
    const sx = ax + ((Math.sin(s * 53.1 + card.id) * 0.5 + 0.5) * aw);
    const sy = ay + ((Math.cos(s * 71.9 + card.id) * 0.5 + 0.5) * ah);
    const sr = 2 + (s % 4) * 1.4;
    ctx.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.7)' : 'rgba(253,224,71,0.6)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  if (artImg) {
    const sc = Math.min((aw - 60) / (artImg.naturalWidth || artImg.width), (ah - 40) / (artImg.naturalHeight || artImg.height));
    const dw = (artImg.naturalWidth || artImg.width) * sc, dh = (artImg.naturalHeight || artImg.height) * sc;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 22;
    ctx.drawImage(artImg, CARD_W / 2 - dw / 2, ay + ah / 2 - dh / 2, dw, dh);
    ctx.restore();
  }
  ctx.restore();

  // 1st Edition Stamp bottom-left of picture box
  ctx.save();
  ctx.beginPath();
  ctx.arc(106, ay + ah + 28, 20, 0, Math.PI * 2);
  ctx.fillStyle = '#111827';
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 18px ${serif}`;
  ctx.fillText('1', 106, ay + ah + 27);
  ctx.fillStyle = '#111827';
  ctx.font = `800 9px ${font}`;
  ctx.fillText('EDITION', 106, ay + ah + 56);
  ctx.restore();

  // Classic Species Ribbon below art
  const ribGrad = ctx.createLinearGradient(140, 720, 910, 756);
  ribGrad.addColorStop(0, '#FDE047');
  ribGrad.addColorStop(0.5, '#D97706');
  ribGrad.addColorStop(1, '#FDE68A');
  ctx.fillStyle = ribGrad;
  ctx.fillRect(142, 722, CARD_W - 234, 34);
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(142, 722, CARD_W - 234, 34);
  ctx.fillStyle = '#111827';
  ctx.font = `italic 700 17px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${card.genus}. Length: ${card.height}, Weight: ${card.weight}`, CARD_W / 2 + 25, 739);

  // Classic dark-ink Attacks separated by black rules
  let y = 788;
  const left = 92, right = 958, w = right - left;
  if (card.ability) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#991B1B';
    ctx.font = `800 28px ${font}`;
    ctx.fillText(`Pokémon Power: ${card.ability.name}`, left, y + 26);
    ctx.fillStyle = '#111827';
    ctx.font = `500 20px ${font}`;
    wrapLines(ctx, card.ability.description, w, 2).forEach((l, i) => ctx.fillText(l, left, y + 58 + i * 26));
    y += 120;
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(left, y - 14); ctx.lineTo(right, y - 14); ctx.stroke();
  }

  card.attacks.slice(0, 2).forEach((atk, idx) => {
    const cy = y + 24;
    atk.cost.forEach((e, i) => drawOrb(ctx, left + 18 + i * 40, cy, 16, e));
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#111827';
    ctx.font = `700 40px ${serif}`;
    ctx.fillText(atk.damage, right, cy);
    ctx.textAlign = 'left';
    ctx.font = `800 30px ${font}`;
    ctx.fillText(atk.name, Math.max(left + 136, left + atk.cost.length * 40 + 16), cy);
    ctx.font = `500 20px ${font}`;
    ctx.textBaseline = 'alphabetic';
    wrapLines(ctx, atk.description, w, 2).forEach((l, i) => ctx.fillText(l, left, cy + 48 + i * 25));
    y += 140;
    if (idx === 0) {
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(left, y - 16); ctx.lineTo(right, y - 16); ctx.stroke();
    }
  });

  // Weakness / Resistance / Retreat
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(left, 1170); ctx.lineTo(right, 1170); ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.font = `700 16px ${font}`;
  ctx.textAlign = 'center';
  ctx.fillText('weakness', 175, 1194);
  ctx.fillText('resistance', 525, 1194);
  ctx.fillText('retreat cost', 865, 1194);
  if (card.weakness) drawOrb(ctx, 175, 1226, 15, card.weakness);
  for (let i = 0; i < card.retreat; i++) drawOrb(ctx, 835 + i * 36, 1226, 15, 'colorless');

  // Flavor box in thin gold border
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 2;
  ctx.strokeRect(left, 1258, w, 92);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(left, 1258, w, 92);
  ctx.fillStyle = '#111827';
  ctx.font = `italic 600 18px ${serif}`;
  ctx.textAlign = 'left';
  const lore = card.flavorText || `A legendary ${card.genus.toLowerCase()} prized in classic 1999 collections.`;
  wrapLines(ctx, lore, w - 28, 2).forEach((l, i) => ctx.fillText(l, left + 14, 1292 + i * 28));

  ctx.font = `700 16px ${font}`;
  ctx.fillStyle = '#111827';
  ctx.fillText(`©1995, 96, 98 Nintendo, Creatures, GAMEFREAK.   ${collection.setCode}`, left, 1384);
  ctx.textAlign = 'right';
  ctx.fillText(`${(card.id % 102) + 1}/102  ★`, right, 1384);

  return canvas;
}

function renderGoldStarCard(canvas, ctx, card, artImg, collection) {
  const font = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const t = THEMES[card.energyType] || THEMES.colorless;

  // Classic 2005 EX-era Brushed Silver-Steel Border
  const sb = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  sb.addColorStop(0, '#E2E8F0');
  sb.addColorStop(0.5, '#94A3B8');
  sb.addColorStop(1, '#F1F5F9');
  ctx.fillStyle = sb;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const B = 42;
  const ix = B, iy = B, iw = CARD_W - B * 2, ih = CARD_H - B * 2;
  ctx.save();
  rrect(ctx, ix, iy, iw, ih, 20);
  ctx.clip();
  const body = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
  body.addColorStop(0, '#1E293B');
  body.addColorStop(0.42, t.sky2);
  body.addColorStop(1, '#0F172A');
  ctx.fillStyle = body;
  ctx.fillRect(ix, iy, iw, ih);

  // Corner tech rivets
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(ix, iy, iw, 128);
  ctx.restore();

  // Header
  rrect(ctx, 56, 58, 124, 34, 17);
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.font = `italic 800 19px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Basic', 118, 76);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `800 46px ${font}`;
  drawText(ctx, card.name, 198, 114, '#FFFFFF', 7);
  const nw = ctx.measureText(card.name).width;
  drawGoldStarSymbol(ctx, Math.min(720, 198 + nw + 34), 98, 22);

  drawOrb(ctx, 948, 96, 30, card.energyType);
  ctx.textAlign = 'right';
  ctx.font = `800 50px ${font}`;
  drawText(ctx, String(card.baseHp), 902, 112, '#FEF08A', 7);
  const hpw = ctx.measureText(String(card.baseHp)).width;
  ctx.font = `800 20px ${font}`;
  drawText(ctx, 'HP', 902 - hpw - 6, 112, '#E2E8F0', 5);

  // Recessed EX-era Picture Window with gold trim
  const ax = 96, ay = 164, aw = CARD_W - 192, ah = 500;
  rrect(ctx, ax - 8, ay - 8, aw + 16, ah + 16, 14);
  ctx.fillStyle = '#FACC15';
  ctx.fill();

  ctx.save();
  rrect(ctx, ax, ay, aw, ah, 10);
  ctx.clip();
  const winBg = ctx.createRadialGradient(CARD_W / 2, ay + ah * 0.45, 20, CARD_W / 2, ay + ah * 0.45, 420);
  winBg.addColorStop(0, '#FEF08A');
  winBg.addColorStop(0.35, t.sky3);
  winBg.addColorStop(1, '#090D16');
  ctx.fillStyle = winBg;
  ctx.fillRect(ax, ay, aw, ah);

  // Gold Star diagonal holo rays inside frame
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.22)';
  ctx.lineWidth = 3;
  for (let i = -6; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(ax + i * 90, ay);
    ctx.lineTo(ax + i * 90 - 160, ay + ah);
    ctx.stroke();
  }
  ctx.restore();

  // Signature Gold Star 3D BREAK-OUT: Shiny Pokemon artwork breaks OUT of the frame!
  if (artImg) {
    const sc = Math.min(680 / (artImg.naturalWidth || artImg.width), 610 / (artImg.naturalHeight || artImg.height));
    const dw = (artImg.naturalWidth || artImg.width) * sc, dh = (artImg.naturalHeight || artImg.height) * sc;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.72)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 16;
    ctx.drawImage(artImg, CARD_W / 2 - dw / 2, ay + ah / 2 - dh / 2 - 18, dw, dh);
    ctx.restore();
  }

  ctx.font = `700 16px ${font}`;
  ctx.textAlign = 'center';
  drawText(ctx, `SHINY ★  ·  NO. ${String(card.id).padStart(4, '0')}  ·  ${card.genus}  ·  ${collection.setCode}`, CARD_W / 2, 718, '#FDE68A', 4);

  let y = 768;
  const left = 84, right = 966, w = right - left;
  card.attacks.slice(0, 2).forEach((atk) => {
    const cy = y + 24;
    atk.cost.forEach((e, i) => drawOrb(ctx, left + 18 + i * 44, cy, 18, e));
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = `800 42px ${font}`;
    drawText(ctx, atk.damage, right, cy, '#FEF08A', 6);
    ctx.textAlign = 'left';
    ctx.font = `800 32px ${font}`;
    drawText(ctx, atk.name, Math.max(left + 148, left + atk.cost.length * 44 + 16), cy, '#FFFFFF', 6);
    ctx.font = `600 22px ${font}`;
    ctx.textBaseline = 'alphabetic';
    wrapLines(ctx, atk.description, w, 2).forEach((l, i) => drawText(ctx, l, left, cy + 50 + i * 28, '#E2E8F0', 4));
    y += 155;
  });

  // Weakness / Retreat
  rrect(ctx, 72, 1188, 906, 52, 12);
  ctx.fillStyle = 'rgba(15,23,42,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FDE68A';
  ctx.font = `700 17px ${font}`;
  ctx.fillText('weakness', 96, 1214);
  if (card.weakness) drawOrb(ctx, 204, 1214, 14, card.weakness);
  ctx.fillText('retreat cost', 660, 1214);
  for (let i = 0; i < card.retreat; i++) drawOrb(ctx, 790 + i * 36, 1214, 14, 'colorless');

  // Gold Star Rule bar
  rrect(ctx, 72, 1264, 906, 86, 12);
  ctx.fillStyle = 'rgba(8,12,22,0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
  ctx.stroke();
  ctx.fillStyle = '#FDE047';
  ctx.font = `700 18px ${font}`;
  ctx.fillText('Pokémon ★ rule:', 96, 1294);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `600 18px ${font}`;
  ctx.fillText("You can't have more than 1 Pokémon ★ in your deck.", 96, 1326);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FDE047';
  ctx.fillText(`${100}/101 ★`, 954, 1326);

  return canvas;
}

// Render the same collectible layout using only bundled artwork for the tour.
export function TourReverse({ atlas, index }) {
  const ref = useRef(null);
  useEffect(() => {
    const item = atlas.items[index];
    if (!item) return;
    const size = atlas.canvas.width / atlas.cols;
    const tile = document.createElement('canvas');
    tile.width = tile.height = size;
    tile.getContext('2d').drawImage(atlas.canvas, index % atlas.cols * size,
      Math.floor(index / atlas.cols) * size, size, size, 0, 0, size, size);
    const card = buildFallbackCard(item.id, item.formattedName);
    card.energyType = RAW_TO_TCG[item.types?.[0]] || 'colorless';
    const rendered = renderCardFront(card, tile, null);
    const canvas = ref.current;
    canvas.getContext('2d').drawImage(rendered, 0, 0, canvas.width, canvas.height);
  }, [atlas, index]);
  return <canvas className="tour-card-back" width="318" height="445" ref={ref} />;
}

function renderCardFront(card, artImg, preEvoImg, collection = CARD_COLLECTIONS[0]) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');

  if (collection.id === 'base-1999') return renderVintageBase1999(canvas, ctx, card, artImg, preEvoImg, collection);
  if (collection.id === 'gold-star') return renderGoldStarCard(canvas, ctx, card, artImg, collection);

  const t = THEMES[card.energyType] || THEMES.colorless;
  const font = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const isIR = collection.id === 'ir-art';
  const isGold = collection.id === 'hyper-gold';
  const isVmax = collection.id === 'vmax-alt';
  const isTera = collection.id === 'tera-ex';
  const isGX = collection.id === 'gx-rainbow';
  const borderPx = isIR ? 20 : BORDER;
  const stops = collection.frameStops || ['#E4E9F1', '#C8D0DC', '#EFF3F8'];

  const frameGrad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  frameGrad.addColorStop(0, stops[0]);
  frameGrad.addColorStop(0.5, stops[1]);
  frameGrad.addColorStop(1, stops[2]);
  ctx.fillStyle = frameGrad;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Faceted Diamond-Crystal Border for Tera ex
  if (isTera) {
    const prism = ['#BAE6FD', '#FBCFE8', '#FDE68A', '#DDD6FE', '#A7F3D0', '#FFFFFF'];
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = prism[i % prism.length];
      ctx.globalAlpha = 0.42;
      const yPos = i * (CARD_H / 42);
      ctx.beginPath();
      ctx.moveTo(0, yPos);
      ctx.lineTo(borderPx + 10, yPos + 18);
      ctx.lineTo(0, yPos + 38);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(CARD_W, yPos + 18);
      ctx.lineTo(CARD_W - borderPx - 10, yPos);
      ctx.lineTo(CARD_W, yPos + 42);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const ix = borderPx, iy = borderPx, iw = CARD_W - borderPx * 2, ih = CARD_H - borderPx * 2;
  ctx.save();
  rrect(ctx, ix, iy, iw, ih, isIR ? 26 : 24);
  ctx.clip();

  const sky = ctx.createLinearGradient(ix, iy, ix, iy + ih);
  if (isGX) {
    // Full Pastel-Rainbow Sun & Moon Secret Rare cardstock
    sky.addColorStop(0, '#FBCFE8');
    sky.addColorStop(0.24, '#FDE68A');
    sky.addColorStop(0.48, '#A7F3D0');
    sky.addColorStop(0.72, '#BAE6FD');
    sky.addColorStop(1, '#DDD6FE');
  } else if (isGold) {
    sky.addColorStop(0, '#451A03');
    sky.addColorStop(0.35, '#92400E');
    sky.addColorStop(0.65, '#D97706');
    sky.addColorStop(1, '#291504');
  } else if (isVmax) {
    sky.addColorStop(0, '#070919');
    sky.addColorStop(0.38, '#1E1B4B');
    sky.addColorStop(0.7, '#4C1D95');
    sky.addColorStop(1, '#0B0F1A');
  } else if (isTera) {
    sky.addColorStop(0, '#0C142B');
    sky.addColorStop(0.36, '#1E3A5F');
    sky.addColorStop(0.68, '#4C2A68');
    sky.addColorStop(1, '#0A0F1D');
  } else {
    sky.addColorStop(0, t.sky1);
    sky.addColorStop(0.36, t.sky2);
    sky.addColorStop(0.62, t.sky3);
    sky.addColorStop(1, t.near);
  }
  ctx.fillStyle = sky;
  ctx.fillRect(ix, iy, iw, ih);

  const cx = CARD_W / 2, heroY = isTera ? 492 : 468;
  const aura = ctx.createRadialGradient(cx, heroY, 30, cx, heroY, 470);
  aura.addColorStop(0, isGX ? '#FFFFFFCC' : '#FFFFFFAA');
  aura.addColorStop(0.36, isGold ? 'rgba(253,224,71,0.58)' : isVmax ? 'rgba(244,63,94,0.45)' : t.aura);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(ix, iy, iw, ih);

  if (isTera) {
    // Terastal crystal polygon rays
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 18; i++) {
      const ang = (i * Math.PI) / 9;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 70, heroY + Math.sin(ang) * 70);
      ctx.lineTo(cx + Math.cos(ang) * 640, heroY + Math.sin(ang) * 640);
      ctx.stroke();
    }
  } else if (isVmax) {
    // Glowing Moonbreon / VMAX nebula crescent + star specks
    ctx.beginPath();
    ctx.arc(cx + 190, 260, 82, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
    ctx.fill();
  }

  // Concentric engraved fingerprint contour rings
  ctx.strokeStyle = isGold ? 'rgba(254,240,138,0.18)' : isGX ? 'rgba(255,255,255,0.26)' : 'rgba(255,255,255,0.08)';
  ctx.lineWidth = isGold ? 2.0 : 1.6;
  for (let r = 80; r < 950; r += 16) {
    ctx.beginPath();
    ctx.ellipse(cx, heroY, r * 1.06, r * 0.78, 0.14, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (artImg) {
    const s = Math.min((isIR ? 680 : 640) / (artImg.naturalWidth || artImg.width), (isIR ? 620 : 580) / (artImg.naturalHeight || artImg.height));
    const dw = (artImg.naturalWidth || artImg.width) * s, dh = (artImg.naturalHeight || artImg.height) * s;
    ctx.save();
    ctx.shadowColor = isGX ? 'rgba(15,23,42,0.38)' : 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    ctx.drawImage(artImg, cx - dw / 2, heroY - dh / 2 + 10, dw, dh);
    ctx.restore();
  }

  const bottomScrim = ctx.createLinearGradient(0, isIR ? 760 : 680, 0, CARD_H - borderPx);
  bottomScrim.addColorStop(0, 'rgba(7,10,18,0)');
  bottomScrim.addColorStop(0.32, isGX ? 'rgba(15,23,42,0.52)' : 'rgba(7,10,18,0.74)');
  bottomScrim.addColorStop(1, isGX ? 'rgba(15,23,42,0.78)' : 'rgba(5,8,15,0.92)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(ix, isIR ? 760 : 680, iw, CARD_H - borderPx - (isIR ? 760 : 680));
  ctx.restore();

  // Stage Badge
  ctx.fillStyle = isVmax ? '#BE123C' : isGX ? '#1E293B' : isGold ? '#FEF08A' : '#EEF2F7';
  rrect(ctx, 50, 56, 138, 38, isGX ? 4 : 8);
  ctx.fill();
  ctx.fillStyle = isVmax || isGX ? '#FFFFFF' : '#111621';
  ctx.font = `italic 800 20px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isVmax ? 'VMAX' : card.stage, 119, 76);

  if ((card.evolvesFrom && preEvoImg) || isVmax) {
    const evoLabel = isVmax ? `Evolves from ${card.name} V` : `Evolves from ${card.evolvesFrom}`;
    ctx.font = `italic 700 18px ${font}`;
    ctx.textAlign = 'left';
    drawText(ctx, evoLabel, 202, 66, '#E2E8F0', 4);
    const evoImg = isVmax ? artImg : preEvoImg;
    if (evoImg) {
      rrect(ctx, 52, 108, 88, 78, 12);
      ctx.fillStyle = '#19253B';
      ctx.fill();
      ctx.strokeStyle = isGold ? '#FDE047' : '#FFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.drawImage(evoImg, 60, 114, 72, 66);
    }
  }

  const displayedHp = isIR ? card.baseHp : isVmax ? Math.min(340, card.hp + 40) : card.hp;
  drawOrb(ctx, 956, 94, 32, card.energyType);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `800 56px ${font}`;
  drawText(ctx, String(displayedHp), 908, 112, isGold ? '#FEF08A' : '#FFFFFF', 7);
  const hpW = ctx.measureText(String(displayedHp)).width;
  ctx.font = `800 22px ${font}`;
  drawText(ctx, 'HP', 908 - hpW - 8, 112, '#E2E8F0', 5);

  ctx.textAlign = 'left';
  ctx.font = `800 48px ${font}`;
  drawText(ctx, card.name, 202, 114, '#FFFFFF', 7);
  if (collection.exBadge) {
    const nameW = ctx.measureText(card.name).width;
    ctx.font = `italic 800 40px ${font}`;
    drawText(ctx, collection.exBadge, 202 + nameW + 12, 114, collection.exColor || '#FDE047', 8);
  }

  // Tera ex top crystal rule banner
  if (isTera) {
    rrect(ctx, 74, 138, 902, 48, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fill();
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 17px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Tera: As long as this Pokémon is on your Bench, prevent all damage done to this Pokémon by attacks.', cx, 162);
  }

  if (!isIR) {
    ctx.font = `600 16px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    drawText(ctx, `NO. ${String(card.id).padStart(4, '0')}  ·  ${card.genus}  ·  HT ${card.height}  ·  WT ${card.weight}`, cx, 748, '#E2E8F0', 3.5);
  }

  let y = isIR ? 830 : 796;
  const left = 74, right = 976, w = right - left;

  if (card.ability && !isGX) {
    rrect(ctx, left, y, 134, 34, 17);
    ctx.fillStyle = '#B91C1C';
    ctx.fill();
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FFF';
    ctx.font = `italic 800 19px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Ability', left + 67, y + 18);

    ctx.textAlign = 'left';
    ctx.font = `800 32px ${font}`;
    drawText(ctx, card.ability.name, left + 152, y + 18, '#FCA5A5', 6);

    ctx.font = `600 22px ${font}`;
    ctx.textBaseline = 'alphabetic';
    const abLines = wrapLines(ctx, card.ability.description, w, 2);
    abLines.forEach((l, i) => drawText(ctx, l, left, y + 66 + i * 29, '#F8FAFC', 4));
    y += 126;
  }

  card.attacks.slice(0, 2).forEach((atk, idx) => {
    const isGxMove = isGX && idx === 1;
    if (isGxMove) {
      rrect(ctx, left - 14, y - 10, w + 28, 128, 14);
      const gxBar = ctx.createLinearGradient(left, y, right, y + 120);
      gxBar.addColorStop(0, '#0F172A');
      gxBar.addColorStop(0.5, '#164E63');
      gxBar.addColorStop(1, '#0F172A');
      ctx.fillStyle = gxBar;
      ctx.fill();
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    const cy = y + 24;
    atk.cost.forEach((e, i) => drawOrb(ctx, left + 19 + i * 44, cy, 18, e));
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = `800 42px ${font}`;
    drawText(ctx, atk.damage, right, cy, isGxMove ? '#67E8F9' : '#FFFFFF', 6);

    ctx.textAlign = 'left';
    ctx.font = `800 34px ${font}`;
    const moveLabel = isGxMove ? `${atk.name} GX` : atk.name;
    drawText(ctx, moveLabel, Math.max(left + 150, left + atk.cost.length * 44 + 16), cy, isGxMove ? '#A5F3FC' : '#FFFFFF', 6);

    ctx.font = `600 22px ${font}`;
    ctx.textBaseline = 'alphabetic';
    const moveDesc = isGxMove ? `${atk.description} (You can't use more than 1 GX attack in a game.)` : atk.description;
    wrapLines(ctx, moveDesc, w, 2).forEach((l, i) => drawText(ctx, l, left, cy + 50 + i * 28, '#E2E8F0', 4));
    y += 142;
  });

  rrect(ctx, 66, 1208, 918, 52, 26);
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.fill();
  ctx.strokeStyle = isGold ? 'rgba(253,224,71,0.55)' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `700 17px ${font}`;
  ctx.fillText('weakness', 92, 1234);
  if (card.weakness) {
    drawOrb(ctx, 198, 1234, 14, card.weakness);
    ctx.font = `800 24px ${font}`;
    drawText(ctx, '×2', 222, 1235, '#FFFFFF', 4);
  }
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `700 17px ${font}`;
  ctx.fillText('retreat', 680, 1234);
  for (let i = 0; i < card.retreat; i++) drawOrb(ctx, 765 + i * 36, 1234, 14, 'colorless');

  ctx.font = `800 24px ${font}`;
  drawText(ctx, `${collection.setCode || 'SVP EN'}  ${card.collectorNumber}`, 74, 1344, '#FFFFFF', 4);
  drawText(ctx, collection.stars || '★★', 320, 1344, collection.exColor || '#FDE047', 4);

  if (isIR) {
    // Illustration Rare: clean footer lore without an ex rule box
    ctx.textAlign = 'right';
    ctx.font = `italic 600 18px ${font}`;
    const irLore = card.flavorText || `${card.genus} · Full-Art Illustration Rare`;
    wrapLines(ctx, irLore, 500, 2).forEach((l, i) => drawText(ctx, l, 972, 1316 + i * 26, '#E2E8F0', 4));
  } else {
    const ruleTitle = isVmax ? 'VMAX rule:' : isGX ? 'GX rule:' : 'Pokémon ex rule:';
    const prizeCount = isVmax ? '3' : '2';
    rrect(ctx, 510, 1284, 472, 92, 12);
    ctx.fillStyle = 'rgba(8,12,22,0.82)';
    ctx.fill();
    ctx.strokeStyle = isVmax ? '#FB7185' : isGold ? '#FDE047' : 'rgba(226,232,240,0.5)';
    ctx.stroke();
    ctx.fillStyle = '#F1F5F9';
    ctx.font = `600 17px ${font}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(ruleTitle, 528, 1314);
    ctx.fillText(`When Knocked Out, opponent takes ${prizeCount} Prize cards.`, 528, 1348);
  }

  return canvas;
}

const cardCanvasCache = new Map();
const cardCanvasInflight = new Map();

const cacheKeyFor = (pokemonId, collectionId = CARD_COLLECTIONS[0].id) =>
  `${String(pokemonId).toLowerCase()}:${collectionId}`;

export function getCachedRainbowCardCanvas(pokemonId, collectionId = CARD_COLLECTIONS[0].id) {
  return cardCanvasCache.get(cacheKeyFor(pokemonId, collectionId)) || null;
}

export async function getOrBuildRainbowCardCanvas(
  pokemonId,
  collectionId = CARD_COLLECTIONS[0].id,
  fallbackName = ''
) {
  const collection = getCollectionMeta(collectionId);
  const key = cacheKeyFor(pokemonId, collection.id);
  if (cardCanvasCache.has(key)) return cardCanvasCache.get(key);
  if (cardCanvasInflight.has(key)) return cardCanvasInflight.get(key);

  const task = (async () => {
    // Begin artwork requests alongside metadata, before the first flip.
    const metadata = fetchPokemonCardData(pokemonId, fallbackName);
    const id = Number(pokemonId) || (await metadata).id;
    const [card, primaryArt, fallbackArt, preEvo] = await Promise.all([
      metadata,
      loadImg(artworkUrl(id, collection.shiny)),
      collection.shiny ? loadImg(artworkUrl(id, false)) : null,
      metadata.then(data => data.evolvesFromId ? loadImg(artworkUrl(data.evolvesFromId, false)) : null),
    ]);
    const canvas = renderCardFront(card, primaryArt || fallbackArt, preEvo, collection);
    if (cardCanvasCache.size > 48) {
      const oldest = cardCanvasCache.keys().next().value;
      if (oldest !== undefined) cardCanvasCache.delete(oldest);
    }
    cardCanvasCache.set(key, canvas);
    return canvas;
  })();

  cardCanvasInflight.set(key, task);
  try {
    return await task;
  } finally {
    cardCanvasInflight.delete(key);
  }
}

export function prefetchPokemonRainbowCard(
  pokemonId,
  collectionId = CARD_COLLECTIONS[0].id,
  fallbackName = ''
) {
  if (!pokemonId) return;
  getOrBuildRainbowCardCanvas(pokemonId, collectionId, fallbackName).catch(() => {});
}

export async function downloadPokemonRainbowCardPng(
  pokemonId,
  collectionId = CARD_COLLECTIONS[0].id,
  fallbackName = 'pokemon'
) {
  const collection = getCollectionMeta(collectionId);
  const srcCanvas = await getOrBuildRainbowCardCanvas(pokemonId, collection.id);

  const out = document.createElement('canvas');
  out.width = CARD_W;
  out.height = CARD_H;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.save();
  rrect(ctx, 0, 0, CARD_W, CARD_H, 48);
  ctx.clip();
  ctx.drawImage(srcCanvas, 0, 0, CARD_W, CARD_H);

  // Subtle baked holographic sheen matching the active collection
  const sheen = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  if (collection.id === 'hyper-gold' || collection.id === 'gold-star') {
    sheen.addColorStop(0.15, 'rgba(254, 240, 138, 0.0)');
    sheen.addColorStop(0.45, 'rgba(251, 191, 36, 0.14)');
    sheen.addColorStop(0.75, 'rgba(255, 255, 255, 0.08)');
    sheen.addColorStop(0.95, 'rgba(254, 240, 138, 0.0)');
  } else if (collection.id === 'base-1999') {
    sheen.addColorStop(0.18, 'rgba(255, 255, 255, 0.0)');
    sheen.addColorStop(0.50, 'rgba(254, 249, 195, 0.09)');
    sheen.addColorStop(0.82, 'rgba(255, 255, 255, 0.0)');
  } else {
    sheen.addColorStop(0.12, 'rgba(255, 255, 255, 0.0)');
    sheen.addColorStop(0.32, 'rgba(255, 118, 200, 0.10)');
    sheen.addColorStop(0.50, 'rgba(110, 231, 255, 0.10)');
    sheen.addColorStop(0.68, 'rgba(253, 224, 71, 0.09)');
    sheen.addColorStop(0.88, 'rgba(255, 255, 255, 0.0)');
  }
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.restore();

  const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG export failed');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = String(fallbackName || pokemonId)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  link.href = url;
  link.download = `${slug || 'pokemon'}-${collection.id}-card.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

let cachedBack = null;
function renderCardBack() {
  if (cachedBack) return cachedBack;
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const ctx = c.getContext('2d');
  const cx = CARD_W / 2, cy = CARD_H / 2;

  ctx.fillStyle = '#143375';
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  rrect(ctx, 44, 44, CARD_W - 88, CARD_H - 88, 24);
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 780);
  bg.addColorStop(0, '#60B8FF');
  bg.addColorStop(0.5, '#1D4ED8');
  bg.addColorStop(1, '#081840');
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.22);
  ctx.beginPath(); ctx.arc(0, 0, 195, Math.PI, 0); ctx.fillStyle = '#DC2626'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 195, 0, Math.PI); ctx.fillStyle = '#F8FAFC'; ctx.fill();
  ctx.fillStyle = '#0F172A'; ctx.fillRect(-195, -20, 390, 40);
  ctx.beginPath(); ctx.arc(0, 0, 195, 0, Math.PI * 2); ctx.lineWidth = 14; ctx.strokeStyle = '#0F172A'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.fillStyle = '#0F172A'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fillStyle = '#FFF'; ctx.fill();
  ctx.restore();

  cachedBack = c.toDataURL('image/png');
  return cachedBack;
}

/* ============================================================================
   4. RAINBOW-ONLY WEBGL2 SHADER (सिर्फ Rainbow Foil + Sparkling Border + 3D Tilt)
   ============================================================================ */
const VERT = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uArt;
uniform vec2 uSize, uTilt, uLight;
uniform float uAspect, uDistance, uIntensity, uEdge, uFrame, uRadius, uGlare, uReady;
uniform int uMode;
out vec4 outColor;
const float TAU = 6.28318530718;

float hash(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 17.31)); }

vec3 hue(float t) {
  t = abs(fract(t * 0.5) * 2.0 - 1.0);
  vec3 c = mix(vec3(0.1, 0.25, 1.0), vec3(0.0, 0.85, 1.0), smoothstep(0.0, 0.25, t));
  c = mix(c, vec3(0.25, 1.0, 0.2), smoothstep(0.25, 0.45, t));
  c = mix(c, vec3(1.0, 0.92, 0.05), smoothstep(0.45, 0.65, t));
  c = mix(c, vec3(1.0, 0.45, 0.05), smoothstep(0.65, 0.85, t));
  return mix(c, vec3(0.95, 0.12, 0.3), smoothstep(0.85, 1.0, t));
}

vec3 sparkles(vec2 p, vec3 halfway, vec2 sweep, float awake) {
  vec2 g = p * 62.0;
  vec2 cell = floor(g);
  vec2 d = fract(g) - 0.5 - (hash2(cell) - 0.5) * 0.36;
  float spin = hash(cell + 3.0) * TAU;
  d = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * d;
  vec2 a = abs(d);
  float hex = max(a.x * 0.866 + a.y * 0.5, a.y);
  float piece = smoothstep(0.32, 0.24, hex) * step(0.42, hash(cell + 4.0));
  vec3 facet = normalize(vec3((hash2(cell + 6.0) - 0.5) * 0.9, 1.0));
  float flash = pow(max(dot(facet, halfway), 0.0), 6.0);
  vec3 tint = hue(dot(sweep, vec2(0.8, 0.6)) * 1.1 + hash(cell + 8.0) * 0.5);
  return piece * tint * (0.3 + 1.6 * flash) * awake;
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x / uSize.x, 1.0 - gl_FragCoord.y / uSize.y);
  vec2 p = vec2(uv.x, uv.y * uAspect);
  vec2 center = vec2(0.5, 0.5 * uAspect);
  vec2 q = abs(p - center) - center + uRadius;
  float outside = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float pixel = 1.0 / uSize.x;
  float alpha = clamp(0.5 - outside / pixel, 0.0, 1.0);
  vec4 sampled = texture(uArt, uv);
  if (uReady > 0.5) alpha *= sampled.a;
  if (alpha <= 0.0) { outColor = vec4(0.0); return; }

  vec3 art = uReady > 0.5 ? pow(sampled.rgb, vec3(2.2)) : vec3(0.12);
  mat3 rx = mat3(1.0, 0.0, 0.0, 0.0, cos(uTilt.x), sin(uTilt.x), 0.0, -sin(uTilt.x), cos(uTilt.x));
  mat3 ry = mat3(cos(uTilt.y), 0.0, -sin(uTilt.y), 0.0, 1.0, 0.0, sin(uTilt.y), 0.0, cos(uTilt.y));
  mat3 turn = rx * ry;
  vec3 world = turn * vec3(p - center, 0.0);
  vec3 view = normalize(transpose(turn) * (vec3(0.0, 0.0, uDistance) - world));
  vec3 lamp = vec3((uLight - 0.5) * vec2(1.1, 1.1 * uAspect), 0.9);
  vec3 light = normalize(transpose(turn) * (lamp - world));
  vec3 halfway = normalize(light + view);
  vec2 sweep = light.xy + view.xy;
  float sheen = pow(max(halfway.z, 0.0), 10.0);
  float shine = pow(max(halfway.z, 0.0), 80.0);
  float frame = 1.0 - smoothstep(uFrame - pixel, uFrame + pixel, -outside);

  float grain = 0.88 + 0.12 * hash(floor(p * 680.0));
  float phase = dot(sweep, vec2(0.8, 0.6)) * 2.0 + (p.x * 0.48 + p.y * 0.34);
  vec3 prismTint = hue(phase);
  float tilted = smoothstep(0.02, 0.22, length(sin(uTilt)));
  float awake = mix(0.16, 0.78, tilted);
  float textGuard = mix(1.0, 0.34, smoothstep(0.50, 0.60, uv.y) * (1.0 - smoothstep(0.92, 0.96, uv.y)));
  float band = 0.24 + 0.76 * smoothstep(0.3, 0.95, 0.5 + 0.5 * cos(phase * TAU * 0.5 + 1.2));

  vec3 foil = prismTint;
  float pat = 1.0;
  float regionMask = 1.0 - frame;
  if (uMode == 1) {
    // Hyper Rare (Full Gold Card): 24K gold etched fingerprint foil
    float etch = 0.65 + 0.35 * smoothstep(0.2, 0.8, abs(fract((p.x * 0.6 + p.y) * 120.0) - 0.5) * 2.0);
    foil = mix(vec3(1.0, 0.82, 0.32), prismTint, 0.28);
    pat = etch;
  } else if (uMode == 3) {
    // Sun & Moon GX Rainbow Rare: pearlescent wave embossed texture
    float wave = 0.62 + 0.38 * sin((p.x * 16.0 - p.y * 12.0) * 6.0);
    foil = mix(prismTint, vec3(0.95, 0.88, 1.0), 0.25);
    pat = wave;
  } else if (uMode == 4) {
    // Tera ex Crystal: geometric faceted prism rays
    vec2 dp = p - vec2(0.5, 0.42 * uAspect);
    float ang = atan(dp.y, dp.x);
    float rays = 0.55 + 0.45 * smoothstep(0.3, 0.7, abs(fract(ang / TAU * 42.0) - 0.5) * 2.0);
    foil = mix(vec3(0.7, 0.96, 1.0), prismTint, 0.75);
    pat = rays;
  } else if (uMode == 5) {
    // 1999 Vintage Base Set Holo: cosmos holo stays inside the picture window!
    vec2 winQ = abs(uv - vec2(0.5, 0.295)) - vec2(0.41, 0.185);
    float inBox = 1.0 - smoothstep(-0.006, 0.008, max(winQ.x, winQ.y));
    vec2 cg = p / 0.14;
    vec2 cid = floor(cg);
    float orb = smoothstep(0.32, 0.08, length(cg - cid - 0.5 - (hash2(cid) - 0.5) * 0.5)) * step(0.45, hash(cid + 3.0));
    foil = mix(prismTint, vec3(1.0, 0.9, 0.45), 0.35);
    pat = 0.45 + 0.9 * orb;
    regionMask = inBox;
  } else if (uMode == 6) {
    // Vintage Gold Star: EX-era golden stardust inside picture box + border
    vec2 winQ = abs(uv - vec2(0.5, 0.285)) - vec2(0.41, 0.175);
    float inBox = 1.0 - smoothstep(-0.006, 0.008, max(winQ.x, winQ.y));
    foil = mix(vec3(1.0, 0.86, 0.38), prismTint, 0.4);
    pat = 0.7 + 0.5 * inBox;
    regionMask = max(inBox, frame);
  } else if (uMode == 7) {
    // Sword & Shield VMAX Alt Art: diagonal crosshatch texture
    float hatch = 0.65 + 0.35 * sin((p.x + p.y) * 220.0) * sin((p.x - p.y) * 220.0);
    foil = mix(prismTint, vec3(1.0, 0.45, 0.65), 0.25);
    pat = hatch;
  }

  foil *= (1.06 + 0.24 * sheen);
  float strength = uIntensity * grain * pat * regionMask * awake * textGuard;

  vec3 color = 1.0 - (1.0 - art) * (1.0 - clamp(foil * 0.34 * band * strength, 0.0, 1.0));
  vec3 edgeColor = uMode == 1 ? mix(vec3(1.0, 0.82, 0.36), sparkles(p, halfway, sweep, mix(0.45, 0.95, tilted)), 0.45)
                              : sparkles(p, halfway, sweep, mix(0.45, 0.95, tilted));
  color += edgeColor * uEdge * frame;
  color += (uMode == 1 ? vec3(1.0, 0.86, 0.48) : vec3(0.88, 0.9, 0.94)) * sheen * 0.11 * frame;
  color += vec3(sheen * 0.045 + shine * 0.18) * uGlare * mix(1.0, 0.5, 1.0 - textGuard);
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
  outColor = vec4(color * alpha, alpha);
}`;

/* ============================================================================
   5. MAIN COPY-PASTE COMPONENT: <PokemonRainbowCard pokemonId={25} />
   ============================================================================ */
export { fetchPokemonCardData };

const stepSpring = (state, key, target, omega, zeta, dt) => {
  const velKey = `v${key}`;
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    state[velKey] += (omega * omega * (target - state[key]) - 2 * zeta * omega * state[velKey]) * h;
    state[key] += state[velKey] * h;
  }
  const settled = Math.abs(target - state[key]) < 0.002 && Math.abs(state[velKey]) < 0.015;
  if (settled) {
    state[key] = target;
    state[velKey] = 0;
  }
  return !settled;
};

export default function PokemonRainbowCard({
  pokemonId,
  pokemonName = '',
  collectionId = CARD_COLLECTIONS[0].id,
  width = 360,
  radius = 22,
  frontContent = null,
  preview,
  returning = false,
  flipped: controlledFlipped,
  onFlipChange,
}) {
  const [backImg, setBackImg] = useState('');
  const [innerFlipped, setInnerFlipped] = useState(false);
  const [loadedKey, setLoadedKey] = useState(null);
  const [flatImage, setFlatImage] = useState(null);
  const isControlled = typeof controlledFlipped === 'boolean';
  const flipped = isControlled ? controlledFlipped : innerFlipped;

  const rotorRef = useRef(null);
  const shadowRef = useRef(null);
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5, inside: false });
  const pressRef = useRef({ active: false, x: 0, y: 0, moved: false });
  const flipRef = useRef(false);
  const loadTexRef = useRef(null);
  const wakeRef = useRef(null);
  const ensureGlRef = useRef(null);
  const hasCustomFront = Boolean(frontContent);
  const collection = getCollectionMeta(collectionId);
  const imageKey = cacheKeyFor(pokemonId, collection.id);
  const ready = loadedKey === imageKey;
  const configRef = useRef({ hasCustomFront, radius, collection });
  configRef.current = { hasCustomFront, radius, collection, returning };

  useEffect(() => {
    flipRef.current = flipped;
    if (flipped) ensureGlRef.current?.();
    wakeRef.current?.();
  }, [flipped]);

  useEffect(() => {
    let active = true;
    const cached = getCachedRainbowCardCanvas(pokemonId, collection.id);
    if (!hasCustomFront) setBackImg(renderCardBack());

    if (cached) {
      loadTexRef.current?.(cached, imageKey);
    } else {
      getOrBuildRainbowCardCanvas(pokemonId, collection.id, pokemonName)
        .then((cardCanvas) => {
          if (!active) return;
          loadTexRef.current?.(cardCanvas, imageKey);
        })
        .catch((err) => {
          console.error('Failed to load Pokémon card:', err);
        });
    }

    return () => { active = false; };
  }, [pokemonId, pokemonName, collection.id, hasCustomFront, imageKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const rotor = rotorRef.current;
    if (!canvas || !rotor) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let pendingKey = null;
    let noGl = false;
    let gl = null, program = null, texture = null, buffer = null, texReady = false, pendingCanvas = null;
    const u = {};

    const ensureGl = () => {
      if (gl || !alive) return Boolean(program);
      gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true });
      if (!gl) {
        noGl = true;
        if (pendingCanvas) loadTexRef.current(pendingCanvas, pendingKey);
        return false;
      }
      const compile = (type, src) => {
        const s = gl.createShader(type);
        if (!s) return null;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
        gl.deleteShader(s);
        return null;
      };
      const vs = compile(gl.VERTEX_SHADER, VERT);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG);
      if (vs && fs) {
        program = gl.createProgram();
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.bindAttribLocation(program, 0, 'position');
        gl.linkProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
          gl.deleteProgram(program);
          program = null;
        }
      }
      if (program) {
        buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
        for (const k of ['uArt','uSize','uAspect','uTilt','uLight','uDistance','uIntensity','uEdge','uFrame','uRadius','uGlare','uReady','uMode']) {
          u[k] = gl.getUniformLocation(program, k);
        }
        if (pendingCanvas) {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pendingCanvas);
          texReady = true;
          setLoadedKey(pendingKey);
          pendingCanvas = null;
        }
      }
      return Boolean(program);
    };

    const st = {
      tx: 0, vtx: 0,
      ty: 0, vty: 0,
      lx: 0.36, vlx: 0,
      ly: 0.26, vly: 0,
      lift: 1, vlift: 0,
      turn: 0, vturn: 0,
      clock: 0,
    };
    let raf = 0, last = performance.now(), alive = true;

    const draw = () => {
      if (!ensureGl() || !gl || !program || !canvas.width || !canvas.height) return;
      const cfg = configRef.current;
      const colMeta = cfg.collection || CARD_COLLECTIONS[0];
      const faceTurn = cfg.hasCustomFront ? st.turn - 180 : st.turn;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(u.uArt, 0);
      gl.uniform2f(u.uSize, canvas.width, canvas.height);
      gl.uniform1f(u.uAspect, canvas.height / canvas.width);
      gl.uniform2f(u.uTilt, (st.tx * Math.PI) / 180, ((st.ty + faceTurn) * Math.PI) / 180);
      gl.uniform2f(u.uLight, st.lx, st.ly);
      gl.uniform1f(u.uDistance, 1100 / Math.max(1, canvas.clientWidth));
      gl.uniform1f(u.uIntensity, colMeta.intensity ?? 0.40);
      gl.uniform1f(u.uEdge, colMeta.edge ?? 0.72);
      gl.uniform1f(u.uFrame, colMeta.frame ?? 0.036);
      gl.uniform1f(u.uRadius, (cfg.radius ?? 22) / Math.max(1, canvas.clientWidth));
      gl.uniform1f(u.uGlare, colMeta.glare ?? 0.34);
      gl.uniform1f(u.uReady, texReady ? 1 : 0);
      gl.uniform1i(u.uMode, colMeta.shaderMode ?? 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const tick = (now) => {
      raf = 0;
      // The modal moves the whole stage. Keep the last foil frame on the GPU.
      if (!alive || document.hidden || configRef.current.returning) return;
      const dt = Math.min(0.05, Math.max(1 / 240, (now - last) / 1000));
      last = now;
      const cfg = configRef.current;
      const p = pointerRef.current;
      const targetTurn = flipRef.current ? 180 : 0;
      if (reduce) st.turn = targetTurn;
      const cosTurn = Math.cos(((st.ty + st.turn) * Math.PI) / 180);
      const rainbowVisible = cfg.hasCustomFront ? cosTurn < 0.08 : cosTurn > -0.08;

      let gx = 0, gy = 0, lx = 0.5, ly = 0.35, lift = 1;
      if (!reduce && p.inside) {
        gx = (0.5 - p.y) * 26;
        gy = (p.x - 0.5) * 26;
        lx = p.x;
        ly = p.y;
        lift = 1.032;
      } else if (!reduce && rainbowVisible) {
        st.clock += dt;
        gx = Math.sin(st.clock * 0.7) * 3.8;
        gy = Math.sin(st.clock * 0.53 + 1.2) * 5.2;
        lx = 0.5 + Math.sin(st.clock * 0.45) * 0.38;
        ly = 0.38 + Math.sin(st.clock * 0.35) * 0.28;
      }

      let busy = false;
      busy = stepSpring(st, 'tx', gx, 13, 0.88, dt) || busy;
      busy = stepSpring(st, 'ty', gy, 13, 0.88, dt) || busy;
      busy = stepSpring(st, 'lx', lx, 16, 0.92, dt) || busy;
      busy = stepSpring(st, 'ly', ly, 16, 0.92, dt) || busy;
      busy = stepSpring(st, 'lift', lift, 19, 0.90, dt) || busy;
      busy = stepSpring(st, 'turn', targetTurn, 9.2, 0.80, dt) || busy;

      rotor.style.transform = `perspective(1100px) scale(${st.lift.toFixed(4)}) rotateX(${st.tx.toFixed(3)}deg) rotateY(${(st.ty + st.turn).toFixed(3)}deg)`;
      const radX = (st.tx * Math.PI) / 180;
      const radY = (st.ty * Math.PI) / 180;
      rotor.style.setProperty('--prc-px', Math.sin(radY).toFixed(4));
      rotor.style.setProperty('--prc-py', (-Math.sin(radX)).toFixed(4));
      rotor.style.setProperty('--prc-gx', `${(st.lx * 100).toFixed(2)}%`);
      rotor.style.setProperty('--prc-gy', `${(st.ly * 100).toFixed(2)}%`);
      const energy = Math.min(1, Math.hypot(st.tx, st.ty) / 14);
      rotor.style.setProperty('--prc-glare', ((p.inside ? 0.45 : 0) * Math.max(0.25, energy)).toFixed(3));

      if (shadowRef.current) {
        const turnScale = 0.2 + 0.8 * Math.abs(Math.cos((st.turn * Math.PI) / 180));
        shadowRef.current.style.transform = `translate3d(${(-st.ty * 0.7).toFixed(2)}px, ${(st.tx * 0.7).toFixed(2)}px, 0) scale(${(st.lift * turnScale).toFixed(4)}, ${st.lift.toFixed(4)})`;
      }

      if (rainbowVisible) draw();
      if (busy || (!reduce && rainbowVisible)) {
        raf = requestAnimationFrame(tick);
      }
    };

    const wake = () => {
      if (!raf && alive) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    wakeRef.current = wake;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const nextW = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const nextH = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      const cfg = configRef.current;
      const cosTurn = Math.cos(((st.ty + st.turn) * Math.PI) / 180);
      if (cfg.hasCustomFront ? cosTurn < 0.08 : cosTurn > -0.08) draw();
    };

    loadTexRef.current = (srcCanvas, key) => {
      if (!srcCanvas) return;
      if (noGl) {
        setFlatImage(srcCanvas.toDataURL());
        setLoadedKey(key);
        return;
      }
      if (!gl || !program) {
        pendingKey = key;
        pendingCanvas = srcCanvas;
        return;
      }
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
      texReady = true;
      setLoadedKey(key);
      draw();
      wake();
    };

    const immediate = getCachedRainbowCardCanvas(pokemonId, collection.id);
    if (immediate) {
      pendingCanvas = immediate;
      pendingKey = imageKey;
    }

    ensureGlRef.current = () => {
      if (ensureGl()) {
        const cosTurn = Math.cos(((st.ty + st.turn) * Math.PI) / 180);
        if (configRef.current.hasCustomFront ? cosTurn < 0.08 : cosTurn > -0.08) draw();
        wake();
      }
    };

    // Warm the foil while the front loader is playing.
    const warmGlTimer = setTimeout(() => {
      if (alive && ensureGl() && configRef.current) {
        const cosTurn = Math.cos(((st.ty + st.turn) * Math.PI) / 180);
        if (configRef.current.hasCustomFront ? cosTurn < 0.08 : cosTurn > -0.08) draw();
        wake();
      }
    }, configRef.current.hasCustomFront ? 240 : 0);

    const onVisibility = () => {
      if (!document.hidden) wake();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    document.addEventListener('visibilitychange', onVisibility);
    resize();
    wake();

    return () => {
      alive = false;
      ensureGlRef.current = null;
      clearTimeout(warmGlTimer);
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      if (gl) {
        gl.deleteTexture(texture);
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        // This foil canvas is discarded on close. Keep the shared sweep alive
        // even on browsers with a small WebGL context budget.
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    };
  }, []);

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
      inside: true,
    };
    if (pressRef.current.active && Math.hypot(e.clientX - pressRef.current.x, e.clientY - pressRef.current.y) > 6) {
      pressRef.current.moved = true;
    }
    wakeRef.current?.();
  };

  const onDown = (e) => {
    pressRef.current = { active: true, x: e.clientX, y: e.clientY, moved: false };
  };

  const onUp = () => {
    pressRef.current.active = false;
  };

  const onClick = (e) => {
    e.stopPropagation();
    if (pressRef.current.moved) return;
    const next = !flipped;
    if (!isControlled) setInnerFlipped(next);
    onFlipChange?.(next);
  };

  return (
    <div
      className="prc-card"
      data-ready={ready ? '' : undefined}
      data-flipped={flipped ? '' : undefined}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerMove={onMove}
      onPointerLeave={() => {
        pointerRef.current.inside = false;
        pressRef.current.active = false;
        wakeRef.current?.();
      }}
      onClick={onClick}
      style={{ '--hc-w': `${width}px`, '--hc-radius': `${radius}px` }}
    >
      <span ref={shadowRef} className="prc-card__shadow" />
      <div ref={rotorRef} className="prc-card__rotor">
        {hasCustomFront ? (
          <>
            <div className="prc-card__face">
              {frontContent}
            </div>
            <div className="prc-card__face prc-card__face--back" aria-busy={!ready}>
              {!ready && <div className="foil-preview" aria-label="Loading card">
                <strong>{pokemonName}</strong>
                {preview && <img src={preview} alt="" />}
                <i /><i /><i />
              </div>}
              {ready && flatImage && <img className="prc-card__raw-img" src={flatImage} alt={pokemonName} />}
              <canvas ref={canvasRef} />
              {flipped && <ImageGenerationLoader key={imageKey} ready={ready} />}
            </div>
          </>
        ) : (
          <>
            <div className="prc-card__face">
              <canvas ref={canvasRef} />
            </div>
            <div className="prc-card__face prc-card__face--back">
              {backImg && <img className="prc-card__raw-img" src={backImg} alt="" draggable={false} />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
