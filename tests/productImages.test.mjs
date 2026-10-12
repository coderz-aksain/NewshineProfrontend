import assert from 'node:assert/strict';
import { test } from 'node:test';
import { api, AUTH_TOKEN_KEY } from '../src/services/api.ts';
import { MAX_PRODUCT_IMAGE_SIZE, MAX_PRODUCT_IMAGES, saveAdvertisementWithImage, saveProductWithImages, validateAdvertisementImageFiles, validateProductImageFiles } from '../src/pages/stock-manager/productImages.ts';
import { loadRazorpayScript, openRazorpayCheckout } from '../src/pages/customer/razorpayCheckout.ts';

const sessionValues = new Map();
Object.defineProperty(globalThis, 'sessionStorage', {
  configurable: true,
  value: {
    getItem: (key) => sessionValues.get(key) ?? null,
    setItem: (key, value) => sessionValues.set(key, value),
    removeItem: (key) => sessionValues.delete(key),
  },
});

function makeFile(name, type, size = 1) {
  return new File([new Uint8Array(size)], name, { type });
}

test('creates a Razorpay order with authenticated cart items and address using backend payment details', async (t) => {
  sessionValues.set(AUTH_TOKEN_KEY, 'checkout-token');
  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({
      success: true,
      data: {
        _id: 'backend-order-1',
        payment: {
          keyId: 'rzp_test_backend_key',
          orderId: 'razorpay-order-1',
          amount: 12500,
          currency: 'INR',
          name: 'ShinePro',
          description: 'Order payment',
          prefill: { name: 'A Customer', email: 'customer@example.com', contact: '9999999999' },
        },
      },
    }), { status: 201, headers: { 'Content-Type': 'application/json' } });
  });
  const address = {
    fullName: 'A Customer',
    phone: '9999999999',
    line1: '10 Main Street',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411001',
  };

  const session = await api.orders.createRazorpay({
    items: [{ productId: 'product-1', quantity: 2 }],
    address,
  });

  assert.equal(request.url, 'https://shinepro-backend.onrender.com/api/orders');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers.get('Authorization'), 'Bearer checkout-token');
  assert.deepEqual(JSON.parse(request.options.body), {
    items: [{ productId: 'product-1', quantity: 2 }],
    address,
    paymentMethod: 'razorpay',
  });
  assert.equal(session.id, 'backend-order-1');
  assert.deepEqual(session.payment, {
    keyId: 'rzp_test_backend_key',
    orderId: 'razorpay-order-1',
    amount: 12500,
    currency: 'INR',
    name: 'ShinePro',
    description: 'Order payment',
    prefill: { name: 'A Customer', email: 'customer@example.com', contact: '9999999999' },
  });
});

test('creates a COD order through the authenticated API without sending client prices', async (t) => {
  sessionValues.set(AUTH_TOKEN_KEY, 'checkout-token');
  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({
      success: true,
      data: {
        _id: 'cod-order-1',
        items: [{ productId: 'product-1', quantity: 2 }],
        address: { fullName: 'A Customer', phone: '9999999999', line1: '10 Main Street', city: 'Pune', state: 'Maharashtra', pincode: '411001' },
        status: 'pending',
        paymentMethod: 'cod',
        paymentStatus: 'pending',
        total: 999,
      },
    }), { status: 201, headers: { 'Content-Type': 'application/json' } });
  });
  const address = {
    fullName: 'A Customer',
    phone: '9999999999',
    line1: '10 Main Street',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411001',
  };

  const order = await api.orders.create({
    items: [{ productId: 'product-1', quantity: 2 }],
    address,
    paymentMethod: 'cod',
  });

  assert.equal(request.url, 'https://shinepro-backend.onrender.com/api/orders');
  assert.equal(request.options.headers.get('Authorization'), 'Bearer checkout-token');
  assert.deepEqual(JSON.parse(request.options.body), {
    items: [{ productId: 'product-1', quantity: 2 }],
    address,
    paymentMethod: 'cod',
  });
  assert.equal(order.id, 'cod-order-1');
  assert.equal(order.paymentMethod, 'cod');
});

