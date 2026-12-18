/* eslint-env node */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getDeliveryEstimate,
  mountDeliveryEstimate,
} from '../../../blocks/commerce-cart/delivery-estimate.js';

test('empty and uninitialized carts do not promise a delivery date', () => {
  assert.equal(getDeliveryEstimate(0), 'Add items to see a demo delivery estimate.');
  assert.equal(getDeliveryEstimate(undefined), 'Add items to see a demo delivery estimate.');
});

test('Friday estimates skip the weekend and preserve the input date', () => {
  const now = new Date(2026, 11, 18, 23, 59);
  const original = now.getTime();
  assert.equal(
    getDeliveryEstimate(1, now),
    'Demo delivery estimate for 1 item: Dec 23, 2026 - Dec 25, 2026.',
  );
  assert.equal(now.getTime(), original);
});

test('weekend estimates begin counting on Monday', () => {
  [19, 20].forEach((day) => {
    assert.equal(
      getDeliveryEstimate(2, new Date(2026, 11, day)),
      'Demo delivery estimate for 2 items: Dec 23, 2026 - Dec 25, 2026.',
    );
  });
});

test('year rollover does not exclude holidays from the demo rule', () => {
  assert.equal(
    getDeliveryEstimate(3, new Date(2026, 11, 31)),
    'Demo delivery estimate for 3 items: Jan 5, 2027 - Jan 7, 2027.',
  );
});

test('business days remain calendar days across daylight saving time', () => {
  assert.equal(
    getDeliveryEstimate(1, new Date(2026, 2, 6)),
    'Demo delivery estimate for 1 item: Mar 11, 2026 - Mar 13, 2026.',
  );
});

test('the slot builds once and updates the same live region on quantity changes', () => {
  const originalDocument = global.document;
  const created = [];
  global.document = {
    createElement: () => {
      const element = {
        textContent: '',
        children: [],
        attributes: {},
        setAttribute(name, value) { this.attributes[name] = value; },
        append(...children) { this.children.push(...children); },
      };
      created.push(element);
      return element;
    },
  };
  try {
    const appended = [];
    let onChange;
    mountDeliveryEstimate({
      count: 1,
      appendChild: (element) => appended.push(element),
      onChange: (callback) => { onChange = callback; },
    });
    const estimate = appended[0].children[0];
    assert.match(estimate.textContent, /for 1 item:/);
    onChange({ count: 2 });
    assert.match(estimate.textContent, /for 2 items:/);
    onChange({ count: 0 });
    assert.equal(estimate.textContent, 'Add items to see a demo delivery estimate.');
    assert.equal(created.length, 3);
    assert.equal(appended.length, 1);
    assert.equal(estimate.attributes['aria-live'], 'polite');
    mountDeliveryEstimate({
      appendChild: (element) => appended.push(element),
      onChange: () => {},
    }, 0);
    assert.equal(
      appended[1].children[0].textContent,
      'Add items to see a demo delivery estimate.',
    );
  } finally {
    if (originalDocument === undefined) delete global.document;
    else global.document = originalDocument;
  }
});
