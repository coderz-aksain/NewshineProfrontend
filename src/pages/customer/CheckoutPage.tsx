import { useRef, useState } from 'react';
import { Link } from '@/context/RouterContext';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useStore } from '@/context/StoreContext';
import { formatINR } from '@/utils/format';
import type { Order } from '@/types';
import { Check, CreditCard, Lock, Truck, ChevronRight } from 'lucide-react';
import { api, type RazorpayOrderSession, type RazorpayPaymentResult } from '@/services/api';
import { loadRazorpayScript, openRazorpayCheckout } from './razorpayCheckout';
import { LoadingSpinner } from '@/components/LoadingIndicator';

export function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const { user } = useAuth();
  const { addOrder, refresh } = useStore();

  const [step, setStep] = useState<'address' | 'payment' | 'review' | 'success'>('address');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [address, setAddress] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    line1: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [processing, setProcessing] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [completedOrderId, setCompletedOrderId] = useState<string | null>(null);
  const [completedPaymentMethod, setCompletedPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [orderError, setOrderError] = useState<string | null>(null);
  const [checkoutStatus, setCheckoutStatus] = useState<'idle' | 'creating' | 'loading' | 'payment' | 'verifying'>('idle');
  const checkoutLockRef = useRef(false);
  const checkoutFinishedRef = useRef(false);
  const pendingCheckoutRef = useRef<RazorpayOrderSession | null>(null);
  const pendingPaymentRef = useRef<{ orderId: string; result: RazorpayPaymentResult } | null>(null);

  const shipping = subtotal >= 999 ? 0 : 99;
  const total = subtotal + shipping;

  if (items.length === 0 && step !== 'success') {
    return (
      <div className="bg-[#edf4f4] min-h-screen flex items-center justify-center">
        <div className="mx-4 max-w-md rounded-lg bg-white p-6 text-center sm:p-8">
          <h1 className="text-xl font-bold text-gray-900">Your cart is empty</h1>
          <Link to="/" className="inline-block mt-4 bg-[#9de8e1] hover:bg-[#75d8d0] text-gray-900 font-medium py-2 px-6 rounded-full border border-[#75d8d0]">
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  if (!user || user.role !== 'customer') {
    return (
      <div className="bg-[#edf4f4] min-h-screen flex items-center justify-center">
        <div className="mx-4 max-w-md rounded-lg bg-white p-6 text-center sm:p-8">
          <h1 className="text-xl font-bold text-gray-900">Please sign in as a customer to checkout</h1>
          <Link to="/login" className="inline-block mt-4 bg-[#9de8e1] hover:bg-[#75d8d0] text-gray-900 font-medium py-2 px-6 rounded-full border border-[#75d8d0]">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const completeVerifiedPayment = async (orderId: string, result: RazorpayPaymentResult) => {
    setCheckoutStatus('verifying');
    setOrderError(null);
    try {
      await api.orders.verifyRazorpayPayment(orderId, result);
      pendingPaymentRef.current = null;
      pendingCheckoutRef.current = null;
      setCompletedOrderId(orderId);
      setCompletedPaymentMethod('razorpay');
      clearCart();
      refresh();
      setStep('success');
      try {
        setCompletedOrder(await api.orders.get(orderId));
      } catch (error) {
        setOrderError(error instanceof Error
          ? `Payment verified. Order details could not be loaded: ${error.message}`
          : 'Payment verified. Order details could not be loaded.');
      }
    } catch (error) {
      setOrderError(error instanceof Error ? error.message : 'The backend could not verify the payment.');
      checkoutLockRef.current = false;
      setCheckoutStatus('idle');
      setProcessing(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (checkoutLockRef.current) return;
    checkoutLockRef.current = true;
    setProcessing(true);
    setOrderError(null);

    if (paymentMethod === 'cod') {
      setCheckoutStatus('creating');
      const order = await addOrder({
        items: items.map(({ product, quantity }) => ({ productId: product.id, quantity })),
        address,
        paymentMethod: 'cod',
      });
      if (order) {
        setCompletedOrder(order);
        setCompletedOrderId(order.id);
        setCompletedPaymentMethod('cod');
        clearCart();
        setStep('success');
      } else {
        setOrderError('We could not place your order. Check the API error message and try again.');
      }
      checkoutLockRef.current = false;
      setCheckoutStatus('idle');
      setProcessing(false);
      return;
    }

    const pendingPayment = pendingPaymentRef.current;
    if (pendingPayment) {
      await completeVerifiedPayment(pendingPayment.orderId, pendingPayment.result);
      return;
    }

    try {
      setCheckoutStatus('creating');
      if (!pendingCheckoutRef.current) {
        pendingCheckoutRef.current = await api.orders.createRazorpay({
          items: items.map(({ product, quantity }) => ({ productId: product.id, quantity })),
          address,
        });
      }
      const checkoutSession = pendingCheckoutRef.current;
      setCheckoutStatus('loading');
      await loadRazorpayScript();
      checkoutFinishedRef.current = false;
      let paymentFailureMessage: string | null = null;
      setCheckoutStatus('payment');
      openRazorpayCheckout(checkoutSession.payment, {
        onSuccess: (result) => {
          if (checkoutFinishedRef.current) return;
          checkoutFinishedRef.current = true;
          pendingPaymentRef.current = { orderId: checkoutSession.id, result };
          void completeVerifiedPayment(checkoutSession.id, result);
        },
        onDismiss: () => {
          if (checkoutFinishedRef.current) return;
          checkoutFinishedRef.current = true;
          checkoutLockRef.current = false;
          setCheckoutStatus('idle');
          setProcessing(false);
          setOrderError(paymentFailureMessage || 'Payment was cancelled. You can try again without creating another order.');
        },
        onFailure: (failure) => {
          if (checkoutFinishedRef.current) return;
          paymentFailureMessage = failure.error?.description || failure.error?.reason || 'Razorpay could not complete the payment. Please try again.';
          setOrderError(paymentFailureMessage);
        },
      });
    } catch (error) {
      checkoutLockRef.current = false;
      setCheckoutStatus('idle');
      setProcessing(false);
      setOrderError(error instanceof Error ? error.message : 'Unable to start Razorpay checkout. Please try again.');
    }
  };

  if (step === 'success') {
    return (
      <div className="bg-[#edf4f4] min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-lg rounded-lg bg-white p-5 text-center sm:p-8">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
            <Check size={32} className="text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mt-4">{completedPaymentMethod === 'razorpay' ? 'Payment Verified!' : 'Order Placed Successfully!'}</h1>
          <p className="text-sm text-gray-600 mt-2">
            {completedPaymentMethod === 'razorpay'
              ? 'Your payment was confirmed by the server. Thank you for shopping with ShinePro.'
              : 'Thank you for shopping with ShinePro. Pay with cash when your order is delivered.'}
          </p>
          <div className="bg-gray-50 rounded-lg p-4 mt-4 text-left">
            <div className="flex flex-wrap justify-between gap-x-3 py-1 text-sm">
              <span className="text-gray-500">Order ID</span>
              <span className="break-all text-right font-semibold">{completedOrder?.id || completedOrderId}</span>
            </div>
            {completedOrder && <div className="flex flex-wrap justify-between gap-x-3 py-1 text-sm">
              <span className="text-gray-500">Total Amount</span>
              <span className="font-semibold">{formatINR(completedOrder.total)}</span>
            </div>}
            <div className="flex flex-wrap justify-between gap-x-3 py-1 text-sm">
              <span className="text-gray-500">Payment</span>
              <span className="font-semibold">{completedPaymentMethod === 'razorpay' ? 'Razorpay' : 'Cash on Delivery'}</span>
            </div>
            <div className="flex justify-between text-sm py-1">
              <span className="text-gray-500">Delivery to</span>
              <span className="font-semibold">{completedOrder?.address.city || address.city}, {completedOrder?.address.state || address.state}</span>
            </div>
          </div>
          {orderError && <p role="status" className="mt-3 text-left text-sm text-amber-700">{orderError}</p>}
          <p className="text-sm text-gray-600 mt-4">Estimated delivery: 2-3 business days</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link to="/orders" className="flex-1 bg-[#9de8e1] hover:bg-[#75d8d0] text-gray-900 font-medium py-2.5 rounded-full border border-[#75d8d0]">
              View Orders
            </Link>
            <Link to="/" className="flex-1 bg-white hover:bg-gray-50 text-gray-900 font-medium py-2.5 rounded-full border border-gray-300">
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const steps = [
    { key: 'address', label: 'Address', icon: Truck },
    { key: 'payment', label: 'Payment', icon: CreditCard },
    { key: 'review', label: 'Review', icon: Check },
  ];

  return (
    <div className="bg-[#edf4f4] min-h-screen">
      <div className="max-w-5xl mx-auto px-4 py-4">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Checkout</h1>

        {/* Step indicator */}
        <div className="mb-4 flex items-center gap-1 rounded-lg bg-white p-2 sm:gap-2 sm:p-3">
          {steps.map((s, idx) => {
            const Icon = s.icon;
            const isActive = step === s.key;
            const isPast = steps.findIndex((x) => x.key === step) > idx;
            return (
              <div key={s.key} className="flex min-w-0 flex-1 items-center gap-1 sm:gap-2">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold sm:h-8 sm:w-8 ${isActive ? 'bg-[#f08804] text-white' : isPast ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-500'}`}>
                  {isPast ? <Check size={16} /> : <Icon size={16} />}
                </div>
                <span className={`min-w-0 text-xs sm:text-sm ${isActive ? 'font-bold text-gray-900' : 'text-gray-500'}`}>{s.label}</span>
                {idx < steps.length - 1 && <ChevronRight size={16} className="text-gray-300 ml-auto" />}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8">
            {/* Address step */}
            {step === 'address' && (
              <div className="rounded-lg bg-white p-4">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Delivery Address</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={address.fullName}
                    onChange={(e) => setAddress({ ...address, fullName: e.target.value })}
                    className="min-w-0 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                  />
                  <input
                    type="tel"
                    placeholder="Phone Number"
                    value={address.phone}
                    onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                    className="min-w-0 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                  />
                  <input
                    type="text"
                    placeholder="Flat / House no, Building, Street"
                    value={address.line1}
                    onChange={(e) => setAddress({ ...address, line1: e.target.value })}
                    className="min-w-0 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1] md:col-span-2"
                  />
                  <input
                    type="text"
                    placeholder="City"
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, city: e.target.value })}
                    className="min-w-0 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                  />
                  <input
                    type="text"
                    placeholder="State"
                    value={address.state}
                    onChange={(e) => setAddress({ ...address, state: e.target.value })}
                    className="min-w-0 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                  />
                  <input
                    type="text"
                    placeholder="Pincode"
                    value={address.pincode}
                    onChange={(e) => setAddress({ ...address, pincode: e.target.value })}
                    className="min-w-0 w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1] md:col-span-2"
                  />
                </div>
                <button
                  onClick={() => setStep('payment')}
                  disabled={!address.fullName || !address.phone || !address.line1 || !address.city || !address.state || !address.pincode}
                  className="mt-4 bg-[#9de8e1] hover:bg-[#75d8d0] disabled:bg-gray-200 disabled:cursor-not-allowed text-gray-900 font-medium py-2.5 px-6 rounded-full border border-[#75d8d0] transition-colors"
                >
                  Continue to Payment
                </button>
              </div>
            )}

            {/* Payment step */}
            {step === 'payment' && (
              <div className="bg-white rounded-lg p-4">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Payment Method</h2>
                <div className="space-y-3">
                  <label className={`flex cursor-pointer items-start gap-3 rounded-lg border-2 p-4 ${paymentMethod === 'razorpay' ? 'border-[#f08804] bg-[#d7f5f2]' : 'border-gray-200'}`}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="razorpay"
                      checked={paymentMethod === 'razorpay'}
                      onChange={() => setPaymentMethod('razorpay')}
                      className="mt-1 accent-[#f08804]"
                    />
                    <CreditCard size={20} className="mt-0.5 text-gray-600" />
                    <span>
                      <span className="block text-sm font-medium">Online payment</span>
                      <span className="mt-1 block text-xs text-gray-500">Pay securely with Razorpay (Test Mode).</span>
                    </span>
                  </label>
                  <label className={`flex cursor-pointer items-start gap-3 rounded-lg border-2 p-4 ${paymentMethod === 'cod' ? 'border-[#f08804] bg-[#d7f5f2]' : 'border-gray-200'}`}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cod"
                      checked={paymentMethod === 'cod'}
                      onChange={() => setPaymentMethod('cod')}
                      className="mt-1 accent-[#f08804]"
                    />
                    <Truck size={20} className="mt-0.5 text-gray-600" />
                    <span>
                      <span className="block text-sm font-medium">Cash on Delivery (COD)</span>
                      <span className="mt-1 block text-xs text-gray-500">Pay with cash when your order is delivered.</span>
                    </span>
                  </label>
                </div>

                <div className="mt-4 flex flex-wrap gap-3">
                  <button onClick={() => setStep('address')} className="text-sm text-gray-600 hover:underline px-4 py-2">← Back</button>
                  <button
                    onClick={() => setStep('review')}
                    className="bg-[#9de8e1] hover:bg-[#75d8d0] text-gray-900 font-medium py-2.5 px-6 rounded-full border border-[#75d8d0]"
                  >
                    Continue to Review
                  </button>
                </div>
              </div>
            )}

            {/* Review step */}
            {step === 'review' && (
              <div className="bg-white rounded-lg p-4">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Review Your Order</h2>

                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-gray-900 mb-2">Delivery Address</h3>
                  <div className="bg-gray-50 rounded p-3 text-sm text-gray-700">
                    <p className="font-medium">{address.fullName}</p>
                    <p>{address.line1}</p>
                    <p>{address.city}, {address.state} - {address.pincode}</p>
                    <p>Phone: {address.phone}</p>
                  </div>
                </div>

                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-gray-900 mb-2">Payment Method</h3>
                  <div className="bg-gray-50 rounded p-3 text-sm text-gray-700">
                    {paymentMethod === 'razorpay' ? 'Online payment — Razorpay (Test Mode)' : 'Cash on Delivery (COD)'}
                  </div>
                </div>

                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-gray-900 mb-2">Items ({items.length})</h3>
                  <div className="space-y-3">
                    {items.map((item) => (
                      <div key={item.product.id} className="flex gap-3 items-center">
                        <div className="w-16 h-16 bg-gray-50 rounded overflow-hidden shrink-0">
                          <img src={item.product.images[0]} alt="" className="w-full h-full object-contain p-1" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-900 line-clamp-1">{item.product.name}</p>
                          <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                        </div>
                        <p className="text-sm font-bold">{formatINR(item.product.price * item.quantity)}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button onClick={() => setStep('payment')} className="text-sm text-gray-600 hover:underline px-4 py-2">← Back</button>
                  <button
                    onClick={handlePlaceOrder}
                    disabled={processing}
                    className="flex-1 bg-[#ffa41c] hover:bg-[#fa8900] disabled:opacity-60 text-gray-900 font-medium py-2.5 rounded-full border border-[#ff8f00] transition-colors"
                  >
                    {processing && <LoadingSpinner className="mr-2 h-4 w-4 align-[-3px]" />}
                    {checkoutStatus === 'creating' ? paymentMethod === 'cod' ? 'Placing Order…' : 'Creating Order…'
                      : checkoutStatus === 'loading' ? 'Loading Checkout…'
                        : checkoutStatus === 'payment' ? 'Razorpay Checkout Open'
                          : checkoutStatus === 'verifying' ? 'Verifying Payment…'
                            : pendingPaymentRef.current ? 'Retry Payment Verification'
                              : paymentMethod === 'cod' ? 'Place COD Order' : 'Pay with Razorpay'}
                  </button>
                </div>
                {orderError && <p role="alert" className="mt-3 text-sm text-red-700">{orderError}</p>}
              </div>
            )}
          </div>

          {/* Order summary */}
          <div className="lg:col-span-4">
            <div className="rounded-lg bg-white p-4 lg:sticky lg:top-[110px]">
              <h3 className="text-sm font-bold text-gray-900 mb-3">Order Summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-gray-700">
                  <span>Items ({items.length})</span>
                  <span>{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-gray-700">
                  <span>Estimated delivery</span>
                  <span>{shipping === 0 ? 'FREE' : formatINR(shipping)}</span>
                </div>
                <hr className="border-gray-200" />
                <div className="flex justify-between font-bold text-base text-gray-900">
                  <span>Estimated total</span>
                  <span>{formatINR(total)}</span>
                </div>
                <p className="mt-2 text-xs text-gray-500">The server calculates the final shipping fee and total when the order is placed.</p>
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-xs text-gray-500">
                <Lock size={12} /> Secure SSL encrypted checkout
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
