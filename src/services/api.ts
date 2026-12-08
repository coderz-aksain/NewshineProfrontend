import type { Category, Order, OrderStatus, Product, Review, User, UserRole } from '@/types';
import type { DeliveryAreaCheck } from '@/utils/deliveryArea';

export const API_BASE_URL = (import.meta.env?.VITE_API_URL?.trim() || import.meta.env?.VITE_API_BASE_URL?.trim() || 'https://shinepro-backend.onrender.com/api').replace(/\/+$/, '');
const PRODUCT_IMAGE_API_BASE_URL = API_BASE_URL;
export const AUTH_TOKEN_KEY = 'shinepro_token';
export const AUTH_USER_KEY = 'shinepro_user';

export class ApiError extends Error {
  readonly status: number;
  readonly retryAfterSeconds?: number;
  readonly productCount?: number;

  constructor(message: string, status: number, retryAfterSeconds?: number, productCount?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
    this.productCount = productCount;
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown };

function getToken() {
  return sessionStorage.getItem(AUTH_TOKEN_KEY);
}

async function request<T>(path: string, options: RequestOptions = {}, baseUrl = API_BASE_URL): Promise<T> {
  const headers = new Headers(options.headers);
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const formData = typeof FormData !== 'undefined' && options.body instanceof FormData ? options.body : null;
  const isMultipart = formData !== null;
  if (isMultipart) {
    headers.delete('Content-Type');
  } else if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      body: options.body === undefined ? undefined : formData || JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(
      `Unable to access the API at ${baseUrl}. Check that it is running and allows requests from ${window.location.origin} (CORS).`,
      0,
    );
  }

  const text = await response.text();
  let result: unknown;
  if (text) {
    try {
      result = JSON.parse(text) as unknown;
    } catch {
      result = text;
    }
  }