test('requires a Razorpay test key and explicit backend payment verification', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    success: true,
    data: {
      _id: 'backend-order-2',
      payment: { keyId: 'rzp_live_not-allowed', orderId: 'razorpay-order-2', amount: 100, currency: 'INR', name: 'ShinePro', description: 'Order payment' },
    },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  await assert.rejects(api.orders.createRazorpay({ items: [], address: {} }), /test-mode key/);

  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({ success: true, data: { verified: true } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  await api.orders.verifyRazorpayPayment('order/3', {
    razorpay_payment_id: 'payment-1',
    razorpay_order_id: 'razorpay-order-3',
    razorpay_signature: 'backend-signature-result',
  });
  assert.equal(request.url, 'https://shinepro-backend.onrender.com/api/orders/order%2F3/payment/verify');
  assert.equal(request.options.method, 'POST');
  assert.deepEqual(JSON.parse(request.options.body), {
    razorpay_payment_id: 'payment-1',
    razorpay_order_id: 'razorpay-order-3',
    razorpay_signature: 'backend-signature-result',
  });
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ success: false, message: 'Signature did not match.' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  }));
  await assert.rejects(api.orders.verifyRazorpayPayment('order-3', {
    razorpay_payment_id: 'payment-1',
    razorpay_order_id: 'razorpay-order-3',
    razorpay_signature: 'invalid',
  }), /Signature did not match/);
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ message: 'No verification confirmation.' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  }));
  await assert.rejects(api.orders.verifyRazorpayPayment('order-3', {
    razorpay_payment_id: 'payment-1',
    razorpay_order_id: 'razorpay-order-3',
    razorpay_signature: 'unconfirmed',
  }), /did not confirm/);
});

test('reports Razorpay Checkout script load failures', async (t) => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  let onError;
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      querySelector: () => null,
      createElement: () => ({
        dataset: {},
        addEventListener: (name, handler) => {
          if (name === 'error') onError = handler;
        },
      }),
      head: { appendChild: () => setImmediate(() => onError()) },
    },
  });
  t.after(() => {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else delete globalThis.window;
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globalThis.document;
  });

  await assert.rejects(loadRazorpayScript(), /Unable to load Razorpay Checkout/);
});

test('loads Razorpay Checkout once and opens it with the backend payment options', async (t) => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const listeners = {};
  let appendedScript;
  let constructorOptions;
  let opened = false;
  let registeredFailureHandler;
  let checkoutDismiss;

  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      querySelector: () => null,
      createElement: () => ({
        dataset: {},
        addEventListener: (name, handler) => { listeners[name] = handler; },
      }),
      head: {
        appendChild: (script) => {
          appendedScript = script;
          setImmediate(() => {
            globalThis.window.Razorpay = class {
              constructor(options) { constructorOptions = options; }
              on(_event, handler) { registeredFailureHandler = handler; }
              open() { opened = true; }
            };
            listeners.load();
          });
        },
      },
    },
  });
  t.after(() => {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else delete globalThis.window;
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globalThis.document;
  });

  await loadRazorpayScript();
  await loadRazorpayScript();
  assert.equal(appendedScript.src, 'https://checkout.razorpay.com/v1/checkout.js');

  let paymentFailure;
  openRazorpayCheckout({
    keyId: 'rzp_test_key',
    orderId: 'razorpay-order',
    amount: 12500,
    currency: 'INR',
    name: 'ShinePro',
    description: 'Order payment',
    prefill: { email: 'customer@example.com' },
  }, {
    onSuccess: () => {},
    onDismiss: () => { checkoutDismiss = true; },
    onFailure: (failure) => { paymentFailure = failure; },
  });

  assert.equal(constructorOptions.key, 'rzp_test_key');
  assert.equal(constructorOptions.order_id, 'razorpay-order');
  assert.equal(constructorOptions.amount, 12500);
  assert.equal(opened, true);
  registeredFailureHandler({ error: { description: 'Payment failed.' } });
  assert.equal(paymentFailure.error.description, 'Payment failed.');
  constructorOptions.modal.ondismiss();
  assert.equal(checkoutDismiss, true);
});

test('accepts supported image MIME types at 10 MB and rejects unsupported or oversized files', () => {
  const types = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
  const files = [
    ...types.map((type, index) => makeFile(`image-${index}`, type, MAX_PRODUCT_IMAGE_SIZE)),
    makeFile('too-large.png', 'image/png', MAX_PRODUCT_IMAGE_SIZE + 1),
    makeFile('notes.txt', 'text/plain'),
  ];

  const result = validateProductImageFiles(files, 0);

  assert.equal(result.accepted.length, types.length);
  assert.deepEqual(result.errors, [
    'too-large.png: files must be 10 MB or smaller.',
    'notes.txt: unsupported file type. Choose a JPEG, PNG, WebP, AVIF, or GIF image.',
  ]);
});

test('enforces the 20-image limit including images already on a product', () => {
  const files = [makeFile('nineteenth.png', 'image/png'), makeFile('twentieth.png', 'image/png'), makeFile('twenty-first.png', 'image/png')];
  const result = validateProductImageFiles(files, MAX_PRODUCT_IMAGES - 2);

  assert.deepEqual(result.accepted.map((file) => file.name), ['nineteenth.png', 'twentieth.png']);
  assert.deepEqual(result.errors, ['twenty-first.png: you can add up to 20 images per product.']);
});

