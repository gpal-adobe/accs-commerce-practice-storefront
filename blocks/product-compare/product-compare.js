import { search } from '@dropins/storefront-product-discovery/api.js';
import { Image, PriceRange, provider as UI } from '@dropins/tools/components.js';
import { readBlockConfig } from '../../scripts/aem.js';
import { getProductLink } from '../../scripts/commerce.js';

// Initializer sets the Product Discovery endpoint and headers used by search()
import '../../scripts/initializers/search.js';

const MAX_SKUS = 3;

// Isolates this block's search() events from the Product List Page on the same page
const SEARCH_SCOPE = 'product-compare';

function parseList(value) {
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function getAttributeValue(product, name) {
  const attribute = product.attributes?.find(
    (attr) => attr.name === name || attr.label?.toLowerCase() === name.toLowerCase(),
  );
  const value = attribute?.value;
  if (value === undefined || value === null || value === '') return '—';
  if (Array.isArray(value)) return value.join(', ');
  return typeof value === 'object' ? '—' : String(value);
}

function getAttributeLabel(products, name) {
  const match = products
    .flatMap((product) => product.attributes ?? [])
    .find((attr) => attr.name === name && attr.label);
  return match?.label ?? name;
}

async function renderPrice(product, cell) {
  const { price, priceRange } = product;
  if (priceRange) {
    await UI.render(PriceRange, {
      currency: priceRange.minimum.final.amount.currency,
      minimumAmount: priceRange.minimum.final.amount.value,
      maximumAmount: priceRange.maximum.final.amount.value,
    })(cell);
  } else if (price) {
    await UI.render(PriceRange, {
      currency: price.final.amount.currency,
      amount: price.final.amount.value,
    })(cell);
  } else {
    cell.textContent = '—';
  }
}

function createRow(label) {
  const row = document.createElement('tr');
  const header = document.createElement('th');
  header.scope = 'row';
  header.textContent = label;
  row.append(header);
  return row;
}

export default async function decorate(block) {
  const config = readBlockConfig(block);
  // A shopper selection from the compare bar (?compare=) wins over the merchandiser's SKUs row
  const urlSkus = parseList(new URL(window.location.href).searchParams.get('compare'));
  const authoredSkus = urlSkus.length ? urlSkus : parseList(config.skus);
  const attributeNames = parseList(config.attributes);

  if (authoredSkus.length > MAX_SKUS) {
    // eslint-disable-next-line no-console
    console.warn(`product-compare: ${authoredSkus.length} SKUs authored, only the first ${MAX_SKUS} are compared.`);
  }
  const skus = authoredSkus.slice(0, MAX_SKUS);

  block.textContent = '';
  if (skus.length === 0) {
    block.textContent = 'No products to compare. Add a "SKUs" row to this block.';
    return;
  }

  let items = [];
  try {
    ({ items } = await search(
      { phrase: '', filter: [{ attribute: 'sku', in: skus }], pageSize: skus.length },
      { scope: SEARCH_SCOPE },
    ));
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('product-compare: product search failed', error);
  }

  const bySku = new Map((items ?? []).map((product) => [product.sku.toLowerCase(), product]));
  const columns = skus.map((sku) => ({ sku, product: bySku.get(sku.toLowerCase()) }));
  const found = columns.filter((column) => column.product).map((column) => column.product);

  const table = document.createElement('table');
  table.className = 'product-compare__table';

  const head = document.createElement('thead');
  const headRow = document.createElement('tr');
  headRow.append(document.createElement('td'));
  columns.forEach(({ sku, product }) => {
    const cell = document.createElement('th');
    cell.scope = 'col';
    if (product) {
      const link = document.createElement('a');
      link.href = getProductLink(product.urlKey, product.sku);
      link.textContent = product.name;
      cell.append(link);
    } else {
      cell.classList.add('product-compare__not-found');
      cell.textContent = `${sku} — not found`;
    }
    headRow.append(cell);
  });
  head.append(headRow);

  const body = document.createElement('tbody');
  const imageRow = createRow('Image');
  const priceRow = createRow('Price');
  const renders = [];

  columns.forEach(({ product }) => {
    const imageCell = document.createElement('td');
    const priceCell = document.createElement('td');
    if (product) {
      const image = product.images?.[0];
      if (image?.url) {
        renders.push(UI.render(Image, {
          src: image.url,
          alt: image.label || product.name,
          params: { width: 300 },
        })(imageCell));
      } else {
        imageCell.textContent = '—';
      }
      renders.push(renderPrice(product, priceCell));
    } else {
      imageCell.classList.add('product-compare__not-found');
      imageCell.textContent = 'Not found';
      priceCell.classList.add('product-compare__not-found');
      priceCell.textContent = '—';
    }
    imageRow.append(imageCell);
    priceRow.append(priceCell);
  });
  body.append(imageRow, priceRow);

  attributeNames.forEach((name) => {
    const row = createRow(getAttributeLabel(found, name));
    columns.forEach(({ product }) => {
      const cell = document.createElement('td');
      cell.textContent = product ? getAttributeValue(product, name) : '—';
      row.append(cell);
    });
    body.append(row);
  });

  table.append(head, body);
  const wrapper = document.createElement('div');
  wrapper.className = 'product-compare__scroll';
  wrapper.append(table);
  block.append(wrapper);

  await Promise.all(renders);
}
