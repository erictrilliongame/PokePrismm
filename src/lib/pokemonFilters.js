export const TYPE_COLUMNS = [
  {
    id: 'core',
    title: 'Core Elements',
    types: [
      { id: 'fire', label: 'Fire', subtitle: 'Volcanic & blazing species', dot: '#ff6b4a' },
      { id: 'water', label: 'Water', subtitle: 'Oceanic & tidal swimmers', dot: '#4aa3ff' },
      { id: 'grass', label: 'Grass', subtitle: 'Forest & botanical flora', dot: '#56cc72' },
      { id: 'electric', label: 'Electric', subtitle: 'High-voltage storm spark', dot: '#ffd447' },
      { id: 'ice', label: 'Ice', subtitle: 'Glacial & frostborne forms', dot: '#74e0f0' },
      { id: 'ground', label: 'Ground', subtitle: 'Seismic & desert dwellers', dot: '#daaf62' },
      { id: 'rock', label: 'Rock', subtitle: 'Mineral & fossil titans', dot: '#c8b07a' },
      { id: 'flying', label: 'Flying', subtitle: 'Aerial & skyward wings', dot: '#91b4ff' },
      { id: 'normal', label: 'Normal', subtitle: 'Classic & versatile kin', dot: '#d4d4d8' }
    ]
  },
  {
    id: 'mystic',
    title: 'Mystic & Rare',
    types: [
      { id: 'psychic', label: 'Psychic', subtitle: 'Telekinetic & astral minds', dot: '#ff69b4' },
      { id: 'dragon', label: 'Dragon', subtitle: 'Mythic & apex wyrms', dot: '#826cff' },
      { id: 'ghost', label: 'Ghost', subtitle: 'Spectral & shadow wisps', dot: '#a78bfa' },
      { id: 'dark', label: 'Dark', subtitle: 'Nocturnal & umbral hunters', dot: '#9b8bb8' },
      { id: 'fairy', label: 'Fairy', subtitle: 'Fae & starlight charms', dot: '#ff96d2' },
      { id: 'steel', label: 'Steel', subtitle: 'Armored & forged alloys', dot: '#afc0d4' },
      { id: 'fighting', label: 'Fighting', subtitle: 'Martial & aura strikers', dot: '#e65c46' },
      { id: 'poison', label: 'Poison', subtitle: 'Venomous & toxic spores', dot: '#b062eb' },
      { id: 'bug', label: 'Bug', subtitle: 'Carapace & hive swarms', dot: '#9ace44' }
    ]
  }
];

export const ALL_TYPE_OPTION = {
  id: 'all',
  label: 'All Types',
  subtitle: 'Complete holographic Pokémon mosaic',
  dot: '#e2e8f0'
};

export const TYPE_FILTERS = [
  ALL_TYPE_OPTION,
  ...TYPE_COLUMNS.flatMap(col => col.types)
];

export const TYPE_MAP = Object.fromEntries(TYPE_FILTERS.map(t => [t.id, t]));
export const TYPE_COLORS = Object.fromEntries(TYPE_FILTERS.map(t => [t.id, t.dot]));

export function computeTypeCounts(pokemonItems = []) {
  const counts = { all: 0 };
  if (!Array.isArray(pokemonItems)) return counts;
  counts.all = pokemonItems.length;
  for (let i = 0; i < pokemonItems.length; i += 1) {
    const item = pokemonItems[i];
    if (!item || !Array.isArray(item.types)) continue;
    for (let j = 0; j < item.types.length; j += 1) {
      const t = item.types[j];
      counts[t] = (counts[t] || 0) + 1;
    }
  }
  return counts;
}

export function searchPokemonItems(pokemonItems = [], rawQuery = '', limit = 6) {
  const q = String(rawQuery || '').trim().toLowerCase().replace(/^#/, '');
  if (!q || !Array.isArray(pokemonItems) || pokemonItems.length === 0) return [];
  const exactId = /^\d+$/.test(q) ? String(Number(q)) : null;

  const exactList = [];
  const prefixList = [];
  const partialList = [];

  for (let i = 0; i < pokemonItems.length; i += 1) {
    const item = pokemonItems[i];
    if (!item) continue;
    const idStr = String(item.id);
    const nameLower = String(item.formattedName || item.name || '').toLowerCase();
    if (exactId && idStr === exactId) {
      exactList.push(item);
    } else if (nameLower === q) {
      exactList.push(item);
    } else if (nameLower.startsWith(q) || idStr.startsWith(q)) {
      prefixList.push(item);
    } else if (nameLower.includes(q)) {
      partialList.push(item);
    }
  }

  return [...exactList, ...prefixList, ...partialList].slice(0, limit);
}

export function findExactPokemonMatch(pokemonItems = [], rawQuery = '') {
  const cleaned = String(rawQuery || '').trim().toLowerCase().replace(/^#/, '');
  if (!cleaned || !Array.isArray(pokemonItems) || pokemonItems.length === 0) return null;
  const numericCleaned = /^\d+$/.test(cleaned) ? String(Number(cleaned)) : null;
  return (
    pokemonItems.find(item => {
      if (!item) return false;
      const idStr = String(item.id);
      const formatted = String(item.formattedName || '').toLowerCase();
      const rawName = String(item.name || '').toLowerCase();
      return (
        idStr === cleaned ||
        (numericCleaned !== null && idStr === numericCleaned) ||
        formatted === cleaned ||
        rawName === cleaned
      );
    }) || null
  );
}
