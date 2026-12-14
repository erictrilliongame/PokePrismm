import test from 'node:test';
import assert from 'node:assert/strict';
import { cubePan, cubeCamera, entrance, filterWeight } from './galleryMotion.js';

test('grid changes keep the camera on the same tile at each zoom', () => {
  for (const zoom of [1, 1.5, 2.2, 3.2]) {
    for (const i of [-31, 0, 13]) {
      const size = 76 * zoom;
      const camera = { i, j: -17, dx: -0.3, dy: 0.42 };
      const { x, y } = cubePan(camera, size);
      const result = cubeCamera(x, y, size);
      assert.equal(result.i, i);
      assert.equal(result.j, -17);
      assert.ok(Math.abs(result.dx - camera.dx) < 1e-10);
      assert.ok(Math.abs(result.dy - camera.dy) < 1e-10);
    }
  }
});

test('centre reveals before the edges and all cells finish', () => {
  assert.equal(entrance(0, 0), 0);
  assert.ok(entrance(0.3, 0) > entrance(0.3, 1));
  assert.equal(entrance(1, 1.2), 1);
});

test('filter fades leave the search result visible', () => {
  const filter = { start: 50, matchSet: [0, 0, 1], highlightIdx: 1 };
  assert.equal(filterWeight(filter, 0, 50), 1);
  assert.equal(filterWeight(filter, 0, 170), 0.5);
  assert.equal(filterWeight(filter, 0, 290), 0);
  assert.equal(filterWeight(filter, 1, 290), 1);
  assert.equal(filterWeight(filter, 2, 290), 1);
});

test('a new filter can start at the current brightness', () => {
  const filter = { start: 100, from: [0.25], matchSet: null, highlightIdx: -1 };
  assert.equal(filterWeight(filter, 0, 100), 0.25);
  assert.equal(filterWeight(filter, 0, 340), 1);
});
