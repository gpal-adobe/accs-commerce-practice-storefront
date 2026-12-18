/* eslint-env node */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));

export function mergeModels(fragments) {
  const merged = { definitions: [], models: [], filters: [] };
  Object.keys(merged).forEach((key) => {
    const ids = new Set();
    fragments.forEach((fragment) => {
      if (!Array.isArray(fragment[key])) throw new Error(`Missing ${key} array in model fragment`);
      fragment[key].forEach((entry) => {
        if (!entry.id || ids.has(entry.id)) throw new Error(`Invalid or duplicate ${key} id: ${entry.id}`);
        ids.add(entry.id);
        merged[key].push(entry);
      });
    });
  });
  return {
    'component-definition.json': {
      groups: [{ title: 'Lab Components', id: 'lab-components', components: merged.definitions }],
    },
    'component-models.json': merged.models,
    'component-filters.json': merged.filters,
  };
}

export async function buildModels() {
  const blocks = await readdir(join(root, 'blocks'), { withFileTypes: true });
  const blockFiles = await Promise.all(blocks.filter((entry) => entry.isDirectory())
    .map(async ({ name }) => {
      const directory = join(root, 'blocks', name);
      const fragment = `_${name}.json`;
      return (await readdir(directory)).includes(fragment) ? join(directory, fragment) : undefined;
    }));
  const baseFiles = (await readdir(join(root, 'models'))).sort()
    .filter((name) => name.startsWith('_') && name.endsWith('.json'))
    .map((name) => join(root, 'models', name));
  const files = [...baseFiles, ...blockFiles.filter(Boolean).sort()];
  const fragments = await Promise.all(files.map(async (file) => JSON.parse(await readFile(file, 'utf8'))));
  const outputs = mergeModels(fragments);
  await Promise.all(Object.entries(outputs)
    .map(([name, value]) => writeFile(join(root, name), `${JSON.stringify(value, null, 2)}\n`)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildModels();
