/* eslint-env node */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { buildModels, mergeModels } from '../build-models.mjs';

const fragment = JSON.parse(await readFile(
  new URL('../blocks/reassurance-panel/_reassurance-panel.json', import.meta.url),
  'utf8',
));
const section = JSON.parse(await readFile(new URL('../models/_section.json', import.meta.url), 'utf8'));

test('the model creates three repeatable items with image, heading and text fields', () => {
  const [panel, item] = fragment.definitions;
  assert.equal(panel.plugins.da.rows, 3);
  assert.equal(panel.plugins.da.columns, 3);
  assert.equal(item.model, fragment.models[0].id);
  assert.deepEqual(fragment.models[0].fields.map(({ name }) => name), ['image', 'heading', 'text']);
  assert.deepEqual(item.plugins.da.fields.map(({ name }) => name), ['image', 'heading', 'text']);
  assert.deepEqual(fragment.filters[0], {
    id: panel.filter,
    components: [item.id],
  });
  assert.deepEqual(section.filters[0].components, [panel.id]);
});

test('merging generates the exact three root file shapes', () => {
  const outputs = mergeModels([section, fragment]);
  assert.deepEqual(Object.keys(outputs), [
    'component-definition.json', 'component-models.json', 'component-filters.json',
  ]);
  assert.deepEqual(outputs['component-definition.json'].groups[0].components, [
    ...section.definitions, ...fragment.definitions,
  ]);
  assert.deepEqual(outputs['component-models.json'], fragment.models);
  assert.deepEqual(outputs['component-filters.json'], [...section.filters, ...fragment.filters]);
});

test('missing arrays, missing IDs and duplicate IDs fail rather than overwrite output', () => {
  assert.throws(() => mergeModels([{}]), /Missing definitions array/);
  assert.throws(() => mergeModels([{ ...fragment, definitions: [{}] }]), /Invalid or duplicate/);
  assert.throws(() => mergeModels([fragment, fragment]), /duplicate definitions id/);
});

test('the build discovers fragments and persists the expected generated outputs', async () => {
  await buildModels();
  const expected = mergeModels([section, fragment]);
  await Promise.all(Object.entries(expected).map(async ([name, value]) => {
    assert.deepEqual(JSON.parse(await readFile(new URL(`../${name}`, import.meta.url), 'utf8')), value);
  }));
});
