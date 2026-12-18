import { search } from '@dropins/storefront-product-discovery/api.js';
import { events } from '@dropins/tools/event-bus.js';
import { readBlockConfig } from '../../scripts/aem.js';

import '../../scripts/initializers/search.js';

const MAX_PRODUCTS = 3;
const PARAM = 'compare';
const SEARCH_SCOPE = 'product-compare-bar';

function readSkusFromUrl() {
  const value = new URL(window.location.href).searchParams.get(PARAM) ?? '';
  return value.split(',').map((sku) => sku.trim()).filter(Boolean).slice(0, MAX_PRODUCTS);
}

function writeSkusToUrl(skus) {
  const url = new URL(window.location.href);
  if (skus.length) {
    url.searchParams.set(PARAM, skus.join(','));
  } else {
    url.searchParams.delete(PARAM);
  }
  window.history.replaceState(window.history.state, '', url);
}

async function fetchProducts(skus) {
  if (!skus.length) return [];
  try {
    const { items } = await search(
      { phrase: '', filter: [{ attribute: 'sku', in: skus }], pageSize: skus.length },
      { scope: SEARCH_SCOPE },
    );
    const bySku = new Map((items ?? []).map((item) => [item.sku.toLowerCase(), item]));
    return skus.map((sku) => {
      const item = bySku.get(sku.toLowerCase());
      return { sku, name: item?.name ?? sku, image: item?.images?.[0]?.url };
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('product-compare-bar: could not restore selection', error);
    return skus.map((sku) => ({ sku, name: sku }));
  }
}

export default async function decorate(block) {
  const config = readBlockConfig(block);
  const comparePage = String(config['compare-page'] ?? '').trim();
  if (!comparePage) {
    // eslint-disable-next-line no-console
    console.warn('product-compare-bar: "Compare Page" row is missing or blank; the Compare button is not rendered.');
  }

  block.textContent = '';
  const bar = document.createElement('div');
  bar.className = 'product-compare-bar__strip';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Products selected for comparison');
  block.append(bar);

  let selection = [];

  const render = () => {
    bar.textContent = '';
    block.classList.toggle('product-compare-bar--empty', selection.length === 0);
    // Reserve space so the fixed strip never covers page content
    document.documentElement.classList.toggle('has-compare-bar', selection.length > 0);
    if (!selection.length) return;

    const list = document.createElement('ul');
    list.className = 'product-compare-bar__list';
    selection.forEach((product) => {
      const item = document.createElement('li');
      item.className = 'product-compare-bar__item';
      if (product.image) {
        const img = document.createElement('img');
        img.src = product.image;
        img.alt = '';
        img.width = 48;
        img.height = 48;
        img.loading = 'lazy';
        item.append(img);
      }
      const name = document.createElement('span');
      name.textContent = product.name;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'product-compare-bar__remove';
      remove.setAttribute('aria-label', `Remove ${product.name} from comparison`);
      remove.textContent = '×';
      remove.addEventListener('click', () => {
        selection = selection.filter((selected) => selected.sku !== product.sku);
        writeSkusToUrl(selection.map((selected) => selected.sku));
        render();
      });
      item.append(name, remove);
      list.append(item);
    });
    bar.append(list);

    if (comparePage) {
      const skus = selection.map((product) => product.sku);
      const link = document.createElement('a');
      link.className = 'button primary product-compare-bar__compare';
      link.href = `${comparePage}?${PARAM}=${encodeURIComponent(skus.join(','))}`;
      link.textContent = `Compare (${selection.length})`;
      bar.append(link);
    }
  };

  // Subscribe before the async restore so no clicks are missed
  events.on('compare/products', (product) => {
    if (!product?.sku) return;
    if (selection.some((selected) => selected.sku === product.sku)) return;
    if (selection.length >= MAX_PRODUCTS) return;
    selection = [...selection, product];
    writeSkusToUrl(selection.map((selected) => selected.sku));
    render();
  });

  const restored = await fetchProducts(readSkusFromUrl());
  const restoredSkus = new Set(restored.map((product) => product.sku));
  selection = [...restored, ...selection.filter((product) => !restoredSkus.has(product.sku))]
    .slice(0, MAX_PRODUCTS);
  render();
}
