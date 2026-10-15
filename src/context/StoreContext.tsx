import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Category, Order, Product } from '@/types';
import { api, normalizeOrder, type Advertisement, type CreateOrderInput } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { cleaningProducts } from '@/data/cleaningProducts';
import { useSocket, useSocketReconnect } from '@/context/SocketContext';
import {
  applyCreatedOrder,
  applyDeliveryAssignment,
  applyDeliveryUnassignment,
  applyUpdatedOrder,
} from '@/services/realtimeSocket';

type NewProduct = Omit<Product, 'id' | 'createdAt' | 'rating' | 'reviewCount'> & { rating?: number };

interface StoreContextType {
  products: Product[];
  orders: Order[];
  ads: Advertisement[];
  categories: Category[];
  categoriesLoading: boolean;
  categoriesError: string | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
  refreshProduct: (id: string) => Promise<Product>;
  refreshCategories: () => Promise<Category[]>;
  createCategory: (input: { name: string; description?: string; imageUrl?: string }) => Promise<Category>;
  updateCategory: (id: string, input: { name?: string; description?: string; imageUrl?: string }) => Promise<Category>;
  deleteCategory: (id: string) => Promise<void>;
  clearError: () => void;
  addProduct: (product: NewProduct) => Promise<boolean>;
  updateProduct: (id: string, updates: Partial<Omit<Product, 'rating' | 'reviewCount'>>) => Promise<boolean>;
  deleteProduct: (id: string) => Promise<boolean>;
  setStockQuantity: (id: string, quantity: number) => Promise<boolean>;
  addOrder: (input: CreateOrderInput) => Promise<Order | null>;
  cancelOrder: (id: string) => Promise<boolean>;
  updateOrder: (order: Order) => Promise<boolean>;
  updateOrderStatus: (id: string, status: Order['status']) => Promise<boolean>;
  confirmDelivery: (orderNumber: string, otp: string) => Promise<Order>;
  assignOrder: (id: string, deliveryPartnerId: string) => Promise<boolean>;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

function categoriesFromProducts(products: Product[]): Category[] {
  return [...new Set(products.map((product) => product.category).filter(Boolean))].map((name) => {
    const count = products.filter((product) => product.category === name).length;
    return { name, description: '', imageUrl: '', count, productCount: count };
  });
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'The API request could not be completed.';
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const realtimeVersion = useRef(0);
  const ordersRef = useRef<Order[]>([]);
  const { socket } = useSocket();

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    setLoading(true);
    setError(null);

    const load = async () => {
      const versionAtStart = realtimeVersion.current;
      const [productsResult, categoriesResult, adsResult, ordersResult] = await Promise.allSettled([
        api.products.list(),
        api.categories.list(),
        api.ads.list(),
        user ? api.orders.list() : Promise.resolve([]),
      ]);
      if (!active) return;
      const categoryFallbackProducts = productsResult.status === 'fulfilled' && productsResult.value.length
        ? productsResult.value
        : cleaningProducts;
      if (productsResult.status === 'fulfilled' && versionAtStart === realtimeVersion.current) {
        setProducts(productsResult.value.length ? productsResult.value : cleaningProducts);
      }
      const categoryFallback = categoriesFromProducts(categoryFallbackProducts);
      if (categoriesResult.status === 'fulfilled') {
        setCategories(categoriesResult.value);
        setCategoriesError(null);
      } else {
        setCategories((current) => current.length ? current : categoryFallback);
        setCategoriesError(errorMessage(categoriesResult.reason));
      }
      if (adsResult.status === 'fulfilled') setAds(adsResult.value);
      if (ordersResult.status === 'fulfilled' && versionAtStart === realtimeVersion.current) setOrders(ordersResult.value);
      setLoading(false);
      setCategoriesLoading(false);
    };

    setCategoriesLoading(true);
    void load();
    return () => { active = false; };
  }, [authLoading, user, refreshKey]);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  const refreshProduct = useCallback(async (id: string) => {
    const refreshed = await api.products.get(id);
    setProducts((current) => current.some((product) => product.id === id)
      ? current.map((product) => product.id === id ? refreshed : product)
      : [refreshed, ...current]);
    return refreshed;
  }, []);

  useEffect(() => {
    if (!socket || !user) return;
    const canManageOrders = user.role === 'admin' || user.role === 'super_admin';
    const handleOrderCreated = (payload: { data: unknown }) => {
      const order = normalizeOrder(payload.data);
      const relevant = canManageOrders || order.customerId === user.id
        || (user.role === 'delivery_partner' && order.deliveryPartnerId === user.id);
      if (!relevant) return;
      realtimeVersion.current += 1;
      setOrders((current) => applyCreatedOrder(current, order, user));
    };
    const handleOrderUpdated = (payload: { data: unknown }) => {
      const order = normalizeOrder(payload.data);
      const relevant = canManageOrders || order.customerId === user.id
        || (user.role === 'delivery_partner'
          && (order.deliveryPartnerId === user.id || ordersRef.current.some((current) => current.id === order.id)));
      if (!relevant) return;
      realtimeVersion.current += 1;
      setOrders((current) => applyUpdatedOrder(current, order, user));
    };
    const handleDeliveryAssigned = (payload: { data: unknown }) => {
      const order = normalizeOrder(payload.data);
      if (canManageOrders || order.customerId === user.id) {
        realtimeVersion.current += 1;
        setOrders((current) => applyUpdatedOrder(current, order, user));
        return;
      }
      if (user.role !== 'delivery_partner' || order.deliveryPartnerId !== user.id) return;
      realtimeVersion.current += 1;
      setOrders((current) => applyDeliveryAssignment(current, order, user));
    };
    const handleDeliveryUnassigned = (payload: { orderId: string }) => {
      if (user.role === 'admin' || user.role === 'super_admin' || user.role === 'customer') {
        realtimeVersion.current += 1;
        refresh();
        return;
      }
      if (user.role !== 'delivery_partner'
        || !ordersRef.current.some((order) => order.id === payload.orderId)) return;
      realtimeVersion.current += 1;
      setOrders((current) => applyDeliveryUnassignment(current, payload.orderId, user.role));
    };
    const handleInventoryUpdated = (payload: { productIds: string[] }) => {
      if (!['stock_manager', 'admin', 'super_admin'].includes(user.role)) return;
      realtimeVersion.current += 1;
      const productIds = Array.isArray(payload.productIds) ? [...new Set(payload.productIds)] : [];
      if (productIds.length === 0) {
        refresh();
        return;
      }
      void Promise.all(productIds.map(refreshProduct)).catch((reason: unknown) => {
        setError(errorMessage(reason));
      });
    };
    const handleCatalogUpdated = () => {
      realtimeVersion.current += 1;
      refresh();
    };
    const handleReviewsUpdated = (payload: { productId: string }) => {
      if (!payload.productId) return;
      realtimeVersion.current += 1;
      void refreshProduct(payload.productId).catch((reason: unknown) => {
        setError(errorMessage(reason));
      });
    };

    socket.on('order:created', handleOrderCreated);
    socket.on('order:updated', handleOrderUpdated);
    socket.on('delivery:assigned', handleDeliveryAssigned);
    socket.on('delivery:unassigned', handleDeliveryUnassigned);
    socket.on('inventory:updated', handleInventoryUpdated);
    socket.on('catalog:updated', handleCatalogUpdated);
    socket.on('reviews:updated', handleReviewsUpdated);
    return () => {
      socket.off('order:created', handleOrderCreated);
      socket.off('order:updated', handleOrderUpdated);
      socket.off('delivery:assigned', handleDeliveryAssigned);
      socket.off('delivery:unassigned', handleDeliveryUnassigned);
      socket.off('inventory:updated', handleInventoryUpdated);
      socket.off('catalog:updated', handleCatalogUpdated);
      socket.off('reviews:updated', handleReviewsUpdated);
    };
  }, [socket, user, refresh, refreshProduct]);

  useSocketReconnect(() => {
    realtimeVersion.current += 1;
    refresh();
  });

  const refreshCategories = useCallback(async () => {
    setCategoriesLoading(true);
    try {
      const nextCategories = await api.categories.list();
      setCategories(nextCategories);
      setCategoriesError(null);
      return nextCategories;
    } catch (reason) {
      setCategoriesError(errorMessage(reason));
      throw reason;
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  const createCategory = async (input: { name: string; description?: string; imageUrl?: string }) => {
    const created = await api.categories.create(input);
    setCategories((current) => [...current.filter((category) => category.name !== created.name), created]);
    try {
      await refreshCategories();
    } catch {
      // Keep the created record in memory when the follow-up refresh is unavailable.
    }
    return created;
  };

  const updateCategory = async (id: string, input: { name?: string; description?: string; imageUrl?: string }) => {
    const updated = await api.categories.update(id, input);
    setCategories((current) => current.map((category) => category.id === id ? updated : category));
    try {
      await refreshCategories();
    } catch {
      // Keep the returned updated record in memory when the follow-up refresh is unavailable.
    }
    return updated;
  };

  const deleteCategory = async (id: string) => {
    await api.categories.remove(id);
    setCategories((current) => current.filter((category) => category.id !== id));
    try {
      await refreshCategories();
    } catch {
      // Keep the successful deletion reflected locally when the follow-up refresh is unavailable.
    }
  };

  const addProduct = async (product: NewProduct) => {
    try {
      const created = await api.products.create(product);
      setProducts((current) => [created, ...current]);
      setError(null);
      return true;
    } catch (reason) {
      setError(errorMessage(reason));
      return false;
    }
  };

  const updateProduct = async (id: string, updates: Partial<Omit<Product, 'rating' | 'reviewCount'>>) => {
    try {
      const updated = await api.products.update(id, updates);
      setProducts((current) => current.map((product) => product.id === id ? updated : product));
      setError(null);
      return true;
    } catch (reason) {
      setError(errorMessage(reason));
      return false;
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      await api.products.archive(id);
      setProducts((current) => current.filter((product) => product.id !== id));
      setError(null);
      return true;
    } catch (reason) {
      setError(errorMessage(reason));
      return false;
    }
  };

  const setStockQuantity = async (id: string, quantity: number) => {
    if (!Number.isInteger(quantity) || quantity < 0) {
      setError('Stock quantity must be a non-negative whole number.');
      return false;
    }
    try {
      await api.stock.updateQuantity(id, quantity);
      setProducts((current) => current.map((product) => product.id === id ? { ...product, stock: quantity } : product));
      setError(null);
      return true;
    } catch (reason) {
      setError(errorMessage(reason));
      return false;
    }
  };

  const addOrder = async (input: CreateOrderInput) => {
    try {
      const created = await api.orders.create(input);
      setOrders((current) => [created, ...current]);
      setError(null);
      try {
        setProducts(await api.products.list());
      } catch (reason) {
        setError(`Order placed, but inventory could not be refreshed: ${errorMessage(reason)}`);
      }
      return created;
    } catch (reason) {
      setError(errorMessage(reason));
      return null;
    }
  };

  const cancelOrder = async (id: string) => {
    try {
      const cancelled = await api.orders.cancel(id);
      setOrders((current) => current.map((order) => order.id === id ? cancelled : order));
      setError(null);
      try {
        setProducts(await api.products.list());
      } catch (reason) {
        setError(`Order cancelled, but inventory could not be refreshed: ${errorMessage(reason)}`);
      }
      return true;
    } catch (reason) {
      setError(errorMessage(reason));
      return false;
    }
  };

  const updateOrderStatus = async (id: string, status: Order['status']) => {
    try {
      const updated = await api.orders.updateStatus(id, status);
      setOrders((current) => current.map((order) => order.id === id ? updated : order));
      setError(null);
      return true;
    } catch (reason) {
      setError(errorMessage(reason));
      return false;
    }
  };

  const confirmDelivery = async (orderNumber: string, otp: string) => {
    try {
      const confirmedOrder = await api.orders.confirmDeliveryOtp(orderNumber, otp);
      const existingOrder = orders.find((order) => order.orderNumber === orderNumber);
      const updatedOrder = (confirmedOrder?.status === 'delivered' ? confirmedOrder : null) || (existingOrder
        ? { ...existingOrder, status: 'delivered' as const, deliveredAt: new Date().toISOString() }
        : null);
      if (!updatedOrder) throw new Error('Delivery was confirmed, but the order could not be refreshed.');
      setOrders((current) => current.map((order) => order.orderNumber === orderNumber ? updatedOrder : order));
      setError(null);
      return updatedOrder;
    } catch (reason) {
      setError(errorMessage(reason));
      throw reason;
    }
  };

  const assignOrder = async (id: string, deliveryPartnerId: string) => {
    try {
      const updated = await api.orders.assign(id, deliveryPartnerId);
      setOrders((current) => current.map((order) => order.id === id ? updated : order));
      setError(null);
      return true;
    } catch (reason) {
      setError(errorMessage(reason));
      return false;
    }
  };

  const updateOrder = (order: Order) => updateOrderStatus(order.id, order.status);

  return (
    <StoreContext.Provider value={{
      products, orders, ads, categories, categoriesLoading, categoriesError, loading, error, refresh, refreshProduct, refreshCategories, createCategory, updateCategory, deleteCategory, clearError: () => setError(null),
      addProduct, updateProduct, deleteProduct, setStockQuantity, addOrder, cancelOrder, updateOrder, updateOrderStatus, confirmDelivery, assignOrder,
    }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
