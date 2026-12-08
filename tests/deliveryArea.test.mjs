import assert from 'node:assert/strict';
import { test } from 'node:test';
import { api, normalizeOrder } from '../src/services/api.ts';
import { createDeliveryAreaCheck, getDeliveryArea, lookupPincode } from '../src/utils/deliveryArea.ts';

const sessionValues = new Map();
Object.defineProperty(globalThis, 'sessionStorage', {
  configurable: true,
  value: {
    getItem: (key) => sessionValues.get(key) ?? null,
    setItem: (key, value) => sessionValues.set(key, value),
    removeItem: (key) => sessionValues.delete(key),
  },
});

test('classifies only the supported Indian districts and Delhi NCT', () => {
  assert.equal(getDeliveryArea('Muzaffarnagar district', 'Uttar Pradesh'), 'Muzaffarnagar');
  assert.equal(getDeliveryArea('Hardwar', 'Uttarakhand'), 'Haridwar');
  assert.equal(getDeliveryArea('South Delhi', 'Delhi'), 'Delhi NCT');
  assert.equal(getDeliveryArea('Gurugram', 'Haryana'), null);
  assert.equal(getDeliveryArea('Meerut', 'Uttar Pradesh'), null);
});

test('looks up PIN codes and marks the matching postal district', async (t) => {
  let requestUrl = '';
  t.mock.method(globalThis, 'fetch', async (url) => {
    requestUrl = url;
    return new Response(JSON.stringify([{
      Status: 'Success',
      PostOffice: [
        { District: 'Muzaffarnagar', State: 'Uttar Pradesh' },
        { District: 'Muzaffarnagar', State: 'Uttar Pradesh' },
      ],
    }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });

  const result = await lookupPincode('251002');

  assert.equal(requestUrl, 'https://api.postalpincode.in/pincode/251002');
  assert.deepEqual(result, {
    district: 'Muzaffarnagar',
    state: 'Uttar Pradesh',
    coveredArea: 'Muzaffarnagar',
  });
});

test('treats an unknown but well-formed PIN as a manual dealer-confirmation address', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify([{
    Status: 'Error',
    PostOffice: null,
  }]), { status: 200, headers: { 'Content-Type': 'application/json' } }));

  const location = await lookupPincode('123456');
  const check = createDeliveryAreaCheck({ ...location, pincode: '123456' }, 'pincode');

  assert.equal(check.coveredArea, null);
  assert.equal(check.dealerCallRequired, true);
});

test('rejects malformed PIN codes before looking them up', async () => {
  await assert.rejects(lookupPincode('12345'), /6-digit PIN code/);
});

test('normalizes and retains the dealer-call flag returned with an order', () => {
  const order = normalizeOrder({
    _id: 'order-1',
    status: 'pending',
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    deliveryArea: {
      district: 'Gurugram',
      state: 'Haryana',
      pincode: '122001',
      coveredArea: null,
      checkedVia: 'pincode',
      dealerCallRequired: true,
      checkedAt: '2026-12-08T10:00:00.000Z',
    },
  });

  assert.equal(order.dealerCallRequired, true);
  assert.equal(order.deliveryArea?.district, 'Gurugram');
  assert.equal(order.deliveryArea?.dealerCallRequired, true);
});

test('sends delivery-area and dealer-call metadata with the order request', async (t) => {
  let body = '';
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    body = options.body;
    return new Response(JSON.stringify({
      success: true,
      data: {
        _id: 'order-2',
        status: 'pending',
        paymentMethod: 'cod',
        paymentStatus: 'pending',
        dealerCallRequired: true,
        deliveryArea: {
          district: 'Gurugram',
          state: 'Haryana',
          pincode: '122001',
          coveredArea: null,
          checkedVia: 'pincode',
          dealerCallRequired: true,
          checkedAt: '2026-12-08T10:00:00.000Z',
        },
      },
    }), { status: 201, headers: { 'Content-Type': 'application/json' } });
  });

  const deliveryArea = createDeliveryAreaCheck({
    district: 'Gurugram',
    state: 'Haryana',
    pincode: '122001',
    coveredArea: null,
  }, 'pincode');
  await api.orders.create({
    items: [{ productId: 'product-1', quantity: 1 }],
    address: { fullName: 'Customer', phone: '9999999999', line1: '10 Main Street', city: 'Gurugram', state: 'Haryana', pincode: '122001' },
    dealerCallRequired: true,
    deliveryArea,
    paymentMethod: 'cod',
  });

  assert.deepEqual(JSON.parse(body).deliveryArea, deliveryArea);
  assert.equal(JSON.parse(body).dealerCallRequired, true);
});
