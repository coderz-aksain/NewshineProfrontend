import { io, type Socket } from 'socket.io-client';
import type { Order, User, UserRole } from '@/types';

export interface ServerToClientEvents {
  'order:created': (payload: { data: unknown }) => void;
  'order:updated': (payload: { data: unknown }) => void;
  'delivery:assigned': (payload: { data: unknown }) => void;
  'delivery:unassigned': (payload: { orderId: string }) => void;
  'notification:created': (payload: { data: unknown }) => void;
  'notification:read': (payload: { data: unknown }) => void;
  'notification:read_all': (payload: { modifiedCount: number }) => void;
  'inventory:updated': (payload: { productIds: string[]; reason: string; orderId?: string }) => void;
  'catalog:updated': (payload: { action: string; data: unknown }) => void;
  'reviews:updated': (payload: {
    productId: string;
    action: string;
    data?: unknown;
    reviewId?: string;
    rating: number;
  }) => void;
  'user:created': (payload: { data: unknown }) => void;
  'user:updated': (payload: { data: unknown }) => void;
  'profile:updated': (payload: { data: unknown }) => void;
}

export type RealtimeSocket = Socket<ServerToClientEvents>;

type SocketFactory = (
  url: string,
  options: { auth: { token: string }; withCredentials: true },
) => RealtimeSocket;

function isAuthenticationError(error: Error) {
  const details = error as Error & {
    code?: string;
    status?: number;
    statusCode?: number;
    data?: { code?: string; message?: string; status?: number; statusCode?: number };
  };
  if (details.status === 401 || details.statusCode === 401
    || details.data?.status === 401 || details.data?.statusCode === 401) return true;
  const code = `${details.code || ''} ${details.data?.code || ''}`;
  return /auth|unauthori[sz]ed|token|credential/i.test(`${code} ${error.message} ${details.data?.message || ''}`);
}

export class AuthenticatedSocketClient {
  private socket: RealtimeSocket | null = null;
  private token: string | null = null;
  private authenticationErrorHandler: ((error: Error) => void) | null = null;
  private readonly factory: SocketFactory;
  private readonly socketUrl: string | undefined;

  constructor(
    factory: SocketFactory = (url, options) => io(url, options) as RealtimeSocket,
    socketUrl = import.meta.env?.VITE_SOCKET_URL?.trim(),
  ) {
    this.factory = factory;
    this.socketUrl = socketUrl;
  }

  connect(token: string | null, onAuthenticationFailure: () => void): RealtimeSocket | null {
    const url = this.socketUrl;
    if (!token || !url) {
      this.disconnect();
      return null;
    }
    if (this.socket && this.token === token) return this.socket;

    this.disconnect();
    const socket = this.factory(url, { auth: { token }, withCredentials: true });
    const onConnectError = (error: Error) => {
      if (isAuthenticationError(error)) onAuthenticationFailure();
    };
    socket.on('connect_error', onConnectError);
    this.socket = socket;
    this.token = token;
    this.authenticationErrorHandler = onConnectError;
    return socket;
  }

  disconnect(expectedSocket?: RealtimeSocket) {
    if (!this.socket || (expectedSocket && expectedSocket !== this.socket)) return;
    if (this.authenticationErrorHandler) {
      this.socket.off('connect_error', this.authenticationErrorHandler);
    }
    this.socket.disconnect();
    this.socket = null;
    this.token = null;
    this.authenticationErrorHandler = null;
  }
}

export function subscribeToSocketEvent<EventName extends keyof ServerToClientEvents>(
  socket: RealtimeSocket,
  eventName: EventName,
  listener: ServerToClientEvents[EventName],
) {
  socket.on(eventName, listener as never);
  return () => {
    socket.off(eventName, listener as never);
  };
}

export function upsertById<T extends { id: string }>(items: T[], item: T): T[] {
  const index = items.findIndex((current) => current.id === item.id);
  if (index === -1) return [item, ...items];
  return items.map((current) => current.id === item.id ? item : current);
}

export function orderMatchesReference(order: Order, reference: string): boolean {
  const normalizedReference = reference.trim().toLocaleLowerCase();
  return Boolean(normalizedReference)
    && [order.id, order.orderNumber || ''].some((value) => value.trim().toLocaleLowerCase() === normalizedReference);
}

function upsertOrder(orders: Order[], order: Order): Order[] {
  const current = orders.find((candidate) => candidate.id === order.id);
  const currentTimestamp = current?.updatedAt ? Date.parse(current.updatedAt) : Number.NaN;
  const incomingTimestamp = order.updatedAt ? Date.parse(order.updatedAt) : Number.NaN;
  if (Number.isFinite(currentTimestamp) && Number.isFinite(incomingTimestamp)
    && incomingTimestamp < currentTimestamp) return orders;
  return upsertById(orders, order);
}

export function applyCreatedOrder(orders: Order[], order: Order, user: Pick<User, 'id' | 'role'>): Order[] {
  const isAdmin = user.role === 'admin' || user.role === 'super_admin';
  const isOwnOrder = order.customerId === user.id;
  const isAssignedToDeliveryPartner = user.role === 'delivery_partner' && order.deliveryPartnerId === user.id;
  return isAdmin || isOwnOrder || isAssignedToDeliveryPartner ? upsertOrder(orders, order) : orders;
}

export function applyUpdatedOrder(orders: Order[], order: Order, user: Pick<User, 'id' | 'role'>): Order[] {
  const isAdmin = user.role === 'admin' || user.role === 'super_admin';
  if (isAdmin || order.customerId === user.id) return upsertOrder(orders, order);
  if (user.role !== 'delivery_partner') return orders;
  return order.deliveryPartnerId === user.id
    ? upsertOrder(orders, order)
    : orders.filter((current) => current.id !== order.id);
}

export function applyDeliveryAssignment(orders: Order[], order: Order, user: Pick<User, 'id' | 'role'>): Order[] {
  return user.role === 'delivery_partner' && order.deliveryPartnerId === user.id
    ? upsertOrder(orders, order)
    : orders;
}

export function applyDeliveryUnassignment(orders: Order[], orderId: string, role: UserRole): Order[] {
  return role === 'delivery_partner' ? orders.filter((order) => order.id !== orderId) : orders;
}
