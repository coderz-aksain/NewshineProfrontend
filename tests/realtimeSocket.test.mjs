import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeNotification } from '../src/services/api.ts';
import {
  applyCreatedOrder,
  applyDeliveryAssignment,
  applyDeliveryUnassignment,
  applyUpdatedOrder,
  AuthenticatedSocketClient,
  orderMatchesReference,
  upsertById,
} from '../src/services/realtimeSocket.ts';

class FakeSocket {
  connected = false;
  disconnectCount = 0;
  listeners = new Map();
  io = { on() {}, off() {} };

  on(event, listener) {
    const listeners = this.listeners.get(event) ?? new Set();
    listeners.add(listener);
    this.listeners.set(event, listeners);
    return this;
  }

  off(event, listener) {
    this.listeners.get(event)?.delete(listener);
    return this;
  }

  disconnect() {
    this.disconnectCount += 1;
    return this;
  }

  emit(event, value) {
    this.listeners.get(event)?.forEach((listener) => listener(value));
  }
}

test('maintains one authenticated connection and replaces it when the token changes', () => {
  const connections = [];
  const client = new AuthenticatedSocketClient((url, options) => {
    const socket = new FakeSocket();
    connections.push({ url, options, socket });
    return socket;
  }, 'http://localhost:5000');
  const expireSession = () => {};

  const first = client.connect('first-token', expireSession);
  assert.equal(client.connect('first-token', expireSession), first);
  assert.equal(connections.length, 1);
  assert.equal(connections[0].url, 'http://localhost:5000');
  assert.deepEqual(connections[0].options, {
    auth: { token: 'first-token' },
    withCredentials: true,
  });

  const second = client.connect('second-token', expireSession);
  assert.notEqual(second, first);
  assert.equal(connections[0].socket.disconnectCount, 1);
  assert.equal(connections.length, 2);

  client.disconnect();
  assert.equal(connections[1].socket.disconnectCount, 1);
  assert.equal(client.connect(null, expireSession), null);
  assert.equal(connections.length, 2);
});

test('routes socket authentication failures through the existing session-expired callback', () => {
  const socket = new FakeSocket();
  const client = new AuthenticatedSocketClient(() => socket, 'http://localhost:5000');
  let expired = 0;

  client.connect('active-token', () => { expired += 1; });
  socket.emit('connect_error', new Error('Unauthorized'));

  assert.equal(expired, 1);
  client.disconnect();
  assert.equal(socket.listeners.get('connect_error').size, 0);
});

test('normalizes notification events with and without an associated order', () => {
  assert.deepEqual(normalizeNotification({
    data: {
      _id: 'notification-1',
      type: 'order_status',
      title: 'Order updated',
      message: 'Your order is packed.',
      data: { orderId: 'order-1' },
      readAt: null,
      createdAt: '2026-10-15T12:00:00.000Z',
    },
  }), {
    id: 'notification-1',
    type: 'order_status',
    title: 'Order updated',
    message: 'Your order is packed.',
    orderNumber: '',
    orderId: 'order-1',
    readAt: null,
    createdAt: '2026-10-15T12:00:00.000Z',
  });
});

test('upserts realtime records without duplicating matching IDs', () => {
  const initial = [{ id: 'order-1', status: 'pending' }, { id: 'order-2', status: 'packed' }];

  assert.deepEqual(upsertById(initial, { id: 'order-1', status: 'confirmed' }), [
    { id: 'order-1', status: 'confirmed' },
    { id: 'order-2', status: 'packed' },
  ]);
  assert.deepEqual(upsertById(initial, { id: 'order-3', status: 'pending' }), [
    { id: 'order-3', status: 'pending' },
    ...initial,
  ]);
});

test('matches notification order references by ID or display order number', () => {
  const order = { id: 'database-id', orderNumber: 'NSP-1001' };

  assert.equal(orderMatchesReference(order, 'database-id'), true);
  assert.equal(orderMatchesReference(order, 'nsp-1001'), true);
  assert.equal(orderMatchesReference(order, 'other-order'), false);
});

test("applies order events only to the signed-in user's relevant dashboard list", () => {
  const customer = { id: 'customer-1', role: 'customer' };
  const partner = { id: 'partner-1', role: 'delivery_partner' };
  const existingOrder = { id: 'order-1', customerId: customer.id, deliveryPartnerId: partner.id, status: 'confirmed' };
  const otherOrder = { id: 'order-2', customerId: 'customer-2', deliveryPartnerId: undefined, status: 'pending' };
  const latestOrder = { ...existingOrder, updatedAt: '2026-10-15T12:00:00.000Z' };
  const staleOrder = { ...existingOrder, status: 'pending', updatedAt: '2026-10-15T11:00:00.000Z' };

  assert.deepEqual(applyCreatedOrder([], existingOrder, customer), [existingOrder]);
  assert.deepEqual(applyCreatedOrder([], otherOrder, customer), []);
  assert.deepEqual(applyCreatedOrder([], existingOrder, { id: 'admin-1', role: 'admin' }), [existingOrder]);
  assert.deepEqual(applyDeliveryAssignment([], existingOrder, partner), [existingOrder]);
  assert.deepEqual(applyDeliveryAssignment([], existingOrder, { id: 'partner-2', role: 'delivery_partner' }), []);
  assert.deepEqual(applyUpdatedOrder([existingOrder], { ...existingOrder, deliveryPartnerId: undefined }, partner), []);
  assert.deepEqual(applyUpdatedOrder([latestOrder], staleOrder, { id: 'admin-1', role: 'admin' }), [latestOrder]);
  assert.deepEqual(applyDeliveryUnassignment([existingOrder, otherOrder], existingOrder.id, partner.role), [otherOrder]);
  assert.deepEqual(applyDeliveryUnassignment([existingOrder], existingOrder.id, customer.role), [existingOrder]);
});