test('advertisement image validation accepts one image and rejects multiple files', () => {
  const files = [makeFile('banner.png', 'image/png'), makeFile('extra.png', 'image/png')];

  assert.deepEqual(validateAdvertisementImageFiles(files), {
    accepted: [files[0]],
    errors: ['Choose one image for this advertisement.'],
  });
  assert.deepEqual(validateAdvertisementImageFiles([makeFile('large.png', 'image/png', MAX_PRODUCT_IMAGE_SIZE + 1)]), {
    accepted: [],
    errors: ['large.png: files must be 10 MB or smaller.'],
  });
});

test('uses uploaded image URLs when creating a product', async () => {
  const file = makeFile('new-product.png', 'image/png');
  let savedProduct;

  const result = await saveProductWithImages(
    { name: 'New product', images: [] },
    [{ file, previewUrl: 'blob:new-product' }],
    async (files) => {
      assert.deepEqual(files, [file]);
      return ['https://images.example/new-product'];
    },
    async (product) => { savedProduct = product; return true; },
    () => {},
  );

  assert.equal(result.success, true);
  assert.deepEqual(savedProduct.images, ['https://images.example/new-product']);
});

test('advertisement save uploads a selected image, retains it for retries, and preserves an existing URL without a selection', async () => {
  const file = makeFile('banner.png', 'image/png');
  let selected = { file, previewUrl: 'blob:banner' };
  let savedAdvertisement;
  let uploadCalls = 0;
  const uploadImages = async (files) => {
    uploadCalls += 1;
    assert.deepEqual(files, [file]);
    return ['https://images.example/banner'];
  };
  const existingAdvertisement = { title: 'Sale', imageUrl: 'https://images.example/old-banner' };

  await assert.rejects(saveAdvertisementWithImage(
    existingAdvertisement,
    selected,
    uploadImages,
    async () => { throw new Error('Advertisement save failed.'); },
    (image) => { selected = image; },
  ), /Advertisement save failed/);
  assert.equal(selected.uploadedUrl, 'https://images.example/banner');

  await saveAdvertisementWithImage(
    existingAdvertisement,
    selected,
    async () => { throw new Error('Previously uploaded image must not be uploaded again.'); },
    async (advertisement) => { savedAdvertisement = advertisement; },
    () => {},
  );
  assert.equal(savedAdvertisement.imageUrl, 'https://images.example/banner');
  assert.equal(uploadCalls, 1);

  await saveAdvertisementWithImage(
    existingAdvertisement,
    null,
    async () => { throw new Error('No image should be uploaded.'); },
    async (advertisement) => { savedAdvertisement = advertisement; },
    () => {},
  );
  assert.equal(savedAdvertisement.imageUrl, existingAdvertisement.imageUrl);
});

test('uploads multipart images with auth, preserves existing URLs, and reuses uploads after a failed save', async (t) => {
  sessionValues.set(AUTH_TOKEN_KEY, 'test-bearer-token');
  const files = [makeFile('front.png', 'image/png'), makeFile('side.webp', 'image/webp')];
  const uploadedUrls = ['https://images.example/front', 'https://images.example/side'];
  let request;
  let uploadCalls = 0;

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    uploadCalls += 1;
    request = { url, options };
    return new Response(JSON.stringify({
      success: true,
      data: uploadedUrls.map((url) => ({ url, publicId: 'image', width: 10, height: 10, format: 'png' })),
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });

  let retainedSelection = [];
  let savedProduct;
  const originalUrl = 'https://images.example/already-existing';
  const selected = files.map((file) => ({ file, previewUrl: `blob:${file.name}` }));
  const firstSave = await saveProductWithImages(
    { name: 'Product', images: [originalUrl] },
    selected,
    api.products.uploadImages,
    async (product) => { savedProduct = product; return false; },
    (images) => { retainedSelection = images; },
  );

  assert.equal(firstSave.success, false);
  assert.deepEqual(savedProduct.images, [originalUrl, ...uploadedUrls]);
  assert.deepEqual(retainedSelection.map((image) => image.uploadedUrl), uploadedUrls);
  assert.equal(request.url, 'https://shinepro-backend.onrender.com/api/products/images');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers.get('Authorization'), 'Bearer test-bearer-token');
  assert.equal(request.options.headers.has('Content-Type'), false);
  assert.ok(request.options.body instanceof FormData);
  assert.deepEqual(request.options.body.getAll('images').map((file) => file.name), ['front.png', 'side.webp']);

  const retry = await saveProductWithImages(
    { name: 'Product', images: [originalUrl] },
    firstSave.selectedImages,
    async () => { throw new Error('Previously uploaded files must not be uploaded again.'); },
    async (product) => { savedProduct = product; return true; },
    () => {},
  );

  assert.equal(retry.success, true);
  assert.deepEqual(savedProduct.images, [originalUrl, ...uploadedUrls]);
  assert.equal(uploadCalls, 1);
});
