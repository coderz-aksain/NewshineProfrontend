import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/context/StoreContext';
import { useAuth } from '@/context/AuthContext';
import { Link, useRouter } from '@/context/RouterContext';
import { DashboardShell } from '@/components/DashboardShell';
import { LoadingIndicator, LoadingSpinner } from '@/components/LoadingIndicator';
import { formatINR, formatDate } from '@/utils/format';
import type { OrderStatus } from '@/types';
import { DollarSign, Package, ShoppingCart, Users, TrendingUp, AlertTriangle, Boxes, Truck, Check, X, Search, Upload, type LucideIcon } from 'lucide-react';
import { api, type AdminUser, type Advertisement } from '@/services/api';
import { saveAdvertisementWithImage, validateAdvertisementImageFiles, type SelectedProductImage } from '@/pages/stock-manager/productImages';
import { canManageCategories } from '@/pages/category-management/categoryPermissions';
import { useSocketEvent, useSocketReconnect } from '@/context/SocketContext';
import { orderMatchesReference } from '@/services/realtimeSocket';

type View = 'overview' | 'orders' | 'stock' | 'delivery' | 'users' | 'ads' | 'audit';

const statusLabels: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  packed: 'Packed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const statusColors: Record<OrderStatus, string> = {
  pending: 'bg-gray-100 text-gray-700',
  confirmed: 'bg-blue-100 text-blue-700',
  packed: 'bg-amber-100 text-amber-700',
  out_for_delivery: 'bg-purple-100 text-purple-700',
  delivered: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
};

const adminStatusOptions: Partial<Record<OrderStatus, OrderStatus[]>> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['packed', 'cancelled'],
  packed: ['out_for_delivery'],
};

