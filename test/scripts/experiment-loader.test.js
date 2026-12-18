import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm';

const loaderURL = new URL('../../scripts/experiment-loader.js', import.meta.url);
const source = await readFile(loaderURL, 'utf8');

async function setup({
  metadata = false,
  sections = [],
  url = 'https://preview.example.page/',
  importError,
  eagerError,
  lazyError,
} = {}) {
  const calls = [];
  const errors = [];
  const listeners = new Map();
  const doc = {
    head: { querySelector: () => (metadata ? {} : null) },
    querySelectorAll: () => sections.map((textContent) => ({ textContent })),
  };
  const context = createContext({
    window: {
      location: new URL(url),
      addEventListener: (name, listener) => listeners.set(name, listener),
    },
    console: { error: (...args) => errors.push(args) },
  });
  let imports = 0;
  const module = new SourceTextModule(source, {
    context,
    identifier: loaderURL.href,
    importModuleDynamically: async (specifier) => {
      assert.equal(specifier, '../plugins/experimentation/src/index.js');
      imports += 1;
      if (importError) throw importError;
      const plugin = new SyntheticModule(['loadEager', 'loadLazy'], function initialize() {
        this.setExport('loadEager', async (...args) => {
          calls.push(['eager', ...args]);
          if (eagerError) throw eagerError;
          return 'eager-result';
        });
        this.setExport('loadLazy', async (...args) => {
          calls.push(['lazy', ...args]);
          if (lazyError) throw lazyError;
          return 'lazy-result';
        });
      }, { context });
      await plugin.link(() => {});
      await plugin.evaluate();
      return plugin;
    },
  });
  await module.link(() => {});
  await module.evaluate();
  return {
    loader: module.namespace, doc, calls, errors, listeners, imports: () => imports,
  };
}

test('pages without experiment metadata avoid the eager plugin and answer the panel handshake', async () => {
  const state = await setup({ sections: ['Style'] });
  assert.equal(await state.loader.runExperimentation(state.doc, {}), null);
  assert.equal(state.imports(), 0);
  const replies = [];
  const sender = { postMessage: (...args) => replies.push(args) };
  state.listeners.get('message')({ data: { type: 'unrelated' }, source: sender });
  assert.equal(replies.length, 0);
  state.listeners.get('message')({
    data: { type: 'hlx:experimentation-get-config' }, source: sender,
  });
  assert.equal(replies[0][1], '*');
  assert.deepEqual(JSON.parse(JSON.stringify(replies[0][0])), {
    type: 'hlx:experimentation-config',
    config: { experiments: [], audiences: [], campaigns: [] },
    source: 'no-experiments',
  });
});

test('head metadata forwards the document and configuration to the eager plugin', async () => {
  const state = await setup({ metadata: true });
  const config = { audiences: {} };
  assert.equal(await state.loader.runExperimentation(state.doc, config), 'eager-result');
  assert.deepEqual(state.calls, [['eager', state.doc, config]]);
});

test('section metadata also enables the eager plugin', async () => {
  const state = await setup({ sections: ['Experiment'] });
  assert.equal(await state.loader.runExperimentation(state.doc, {}), 'eager-result');
  assert.equal(state.imports(), 1);
});

test('production skips the lazy simulation bundle for host and origin prodHost formats', async () => {
  await Promise.all(['shop.example.com', 'https://shop.example.com'].map(async (prodHost) => {
    const state = await setup({ url: 'https://shop.example.com/' });
    assert.equal(await state.loader.runExperimentationLazy(state.doc, { prodHost }), null);
    assert.equal(state.imports(), 0);
  }));
});

test('preview, localhost, and explicit non-production contexts enable the lazy plugin', async () => {
  await Promise.all([
    { url: 'https://preview.example.page/', config: {} },
    { url: 'http://localhost:3001/', config: {} },
    { url: 'https://stage.example.com/', config: { isProd: () => false } },
    { url: 'https://stage.example.com/', config: { prodHost: 'shop.example.com' } },
  ].map(async ({ url, config }) => {
    const state = await setup({ url });
    assert.equal(await state.loader.runExperimentationLazy(state.doc, config), 'lazy-result');
    assert.deepEqual(state.calls, [['lazy', state.doc, config]]);
  }));
});

test('eager import and plugin failures are explicitly logged', async () => {
  await Promise.all(['importError', 'eagerError'].map(async (key) => {
    const error = new Error(key);
    const state = await setup({ metadata: true, [key]: error });
    assert.equal(await state.loader.runExperimentation(state.doc, {}), null);
    assert.equal(state.errors[0][0], 'Failed to load experimentation module (eager):');
    assert.equal(state.errors[0][1], error);
  }));
});

test('lazy import and plugin failures are explicitly logged', async () => {
  await Promise.all(['importError', 'lazyError'].map(async (key) => {
    const error = new Error(key);
    const state = await setup({ [key]: error });
    assert.equal(await state.loader.runExperimentationLazy(state.doc, {}), null);
    assert.equal(state.errors[0][0], 'Failed to load experimentation module (lazy):');
    assert.equal(state.errors[0][1], error);
  }));
});
