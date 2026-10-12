import assert from 'node:assert/strict';
import { test } from 'node:test';
import { api, ApiError, AUTH_TOKEN_KEY } from '../src/services/api.ts';

const sessionValues = new Map();
Object.defineProperty(globalThis, 'sessionStorage', {
  configurable: true,
  value: {
    getItem: (key) => sessionValues.get(key) ?? null,
    setItem: (key, value) => sessionValues.set(key, value),
    removeItem: (key) => sessionValues.delete(key),
  },
});

function review(id = 'review-1') {
  return {
    _id: id,
    rating: 5,
    comment: 'Works very well.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    user: { _id: 'customer-1', name: 'A Customer', avatar: 'https://example.test/avatar.jpg' },
  };
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('loads and normalizes paginated product reviews', async (t) => {
  let requestUrl;
  t.mock.method(globalThis, 'fetch', async (url) => {
    requestUrl = new URL(url);
    return jsonResponse({
      success: true,
      data: [review()],
      pagination: { page: 2, limit: 10, total: 11, pages: 2 },
    });
  });

  const result = await api.products.reviews.list('product/1', 2);

  assert.equal(requestUrl.pathname, '/api/products/product%2F1/reviews');
  assert.equal(requestUrl.searchParams.get('page'), '2');
  assert.equal(requestUrl.searchParams.get('limit'), '10');
  assert.deepEqual(result.pagination, { page: 2, limit: 10, total: 11, pages: 2 });
  assert.deepEqual(result.reviews[0].user, {
    id: 'customer-1',
    name: 'A Customer',
    avatar: 'https://example.test/avatar.jpg',
  });
  assert.equal(result.reviews[0].rating, 5);
});

test('creates and edits reviews with the authenticated customer API', async (t) => {
  sessionValues.set(AUTH_TOKEN_KEY, 'customer-token');
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, options });
    return jsonResponse({ success: true, data: review() });
  });

  const created = await api.products.reviews.create('product-1', { rating: 5, comment: 'Works very well.' });
  const updated = await api.products.reviews.update('product-1', 'review-1', { rating: 4, comment: 'Updated review.' });

  assert.equal(created.id, 'review-1');
  assert.equal(requests[0].options.method, 'POST');
  assert.ok(requests[0].options.headers.get('Authorization'));
  assert.deepEqual(JSON.parse(requests[0].options.body), { rating: 5, comment: 'Works very well.' });
  assert.equal(requests[1].options.method, 'PATCH');
  assert.equal(requests[1].url, 'https://shinepro-backend.onrender.com/api/products/product-1/reviews/review-1');
  assert.deepEqual(JSON.parse(requests[1].options.body), { rating: 4, comment: 'Updated review.' });
  assert.equal(updated.user.name, 'A Customer');
});

test('deletes reviews and preserves duplicate-review conflicts', async (t) => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, options });
    if (options.method === 'DELETE') return jsonResponse({ success: true, data: { message: 'Review deleted.' } });
    return jsonResponse({ success: false, message: 'You have already reviewed this product.' }, 409);
  });

  await api.products.reviews.remove('product-1', 'review-1');
  await assert.rejects(
    api.products.reviews.create('product-1', { rating: 4, comment: 'Duplicate' }),
    (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 409);
      assert.match(error.message, /already reviewed/);
      return true;
    },
  );

  assert.equal(requests[0].options.method, 'DELETE');
  assert.equal(requests[0].url, 'https://shinepro-backend.onrender.com/api/products/product-1/reviews/review-1');
});

test('product edits omit rating and review count fields', async (t) => {
  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url, options };
    return jsonResponse({
      success: true,
      data: { _id: 'product-1', name: 'Glass Cleaner', price: 80, rating: 4.6, reviewCount: 8 },
    });
  });

  await api.products.update('product-1', { name: 'Updated Cleaner', rating: 2, reviewCount: 1 });

  assert.deepEqual(JSON.parse(request.options.body), { name: 'Updated Cleaner' });
});