  if (!response.ok) {
    if (response.status === 401) {
      sessionStorage.removeItem(AUTH_TOKEN_KEY);
      sessionStorage.removeItem(AUTH_USER_KEY);
      window.dispatchEvent(new Event('shinepro:unauthorized'));
    }
    const payload = isRecord(result) ? result : {};
    const details = isRecord(payload.data) ? payload.data : isRecord(payload.error) ? payload.error : {};
    const message = stringValue(payload.message) || stringValue(details.message) || stringValue(payload.error) || response.statusText || 'The request failed.';
    const retryAfterSeconds = numberValue(payload.retryAfterSeconds ?? details.retryAfterSeconds, Number.NaN);
    const productCount = numberValue(payload.productCount ?? payload.count ?? details.productCount ?? details.count, Number.NaN);
    throw new ApiError(
      message,
      response.status,
      Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
      Number.isFinite(productCount) ? productCount : undefined,
    );
  }
  if (isRecord(result) && result.success === false) {
    throw new ApiError(stringValue(result.message) || 'The API rejected the request.', response.status);
  }
  return result as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function numberValue(value: unknown, fallback = 0): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function payloadOf(value: unknown): unknown {
  if (!isRecord(value)) return value;
  return value.data ?? value.result ?? value;
}

function listOf(value: unknown, keys: string[] = []): unknown[] {
  const payload = payloadOf(value);
  if (Array.isArray(payload)) return payload;
  if (isRecord(payload)) {
    for (const key of keys) {
      if (Array.isArray(payload[key])) return payload[key];
    }
  }
  throw new ApiError('The API returned an unexpected list response.', 0);
}

async function fetchAllPages<T>(pathForPage: (page: number) => string, keys: string[], map: (value: unknown) => T) {
  const items: T[] = [];
  for (let page = 1; page <= 100; page += 1) {
    const response = await request<unknown>(pathForPage(page));
    const pageItems = listOf(response, keys);
    items.push(...pageItems.map(map));
    const payload = payloadOf(response);
    const pagination = isRecord(response) && isRecord(response.pagination)
      ? response.pagination
      : isRecord(payload) && isRecord(payload.pagination)
        ? payload.pagination
        : undefined;
    if (pagination) {
      const pages = numberValue(pagination.pages, page);
      if (page >= pages) return items;
      if (page === 100) throw new ApiError('The result set exceeds the supported 100-page fetch limit.', 0);
      continue;
    }
    if (pageItems.length < 100) return items;
  }
  throw new ApiError('The result set exceeds the supported 100-page fetch limit.', 0);
}

function idOf(value: Record<string, unknown>): string {
  return String(value.id ?? value._id ?? '');
}

function withoutComputedProductRating(input: Partial<Product>): Partial<Product> {
  const updates = { ...input };
  delete updates.rating;
  delete updates.reviewCount;
  return updates;
}

export function normalizeUser(value: unknown): User {
  const source = payloadOf(value);
  const user = isRecord(source) && 'user' in source ? source.user : source;
  if (!isRecord(user)) throw new ApiError('The API returned an invalid user profile.', 0);
  const role = stringValue(user.role);
  if (!role || !['customer', 'stock_manager', 'delivery_partner', 'admin', 'super_admin'].includes(role)) {
    throw new ApiError(`The API returned an unsupported user role: ${role}.`, 0);
  }
  if (!idOf(user) || !stringValue(user.email)) throw new ApiError('The API returned an incomplete user profile.', 0);
  return {
    id: idOf(user),
    name: stringValue(user.name) || stringValue(user.fullName) || '',
    email: stringValue(user.email) || '',
    role: role as UserRole,
    phone: stringValue(user.phone),
    avatar: stringValue(user.avatar),
  };
}

export function normalizeProduct(value: unknown): Product {
  const source = payloadOf(value);
  const product = isRecord(source) && 'product' in source ? source.product : source;
  if (!isRecord(product) || !idOf(product) || !(stringValue(product.name) || stringValue(product.title))) {
    throw new ApiError('The API returned an invalid product record.', 0);
  }
  const imageValue = product.images ?? product.imageUrls ?? product.image;
  const images = Array.isArray(imageValue)
    ? imageValue.filter((image): image is string => typeof image === 'string')
    : typeof imageValue === 'string' ? [imageValue] : [];
  const price = numberValue(product.price);
  const featuresValue = product.features;
  return {
    id: idOf(product),
    name: stringValue(product.name) || stringValue(product.title) || '',
    description: stringValue(product.description) || '',
    category: stringValue(product.category) || '',
    brand: stringValue(product.brand) || '',
    price,
    mrp: numberValue(product.mrp ?? product.originalPrice, price),
    stock: numberValue(product.stock ?? product.quantity),
    images,
    rating: numberValue(product.rating ?? product.averageRating),
    reviewCount: numberValue(product.reviewCount),
    features: Array.isArray(featuresValue)
      ? featuresValue.filter((feature): feature is string => typeof feature === 'string')
      : [],
    createdAt: stringValue(product.createdAt) || stringValue(product.created_at) || '',
  };
}

function normalizeReview(value: unknown, productId: string): Review {
  const source = payloadOf(value);
  const review = isRecord(source) && 'review' in source ? source.review : source;
  if (!isRecord(review) || !idOf(review)) throw new ApiError('The API returned an invalid review record.', 0);
  const reviewer = isRecord(review.user) ? review.user : {};
  const rating = numberValue(review.rating, Number.NaN);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ApiError('The API returned an invalid review rating.', 0);
  }
  return {
    id: idOf(review),
    productId: String(review.productId ?? idOf(isRecord(review.product) ? review.product : {})) || productId,
    user: {
      id: idOf(reviewer),
      name: stringValue(reviewer.name) || 'Customer',
      avatar: stringValue(reviewer.avatar),
    },
    rating,
    comment: stringValue(review.comment) || '',
    createdAt: stringValue(review.createdAt) || stringValue(review.created_at) || '',
    updatedAt: stringValue(review.updatedAt) || stringValue(review.updated_at) || '',
  };
}

