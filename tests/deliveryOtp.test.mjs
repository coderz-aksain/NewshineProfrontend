import assert from 'node:assert/strict';
import { test } from 'node:test';
import { api, ApiError, AUTH_TOKEN_KEY } from '../src/services/api.ts';
import { canRequestDeliveryOtp, isValidDeliveryOtp } from '../src/pages/delivery-partner/deliveryOtp.ts';

const sessionValues = new Map();
Object.defineProperty(globalThis, 'sessionStorage', {
  configurable: true,
  value: {
    getItem: (key) => sessionValues.get(key) ?? null,
    setItem: (key, value) => sessionValues.set(key, value),
    removeItem: (key) => sessionValues.delete(key),
  },
});

const partner = { id: 'partner-1', role: 'delivery_partner' };
const assignedOrder = {
  id: 'mongo-id-1',
  orderNumber: 'SP-000001',
  deliveryPartnerId: partner.id,
  status: 'out_for_delivery',
};

function deliveredOrder() {
  return {
    _id: assignedOrder.id,
    orderNumber: assignedOrder.orderNumber,
    customerId: 'customer-1',
    customerName: 'Customer',
    customerPhone: '9999999999',
    items: [],
    total: 100,
    subtotal: 100,
    shipping: 0,
    address: { fullName: 'Customer', phone: '9999999999', line1: 'Main Road', city: 'Pune', state: 'Maharashtra', pincode: '411001' },
    status: 'delivered',
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    deliveryPartnerId: partner.id,
    placedAt: '2026-10-11T10:00:00.000Z',
    deliveredAt: '2026-10-11T11:00:00.000Z',
  };
}

test('shows delivery OTP controls only for the assigned delivery partner and eligible order', () => {
  assert.equal(canRequestDeliveryOtp(partner, assignedOrder), true);
  assert.equal(canRequestDeliveryOtp({ id: 'other-partner', role: 'delivery_partner' }, assignedOrder), false);
  assert.equal(canRequestDeliveryOtp({ id: 'admin-1', role: 'admin' }, assignedOrder), false);
  assert.equal(canRequestDeliveryOtp(partner, { ...assignedOrder, status: 'packed' }), false);
  assert.equal(canRequestDeliveryOtp(partner, { ...assignedOrder, orderNumber: undefined }), false);
});

test('validates delivery codes as exactly six digits', () => {
  assert.equal(isValidDeliveryOtp('123456'), true);
  assert.equal(isValidDeliveryOtp('12345'), false);
  assert.equal(isValidDeliveryOtp('1234567'), false);
  assert.equal(isValidDeliveryOtp('12a456'), false);
});

test('requests a delivery code through the authenticated public order number endpoint', async (t) => {
  sessionValues.set(AUTH_TOKEN_KEY, 'partner-token');
  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({ success: true, data: { message: 'Code sent.' } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  await api.orders.requestDeliveryOtp(assignedOrder.orderNumber);

  assert.equal(request.url, 'https://shinepro-backend.onrender.com/api/orders/SP-000001/delivery-otp');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers.get('Authorization'), 'Bearer partner-token');
  assert.equal(request.options.body, undefined);
});

test('preserves backend resend cooldown details without exposing an OTP', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    success: false,
    message: 'Please wait before requesting another code.',
    retryAfterSeconds: 37,
  }), { status: 429, headers: { 'Content-Type': 'application/json' } }));

  await assert.rejects(api.orders.requestDeliveryOtp(assignedOrder.orderNumber), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.retryAfterSeconds, 37);
    assert.match(error.message, /wait before requesting/);
    return true;
  });
});

test('submits a six-digit delivery code to the public-number endpoint and normalizes success', async (t) => {
  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({ success: true, data: { order: deliveredOrder() } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  const order = await api.orders.confirmDeliveryOtp(assignedOrder.orderNumber, '123456');

  assert.equal(request.url, 'https://shinepro-backend.onrender.com/api/orders/SP-000001/delivery-confirm');
  assert.equal(request.options.method, 'POST');
  assert.deepEqual(JSON.parse(request.options.body), { otp: '123456' });
  assert.equal(order.status, 'delivered');
  assert.equal(order.orderNumber, assignedOrder.orderNumber);
});

test('returns backend invalid or expired code failures for inline display', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    success: false,
    message: 'The delivery code is invalid or expired.',
  }), { status: 400, headers: { 'Content-Type': 'application/json' } }));

  await assert.rejects(api.orders.confirmDeliveryOtp(assignedOrder.orderNumber, '000000'), /invalid or expired/);
});
