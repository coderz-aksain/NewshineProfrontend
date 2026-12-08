import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useRouter } from '@/context/RouterContext';
import { useAuth } from '@/context/AuthContext';
import { useStore } from '@/context/StoreContext';
import { LoadingIndicator, LoadingSpinner } from '@/components/LoadingIndicator';
import { formatINR, formatDateTime, formatDate } from '@/utils/format';
import type { OrderStatus } from '@/types';
import { Package, MapPin, Clock, Check, Truck, X } from 'lucide-react';
import { orderMatchesReference } from '@/services/realtimeSocket';

const statusColors: Record<OrderStatus, string> = {
  pending: 'bg-gray-100 text-gray-700',
  confirmed: 'bg-blue-100 text-blue-700',
  packed: 'bg-amber-100 text-amber-700',
  out_for_delivery: 'bg-purple-100 text-purple-700',
  delivered: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
};

const statusLabels: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  packed: 'Packed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const statusOrder: OrderStatus[] = ['pending', 'confirmed', 'packed', 'out_for_delivery', 'delivered'];

export function OrdersPage() {
  const { user } = useAuth();
  const { route } = useRouter();
  const { orders, cancelOrder, loading, refresh } = useStore();
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);
  const requestedOrderReference = useRef('');
  const orderReference = route.params.orderNumber || '';
  const myOrders = useMemo(() => user ? orders.filter((o) => o.customerId === user.id) : [], [orders, user]);

  useEffect(() => {
    if (!user || !orderReference) {
      requestedOrderReference.current = '';
      setHighlightedOrderId(null);
      return;
    }

    const matchingOrder = myOrders.find((order) => orderMatchesReference(order, orderReference));
    if (matchingOrder) {
      setHighlightedOrderId(matchingOrder.id);
      window.requestAnimationFrame(() => {
        const orderElement = Array.from(document.querySelectorAll<HTMLElement>('[data-order-id]'))
          .find((element) => element.dataset.orderId === matchingOrder.id);
        orderElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    if (!loading && requestedOrderReference.current !== orderReference) {
      requestedOrderReference.current = orderReference;
      refresh();
    }
  }, [user, orderReference, myOrders, loading, refresh]);

  if (!user) {
    return (
      <div className="bg-[#edf4f4] min-h-screen flex items-center justify-center">
        <div className="mx-4 max-w-md rounded-lg bg-white p-6 text-center sm:p-8">
          <h1 className="text-xl font-bold text-gray-900">Please sign in to view your orders</h1>
          <Link to="/login" className="inline-block mt-4 bg-[#9de8e1] hover:bg-[#75d8d0] text-gray-900 font-medium py-2 px-6 rounded-full border border-[#75d8d0]">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (loading && orders.length === 0) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center bg-[#edf4f4]">
        <LoadingIndicator label="Loading your orders..." />
      </div>
    );
  }

  if (myOrders.length === 0) {
    return (
      <div className="bg-[#edf4f4] min-h-screen flex items-center justify-center">
        <div className="mx-4 max-w-md rounded-lg bg-white p-6 text-center sm:p-8">
          <Package size={64} className="mx-auto text-gray-300" />
          <h1 className="text-xl font-bold text-gray-900 mt-4">No orders yet</h1>
          <p className="text-sm text-gray-500 mt-2">When you place orders, they will appear here.</p>
          <Link to="/" className="inline-block mt-4 bg-[#9de8e1] hover:bg-[#75d8d0] text-gray-900 font-medium py-2 px-6 rounded-full border border-[#75d8d0]">
            Start Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#edf4f4] min-h-screen">
      <div className="max-w-5xl mx-auto px-4 py-4">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Your Orders</h1>
        <div className="space-y-4">
          {myOrders.map((order) => {
            const currentStepIndex = statusOrder.indexOf(order.status);
            const isCancelled = order.status === 'cancelled';

            return (
              <div
                key={order.id}
                data-order-id={order.id}
                className={`min-w-0 rounded-lg p-3 transition-colors sm:p-4 ${highlightedOrderId === order.id ? 'bg-teal-50 ring-2 ring-[#36a9a1]' : 'bg-white'}`}
              >
                {/* Order header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-200">
                  <div className="flex min-w-0 flex-wrap gap-x-4 gap-y-3 sm:gap-6">
                    <div>
                      <p className="text-xs text-gray-500 uppercase">Order Placed</p>
                      <p className="text-sm text-gray-900">{formatDateTime(order.placedAt)}</p>
                    </div>
                    {['pending', 'confirmed'].includes(order.status) && (
                      <div className="pt-3">
                        <button
                          type="button"
                          disabled={cancellingId === order.id}
                          onClick={async () => {
                            setCancellingId(order.id);
                            await cancelOrder(order.id);
                            setCancellingId(null);
                          }}
                          className="text-sm text-red-600 hover:text-red-800 disabled:opacity-60"
                        >
                          {cancellingId === order.id && <LoadingSpinner />}
                          {cancellingId === order.id ? 'Cancelling...' : 'Cancel order'}
                        </button>
                      </div>
                    )}
                    <div>
                      <p className="text-xs text-gray-500 uppercase">Total</p>
                      <p className="text-sm text-gray-900 font-medium">{formatINR(order.total)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase">Order ID</p>
                      <p className="break-all text-sm text-gray-900">{order.id}</p>
                    </div>
                  </div>
                  <span className={`text-xs font-medium px-3 py-1 rounded-full ${statusColors[order.status]}`}>
                    {statusLabels[order.status]}
                  </span>
                </div>
                {order.dealerCallRequired && (
                  <div role="status" className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    Dealer call required to confirm delivery for this address.
                  </div>
                )}

                {/* Tracking */}
                {!isCancelled && (
                  <div className="py-4">
                    <div className="flex items-center justify-between relative">
                        <div className="absolute top-3 left-0 right-0 h-0.5 bg-gray-200" />
                        <div
                          className="absolute top-3 left-0 h-0.5 bg-green-500 transition-all"
                          style={{ width: `${(currentStepIndex / (statusOrder.length - 1)) * 100}%` }}
                        />
                        {statusOrder.map((s, i) => {
                          const Icon = i === 0 ? Package : i === 1 ? Check : i === 2 ? Package : i === 3 ? Truck : Check;
                          const completed = i <= currentStepIndex;
                          return (
                            <div key={s} className="relative z-10 flex flex-col items-center gap-1">
                              <div className={`w-6 h-6 rounded-full flex items-center justify-center ${completed ? 'bg-green-500 text-white' : 'bg-white border-2 border-gray-300 text-gray-300'}`}>
                                <Icon size={12} />
                              </div>
                              <span className={`max-w-[3.5rem] break-words text-center text-[9px] leading-tight sm:text-[10px] ${completed ? 'text-gray-900 font-medium' : 'text-gray-400'}`}>
                                {statusLabels[s]}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                {isCancelled && (
                  <div className="py-3 flex items-center gap-2 text-red-600">
                    <X size={18} />
                    <span className="text-sm font-medium">This order was cancelled</span>
                  </div>
                )}

                {/* Items */}
                <div className="pt-3 border-t border-gray-200 space-y-3">
                  {order.items.map((item) => (
                    <div key={item.productId} className="flex min-w-0 gap-3">
                      <Link to={`/product/${item.productId}`} className="shrink-0">
                        <div className="w-16 h-16 bg-gray-50 rounded overflow-hidden">
                          <img src={item.productImage} alt={item.productName} className="w-full h-full object-contain p-1" />
                        </div>
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link to={`/product/${item.productId}`}>
                          <p className="text-sm text-gray-900 hover:text-[#c45500] line-clamp-2">{item.productName}</p>
                        </Link>
                        <p className="text-xs text-gray-500 mt-0.5">Qty: {item.quantity} • {formatINR(item.price)} each</p>
                      </div>
                      <p className="shrink-0 break-words text-right text-sm font-bold text-gray-900">{formatINR(item.price * item.quantity)}</p>
                    </div>
                  ))}
                </div>

                {/* Delivery address + payment */}
                <div className="pt-3 mt-3 border-t border-gray-200 flex flex-wrap gap-6 text-xs text-gray-600">
                  <div className="flex items-start gap-1.5">
                    <MapPin size={14} className="mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-gray-900">Ship to</p>
                      <p>{order.address.line1}, {order.address.city}, {order.address.state} - {order.address.pincode}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <Clock size={14} className="mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-gray-900">Payment</p>
                      <p>{order.paymentMethod === 'razorpay' ? 'Razorpay' : 'COD'} — {order.paymentStatus}</p>
                    </div>
                  </div>
                  {order.deliveredAt && (
                    <div className="flex items-start gap-1.5">
                      <Check size={14} className="mt-0.5 shrink-0 text-green-600" />
                      <div>
                        <p className="font-medium text-gray-900">Delivered on</p>
                        <p>{formatDate(order.deliveredAt)}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