export function AdminDashboard() {
  const { route } = useRouter();
  const { user } = useAuth();
  const { products, orders, loading: ordersLoading, refresh, cancelOrder, updateOrderStatus, assignOrder } = useStore();
  const [view, setView] = useState<View>(route.params.orderNumber ? 'orders' : 'overview');
  const [orderSearch, setOrderSearch] = useState(route.params.orderNumber || '');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const requestedOrderReference = useRef('');
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [deliveryPartners, setDeliveryPartners] = useState<AdminUser[]>([]);
  const [adminAds, setAdminAds] = useState<Advertisement[]>([]);
  const [auditLogs, setAuditLogs] = useState<unknown[]>([]);
  const [overviewSnapshot, setOverviewSnapshot] = useState<unknown>(null);
  const [stockSnapshot, setStockSnapshot] = useState<unknown>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [operationLoading, setOperationLoading] = useState(false);
  const [orderMutationId, setOrderMutationId] = useState<string | null>(null);
  const [adminRefresh, setAdminRefresh] = useState(0);
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [selectedAdImage, setSelectedAdImage] = useState<SelectedProductImage | null>(null);
  const [adImageError, setAdImageError] = useState<string | null>(null);
  const [adSubmissionStatus, setAdSubmissionStatus] = useState<'idle' | 'uploading' | 'saving'>('idle');
  const [isDraggingAdImage, setIsDraggingAdImage] = useState(false);
  const adImageInputRef = useRef<HTMLInputElement>(null);
  const adSubmittingRef = useRef(false);
  const adPreviewUrlRef = useRef<string | null>(null);
  const [adDraft, setAdDraft] = useState({
    title: '',
    description: '',
    imageUrl: '',
    targetUrl: '',
    placement: 'hero',
    startAt: '',
    endAt: '',
    isActive: true,
  });

  const refreshLiveAdminData = () => {
    if (user && ['admin', 'super_admin'].includes(user.role)) {
      setAdminRefresh((current) => current + 1);
    }
  };
  useSocketEvent('order:created', refreshLiveAdminData);
  useSocketEvent('order:updated', refreshLiveAdminData);
  useSocketEvent('delivery:assigned', refreshLiveAdminData);
  useSocketEvent('delivery:unassigned', refreshLiveAdminData);
  useSocketEvent('user:created', refreshLiveAdminData);
  useSocketEvent('user:updated', refreshLiveAdminData);
  useSocketEvent('inventory:updated', refreshLiveAdminData);
  useSocketEvent('catalog:updated', refreshLiveAdminData);
  useSocketReconnect(refreshLiveAdminData);

  useEffect(() => () => {
    if (adPreviewUrlRef.current) URL.revokeObjectURL(adPreviewUrlRef.current);
  }, []);

  useEffect(() => {
    const orderReference = route.params.orderNumber;
    if (route.path !== '/admin' || !orderReference) return;
    setView('orders');
    setOrderSearch(orderReference);
    setOrderStatusFilter('all');
  }, [route.path, route.params.orderNumber]);

  useEffect(() => {
    const orderReference = route.params.orderNumber;
    if (route.path !== '/admin' || !orderReference) {
      requestedOrderReference.current = '';
      return;
    }
    if (orders.some((order) => orderMatchesReference(order, orderReference))
      || ordersLoading
      || requestedOrderReference.current === orderReference) return;
    requestedOrderReference.current = orderReference;
    refresh();
  }, [route.path, route.params.orderNumber, orders, ordersLoading, refresh]);

  useEffect(() => {
    const orderReference = route.params.orderNumber;
    if (view !== 'orders' || !orderReference) return;
    const matchingOrder = orders.find((order) => orderMatchesReference(order, orderReference));
    if (!matchingOrder) return;
    window.requestAnimationFrame(() => {
      const orderRow = Array.from(document.querySelectorAll<HTMLElement>('[data-order-reference]'))
        .find((element) => element.dataset.orderReference === matchingOrder.id);
      orderRow?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, [view, route.params.orderNumber, orders]);

  const removeSelectedAdImage = () => {
    if (adPreviewUrlRef.current) URL.revokeObjectURL(adPreviewUrlRef.current);
    adPreviewUrlRef.current = null;
    setSelectedAdImage(null);
  };

  const addAdvertisementImage = (files: File[]) => {
    const result = validateAdvertisementImageFiles(files);
    if (result.errors.length) {
      setAdImageError(result.errors.join(' '));
      return;
    }
    setAdImageError(null);
    const file = result.accepted[0];
    if (!file) return;
    removeSelectedAdImage();
    const previewUrl = URL.createObjectURL(file);
    adPreviewUrlRef.current = previewUrl;
    setSelectedAdImage({ file, previewUrl });
  };

  const resetAdvertisementDraft = () => {
    removeSelectedAdImage();
    setAdImageError(null);
    setAdSubmissionStatus('idle');
    setEditingAdId(null);
    setAdDraft({ title: '', description: '', imageUrl: '', targetUrl: '', placement: 'hero', startAt: '', endAt: '', isActive: true });
  };

  const runOrderMutation = async (orderId: string, action: () => Promise<unknown>) => {
    setOrderMutationId(orderId);
    try {
      await action();
    } finally {
      setOrderMutationId(null);
    }
  };

  useEffect(() => {
    if (!user || !['admin', 'super_admin'].includes(user.role)) return;
    let active = true;
    setOperationError(null);
    if (view === 'overview') {
      setOperationLoading(true);
      Promise.all([api.admin.overview(), api.stock.summary()]).then(([overview, stock]) => {
        if (active) {
          setOverviewSnapshot(overview);
          setStockSnapshot(stock);
        }
      }).catch((error: unknown) => {
        if (active) setOperationError(error instanceof Error ? error.message : 'Unable to load admin overview.');
      }).finally(() => {
        if (active) setOperationLoading(false);
      });
    } else if (view === 'users' || view === 'orders') {
      setOperationLoading(true);
      Promise.all([
        api.admin.users({ limit: 100 }),
        view === 'orders' ? api.admin.users({ role: 'delivery_partner', limit: 100 }) : Promise.resolve([]),
      ]).then(([users, partners]) => {
        if (active) {
          setAdminUsers(users);
          setDeliveryPartners(partners);
        }
      }).catch((error: unknown) => {
        if (active) setOperationError(error instanceof Error ? error.message : 'Unable to load admin users.');
      }).finally(() => {
        if (active) setOperationLoading(false);
      });
    } else if (view === 'ads') {
      setOperationLoading(true);
      api.ads.list({ includeInactive: true }).then((ads) => {
        if (active) setAdminAds(ads);
      }).catch((error: unknown) => {
        if (active) setOperationError(error instanceof Error ? error.message : 'Unable to load advertisements.');
      }).finally(() => {
        if (active) setOperationLoading(false);
      });
    } else if (view === 'audit') {
      setOperationLoading(true);
      api.admin.auditLogs().then((logs) => {
        if (active) setAuditLogs(logs);
      }).catch((error: unknown) => {
        if (active) setOperationError(error instanceof Error ? error.message : 'Unable to load audit logs.');
      }).finally(() => {
        if (active) setOperationLoading(false);
      });
    }
    return () => { active = false; };
  }, [user, view, adminRefresh]);

  if (!user || !['admin', 'super_admin'].includes(user.role)) {
    return (
      <DashboardShell title="Access Denied" role="admin">
        <p className="text-gray-600">You need to be signed in as an Admin to access this page.</p>
        <Link to="/login" className="text-blue-600 hover:underline mt-2 inline-block">Sign in</Link>
      </DashboardShell>
    );
  }

  const totalRevenue = readMetric(overviewSnapshot, ['paidRevenue', 'totalRevenue', 'revenue'])
    ?? orders.filter((o) => o.paymentStatus === 'paid' && o.status !== 'cancelled').reduce((sum, o) => sum + o.total, 0);
  const pendingRevenue = orders.filter((o) => o.paymentStatus === 'pending' && o.status !== 'cancelled').reduce((sum, o) => sum + o.total, 0);
  const totalOrders = readMetric(overviewSnapshot, ['totalOrders', 'orderCount', 'orders']) ?? orders.length;
  const deliveredOrders = readMetric(overviewSnapshot, ['deliveredOrders', 'deliveredOrderCount'])
    ?? orders.filter((o) => o.status === 'delivered').length;
  const outOfStockCount = readMetric(stockSnapshot, ['outOfStockProducts', 'outOfStockCount', 'outOfStock'])
    ?? products.filter((p) => p.stock === 0).length;
  const stockThreshold = readMetric(stockSnapshot, ['lowStockThreshold', 'threshold']) ?? 10;
  const lowStockCount = readMetric(stockSnapshot, ['lowStockProducts', 'lowStockCount', 'lowStock'])
    ?? products.filter((p) => p.stock > 0 && p.stock <= stockThreshold).length;
  const totalStockValue = readMetric(stockSnapshot, ['stockValue', 'totalStockValue'])
    ?? products.reduce((sum, p) => sum + p.price * p.stock, 0);
  const deliveredRevenue = orders.filter((o) => o.status === 'delivered').reduce((sum, o) => sum + o.total, 0);

  // Category-wise revenue
  const categoryRevenue = products.reduce<Record<string, number>>((acc, p) => {
    const soldQty = orders
      .filter((o) => o.status !== 'cancelled')
      .flatMap((o) => o.items)
      .filter((i) => i.productId === p.id)
      .reduce((sum, i) => sum + i.quantity, 0);
    acc[p.category] = (acc[p.category] || 0) + p.price * soldQty;
    return acc;
  }, {});
  const sortedCategories = Object.entries(categoryRevenue).sort((a, b) => b[1] - a[1]);
  const maxCategoryRevenue = Math.max(...sortedCategories.map((c) => c[1]), 1);

  // Status distribution
  const statusCounts: Record<string, number> = {};
  orders.forEach((o) => { statusCounts[o.status] = (statusCounts[o.status] || 0) + 1; });

  const notificationOrderReference = route.params.orderNumber?.trim().toLocaleLowerCase() || '';
  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
    if (orderSearch && !o.id.toLowerCase().includes(orderSearch.toLowerCase()) && !(o.orderNumber || '').toLowerCase().includes(orderSearch.toLowerCase()) && !o.customerName.toLowerCase().includes(orderSearch.toLowerCase())) return false;
    return true;
  });

  const navItems = [
    { key: 'overview', label: 'Overview', icon: TrendingUp },
    { key: 'orders', label: 'All Orders', icon: ShoppingCart },
    { key: 'stock', label: 'Stock List', icon: Boxes },
    { key: 'delivery', label: 'Delivery', icon: Truck },
    { key: 'users', label: 'Users', icon: Users },
    { key: 'ads', label: 'Advertisements', icon: Package },
    { key: 'audit', label: 'Audit Logs', icon: Check },
  ];

  return (
    <DashboardShell
      title={user.role === 'super_admin' ? 'SUPER ADMIN DASHBOARD' : 'ADMIN DASHBOARD'}
      role={user.role}
      navItems={navItems}
      activeNav={view}
      onNavChange={(k) => setView(k as View)}
    >
      {operationError && <p role="alert" className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{operationError}</p>}
      {canManageCategories(user.role) && user.role === 'super_admin' && (
        <div className="mb-4 flex justify-end">
          <Link to="/categories" className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f08804]">Manage Categories</Link>
        </div>
      )}
      {operationLoading && <LoadingIndicator label="Loading admin data..." className="mb-3 justify-start" />}
      {view === 'overview' && (
        <div className="space-y-4">
          {/* Revenue cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <RevenueCard icon={DollarSign} label="Total Revenue" value={formatINR(totalRevenue)} sub={`${orders.filter((o) => o.paymentStatus === 'paid').length} paid orders`} color="bg-green-50 text-green-600" />
            <RevenueCard icon={ShoppingCart} label="Total Orders" value={totalOrders.toString()} sub={`${deliveredOrders} delivered`} color="bg-blue-50 text-blue-600" />
            <RevenueCard icon={Package} label="Products" value={products.length.toString()} sub={`${outOfStockCount} out of stock`} color="bg-purple-50 text-purple-600" />
            <RevenueCard icon={TrendingUp} label="Pending Revenue" value={formatINR(pendingRevenue)} sub="COD orders" color="bg-amber-50 text-amber-600" />
          </div>

          {/* Revenue chart (simple bar chart) */}
          <div className="bg-white rounded-lg p-4">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Revenue by Category</h2>
            <div className="space-y-3">
              {sortedCategories.map(([cat, rev]) => (
                <div key={cat}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-700">{cat}</span>
                    <span className="font-medium text-gray-900">{formatINR(rev)}</span>
                  </div>
                  <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#f08804] to-[#9de8e1] rounded-full transition-all"
                      style={{ width: `${(rev / maxCategoryRevenue) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Order status + stock alerts */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="bg-white rounded-lg p-4">
              <h2 className="text-lg font-bold text-gray-900 mb-3">Order Status Distribution</h2>
              <div className="space-y-2">
                {Object.entries(statusCounts).map(([status, count]) => (
                  <div key={status} className="flex items-center justify-between">
                    <span className={`text-xs font-medium px-2 py-1 rounded ${statusColors[status as OrderStatus]}`}>
                      {statusLabels[status as OrderStatus]}
                    </span>
                    <div className="flex items-center gap-2 flex-1 ml-3">
                      <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-[#f08804] rounded-full" style={{ width: `${(count / totalOrders) * 100}%` }} />
                      </div>
                      <span className="text-sm font-medium text-gray-900 w-6 text-right">{count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-lg p-4">
              <h2 className="text-lg font-bold text-gray-900 mb-3">Stock Alerts</h2>
              <div className="grid grid-cols-1 gap-3 text-center sm:grid-cols-3">
                <div className="bg-green-50 rounded-lg p-3">
                  <p className="text-2xl font-bold text-green-700">{products.filter((p) => p.stock > stockThreshold).length}</p>
                  <p className="text-xs text-green-600">In Stock</p>
                </div>
                <div className="bg-amber-50 rounded-lg p-3">
                  <p className="text-2xl font-bold text-amber-700">{lowStockCount}</p>
                  <p className="text-xs text-amber-600">Low Stock</p>
                </div>
                <div className="bg-red-50 rounded-lg p-3">
                  <p className="text-2xl font-bold text-red-700">{outOfStockCount}</p>
                  <p className="text-xs text-red-600">Out of Stock</p>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-gray-100">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Total Stock Value</span>
                  <span className="font-bold text-gray-900">{formatINR(totalStockValue)}</span>
                </div>
                <div className="flex justify-between text-sm mt-1">
                  <span className="text-gray-600">Delivered Revenue</span>
                  <span className="font-bold text-green-700">{formatINR(deliveredRevenue)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Recent orders */}
          <div className="bg-white rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-gray-900">Recent Orders</h2>
              <button onClick={() => setView('orders')} className="text-sm text-blue-600 hover:underline">View all →</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500 text-xs uppercase">
                    <th className="py-2 pr-4">Order ID</th>
                    <th className="py-2 pr-4">Customer</th>
                    <th className="py-2 pr-4">Items</th>
                    <th className="py-2 pr-4">Total</th>
                    <th className="py-2 pr-4">Payment</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 5).map((o) => (
                    <tr
                      key={o.id}
                      data-order-reference={o.id}
                      className={`border-b border-gray-100 hover:bg-gray-50 ${notificationOrderReference && orderMatchesReference(o, notificationOrderReference) ? 'bg-teal-50' : ''}`}
                    >
                      <td className="py-3 pr-4 font-medium">{o.orderNumber || o.id}</td>
                      <td className="py-3 pr-4 text-gray-700">{o.customerName}</td>
                      <td className="py-3 pr-4 text-gray-600">{o.items.length}</td>
                      <td className="py-3 pr-4 font-bold">{formatINR(o.total)}</td>
                      <td className="py-3 pr-4">
                        <span className={`text-xs font-medium ${o.paymentStatus === 'paid' ? 'text-green-600' : 'text-amber-600'}`}>
                          {o.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${statusColors[o.status]}`}>
                          {statusLabels[o.status]}
                        </span>
                      </td>
                      <td className="py-3 text-gray-500 text-xs">{formatDate(o.placedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {view === 'orders' && (
        <div className="space-y-4">
          <div className="bg-white rounded-lg p-4 flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search by order ID or customer..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
              />
            </div>
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
            >
              <option value="all">All Statuses</option>
              {Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>

          <div className="min-w-0 overflow-x-auto rounded-lg bg-white p-4">
            <table className="w-full min-w-[1120px] text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-500 text-xs uppercase">
                  <th className="py-2 pr-4">Order ID</th>
                  <th className="py-2 pr-4">Customer</th>
                  <th className="py-2 pr-4">Phone</th>
                  <th className="py-2 pr-4">Items</th>
                  <th className="py-2 pr-4">Total</th>
                  <th className="py-2 pr-4">Payment</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Delivery Partner</th>
                  <th className="py-2 pr-4">Update Status</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 pr-4 font-medium" title={o.id}>{o.orderNumber || o.id}</td>
                    <td className="py-3 pr-4 text-gray-700">{o.customerName}</td>
                    <td className="py-3 pr-4 text-gray-600">{o.customerPhone}</td>
                    <td className="py-3 pr-4 text-gray-600">{o.items.length}</td>
                    <td className="py-3 pr-4 font-bold">{formatINR(o.total)}</td>
                    <td className="py-3 pr-4">
                      <span className={`text-xs font-medium ${o.paymentStatus === 'paid' ? 'text-green-600' : 'text-amber-600'}`}>
                        {o.paymentStatus}
                      </span>
                      <p className="text-[10px] text-gray-400">{o.paymentMethod}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded ${statusColors[o.status]}`}>
                        {statusLabels[o.status]}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Assign delivery partner for ${o.id}`}
                          value={o.deliveryPartnerId || ''}
                          disabled={orderMutationId === o.id}
                          onChange={(event) => {
                            if (event.target.value) {
                              const deliveryPartnerId = event.target.value;
                              void runOrderMutation(o.id, () => assignOrder(o.id, deliveryPartnerId));
                            }
                          }}
                          className="max-w-40 border border-gray-300 rounded px-2 py-1 text-xs disabled:opacity-60"
                        >
                          <option value="">{o.deliveryPartnerName || 'Unassigned'}</option>
                          {deliveryPartners.filter((partner) => partner.isActive).map((partner) => (
                            <option key={partner.id} value={partner.id}>{partner.name}</option>
                          ))}
                        </select>
                        {orderMutationId === o.id && <LoadingSpinner />}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        aria-label={`Update status for ${o.id}`}
                        defaultValue=""
                        disabled={orderMutationId === o.id}
                        onChange={(event) => {
                          const status = event.target.value as OrderStatus;
                          if (status === 'cancelled') void runOrderMutation(o.id, () => cancelOrder(o.id));
                          else if (status) void runOrderMutation(o.id, () => updateOrderStatus(o.id, status));
                        }}
                        className="max-w-40 border border-gray-300 rounded px-2 py-1 text-xs disabled:opacity-60"
                      >
                        <option value="">No change</option>
                        {(adminStatusOptions[o.status] || []).map((status) => (
                          <option key={status} value={status}>{statusLabels[status]}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 text-gray-500 text-xs">{formatDate(o.placedAt)}</td>
                  </tr>
                ))}
                {filteredOrders.length === 0 && (
                  <tr><td colSpan={10} className="py-6 text-center text-gray-400">No orders found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === 'stock' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Link to="/stock_manager" className="rounded-full border border-[#75d8d0] bg-[#9de8e1] px-4 py-2 text-sm font-medium">Manage Products</Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <RevenueCard icon={Package} label="Total Products" value={products.length.toString()} sub="in catalog" color="bg-blue-50 text-blue-600" />
            <RevenueCard icon={Boxes} label="In Stock" value={products.filter((p) => p.stock > stockThreshold).length.toString()} sub="healthy" color="bg-green-50 text-green-600" />
            <RevenueCard icon={AlertTriangle} label="Low / Out" value={(lowStockCount + outOfStockCount).toString()} sub="needs attention" color="bg-red-50 text-red-600" />
            <RevenueCard icon={DollarSign} label="Stock Value" value={formatINR(totalStockValue)} sub="at selling price" color="bg-purple-50 text-purple-600" />
          </div>

          <div className="min-w-0 overflow-x-auto rounded-lg bg-white p-4">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-500 text-xs uppercase">
                  <th className="py-2 pr-4">Product</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Brand</th>
                  <th className="py-2 pr-4">Price</th>
                  <th className="py-2 pr-4">Stock</th>
                  <th className="py-2 pr-4">Stock Value</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <img src={p.images[0]} alt="" className="w-8 h-8 object-contain rounded bg-gray-50" />
                        <span className="line-clamp-1 max-w-[200px]">{p.name}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-gray-600">{p.category}</td>
                    <td className="py-3 pr-4 text-gray-600">{p.brand}</td>
                    <td className="py-3 pr-4 font-medium">{formatINR(p.price)}</td>
                    <td className="py-3 pr-4">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${p.stock === 0 ? 'bg-red-100 text-red-700' : p.stock <= stockThreshold ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                        {p.stock}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-gray-700">{formatINR(p.price * p.stock)}</td>
                    <td className="py-3">
                      {p.stock === 0 ? (
                        <span className="flex items-center gap-1 text-xs text-red-600"><X size={12} /> Out</span>
                      ) : p.stock <= stockThreshold ? (
                        <span className="flex items-center gap-1 text-xs text-amber-600"><AlertTriangle size={12} /> Low</span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-green-600"><Check size={12} /> OK</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === 'delivery' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <RevenueCard icon={Truck} label="Out for Delivery" value={orders.filter((o) => o.status === 'out_for_delivery').length.toString()} sub="in transit" color="bg-purple-50 text-purple-600" />
            <RevenueCard icon={Check} label="Delivered" value={deliveredOrders.toString()} sub="completed" color="bg-green-50 text-green-600" />
            <RevenueCard icon={Users} label="Delivery Partners" value={deliveryPartners.filter((partner) => partner.isActive).length.toString()} sub="active" color="bg-blue-50 text-blue-600" />
          </div>

          <div className="min-w-0 overflow-x-auto rounded-lg bg-white p-4">
            <h2 className="text-lg font-bold text-gray-900 mb-3">Delivery Assignments</h2>
            <table className="w-full min-w-[800px] text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-500 text-xs uppercase">
                  <th className="py-2 pr-4">Order ID</th>
                  <th className="py-2 pr-4">Customer</th>
                  <th className="py-2 pr-4">City</th>
                  <th className="py-2 pr-4">Delivery Partner</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 pr-4 font-medium">{o.id}</td>
                    <td className="py-3 pr-4 text-gray-700">{o.customerName}</td>
                    <td className="py-3 pr-4 text-gray-600">{o.address.city}</td>
                    <td className="py-3 pr-4 text-gray-600">{o.deliveryPartnerName || <span className="text-amber-600">Unassigned</span>}</td>
                    <td className="py-3 pr-4">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded ${statusColors[o.status]}`}>
                        {statusLabels[o.status]}
                      </span>
                    </td>
                    <td className="py-3 text-gray-500 text-xs">{formatDate(o.placedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === 'users' && (
        <div className="min-w-0 overflow-x-auto rounded-lg bg-white p-4">
          <h2 className="text-lg font-bold text-gray-900 mb-3">User Accounts</h2>
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-500 text-xs uppercase">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Phone</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2">Account</th>
              </tr>
            </thead>
            <tbody>
              {adminUsers.map((managedUser) => (
                <tr key={managedUser.id} className="border-b border-gray-100">
                  <td className="py-3 pr-4 font-medium">{managedUser.name}</td>
                  <td className="py-3 pr-4">{managedUser.email}</td>
                  <td className="py-3 pr-4">{managedUser.phone || '—'}</td>
                  <td className="py-3 pr-4">
                    <select
                      value={managedUser.role}
                      disabled={user.role !== 'super_admin' || managedUser.id === user.id}
                      onChange={async (event) => {
                        try {
                          await api.admin.updateUser(managedUser.id, { role: event.target.value as AdminUser['role'] });
                          setAdminRefresh((key) => key + 1);
                        } catch (error) {
                          setOperationError(error instanceof Error ? error.message : 'Unable to update this user role.');
                        }
                      }}
                      className="border border-gray-300 rounded px-2 py-1 text-xs disabled:bg-gray-100"
                    >
                      {(['customer', 'stock_manager', 'delivery_partner', 'admin', 'super_admin'] as const).map((role) => (
                        <option key={role} value={role}>{role.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3">
                    <button
                      disabled={managedUser.id === user.id}
                      onClick={async () => {
                        try {
                          await api.admin.updateUser(managedUser.id, { isActive: !managedUser.isActive });
                          setAdminRefresh((key) => key + 1);
                        } catch (error) {
                          setOperationError(error instanceof Error ? error.message : 'Unable to update this user.');
                        }
                      }}
                      className={`rounded px-3 py-1 text-xs font-medium disabled:opacity-50 ${managedUser.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}
                    >
                      {managedUser.id === user.id ? 'Current account' : managedUser.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
              {!adminUsers.length && !operationLoading && <tr><td colSpan={5} className="py-6 text-center text-gray-400">No users found.</td></tr>}
            </tbody>
          </table>
          {user.role !== 'super_admin' && <p className="mt-3 text-xs text-gray-500">Only a Super Admin can change user roles.</p>}
        </div>
      )}

      {view === 'ads' && (
        <div className="space-y-4">
          <form
            className="grid min-w-0 grid-cols-1 gap-3 rounded-lg bg-white p-4 md:grid-cols-2"
            onSubmit={async (event) => {
              event.preventDefault();
              if (adSubmittingRef.current) return;
              adSubmittingRef.current = true;
              setOperationError(null);
              setAdSubmissionStatus(selectedAdImage && !selectedAdImage.uploadedUrl ? 'uploading' : 'saving');
              try {
                const payload = {
                  ...adDraft,
                  startsAt: adDraft.startAt ? new Date(adDraft.startAt).toISOString() : undefined,
                  endsAt: adDraft.endAt ? new Date(adDraft.endAt).toISOString() : undefined,
                };
                await saveAdvertisementWithImage(
                  payload,
                  selectedAdImage,
                  api.products.uploadImages,
                  async (advertisement) => {
                    setAdSubmissionStatus('saving');
                    if (editingAdId) await api.ads.update(editingAdId, advertisement);
                    else await api.ads.create(advertisement);
                  },
                  setSelectedAdImage,
                );
                resetAdvertisementDraft();
                setAdminRefresh((key) => key + 1);
              } catch (error) {
                setOperationError(error instanceof Error ? error.message : 'Unable to create advertisement.');
              } finally {
                adSubmittingRef.current = false;
                setAdSubmissionStatus('idle');
              }
            }}
          >
            <h2 className="md:col-span-2 text-lg font-bold text-gray-900">{editingAdId ? 'Edit Advertisement' : 'Create Advertisement'}</h2>
            <input required placeholder="Title" value={adDraft.title} onChange={(event) => setAdDraft({ ...adDraft, title: event.target.value })} className="min-w-0 rounded border border-gray-300 px-3 py-2 text-sm" />
            <select required value={adDraft.placement} onChange={(event) => setAdDraft({ ...adDraft, placement: event.target.value })} className="min-w-0 rounded border border-gray-300 px-3 py-2 text-sm">
              <option value="hero">Hero — single full-width ad at the top</option>
              <option value="banner">Banner — wide ad below category cards</option>
              <option value="sidebar">Sidebar — beside Today's Deals (below on mobile)</option>
              <option value="product">Product</option>
            </select>
            <p className="text-xs text-gray-500 md:col-span-2">
              Only the first active ad for each placement is shown on the homepage.
            </p>
            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-gray-700">Advertisement Image</label>
              <div
                onDragEnter={(event) => { event.preventDefault(); setIsDraggingAdImage(true); }}
                onDragOver={(event) => event.preventDefault()}
                onDragLeave={() => setIsDraggingAdImage(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsDraggingAdImage(false);
                  if (adSubmissionStatus === 'idle') addAdvertisementImage(Array.from(event.dataTransfer.files));
                }}
                className={`rounded-lg border-2 border-dashed p-4 text-center transition-colors ${isDraggingAdImage ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-gray-50'}`}
              >
                <Upload size={20} className="mx-auto mb-2 text-gray-500" aria-hidden="true" />
                <p className="text-sm text-gray-700">Drag and drop an image here</p>
                <p className="mt-1 text-xs text-gray-500">JPEG, PNG, WebP, AVIF, or GIF · up to 10 MB</p>
                <input
                  ref={adImageInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.avif,.gif,image/jpeg,image/png,image/webp,image/avif,image/gif"
                  className="sr-only"
                  aria-label="Choose advertisement image"
                  onChange={(event) => {
                    addAdvertisementImage(Array.from(event.currentTarget.files || []));
                    event.currentTarget.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={adSubmissionStatus !== 'idle'}
                  onClick={() => adImageInputRef.current?.click()}
                  className="mt-3 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-[#9de8e1] disabled:opacity-50"
                >
                  Choose image
                </button>
              </div>
              {adImageError && <p role="alert" className="mt-2 text-sm text-red-700">{adImageError}</p>}
              {(selectedAdImage || adDraft.imageUrl) && (
                <div className="mt-3 flex items-start gap-3">
                  <img
                    src={selectedAdImage?.previewUrl || adDraft.imageUrl}
                    alt={selectedAdImage ? `Preview of ${selectedAdImage.file.name}` : 'Current advertisement'}
                    className="h-20 w-28 rounded border border-gray-200 bg-gray-50 object-contain"
                  />
                  {selectedAdImage && (
                    <div className="flex-1">
                      <p className="truncate text-sm text-gray-700">{selectedAdImage.file.name}</p>
                      <p className="text-xs text-gray-500">{(selectedAdImage.file.size / (1024 * 1024)).toFixed(2)} MB</p>
                      <button
                        type="button"
                        disabled={adSubmissionStatus !== 'idle'}
                        onClick={removeSelectedAdImage}
                        className="mt-1 text-sm text-red-600 hover:underline disabled:opacity-50"
                      >
                        Remove selected image
                      </button>
                    </div>
                  )}
                </div>
              )}
              <label className="mt-3 block text-xs text-gray-600">
                Or use an image URL
                <input
                  required={!selectedAdImage}
                  type="url"
                  placeholder="Image URL"
                  value={adDraft.imageUrl}
                  onChange={(event) => {
                    if (selectedAdImage) removeSelectedAdImage();
                    setAdDraft({ ...adDraft, imageUrl: event.target.value });
                  }}
                  className="mt-1 w-full border border-gray-300 rounded px-3 py-2 text-sm"
                />
              </label>
            </div>
            <input type="url" placeholder="Target URL" value={adDraft.targetUrl} onChange={(event) => setAdDraft({ ...adDraft, targetUrl: event.target.value })} className="min-w-0 rounded border border-gray-300 px-3 py-2 text-sm" />
            <input placeholder="Description" value={adDraft.description} onChange={(event) => setAdDraft({ ...adDraft, description: event.target.value })} className="min-w-0 rounded border border-gray-300 px-3 py-2 text-sm" />
            <div className="flex gap-3">
              <label className="flex-1 text-xs text-gray-600">Starts
                <input type="datetime-local" value={adDraft.startAt} onChange={(event) => setAdDraft({ ...adDraft, startAt: event.target.value })} className="mt-1 w-full border border-gray-300 rounded px-2 py-1.5 text-sm" />
              </label>
              <label className="flex-1 text-xs text-gray-600">Ends
                <input type="datetime-local" value={adDraft.endAt} onChange={(event) => setAdDraft({ ...adDraft, endAt: event.target.value })} className="mt-1 w-full border border-gray-300 rounded px-2 py-1.5 text-sm" />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={adDraft.isActive} onChange={(event) => setAdDraft({ ...adDraft, isActive: event.target.checked })} />
              Active
            </label>
            <div className="flex items-center gap-3">
              <button type="submit" disabled={adSubmissionStatus !== 'idle'} className="w-fit rounded-full border border-[#75d8d0] bg-[#9de8e1] px-5 py-2 text-sm font-medium disabled:opacity-60">
                {adSubmissionStatus !== 'idle' && <LoadingSpinner className="mr-1 h-3.5 w-3.5 align-[-2px]" />}
                {adSubmissionStatus === 'uploading' ? 'Uploading image…' : adSubmissionStatus === 'saving' ? 'Saving…' : editingAdId ? 'Save Changes' : 'Create Ad'}
              </button>
              {editingAdId && <button type="button" disabled={adSubmissionStatus !== 'idle'} onClick={resetAdvertisementDraft} className="text-sm text-gray-600 hover:underline disabled:opacity-50">Cancel</button>}
            </div>
          </form>

          <div className="space-y-2">
            {adminAds.map((ad) => (
              <div key={ad.id} className="bg-white rounded-lg p-4 flex flex-wrap items-center gap-4">
                <img src={ad.imageUrl} alt="" className="w-20 h-14 rounded object-cover bg-gray-100" />
                <div className="flex-1 min-w-40">
                  <p className="font-semibold text-gray-900">{ad.title}</p>
                  <p className="text-xs text-gray-500">{ad.placement} · {ad.isActive ? 'Active' : 'Inactive'}</p>
                </div>
                <button
                  onClick={() => {
                    removeSelectedAdImage();
                    setAdImageError(null);
                    setEditingAdId(ad.id);
                    setAdDraft({
                      title: ad.title,
                      description: ad.description,
                      imageUrl: ad.imageUrl,
                      targetUrl: ad.targetUrl,
                      placement: ad.placement,
                      startAt: toDateTimeInput(ad.startAt),
                      endAt: toDateTimeInput(ad.endAt),
                      isActive: ad.isActive,
                    });
                  }}
                  className="text-sm text-blue-700 hover:underline"
                >
                  Edit
                </button>
                <button
                  onClick={async () => {
                    try {
                      await api.ads.update(ad.id, { isActive: !ad.isActive });
                      setAdminRefresh((key) => key + 1);
                    } catch (error) {
                      setOperationError(error instanceof Error ? error.message : 'Unable to update advertisement.');
                    }
                  }}
                  className="text-sm text-blue-700 hover:underline"
                >
                  {ad.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  onClick={async () => {
                    if (!window.confirm(`Delete "${ad.title}"?`)) return;
                    try {
                      await api.ads.remove(ad.id);
                      setAdminRefresh((key) => key + 1);
                    } catch (error) {
                      setOperationError(error instanceof Error ? error.message : 'Unable to delete advertisement.');
                    }
                  }}
                  className="text-sm text-red-700 hover:underline"
                >
                  Delete
                </button>
              </div>
            ))}
            {!adminAds.length && !operationLoading && <p className="bg-white rounded-lg p-5 text-sm text-gray-500">No advertisements found.</p>}
          </div>
        </div>
      )}

      {view === 'audit' && (
        <div className="space-y-3">
          {auditLogs.map((log, index) => (
            <pre key={index} className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-white p-4 text-xs text-gray-700">
              {typeof log === 'string' ? log : JSON.stringify(log, null, 2)}
            </pre>
          ))}
          {!auditLogs.length && !operationLoading && <p className="bg-white rounded-lg p-5 text-sm text-gray-500">No audit events found.</p>}
        </div>
      )}
    </DashboardShell>
  );
}

function RevenueCard({ icon: Icon, label, value, sub, color }: { icon: LucideIcon; label: string; value: string; sub: string; color: string }) {
  return (
    <div className="bg-white rounded-lg p-4">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color} mb-3`}>
        <Icon size={20} />
      </div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-xl font-bold text-gray-900">{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
    </div>
  );
}

function readMetric(value: unknown, names: string[], depth = 0): number | undefined {
  if (!value || typeof value !== 'object' || depth > 3) return undefined;
  const record = value as Record<string, unknown>;
  for (const name of names) {
    const metric = record[name];
    if (typeof metric === 'number' && Number.isFinite(metric)) return metric;
    if (typeof metric === 'string' && metric.trim() && Number.isFinite(Number(metric))) return Number(metric);
  }
  for (const key of ['data', 'summary', 'overview', 'counts', 'totals', 'stock']) {
    const metric = readMetric(record[key], names, depth + 1);
    if (metric !== undefined) return metric;
  }
  return undefined;
}

function toDateTimeInput(value: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}
