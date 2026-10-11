import type { RazorpayPaymentResult, RazorpayPaymentSession } from '@/services/api';

export interface RazorpayFailure {
  error?: {
    description?: string;
    reason?: string;
  };
}

interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: RazorpayPaymentSession['prefill'];
  handler: (result: RazorpayPaymentResult) => void;
  modal: { ondismiss: () => void };
  theme: { color: string };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: 'payment.failed', handler: (failure: RazorpayFailure) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

const RAZORPAY_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';
let scriptLoadPromise: Promise<void> | null = null;

export function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve();
  if (scriptLoadPromise) return scriptLoadPromise;

  const existingScript = document.querySelector<HTMLScriptElement>(`script[src="${RAZORPAY_SCRIPT_URL}"]`);
  if (existingScript?.dataset.razorpayLoaded === 'true') {
    return Promise.reject(new Error('Razorpay Checkout could not be initialized.'));
  }

  const script = existingScript || document.createElement('script');
  const loadPromise = new Promise<void>((resolve, reject) => {
    script.addEventListener('load', () => {
      if (!window.Razorpay) {
        reject(new Error('Razorpay Checkout could not be initialized.'));
        return;
      }
      script.dataset.razorpayLoaded = 'true';
      resolve();
    }, { once: true });
    script.addEventListener('error', () => {
      reject(new Error('Unable to load Razorpay Checkout. Check your connection and try again.'));
    }, { once: true });

    if (!existingScript) {
      script.src = RAZORPAY_SCRIPT_URL;
      script.async = true;
      document.head.appendChild(script);
    }
  });

  scriptLoadPromise = loadPromise.catch((error: unknown) => {
    scriptLoadPromise = null;
    throw error;
  });
  return scriptLoadPromise;
}

export function openRazorpayCheckout(
  payment: RazorpayPaymentSession,
  callbacks: {
    onSuccess: (result: RazorpayPaymentResult) => void;
    onDismiss: () => void;
    onFailure: (failure: RazorpayFailure) => void;
  },
) {
  if (!window.Razorpay) throw new Error('Razorpay Checkout is not available.');
  const checkout = new window.Razorpay({
    key: payment.keyId,
    order_id: payment.orderId,
    amount: payment.amount,
    currency: payment.currency,
    name: payment.name,
    description: payment.description,
    prefill: payment.prefill,
    handler: callbacks.onSuccess,
    modal: { ondismiss: callbacks.onDismiss },
    theme: { color: '#f08804' },
  });
  checkout.on('payment.failed', callbacks.onFailure);
  checkout.open();
}
