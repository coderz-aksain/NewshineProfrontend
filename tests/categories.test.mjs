import assert from 'node:assert/strict';
import { test } from 'node:test';
import { api, ApiError, AUTH_TOKEN_KEY } from '../src/services/api.ts';
import { canManageCategories } from '../src/pages/category-management/categoryPermissions.ts';

const sessionValues = new Map();
Object.defineProperty(globalThis, 'sessionStorage', {
  configurable: true,
  value: {
    getItem: (key) => sessionValues.get(key) ?? null,
    setItem: (key, value) => sessionValues.set(key, value),
    removeItem: (key) => sessionValues.delete(key),
  },
});

function category(id, name, productCount = 0) {
  return { _id: id, name, description: `${name} products`, imageUrl: `https://example.test/${id}.jpg`, count: productCount, productCount };
}

test('loads every managed category, including categories with no products', async (t) => {
  const categories = [category('cat-1', 'Floor Care', 8), category('cat-2', 'Glass Care', 3), category('cat-3', 'Kitchen Care', 0), category('cat-4', 'Laundry', 1)];
  let url;
  t.mock.method(globalThis, 'fetch', async (requestUrl) => {
    url = requestUrl;
    return new Response(JSON.stringify({ success: true, data: { categories } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  const result = await api.categories.list();

  assert.equal(url, 'https://shinepro-backend.onrender.com/api/categories');
  assert.equal(result.length, 4);
  assert.deepEqual(result.map((entry) => entry.name), ['Floor Care', 'Glass Care', 'Kitchen Care', 'Laundry']);
  assert.equal(result[2].productCount, 0);
  assert.equal(result[2].id, 'cat-3');
});

test('category management visibility is limited to stock managers and super admins', () => {
  assert.equal(canManageCategories('stock_manager'), true);
  assert.equal(canManageCategories('super_admin'), true);
  assert.equal(canManageCategories('customer'), false);
  assert.equal(canManageCategories('delivery_partner'), false);
  assert.equal(canManageCategories('admin'), false);
  assert.equal(canManageCategories(null), false);
});

test('filters products with the exact selected category name', async (t) => {
  sessionValues.set(AUTH_TOKEN_KEY, 'staff-token');
  let requestUrl;
  t.mock.method(globalThis, 'fetch', async (url) => {
    requestUrl = new URL(url);
    return new Response(JSON.stringify({
      success: true,
      data: { products: [] },
      categories: [category('cat-1', 'Glass & Surface Care')],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });

  await api.products.list({ category: 'Glass & Surface Care' });

  assert.equal(requestUrl.searchParams.get('category'), 'Glass & Surface Care');
});

test('creates a category with optional description and image URL', async (t) => {
  sessionValues.set(AUTH_TOKEN_KEY, 'staff-token');
  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({ success: true, data: category('cat-new', 'New Care', 0) }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  const created = await api.categories.create({ name: 'New Care', description: 'New category', imageUrl: 'https://example.test/new.jpg' });

  assert.equal(request.url, 'https://shinepro-backend.onrender.com/api/categories');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers.get('Authorization'), 'Bearer staff-token');
  assert.deepEqual(JSON.parse(request.options.body), { name: 'New Care', description: 'New category', imageUrl: 'https://example.test/new.jpg' });
  assert.equal(created.id, 'cat-new');
});

test('edits a managed category and deletes it only by its ID', async (t) => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, options });
    if (options.method === 'PATCH') {
      return new Response(JSON.stringify({ success: true, data: category('cat-4', 'Updated Care', 2) }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ success: true, data: { message: 'Category deleted.' } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  const updated = await api.categories.update('cat/4', { name: 'Updated Care' });
  await api.categories.remove('cat/4');

  assert.equal(updated.name, 'Updated Care');
  assert.equal(requests[0].url, 'https://shinepro-backend.onrender.com/api/categories/cat%2F4');
  assert.equal(requests[0].options.method, 'PATCH');
  assert.deepEqual(JSON.parse(requests[0].options.body), { name: 'Updated Care' });
  assert.equal(requests[1].url, 'https://shinepro-backend.onrender.com/api/categories/cat%2F4');
  assert.equal(requests[1].options.method, 'DELETE');
});

test('preserves backend category delete conflicts and product counts', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    success: false,
    data: {
      message: 'Move products before deleting this category.',
      productCount: 4,
    },
  }), { status: 409, headers: { 'Content-Type': 'application/json' } }));

  await assert.rejects(api.categories.remove('cat-5'), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 409);
    assert.equal(error.productCount, 4);
    assert.match(error.message, /Move products/);
    return true;
  });
});

test('sends an optional initial product rating without sending review count', async (t) => {
  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({
      success: true,
      data: { _id: 'product-1', name: 'Glass Cleaner', category: 'Glass Care', rating: 4.5, price: 80, stock: 3 },
    }), { status: 201, headers: { 'Content-Type': 'application/json' } });
  });

  const product = await api.products.create({
    name: 'Glass Cleaner', description: '', category: 'Glass Care', brand: 'ShinePro', price: 80, mrp: 90,
    stock: 3, images: [], features: [], rating: 4.5,
  });

  const requestBody = JSON.parse(request.options.body);
  assert.equal(requestBody.rating, 4.5);
  assert.equal('reviewCount' in requestBody, false);
  assert.equal(product.rating, 4.5);
});
