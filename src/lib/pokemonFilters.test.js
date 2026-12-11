import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TYPE_COLUMNS,
  TYPE_FILTERS,
  computeTypeCounts,
  findExactPokemonMatch,
  searchPokemonItems
} from './pokemonFilters.js';

const SAMPLE = [
  { id: '1', name: 'bulbasaur', formattedName: 'Bulbasaur', types: ['grass', 'poison'] },
  { id: '4', name: 'charmander', formattedName: 'Charmander', types: ['fire'] },
  { id: '6', name: 'charizard', formattedName: 'Charizard', types: ['fire', 'flying'] },
  { id: '25', name: 'pikachu', formattedName: 'Pikachu', types: ['electric'] },
  { id: '150', name: 'mewtwo', formattedName: 'Mewtwo', types: ['psychic'] }
];

test('TYPE_COLUMNS splits all 18 Pokémon types cleanly into two 9-item columns', () => {
  assert.equal(TYPE_COLUMNS.length, 2);
  assert.equal(TYPE_COLUMNS[0].types.length, 9);
  assert.equal(TYPE_COLUMNS[1].types.length, 9);
  assert.equal(TYPE_FILTERS.length, 19);
});

test('computeTypeCounts counts dual-type Pokémon accurately', () => {
  const counts = computeTypeCounts(SAMPLE);
  assert.equal(counts.all, 5);
  assert.equal(counts.fire, 2);
  assert.equal(counts.grass, 1);
  assert.equal(counts.poison, 1);
  assert.equal(counts.flying, 1);
  assert.equal(counts.dragon, undefined);
});

test('searchPokemonItems prioritizes exact ID and prefix matches', () => {
  const byId = searchPokemonItems(SAMPLE, '#25');
  assert.equal(byId.length, 1);
  assert.equal(byId[0].formattedName, 'Pikachu');

  const byPrefix = searchPokemonItems(SAMPLE, 'char');
  assert.deepEqual(
    byPrefix.map(p => p.formattedName),
    ['Charmander', 'Charizard']
  );

  assert.deepEqual(searchPokemonItems(SAMPLE, '   '), []);
});

test('findExactPokemonMatch resolves leading-zero Dex IDs and names', () => {
  assert.equal(findExactPokemonMatch(SAMPLE, '#0025')?.formattedName, 'Pikachu');
  assert.equal(findExactPokemonMatch(SAMPLE, 'Mewtwo')?.id, '150');
  assert.equal(findExactPokemonMatch(SAMPLE, 'char'), null);
});
