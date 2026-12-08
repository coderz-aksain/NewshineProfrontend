import type { DeliveryAreaCheck } from '@/utils/deliveryArea';

export type UserRole = 'customer' | 'stock_manager' | 'admin' | 'super_admin' | 'delivery_partner';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  avatar?: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  brand: string;
  price: number;
  mrp: number;
  stock: number;
  images: string[];
  rating: number;
  reviewCount: number;
  features: string[];
  createdAt: string;
}

export interface Category {
  id?: string;
  name: string;
  description: string;
  imageUrl: string;
  count: number;
  productCount: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  productName: string;
  productImage: string;
  price: number;
  quantity: number;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'packed'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export type PaymentMethod = 'razorpay' | 'cod';

export interface Order {
  id: string;
  orderNumber?: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  total: number;
  subtotal: number;
  shipping: number;
  address: {
    fullName: string;
    phone: string;
    line1: string;
    city: string;
    state: string;
    pincode: string;
  };
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  dealerCallRequired?: boolean;
  deliveryArea?: DeliveryAreaCheck;
  deliveryPartnerId?: string;
  deliveryPartnerName?: string;
  placedAt: string;
  updatedAt?: string;
  deliveredAt?: string;
}

export interface Review {
  id: string;
  productId: string;
  user: {
    id: string;
    name: string;
    avatar?: string;
  };
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}
