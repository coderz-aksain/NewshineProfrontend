import type { Order, User } from '@/types';

export function canRequestDeliveryOtp(user: User | null, order: Order): boolean {
  return user?.role === 'delivery_partner'
    && order.deliveryPartnerId === user.id
    && order.status === 'out_for_delivery'
    && Boolean(order.orderNumber);
}

export function isValidDeliveryOtp(value: string): boolean {
  return /^\d{6}$/.test(value);
}
