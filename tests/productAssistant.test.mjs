import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerProductQuestion } from '../src/utils/productAssistant.ts';

function product(overrides = {}) {
  return {
    id: 'floor-lemon',
    name: 'New Shine Floor Cleaner - Lemon',
    description: 'A lemon-scented floor cleaner for everyday cleaning.',
    category: 'Floor Cleaners',
    brand: 'New Shine',
    price: 120,
    mrp: 150,
    stock: 4,
    images: [],
    rating: 4.5,
    reviewCount: 8,
    features: ['Lemon fragrance'],
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('answers product price questions from the listing and returns a product card', () => {
  const result = answerProductQuestion('What is the price of New Shine floor cleaner lemon?', [product()]);

  assert.match(result.text, /listed price is ₹120 \(MRP ₹150\)/);
  assert.equal(result.products[0].id, 'floor-lemon');
});

test('filters catalog availability questions using current stock', () => {
  const inStock = product();
  const outOfStock = product({ id: 'floor-rose', name: 'New Shine Floor Cleaner - Rose', stock: 0 });

  const result = answerProductQuestion('Which products are in stock?', [inStock, outOfStock]);
  const searchResult = answerProductQuestion('Show floor cleaners', [inStock, outOfStock]);

  assert.deepEqual(result.products.map((item) => item.id), ['floor-lemon']);
  assert.equal(searchResult.products[0].id, 'floor-lemon');
});

test('routes delivery questions to the shipping information page', () => {
  const result = answerProductQuestion('How long does shipping take?', []);

  assert.equal(result.link.href, '/shipping');
  assert.deepEqual(result.products, []);
});

test('keeps store help available while the catalog is unavailable', () => {
  const result = answerProductQuestion('How do returns work?', []);

  assert.equal(result.link.href, '/returns');
  assert.match(result.text, /depend on the product and order/);
});

test('does not make up a product answer when the query does not match the catalog', () => {
  const result = answerProductQuestion('Tell me about a dishwasher', [product()]);

  assert.match(result.text, /couldn’t match that to a product/);
  assert.deepEqual(result.products, []);
});
