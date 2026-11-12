import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/context/StoreContext';
import { useAuth } from '@/context/AuthContext';
import { Link, useRouter } from '@/context/RouterContext';
import { DashboardShell } from '@/components/DashboardShell';
import { LoadingIndicator, LoadingSpinner } from '@/components/LoadingIndicator';
import { formatINR, formatDateTime, formatDate } from '@/utils/format';
import type { Order, OrderStatus } from '@/types';
import { ApiError, api } from '@/services/api';
import { canRequestDeliveryOtp, isValidDeliveryOtp } from '@/pages/delivery-partner/deliveryOtp';
import { orderMatchesReference } from '@/services/realtimeSocket';
import { Truck, Package, Check, Clock, MapPin, Phone, Navigation, X, MailCheck, type LucideIcon } from 'lucide-react';

type View = 'overview' | 'active' | 'history';

const statusFlow: OrderStatus[] = ['confirmed', 'packed', 'out_for_delivery'];
const statusLabels: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  packed: 'Packed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export function DeliveryPartnerDashboard() {
  const { route } = useRouter();
  const { user } = useAuth();
  const { orders, updateOrderStatus, confirmDelivery, loading: ordersLoading, refresh } = useStore();
  const [view, setView] = useState<View>('overview');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [confirmSendCode, setConfirmSendCode] = useState(false);
  const [deliveryCodeRequested, setDeliveryCodeRequested] = useState(false);
  const [deliveryOtp, setDeliveryOtp] = useState('');
  const [retryAfterSeconds, setRetryAfterSeconds] = useState(0);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);
  const [otpMessageType, setOtpMessageType] = useState<'success' | 'error' | null>(null);
  const [sendingDeliveryCode, setSendingDeliveryCode] = useState(false);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const deliveryActionInFlight = useRef(false);
  const requestedOrderReference = useRef('');

  useEffect(() => {
    const orderReference = route.params.orderNumber || '';
    if (!orderReference || !user || user.role !== 'delivery_partner') {
      if (!orderReference) {
        requestedOrderReference.current = '';
        setSelectedOrder(null);
      }
      return;
    }
    const order = orders.find((candidate) => orderMatchesReference(candidate, orderReference)
      && candidate.deliveryPartnerId === user.id);
    if (order) {
      setSelectedOrder(order);
      return;
    }
    setSelectedOrder(null);
    if (!ordersLoading && requestedOrderReference.current !== orderReference) {
      requestedOrderReference.current = orderReference;
      refresh();
    }
  }, [route.params.orderNumber, orders, user, ordersLoading, refresh]);

  useEffect(() => {
    setConfirmSendCode(false);
    setDeliveryCodeRequested(false);
    setDeliveryOtp('');
    setRetryAfterSeconds(0);
    setOtpMessage(null);
    setOtpMessageType(null);
  }, [selectedOrder?.id]);

  useEffect(() => {
    if (retryAfterSeconds <= 0) return;
    const intervalId = window.setInterval(() => {
      setRetryAfterSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [retryAfterSeconds]);

  if (!user || user.role !== 'delivery_partner') {
    return (
      <DashboardShell title="Access Denied" role="delivery_partner">
        <p className="text-gray-600">You need to be signed in as a Delivery Partner to access this page.</p>
        <Link to="/login" className="text-blue-600 hover:underline mt-2 inline-block">Sign in</Link>
      </DashboardShell>
    );
  }

  if (ordersLoading && orders.length === 0) {
    return (
      <DashboardShell title="Delivery Partner Dashboard" role={user.role}>
        <LoadingIndicator label="Loading assigned deliveries..." className="min-h-[40vh]" />
      </DashboardShell>
    );
  }

  // Delivery partners can only progress orders assigned to them.
  const myActiveOrders = orders.filter((o) =>
    o.deliveryPartnerId === user.id &&
    ['confirmed', 'packed', 'out_for_delivery'].includes(o.status)
  );
  const myDeliveredOrders = orders.filter((o) => o.deliveryPartnerId === user.id && o.status === 'delivered');
  const outForDelivery = orders.filter((o) => o.deliveryPartnerId === user.id && o.status === 'out_for_delivery');
  const pendingPickup = orders.filter((o) => o.deliveryPartnerId === user.id && ['confirmed', 'packed'].includes(o.status));

  const advanceStatus = async (order: Order) => {
    const currentIdx = statusFlow.indexOf(order.status);
    if (currentIdx === -1 || currentIdx >= statusFlow.length - 1) return;
    const nextStatus = statusFlow[currentIdx + 1];
    setUpdatingStatusId(order.id);
    try {
      const success = await updateOrderStatus(order.id, nextStatus);
      if (success && selectedOrder?.id === order.id) setSelectedOrder({ ...order, status: nextStatus });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const resetDeliveryOtp = () => {
    setConfirmSendCode(false);
    setDeliveryCodeRequested(false);
    setDeliveryOtp('');
    setRetryAfterSeconds(0);
    setOtpMessage(null);
    setOtpMessageType(null);
    deliveryActionInFlight.current = false;
  };

  const requestDeliveryCode = async () => {
    if (!selectedOrder || !canRequestDeliveryOtp(user, selectedOrder) || deliveryActionInFlight.current) return;
    deliveryActionInFlight.current = true;
    setSendingDeliveryCode(true);
    setOtpMessage(null);
    setOtpMessageType(null);
    try {
      await api.orders.requestDeliveryOtp(selectedOrder.orderNumber!);
      setDeliveryCodeRequested(true);
      setConfirmSendCode(false);
      setRetryAfterSeconds(60);
      setOtpMessage('Delivery code sent to the customer’s email. Hand over the order before asking the customer for the code.');
      setOtpMessageType('success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to send the delivery code.';
      const retryAfterSeconds = error instanceof ApiError ? error.retryAfterSeconds : undefined;
      if (retryAfterSeconds !== undefined && retryAfterSeconds > 0) setRetryAfterSeconds(retryAfterSeconds);
      setOtpMessage(retryAfterSeconds !== undefined
        ? `${message} Try again in ${retryAfterSeconds} seconds.`
        : message);
      setOtpMessageType('error');
    } finally {
      deliveryActionInFlight.current = false;
      setSendingDeliveryCode(false);
    }
  };

  const submitDeliveryOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedOrder || !canRequestDeliveryOtp(user, selectedOrder) || deliveryActionInFlight.current) return;
    if (!isValidDeliveryOtp(deliveryOtp)) {
      setOtpMessage('Enter the six-digit delivery code.');
      setOtpMessageType('error');
      return;
    }
    deliveryActionInFlight.current = true;
    setConfirmingDelivery(true);
    setOtpMessage(null);
    setOtpMessageType(null);
    try {
      const updatedOrder = await confirmDelivery(selectedOrder.orderNumber!, deliveryOtp);
      setSelectedOrder(updatedOrder);
      setDeliveryCodeRequested(false);
      setDeliveryOtp('');
      setRetryAfterSeconds(0);
      setConfirmSendCode(false);
      setOtpMessage('Delivery confirmed. The order is now marked as delivered.');
      setOtpMessageType('success');
    } catch (error) {
      setOtpMessage(error instanceof Error ? error.message : 'Unable to confirm delivery.');
      setOtpMessageType('error');
    } finally {
      deliveryActionInFlight.current = false;
      setConfirmingDelivery(false);
    }
  };

  const navItems = [
    { key: 'overview', label: 'Overview', icon: Package },
    { key: 'active', label: 'Active Deliveries', icon: Truck },
    { key: 'history', label: 'Delivery History', icon: Check },
  ];

  return (
    <DashboardShell title="Delivery Partner Dashboard" role="delivery_partner" navItems={navItems} activeNav={view} onNavChange={(k) => setView(k as View)}>
      {view === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Clock} label="Pending Pickup" value={pendingPickup.length.toString()} color="bg-amber-50 text-amber-600" />
            <StatCard icon={Truck} label="Out for Delivery" value={outForDelivery.length.toString()} color="bg-purple-50 text-purple-600" />
            <StatCard icon={Check} label="Delivered" value={myDeliveredOrders.length.toString()} color="bg-green-50 text-green-600" />
            <StatCard icon={Package} label="Total Assigned" value={(myActiveOrders.length + myDeliveredOrders.length).toString()} color="bg-blue-50 text-blue-600" />
          </div>

          {/* Quick stats */}
          <div className="bg-white rounded-lg p-4">
            <h2 className="text-lg font-bold text-gray-900 mb-3">Today's Summary</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-gray-900">{myActiveOrders.length + myDeliveredOrders.length}</p>
                <p className="text-xs text-gray-500">Total Deliveries</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-green-700">{myDeliveredOrders.length}</p>
                <p className="text-xs text-gray-500">Completed</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-purple-700">{outForDelivery.length}</p>
                <p className="text-xs text-gray-500">In Transit</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-amber-700">{pendingPickup.length}</p>
                <p className="text-xs text-gray-500">To Pick Up</p>
              </div>
            </div>
          </div>

          {/* Quick access to active orders */}
          <div className="bg-white rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-gray-900">Pending Deliveries</h2>
              <button onClick={() => setView('active')} className="text-sm text-blue-600 hover:underline">View all →</button>
            </div>
            <div className="space-y-3">
              {myActiveOrders.slice(0, 3).map((o) => (
                <OrderRow key={o.id} order={o} onView={() => setSelectedOrder(o)} />
              ))}
              {myActiveOrders.length === 0 && (
                <p className="text-sm text-gray-400 py-4 text-center">No active deliveries. Great job!</p>
              )}
            </div>
          </div>
        </div>
      )}

      {view === 'active' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-gray-900">Active Deliveries ({myActiveOrders.length})</h2>
          {myActiveOrders.length === 0 ? (
            <div className="bg-white rounded-lg p-8 text-center">
              <Truck size={48} className="mx-auto text-gray-300" />
              <p className="text-gray-500 mt-3">No active deliveries at the moment.</p>
              <p className="text-sm text-gray-400 mt-1">New assignments will appear here automatically.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {myActiveOrders.map((o) => (
                <ActiveDeliveryCard
                  key={o.id}
                  order={o}
                  onAdvance={() => advanceStatus(o)}
                  onView={() => setSelectedOrder(o)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {view === 'history' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-gray-900">Delivery History ({myDeliveredOrders.length})</h2>
          {myDeliveredOrders.length === 0 ? (
            <div className="bg-white rounded-lg p-8 text-center">
              <Check size={48} className="mx-auto text-gray-300" />
              <p className="text-gray-500 mt-3">No completed deliveries yet.</p>
            </div>
          ) : (
            <div className="bg-white rounded-lg p-4 overflow-x-auto">
              <table className="w-full min-w-[780px] text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500 text-xs uppercase">
                    <th className="py-2 pr-4">Order ID</th>
                    <th className="py-2 pr-4">Customer</th>
                    <th className="py-2 pr-4">Items</th>
                    <th className="py-2 pr-4">Total</th>
                    <th className="py-2 pr-4">Payment</th>
                    <th className="py-2 pr-4">Delivered</th>
                    <th className="py-2">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {myDeliveredOrders.map((o) => (
                    <tr key={o.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 pr-4 font-medium">{o.id}</td>
                      <td className="py-3 pr-4 text-gray-700">{o.customerName}</td>
                      <td className="py-3 pr-4 text-gray-600">{o.items.length}</td>
                      <td className="py-3 pr-4 font-medium">{formatINR(o.total)}</td>
                      <td className="py-3 pr-4">
                        <span className={`text-xs ${o.paymentStatus === 'paid' ? 'text-green-600' : 'text-amber-600'}`}>
                          {o.paymentMethod === 'cod' ? 'COD Collected' : 'Prepaid'}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-gray-500 text-xs">{o.deliveredAt ? formatDate(o.deliveredAt) : '—'}</td>
                      <td className="py-3">
                        <button onClick={() => setSelectedOrder(o)} className="text-blue-600 hover:underline text-xs font-medium">View</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Order detail modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSelectedOrder(null)} />
          <div className="relative my-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-4 sm:my-0 sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <h3 className="min-w-0 break-words text-lg font-bold text-gray-900">Order {selectedOrder.orderNumber || selectedOrder.id}</h3>
              <button onClick={() => setSelectedOrder(null)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>

            {/* Status badge */}
            <span className={`inline-block text-xs font-medium px-3 py-1 rounded-full mb-4 ${
              selectedOrder.status === 'delivered' ? 'bg-green-100 text-green-700' :
              selectedOrder.status === 'out_for_delivery' ? 'bg-purple-100 text-purple-700' :
              selectedOrder.status === 'packed' ? 'bg-amber-100 text-amber-700' :
              'bg-blue-100 text-blue-700'
            }`}>
              {statusLabels[selectedOrder.status]}
            </span>

            {canRequestDeliveryOtp(user, selectedOrder) && (
              <section aria-labelledby="delivery-code-heading" className="mb-4 rounded-md border border-blue-200 bg-blue-50 p-4">
                <div className="flex items-start gap-3">
                  <MailCheck size={20} className="mt-0.5 shrink-0 text-blue-700" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <h4 id="delivery-code-heading" className="text-sm font-semibold text-gray-900">Customer delivery code</h4>
                    {!deliveryCodeRequested && !confirmSendCode && (
                      <>
                        <p className="mt-1 text-sm text-gray-700">Send a six-digit code to the customer’s email to confirm handover.</p>
                        <button
                          type="button"
                          onClick={() => { setConfirmSendCode(true); setOtpMessage(null); setOtpMessageType(null); }}
                          className="mt-3 rounded-md border border-blue-700 bg-blue-700 px-3 py-2 text-sm font-medium text-white hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                        >
                          Send delivery code
                        </button>
                      </>
                    )}

                    {confirmSendCode && (
                      <div className="mt-3 rounded border border-blue-200 bg-white p-3">
                        <p className="text-sm text-gray-800">{deliveryCodeRequested ? 'Send a new code to the customer’s saved email?' : 'Send the code to the customer’s saved email now?'}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={sendingDeliveryCode}
                            onClick={() => void requestDeliveryCode()}
                            className="rounded-md bg-blue-700 px-3 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                          >
                            {sendingDeliveryCode && <LoadingSpinner />}
                            {sendingDeliveryCode ? 'Sending code...' : 'Confirm and send'}
                          </button>
                          <button
                            type="button"
                            disabled={sendingDeliveryCode}
                            onClick={() => setConfirmSendCode(false)}
                            className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {deliveryCodeRequested && (
                      <>
                        <p className="mt-1 text-sm text-gray-700">Hand over the order first. Only then ask the customer to read you the six-digit code sent to their email.</p>
                        <form onSubmit={(event) => void submitDeliveryOtp(event)} className="mt-3 space-y-3">
                          <label htmlFor="delivery-otp" className="block text-sm font-medium text-gray-800">Six-digit delivery code</label>
                          <input
                            id="delivery-otp"
                            type="text"
                            value={deliveryOtp}
                            onChange={(event) => setDeliveryOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            pattern="[0-9]{6}"
                            maxLength={6}
                            aria-describedby="delivery-otp-help"
                            aria-invalid={otpMessageType === 'error' ? true : undefined}
                            className="w-full max-w-xs rounded-md border border-gray-300 bg-white px-3 py-2.5 text-center text-lg text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                          />
                          <p id="delivery-otp-help" className="text-xs text-gray-600">The customer should share this code only after receiving the order.</p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="submit"
                              disabled={confirmingDelivery || deliveryOtp.length !== 6}
                              className="rounded-md bg-green-700 px-3 py-2 text-sm font-medium text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-700 focus-visible:ring-offset-2"
                            >
                              {confirmingDelivery && <LoadingSpinner />}
                              {confirmingDelivery ? 'Verifying code...' : 'Confirm delivery'}
                            </button>
                            <button
                              type="button"
                              disabled={sendingDeliveryCode || confirmingDelivery || retryAfterSeconds > 0}
                              onClick={() => { setConfirmSendCode(true); setOtpMessage(null); setOtpMessageType(null); }}
                              className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-white disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                            >
                              {retryAfterSeconds > 0 ? `Resend in ${retryAfterSeconds}s` : 'Send code again'}
                            </button>
                          </div>
                        </form>
                      </>
                    )}

                    {otpMessage && (
                      <p role={otpMessageType === 'error' ? 'alert' : 'status'} aria-live={otpMessageType === 'error' ? 'assertive' : 'polite'} className={`mt-3 rounded-md px-3 py-2 text-sm ${otpMessageType === 'error' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                        {otpMessage}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {selectedOrder.status === 'delivered' && otpMessage && (
              <p role="status" aria-live="polite" className="mb-4 rounded-md bg-green-100 px-3 py-2 text-sm text-green-800">{otpMessage}</p>
            )}

            {/* Customer info */}
            <div className="bg-gray-50 rounded-lg p-3 mb-4">
              <h4 className="text-sm font-semibold mb-2">Delivery Address</h4>
              <div className="flex items-start gap-2 text-sm text-gray-700">
                <MapPin size={16} className="mt-0.5 shrink-0 text-gray-400" />
                <div>
                  <p className="break-words font-medium">{selectedOrder.address.fullName}</p>
                  <p className="break-words">{selectedOrder.address.line1}</p>
                  <p>{selectedOrder.address.city}, {selectedOrder.address.state} - {selectedOrder.address.pincode}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-700 mt-2">
                <Phone size={16} className="text-gray-400" />
                <span>{selectedOrder.customerPhone}</span>
              </div>
            </div>

            {/* Items */}
            <h4 className="text-sm font-semibold mb-2">Items to Deliver</h4>
            <div className="space-y-2 mb-4">
              {selectedOrder.items.map((item) => (
                <div key={item.productId} className="flex gap-3 items-center">
                  <div className="w-12 h-12 bg-gray-50 rounded overflow-hidden shrink-0">
                    <img src={item.productImage} alt="" className="w-full h-full object-contain p-1" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900 line-clamp-1">{item.productName}</p>
                    <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                  </div>
                  <p className="text-sm font-medium">{formatINR(item.price * item.quantity)}</p>
                </div>
              ))}
            </div>

            {/* Total + payment */}
            <div className="border-t border-gray-200 pt-3 space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-gray-600">Subtotal</span><span>{formatINR(selectedOrder.subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-gray-600">Shipping</span><span>{selectedOrder.shipping === 0 ? 'FREE' : formatINR(selectedOrder.shipping)}</span></div>
              <div className="flex justify-between font-bold"><span>Total</span><span>{formatINR(selectedOrder.total)}</span></div>
              <div className="flex justify-between pt-1">
                <span className="text-gray-600">Payment</span>
                <span className={selectedOrder.paymentStatus === 'paid' ? 'text-green-600 font-medium' : 'text-amber-600 font-medium'}>
                  {selectedOrder.paymentMethod === 'cod' ? `COD — ${selectedOrder.paymentStatus === 'paid' ? 'Collected' : 'To Collect'}` : 'Prepaid'}
                </span>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              {selectedOrder.status !== 'delivered' && selectedOrder.status !== 'cancelled' && selectedOrder.status !== 'out_for_delivery' && statusFlow.includes(selectedOrder.status) && (
                <button
                  onClick={() => advanceStatus(selectedOrder)}
                  disabled={updatingStatusId === selectedOrder.id}
                  className="flex-1 bg-[#9de8e1] hover:bg-[#75d8d0] text-gray-900 font-medium py-2.5 rounded-full border border-[#75d8d0] flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {updatingStatusId === selectedOrder.id
                    ? <LoadingSpinner />
                    : selectedOrder.status === 'confirmed' ? <Package size={16} /> : <Navigation size={16} />}
                  {updatingStatusId === selectedOrder.id
                    ? 'Updating order...'
                    : selectedOrder.status === 'confirmed' ? 'Mark as Picked Up' : 'Start Delivery'}
                </button>
              )}
              <button onClick={() => { setSelectedOrder(null); resetDeliveryOtp(); }} className="rounded-md px-6 text-gray-600 hover:text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700">Close</button>
            </div>

            <p className="text-xs text-gray-400 mt-3 text-center">Placed on {formatDateTime(selectedOrder.placedAt)}</p>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

function StatCard({ icon: Icon, label, value, color }: { icon: LucideIcon; label: string; value: string; color: string }) {
  return (
    <div className="bg-white rounded-lg p-4 flex items-center gap-3">
      <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${color}`}>
        <Icon size={24} />
      </div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}

function OrderRow({ order, onView }: { order: Order; onView: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 p-3 hover:bg-gray-50">
      <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center shrink-0">
        <Package size={18} className="text-purple-600" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900">{order.orderNumber || order.id}</p>
        <p className="text-xs text-gray-500">{order.customerName} • {order.address.city}</p>
      </div>
      <span className={`max-w-full text-xs font-medium px-2 py-1 rounded ${
        order.status === 'out_for_delivery' ? 'bg-purple-100 text-purple-700' :
        order.status === 'packed' ? 'bg-amber-100 text-amber-700' :
        'bg-blue-100 text-blue-700'
      }`}>
        {statusLabels[order.status]}
      </span>
      <button onClick={onView} className="text-blue-600 hover:underline text-xs font-medium shrink-0">View</button>
    </div>
  );
}

function ActiveDeliveryCard({ order, onAdvance, onView }: { order: Order; onAdvance: () => void; onView: () => void }) {
  return (
    <div className="bg-white rounded-lg p-4">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <p className="text-sm font-bold text-gray-900">{order.orderNumber || order.id}</p>
          <p className="text-xs text-gray-500">{formatDateTime(order.placedAt)}</p>
        </div>
        <span className={`text-xs font-medium px-3 py-1 rounded-full ${
          order.status === 'out_for_delivery' ? 'bg-purple-100 text-purple-700' :
          order.status === 'packed' ? 'bg-amber-100 text-amber-700' :
          'bg-blue-100 text-blue-700'
        }`}>
          {statusLabels[order.status]}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2">
        <div className="flex items-start gap-2">
          <MapPin size={16} className="mt-0.5 text-gray-400 shrink-0" />
          <div>
            <p className="text-gray-900 font-medium">{order.address.fullName}</p>
            <p className="break-words text-xs text-gray-600">{order.address.line1}</p>
            <p className="text-gray-600 text-xs">{order.address.city}, {order.address.state} - {order.address.pincode}</p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Phone size={16} className="mt-0.5 text-gray-400 shrink-0" />
          <div>
            <p className="text-gray-600 text-xs">Contact</p>
            <p className="text-gray-900 text-sm">{order.customerPhone}</p>
            <p className="text-gray-600 text-xs mt-1">{order.items.length} item{order.items.length !== 1 ? 's' : ''} • {formatINR(order.total)}</p>
            <p className={`text-xs mt-0.5 ${order.paymentMethod === 'cod' ? 'text-amber-600 font-medium' : 'text-green-600'}`}>
              {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Prepaid'}
            </p>
          </div>
        </div>
      </div>

      <div className="flex gap-2 mt-4">
        <button
          onClick={order.status === 'out_for_delivery' ? onView : onAdvance}
          className="flex-1 bg-[#9de8e1] hover:bg-[#75d8d0] text-gray-900 font-medium py-2.5 rounded-full border border-[#75d8d0] flex items-center justify-center gap-2 text-sm"
        >
          {order.status === 'confirmed' ? <><Package size={16} /> Mark as Picked Up</> :
           order.status === 'packed' ? <><Navigation size={16} /> Start Delivery</> :
           <><MailCheck size={16} /> Confirm with code</>}
        </button>
        <button onClick={onView} className="px-4 border border-gray-300 hover:bg-gray-50 rounded-full text-sm font-medium text-gray-700">
          Details
        </button>
      </div>
    </div>
  );
}