export interface ReviewPage {
  reviews: Review[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

function normalizeCategory(value: unknown): Category {
  const source = payloadOf(value);
  const category = isRecord(source) && 'category' in source ? source.category : source;
  if (!isRecord(category) || !stringValue(category.name)) {
    throw new ApiError('The API returned an invalid category record.', 0);
  }
  const count = numberValue(category.count ?? category.productCount);
  const productCount = numberValue(category.productCount ?? category.count);
  return {
    id: idOf(category) || undefined,
    name: stringValue(category.name) || '',
    description: stringValue(category.description) || '',
    imageUrl: stringValue(category.imageUrl) || '',
    count,
    productCount,
  };
}

export function normalizeOrder(value: unknown): Order {
  const source = payloadOf(value);
  const order = isRecord(source) && 'order' in source ? source.order : source;
  if (!isRecord(order) || !idOf(order)) throw new ApiError('The API returned an invalid order record.', 0);
  const customerValue = order.customer ?? order.user;
  const customer = isRecord(customerValue) ? customerValue : {};
  const address = isRecord(order.address) ? order.address : isRecord(order.shippingAddress) ? order.shippingAddress : {};
  const rawItems = Array.isArray(order.items) ? order.items : Array.isArray(order.orderItems) ? order.orderItems : [];
  const items = rawItems.map((rawItem) => {
    const item = isRecord(rawItem) ? rawItem : {};
    const product = isRecord(item.product) ? item.product : {};
    const productId = String(item.productId ?? product.id ?? product._id ?? stringValue(item.product) ?? item._id ?? '');
    return {
      productId,
      productName: stringValue(item.productName) || stringValue(product.name) || stringValue(item.name) || 'Product',
      productImage: stringValue(item.productImage) || stringValue(product.images && Array.isArray(product.images) ? product.images[0] : undefined) || stringValue(product.image) || '',
      price: numberValue(item.price ?? product.price),
      quantity: numberValue(item.quantity, 1),
    };
  });
  const subtotal = numberValue(order.subtotal ?? order.totalAmount ?? order.total);
  const status = stringValue(order.status);
  const paymentMethod = stringValue(order.paymentMethod);
  const paymentStatus = stringValue(order.paymentStatus);
  if (!status || !['pending', 'confirmed', 'packed', 'out_for_delivery', 'delivered', 'cancelled'].includes(status)) {
    throw new ApiError(`The API returned an unsupported order status: ${status}.`, 0);
  }
  if (!paymentMethod || !['cod', 'razorpay'].includes(paymentMethod)) {
    throw new ApiError(`The API returned an unsupported payment method: ${paymentMethod}.`, 0);
  }
  if (!paymentStatus || !['pending', 'paid', 'failed', 'refunded'].includes(paymentStatus)) {
    throw new ApiError(`The API returned an unsupported payment status: ${paymentStatus}.`, 0);
  }
  const deliveryPartner = isRecord(order.deliveryPartner) ? order.deliveryPartner : {};
  const rawDeliveryArea = isRecord(order.deliveryArea) ? order.deliveryArea : null;
  const deliveryAreaName = rawDeliveryArea ? stringValue(rawDeliveryArea.coveredArea) : undefined;
  return {
    id: idOf(order),
    orderNumber: stringValue(order.orderNumber) || stringValue(order.serialNumber),
    customerId: String(order.customerId ?? customer.id ?? customer._id ?? stringValue(customerValue) ?? ''),
    customerName: stringValue(order.customerName) || stringValue(customer.name) || '',
    customerPhone: stringValue(order.customerPhone) || stringValue(customer.phone) || stringValue(address.phone) || '',
    items,
    total: numberValue(order.total ?? order.totalAmount ?? subtotal),
    subtotal,
    shipping: numberValue(order.shipping ?? order.shippingFee),
    address: {
      fullName: stringValue(address.fullName) || stringValue(address.name) || '',
      phone: stringValue(address.phone) || '',
      line1: stringValue(address.line1) || stringValue(address.addressLine1) || stringValue(address.street) || '',
      city: stringValue(address.city) || '',
      state: stringValue(address.state) || '',
      pincode: stringValue(address.pincode) || stringValue(address.postalCode) || '',
    },
    status: status as OrderStatus,
    paymentStatus: paymentStatus as Order['paymentStatus'],
    paymentMethod: paymentMethod as Order['paymentMethod'],
    dealerCallRequired: order.dealerCallRequired === true
      || (isRecord(order.deliveryArea) && order.deliveryArea.dealerCallRequired === true),
    ...(rawDeliveryArea ? {
      deliveryArea: {
        district: stringValue(rawDeliveryArea.district) || '',
        state: stringValue(rawDeliveryArea.state) || '',
        pincode: stringValue(rawDeliveryArea.pincode) || '',
        coveredArea: deliveryAreaName === 'Muzaffarnagar' || deliveryAreaName === 'Haridwar' || deliveryAreaName === 'Delhi NCT'
          ? deliveryAreaName
          : null,
        checkedVia: rawDeliveryArea.checkedVia === 'gps' ? 'gps' : 'pincode',
        dealerCallRequired: rawDeliveryArea.dealerCallRequired === true,
        checkedAt: stringValue(rawDeliveryArea.checkedAt) || '',
      },
    } : {}),
    deliveryPartnerId: stringValue(order.deliveryPartnerId) || idOf(deliveryPartner) || stringValue(order.deliveryPartner) || undefined,
    deliveryPartnerName: stringValue(order.deliveryPartnerName) || stringValue(deliveryPartner.name),
    placedAt: stringValue(order.placedAt) || stringValue(order.createdAt) || '',
    ...(stringValue(order.updatedAt) || stringValue(order.updated_at)
      ? { updatedAt: stringValue(order.updatedAt) || stringValue(order.updated_at) }
      : {}),
    deliveredAt: stringValue(order.deliveredAt),
  };
}

function normalizeAd(value: unknown) {
  const ad = isRecord(value) ? value : {};
  const id = idOf(ad);
  const title = stringValue(ad.title);
  if (!id || !title) throw new ApiError('The API returned an invalid advertisement record.', 0);
  const active = ad.isActive ?? ad.active;
  return {
    id,
    title,
    description: stringValue(ad.description) || '',
    imageUrl: stringValue(ad.imageUrl) || stringValue(ad.image) || '',
    targetUrl: stringValue(ad.targetUrl) || '',
    placement: stringValue(ad.placement) || 'home',
    startAt: stringValue(ad.startsAt) || stringValue(ad.startAt) || stringValue(ad.startDate) || '',
    endAt: stringValue(ad.endsAt) || stringValue(ad.endAt) || stringValue(ad.endDate) || '',
    isActive: active === true || active === 'true',
  };
}

export interface CreateOrderInput {
  items: Array<{ productId: string; quantity: number }>;
  address: Order['address'];
  dealerCallRequired?: boolean;
  deliveryArea?: DeliveryAreaCheck;
  paymentMethod: 'cod' | 'razorpay';
}

export interface RazorpayPaymentSession {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: {
    name?: string;
    email?: string;
    contact?: string;
  };
}

export interface RazorpayOrderSession {
  id: string;
  payment: RazorpayPaymentSession;
}

export interface RazorpayPaymentResult {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface AdminUser extends User {
  isActive: boolean;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  orderNumber: string;
  orderId: string;
  readAt: string | null;
  createdAt: string;
}

export function normalizeNotification(value: unknown): AppNotification {
  const source = isRecord(value) && (idOf(value) || stringValue(value.type))
    ? value
    : payloadOf(value);
  const notification = isRecord(source) && 'notification' in source ? source.notification : source;
  const record = isRecord(notification) ? notification : {};
  const type = stringValue(record.type);
  const id = idOf(record);
  if (!id || !type) {
    throw new ApiError('The API returned an invalid notification record.', 0);
  }
  const data = isRecord(record.data) ? record.data : {};
  const order = isRecord(record.order) ? record.order : isRecord(data.order) ? data.order : {};
  return {
    id,
    type,
    title: stringValue(record.title) || (type === 'new_order' ? 'New order placed' : type === 'delivery_assignment' ? 'New delivery assigned' : 'New notification'),
    message: stringValue(record.message) || '',
    orderNumber: stringValue(record.orderNumber) || stringValue(data.orderNumber) || stringValue(order.orderNumber) || '',
    orderId: stringValue(record.orderId) || stringValue(data.orderId) || stringValue(order.id) || stringValue(order._id) || '',
    readAt: stringValue(record.readAt) || null,
    createdAt: stringValue(record.createdAt) || '',
  };
}

export const api = {
  health: () => request<{ ok: boolean; service: string; timestamp: string }>('/health'),
  categories: {
    async list() {
      const response = await request<unknown>('/categories');
      return listOf(response, ['categories', 'items']).map(normalizeCategory);
    },
    async create(input: { name: string; description?: string; imageUrl?: string }) {
      return normalizeCategory(await request<unknown>('/categories', { method: 'POST', body: input }));
    },
    async update(id: string, input: { name?: string; description?: string; imageUrl?: string }) {
      return normalizeCategory(await request<unknown>(`/categories/${encodeURIComponent(id)}`, { method: 'PATCH', body: input }));
    },
    remove: (id: string) => request<unknown>(`/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },
  auth: {
    async login(email: string, password: string) {
      const response = payloadOf(await request<unknown>('/auth/login', { method: 'POST', body: { email, password } }));
      if (!isRecord(response)) throw new ApiError('The login response was not valid.', 0);
      const token = stringValue(response.token) || stringValue(response.accessToken);
      const user = response.user;
      if (!token || !user) throw new ApiError('The login response did not include a JWT token and user profile.', 0);
      return { token, user: normalizeUser(user) };
    },
    async loginWithOtp(email: string, otp: string) {
      const response = payloadOf(await request<unknown>('/auth/login-otp', { method: 'POST', body: { email, otp } }));
      if (!isRecord(response)) throw new ApiError('The OTP login response was not valid.', 0);
      const token = stringValue(response.token) || stringValue(response.accessToken);
      const user = response.user;
      if (!token || !user) throw new ApiError('The OTP login response did not include a JWT token and user profile.', 0);
      return { token, user: normalizeUser(user) };
    },
    async sendOtp(email: string) {
      const response = payloadOf(await request<unknown>('/auth/send-otp', { method: 'POST', body: { email } }));
      if (!isRecord(response)) throw new ApiError('The OTP request response was not valid.', 0);
      return {
        message: stringValue(response.message) || 'OTP sent successfully. Use the code from your email.',
      };
    },
    async register(input: { name: string; email: string; password: string; phone: string }) {
      const response = payloadOf(await request<unknown>('/auth/register', { method: 'POST', body: input }));
      if (!isRecord(response)) throw new ApiError('The registration response was not valid.', 0);
      const token = stringValue(response.token) || stringValue(response.accessToken);
      const rawUser = response.user;
      if (token && rawUser) return { token, user: normalizeUser(rawUser) };
      return null;
    },
    async me() {
      const response = payloadOf(await request<unknown>('/auth/me'));
      const user = isRecord(response) && 'user' in response ? response.user : response;
      return normalizeUser(user);
    },
    updateMe: (input: { name?: string; phone?: string; avatar?: string }) =>
      request<unknown>('/auth/me', { method: 'PATCH', body: input }),
    changePassword: (input: { currentPassword: string; newPassword: string }) =>
      request<unknown>('/auth/change-password', { method: 'POST', body: input }),
  },
  notifications: {
    async list(page = 1, limit = 20) {
      const response = await request<unknown>(`/notifications?page=${page}&limit=${limit}`);
      const data = listOf(response, ['notifications', 'items']);
      const responseRecord = isRecord(response) ? response : {};
      const payload = payloadOf(response);
      const payloadRecord = isRecord(payload) ? payload : {};
      return {
        notifications: data.map(normalizeNotification),
        unreadCount: numberValue(responseRecord.unreadCount ?? payloadRecord.unreadCount),
      };
    },
    markRead: (id: string) =>
      request<unknown>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
    markAllRead: () => request<unknown>('/notifications/read-all', { method: 'PATCH' }),
  },
  products: {
    async list(params: Record<string, string | number | boolean | undefined> = {}) {
      return fetchAllPages((page) => {
        const query = new URLSearchParams();
        Object.entries({ ...params, page, limit: 100 }).forEach(([key, value]) => {
          if (value !== undefined && String(value) !== '') query.set(key, String(value));
        });
        return `/products?${query.toString()}`;
      }, ['products', 'items'], normalizeProduct);
    },
    async categories() {
      const result = await request<unknown>('/products/categories');
      return listOf(result, ['categories', 'items']).map(normalizeCategory);
    },
    async get(idOrSlug: string) {
      const result = payloadOf(await request<unknown>(`/products/${encodeURIComponent(idOrSlug)}`));
      return normalizeProduct(isRecord(result) && 'product' in result ? result.product : result);
    },
    async create(input: Omit<Product, 'id' | 'createdAt' | 'rating' | 'reviewCount'> & { rating?: number }) {
      const productInput: Partial<Product> = input;
      const createInput = { ...withoutComputedProductRating(productInput), ...(input.rating === undefined ? {} : { rating: input.rating }) };
      return normalizeProduct(payloadOf(await request<unknown>('/products', { method: 'POST', body: createInput })));
    },
    async update(id: string, input: Partial<Omit<Product, 'rating' | 'reviewCount'>>) {
      const productUpdates: Partial<Product> = input;
      const updates = withoutComputedProductRating(productUpdates);
      return normalizeProduct(payloadOf(await request<unknown>(`/products/${encodeURIComponent(id)}`, { method: 'PATCH', body: updates })));
    },
    reviews: {
      async list(productId: string, page = 1, limit = 10): Promise<ReviewPage> {
        const response = await request<unknown>(
          `/products/${encodeURIComponent(productId)}/reviews?page=${page}&limit=${limit}`,
        );
        const reviews = listOf(response, ['reviews', 'items']).map((review) => normalizeReview(review, productId));
        const responseRecord = isRecord(response) ? response : {};
        const payload = payloadOf(response);
        const payloadRecord = isRecord(payload) ? payload : {};
        const paginationValue = isRecord(responseRecord.pagination)
          ? responseRecord.pagination
          : isRecord(payloadRecord.pagination) ? payloadRecord.pagination : {};
        return {
          reviews,
          pagination: {
            page: numberValue(paginationValue.page, page),
            limit: numberValue(paginationValue.limit, limit),
            total: numberValue(paginationValue.total, reviews.length),
            pages: numberValue(paginationValue.pages, 1),
          },
        };
      },
      async create(productId: string, input: { rating: number; comment: string }) {
        const result = await request<unknown>(`/products/${encodeURIComponent(productId)}/reviews`, {
          method: 'POST',
          body: input,
        });
        return normalizeReview(result, productId);
      },
      async update(productId: string, reviewId: string, input: { rating?: number; comment?: string }) {
        const result = await request<unknown>(
          `/products/${encodeURIComponent(productId)}/reviews/${encodeURIComponent(reviewId)}`,
          { method: 'PATCH', body: input },
        );
        return normalizeReview(result, productId);
      },
      remove: (productId: string, reviewId: string) =>
        request<unknown>(
          `/products/${encodeURIComponent(productId)}/reviews/${encodeURIComponent(reviewId)}`,
          { method: 'DELETE' },
        ),
    },
    async uploadImages(files: File[]) {
      const formData = new FormData();
      files.forEach((file) => formData.append('images', file));
      const result = payloadOf(await request<unknown>('/products/images', {
        method: 'POST',
        body: formData,
      }, PRODUCT_IMAGE_API_BASE_URL));
      if (!Array.isArray(result)) throw new ApiError('The image upload response was invalid.', 0);
      return result.map((image) => {
        const url = isRecord(image) ? stringValue(image.url) : undefined;
        if (!url) {
          throw new ApiError('The image upload response was invalid.', 0);
        }
        return url;
      });
    },
    archive: (id: string) => request<unknown>(`/products/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },
  orders: {
    async list() {
      return fetchAllPages((page) => `/orders?page=${page}&limit=100`, ['orders', 'items'], normalizeOrder);
    },
    async get(id: string) {
      const result = payloadOf(await request<unknown>(`/orders/${encodeURIComponent(id)}`));
      return normalizeOrder(isRecord(result) && 'order' in result ? result.order : result);
    },
    requestDeliveryOtp: (orderNumber: string) =>
      request<unknown>(`/orders/${encodeURIComponent(orderNumber)}/delivery-otp`, { method: 'POST' }),
    async confirmDeliveryOtp(orderNumber: string, otp: string) {
      const result = await request<unknown>(`/orders/${encodeURIComponent(orderNumber)}/delivery-confirm`, {
        method: 'POST',
        body: { otp },
      });
      const data = payloadOf(result);
      const orderValue = isRecord(data) && 'order' in data ? data.order : data;
      if (isRecord(orderValue) && idOf(orderValue) && stringValue(orderValue.status)) {
        try {
          return normalizeOrder(orderValue);
        } catch {
          return null;
        }
      }
      return null;
    },
    async create(input: CreateOrderInput) {
      const result = payloadOf(await request<unknown>('/orders', { method: 'POST', body: input }));
      return normalizeOrder(isRecord(result) && 'order' in result ? result.order : result);
    },
    async createRazorpay(input: Omit<CreateOrderInput, 'paymentMethod'>) {
      const result = await request<unknown>('/orders', {
        method: 'POST',
        body: { ...input, paymentMethod: 'razorpay' },
      });
      const data = payloadOf(result);
      if (!isRecord(data) || !(stringValue(data._id) || stringValue(data.id))) {
        throw new ApiError('The API did not return an order ID for Razorpay checkout.', 0);
      }
      const payment = isRecord(data.payment)
        ? data.payment
        : isRecord(result) && isRecord(result.payment)
          ? result.payment
          : data;
      const keyId = stringValue(payment.keyId);
      const orderId = stringValue(payment.orderId);
      const amount = numberValue(payment.amount, Number.NaN);
      const currency = stringValue(payment.currency);
      const name = stringValue(payment.name);
      const description = stringValue(payment.description);
      if (!keyId || !keyId.startsWith('rzp_test_')) {
        throw new ApiError('The API did not return a Razorpay test-mode key.', 0);
      }
      if (!orderId || !Number.isFinite(amount) || amount <= 0 || !currency || !name || !description) {
        throw new ApiError('The API returned incomplete Razorpay checkout details.', 0);
      }
      const prefill = isRecord(payment.prefill) ? payment.prefill : {};
      return {
        id: String(data._id ?? data.id),
        payment: {
          keyId,
          orderId,
          amount,
          currency,
          name,
          description,
          prefill: {
            name: stringValue(prefill.name),
            email: stringValue(prefill.email),
            contact: stringValue(prefill.contact),
          },
        },
      } satisfies RazorpayOrderSession;
    },
    async verifyRazorpayPayment(id: string, payment: RazorpayPaymentResult) {
      const result = await request<unknown>(`/orders/${encodeURIComponent(id)}/payment/verify`, {
        method: 'POST',
        body: payment,
      });
      const data = payloadOf(result);
      if ((isRecord(result) && result.success === true) || (isRecord(data) && (data.success === true || data.verified === true))) {
        return;
      }
      throw new ApiError('The backend did not confirm Razorpay payment verification.', 0);
    },
    async cancel(id: string) {
      const result = payloadOf(await request<unknown>(`/orders/${encodeURIComponent(id)}/cancel`, { method: 'PATCH' }));
      return normalizeOrder(result);
    },
    async updateStatus(id: string, status: OrderStatus) {
      const result = payloadOf(await request<unknown>(`/orders/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status } }));
      return normalizeOrder(isRecord(result) && 'order' in result ? result.order : result);
    },
    async assign(id: string, deliveryPartnerId: string) {
      const result = payloadOf(await request<unknown>(`/orders/${encodeURIComponent(id)}/assign`, { method: 'PATCH', body: { deliveryPartnerId } }));
      return normalizeOrder(isRecord(result) && 'order' in result ? result.order : result);
    },
  },
  stock: {
    summary: () => request<unknown>('/stock/summary'),
    updateQuantity: (id: string, quantity: number) =>
      request<unknown>(`/stock/${encodeURIComponent(id)}/quantity`, { method: 'PATCH', body: { stock: quantity } }),
  },
  admin: {
    overview: () => request<unknown>('/admin/overview'),
    async users(params: { q?: string; role?: string; page?: number; limit?: number } = {}) {
      return fetchAllPages((page) => {
        const query = new URLSearchParams();
        Object.entries({ ...params, page, limit: 100 }).forEach(([key, value]) => {
          if (value !== undefined && value !== '') query.set(key, String(value));
        });
        return `/admin/users?${query.toString()}`;
      }, ['users', 'items'], (entry) => {
        const record = isRecord(entry) ? entry : {};
        const active = record.isActive ?? record.active;
        if (typeof active !== 'boolean') throw new ApiError('The API returned a user without an active status.', 0);
        return { ...normalizeUser(record), isActive: active };
      });
    },
    updateUser: (id: string, input: { isActive?: boolean; role?: UserRole }) =>
      request<unknown>(`/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: input }),
    async auditLogs() {
      return fetchAllPages((page) => `/admin/audit-logs?page=${page}&limit=100`, ['logs', 'auditLogs', 'items'], (entry) => entry);
    },
  },
  ads: {
    async list(params: { placement?: string; includeInactive?: boolean } = {}) {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) query.set(key, String(value));
      });
      return listOf(await request<unknown>(`/ads?${query.toString()}`), ['ads', 'items']).map(normalizeAd);
    },
    create: (input: Record<string, unknown>) => request<unknown>('/ads', { method: 'POST', body: input }),
    update: (id: string, input: Record<string, unknown>) =>
      request<unknown>(`/ads/${encodeURIComponent(id)}`, { method: 'PATCH', body: input }),
    remove: (id: string) => request<unknown>(`/ads/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },
};

export type Advertisement = Awaited<ReturnType<typeof api.ads.list>>[number];
