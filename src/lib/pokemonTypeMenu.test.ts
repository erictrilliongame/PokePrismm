import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPokemonTypeMegaMenuItem } from './pokemonTypeMenu';
import { TYPE_COLUMNS } from './pokemonFilters';

test('all 18 Pokémon types are mapped cleanly with minimal text and no icons', () => {
  const menuItem = buildPokemonTypeMegaMenuItem({
    activeType: 'all',
    typeCounts: { all: 576, fire: 42, water: 78 },
  });

  const renderedItems = (menuItem.subMenus || []).flatMap((col) => col.items);
  const expectedIds = TYPE_COLUMNS.flatMap((col) => col.types.map((t) => t.id));
  assert.equal(renderedItems.length, 18);
  assert.deepEqual(
    renderedItems.map((i) => i.id),
    expectedIds
  );
  for (const item of renderedItems) {
    assert.equal(item.icon, undefined, `expected no icon for type "${item.id}"`);
    assert.equal(item.description, undefined, `expected minimal option text for "${item.id}"`);
  }
});

test('buildPokemonTypeMegaMenuItem produces compact single button and toggles active type', () => {
  let selected = 'all';
  const menuItem = buildPokemonTypeMegaMenuItem({
    activeType: 'all',
    typeCounts: { all: 576, fire: 42, water: 78 },
    onTypeChange: (next) => {
      selected = next;
    },
  });

  assert.equal(menuItem.label, 'Type');
  assert.equal(menuItem.active, false);
  assert.equal(menuItem.headerAction?.label, 'All');
  assert.equal(menuItem.headerAction?.meta, 576);
  assert.equal(menuItem.subMenus?.length, 2);

  const fireItem = menuItem.subMenus?.[0].items.find((i) => i.id === 'fire');
  assert.ok(fireItem);
  assert.equal(fireItem.meta, 42);
  fireItem.onSelect?.();
  assert.equal(selected, 'fire');

  const activeMenuItem = buildPokemonTypeMegaMenuItem({
    activeType: 'fire',
    typeCounts: { all: 576, fire: 42 },
    onTypeChange: (next) => {
      selected = next;
    },
  });
  assert.equal(activeMenuItem.label, 'Fire');
  assert.equal(activeMenuItem.active, true);

  const activeFire = activeMenuItem.subMenus?.[0].items.find((i) => i.id === 'fire');
  activeFire?.onSelect?.();
  assert.equal(selected, 'all');
});
