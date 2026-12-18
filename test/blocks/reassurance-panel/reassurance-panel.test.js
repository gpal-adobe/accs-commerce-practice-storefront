/* eslint-env node */
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import decorate, { moveInstrumentation } from '../../../blocks/reassurance-panel/reassurance-panel.js';

function element(tagName = 'div') {
  const attrs = new Map();
  const classes = new Set();
  return {
    tagName,
    children: [],
    get attributes() { return [...attrs].map(([name, value]) => ({ name, value })); },
    classList: {
      add: (name) => classes.add(name),
      contains: (name) => classes.has(name),
    },
    setAttribute: (name, value) => attrs.set(name, value),
    getAttribute: (name) => attrs.get(name),
    removeAttribute: (name) => attrs.delete(name),
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
    querySelector() { return null; },
  };
}

let originalDocument;
beforeEach(() => {
  originalDocument = global.document;
  global.document = { createElement: element };
});
afterEach(() => {
  if (originalDocument === undefined) delete global.document;
  else global.document = originalDocument;
});

test('instrumentation moves without copying unrelated attributes', () => {
  const from = element();
  const to = element();
  from.setAttribute('data-aue-resource', 'urn:da:demo/item-0');
  from.setAttribute('data-richtext-format', 'html');
  from.setAttribute('id', 'original-row');
  moveInstrumentation(from, to);
  assert.equal(to.getAttribute('data-aue-resource'), 'urn:da:demo/item-0');
  assert.equal(to.getAttribute('data-richtext-format'), 'html');
  assert.equal(to.getAttribute('id'), undefined);
  assert.equal(from.getAttribute('data-aue-resource'), undefined);
  assert.equal(from.getAttribute('id'), 'original-row');
});

test('three authored items retain field nodes, image nodes and editor anchors', () => {
  const block = element();
  block.setAttribute('data-aue-component', 'reassurance-panel');
  const rows = [0, 1, 2].map((index) => {
    const row = element();
    row.setAttribute('data-aue-resource', `urn:da:demo/item-${index}`);
    const cells = [element(), element(), element()];
    cells[0].append(element('img'));
    cells[1].setAttribute('data-aue-prop', 'heading');
    cells[2].setAttribute('data-aue-prop', 'text');
    row.append(...cells);
    return row;
  });
  block.append(...rows);
  decorate(block);
  const [list] = block.children;
  assert.equal(list.tagName, 'ul');
  assert.equal(list.children.length, 3);
  list.children.forEach((item, index) => {
    assert.equal(item.tagName, 'li');
    assert.equal(item.getAttribute('data-aue-resource'), `urn:da:demo/item-${index}`);
    assert.deepEqual(item.children, rows[index].children);
    assert.equal(item.children[0].children[0], rows[index].children[0].children[0]);
    assert.equal(item.children[0].classList.contains('reassurance-panel-image'), true);
    assert.equal(item.children[1].getAttribute('data-aue-prop'), 'heading');
    assert.equal(item.children[1].getAttribute('role'), 'heading');
    assert.equal(item.children[1].getAttribute('aria-level'), '3');
    assert.equal(item.children[2].getAttribute('data-aue-prop'), 'text');
  });
  assert.equal(block.getAttribute('data-aue-component'), 'reassurance-panel');
});

test('an authored semantic heading does not receive a second heading role', () => {
  const block = element();
  const row = element();
  const heading = element();
  heading.querySelector = () => element('h3');
  row.append(element(), heading, element());
  block.append(row);
  decorate(block);
  assert.equal(heading.getAttribute('role'), undefined);
});

test('empty blocks, unfinished rows and extra authored rows remain safe to edit', () => {
  const empty = element();
  decorate(empty);
  assert.equal(empty.children[0].children.length, 0);
  const block = element();
  const rows = [element(), element(), element(), element()];
  rows[1].append(element());
  block.append(...rows);
  decorate(block);
  assert.equal(block.children[0].children.length, 4);
  assert.equal(block.children[0].children[1].children[0], rows[1].children[0]);
});
