import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/context/StoreContext';
import { useAuth } from '@/context/AuthContext';
import { Link } from '@/context/RouterContext';
import { DashboardShell } from '@/components/DashboardShell';
import { LoadingIndicator, LoadingSpinner } from '@/components/LoadingIndicator';
import { formatINR, formatDate, discountPercent } from '@/utils/format';
import type { Product } from '@/types';
import type { Category } from '@/types';
import { Package, Plus, Pencil, Search, AlertTriangle, X, Upload, TrendingUp, Boxes, Star, type LucideIcon } from 'lucide-react';
import { api } from '@/services/api';
import { MAX_PRODUCT_IMAGES, saveProductWithImages, validateProductImageFiles, type SelectedProductImage } from './productImages';
import { CategoryManagement } from '@/pages/category-management/CategoryManagement';
import { canManageCategories } from '@/pages/category-management/categoryPermissions';
import { useSocketEvent, useSocketReconnect } from '@/context/SocketContext';

type View = 'overview' | 'products' | 'add' | 'edit' | 'categories';

export function StockManagerDashboard() {
  const { user } = useAuth();
  const { products, categories, error: storeError, clearError, addProduct, updateProduct, deleteProduct, setStockQuantity } = useStore();
  const [view, setView] = useState<View>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'out' | 'low'>('all');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [stockSummary, setStockSummary] = useState<unknown>(null);
  const [stockSummaryError, setStockSummaryError] = useState<string | null>(null);
  const [stockSummaryLoading, setStockSummaryLoading] = useState(true);
  const [stockDraft, setStockDraft] = useState<Record<string, string>>({});
  const [stockSavingId, setStockSavingId] = useState<string | null>(null);
  const [archivingProductId, setArchivingProductId] = useState<string | null>(null);
  const [summaryRefresh, setSummaryRefresh] = useState(0);

  const refreshInventorySummary = () => {
    if (user && ['stock_manager', 'admin', 'super_admin'].includes(user.role)) {
      setSummaryRefresh((current) => current + 1);
    }
  };
  useSocketEvent('inventory:updated', refreshInventorySummary);
  useSocketEvent('catalog:updated', refreshInventorySummary);
  useSocketReconnect(refreshInventorySummary);

  useEffect(() => {
    if (!user || !['stock_manager', 'admin', 'super_admin'].includes(user.role)) return;
    let active = true;
    api.stock.summary().then((summary) => {
      if (active) setStockSummary(summary);
    }).catch((error: unknown) => {
      if (active) setStockSummaryError(error instanceof Error ? error.message : 'Unable to load inventory summary.');
    }).finally(() => {
      if (active) setStockSummaryLoading(false);
    });
    return () => { active = false; };
  }, [user, summaryRefresh]);

  const lowStockThreshold = readStockMetric(stockSummary, ['lowStockThreshold', 'threshold']) ?? 10;

  if (!user || !['stock_manager', 'admin', 'super_admin'].includes(user.role)) {
    return (
      <DashboardShell title="Access Denied" role="stock_manager">
        <p className="text-gray-600">You need to be signed in as a Stock Manager to access this page.</p>
        <Link to="/login" className="text-blue-600 hover:underline mt-2 inline-block">Sign in</Link>
      </DashboardShell>
    );
  }

  const filteredProducts = products.filter((p) => {
    if (searchQuery && !p.name.toLowerCase().includes(searchQuery.toLowerCase()) && !p.brand.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterCategory !== 'all' && p.category !== filterCategory) return false;
    if (stockFilter === 'in' && p.stock <= 0) return false;
    if (stockFilter === 'out' && p.stock > 0) return false;
    if (stockFilter === 'low' && (p.stock > lowStockThreshold || p.stock === 0)) return false;
    return true;
  });

  const lowStockCount = readStockMetric(stockSummary, ['lowStockCount', 'lowStockProducts', 'lowStock']) ?? products.filter((p) => p.stock > 0 && p.stock <= lowStockThreshold).length;
  const outOfStockCount = readStockMetric(stockSummary, ['outOfStockCount', 'outOfStockProducts', 'outOfStock']) ?? products.filter((p) => p.stock === 0).length;
  const inStockCount = products.filter((p) => p.stock > lowStockThreshold).length;
  const totalStockValue = readStockMetric(stockSummary, ['stockValue', 'totalStockValue'])
    ?? products.reduce((sum, p) => sum + p.price * p.stock, 0);

  const navItems = [
    { key: 'overview', label: 'Overview', icon: Boxes },
    { key: 'products', label: 'Manage Products', icon: Package },
    { key: 'add', label: 'Add Product', icon: Plus },
    ...(canManageCategories(user.role)
      ? [{ key: 'categories', label: 'Categories', icon: Boxes }]
      : []),
  ];

  return (
    <DashboardShell title={user.role === 'stock_manager' ? 'Stock Manager Dashboard' : 'Product Management'} role={user.role} navItems={navItems} activeNav={view} onNavChange={(k) => setView(k as View)}>
      {stockSummaryError && <p role="alert" className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{stockSummaryError}</p>}
      {stockSummaryLoading && <LoadingIndicator label="Loading inventory summary..." className="mb-4 justify-start" />}
      {view === 'categories' && canManageCategories(user.role) && <CategoryManagement />}
      {/* Overview */}
      {view === 'overview' && (
        <div className="space-y-4">
          {/* Stat cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Package} label="Total Products" value={products.length.toString()} color="bg-blue-50 text-blue-600" />
            <StatCard icon={Boxes} label="In Stock" value={inStockCount.toString()} color="bg-green-50 text-green-600" />
            <StatCard icon={AlertTriangle} label="Low Stock" value={lowStockCount.toString()} color="bg-amber-50 text-amber-600" />
            <StatCard icon={TrendingUp} label="Stock Value" value={formatINR(totalStockValue)} color="bg-purple-50 text-purple-600" />
          </div>

          {/* Out of stock alert */}
          {outOfStockCount > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-3">
              <AlertTriangle size={20} className="text-red-600 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-800">{outOfStockCount} product{outOfStockCount !== 1 ? 's' : ''} out of stock</p>
                <p className="text-xs text-red-600">Restock these items to avoid lost sales.</p>
              </div>
              <button onClick={() => { setView('products'); setStockFilter('out'); }} className="ml-auto text-sm text-red-700 hover:underline font-medium">
                View out of stock →
              </button>
            </div>
          )}

          {/* Low stock products */}
          <div className="bg-white rounded-lg p-4">
            <h2 className="text-lg font-bold text-gray-900 mb-3">Low Stock Alerts</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500 text-xs uppercase">
                    <th className="py-2 pr-4">Product</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4">Stock</th>
                    <th className="py-2 pr-4">Price</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {products.filter((p) => p.stock <= lowStockThreshold).map((p) => (
                    <tr key={p.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <img src={p.images[0]} alt="" className="w-10 h-10 object-contain rounded bg-gray-50" />
                          <span className="line-clamp-1 max-w-[200px]">{p.name}</span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-gray-600">{p.category}</td>
                      <td className="py-3 pr-4">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${p.stock === 0 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                          {p.stock} units
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-gray-900 font-medium">{formatINR(p.price)}</td>
                      <td className="py-3">
                        <button
                          onClick={() => { setEditingProduct(p); setView('edit'); }}
                          className="text-blue-600 hover:underline text-xs font-medium"
                        >
                          Update Stock
                        </button>
                      </td>
                    </tr>
                  ))}
                  {products.filter((p) => p.stock <= lowStockThreshold).length === 0 && (
                    <tr><td colSpan={5} className="py-6 text-center text-gray-400">All products are well stocked.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Products list */}
      {view === 'products' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white rounded-lg p-4 flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search products..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
              />
            </div>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
            >
              <option value="all">All Categories</option>
              {categories.map((category) => <option key={category.id || category.name} value={category.name}>{category.name}</option>)}
            </select>
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as 'all' | 'in' | 'out' | 'low')}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
            >
              <option value="all">All Stock</option>
              <option value="in">In Stock</option>
              <option value="low">{`Low Stock (≤${lowStockThreshold})`}</option>
              <option value="out">Out of Stock</option>
            </select>
            <button
              onClick={() => setView('add')}
              className="bg-[#9de8e1] hover:bg-[#75d8d0] text-gray-900 text-sm font-medium py-2 px-4 rounded-full border border-[#75d8d0] flex items-center gap-1.5"
            >
              <Plus size={16} /> Add Product
            </button>
          </div>

          {/* Products table */}
          <div className="min-w-0 overflow-x-auto rounded-lg bg-white p-4">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-500 text-xs uppercase">
                  <th className="py-2 pr-4">Product</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Price</th>
                  <th className="py-2 pr-4">MRP</th>
                  <th className="py-2 pr-4">Stock</th>
                  <th className="py-2 pr-4">Added</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <img src={p.images[0]} alt="" className="w-10 h-10 object-contain rounded bg-gray-50" />
                        <span className="line-clamp-1 max-w-[200px]">{p.name}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-gray-600">{p.category}</td>
                    <td className="py-3 pr-4 font-medium">{formatINR(p.price)}</td>
                    <td className="py-3 pr-4 text-gray-500 line-through">{formatINR(p.mrp)}</td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${p.stock === 0 ? 'bg-red-100 text-red-700' : p.stock <= lowStockThreshold ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                          {p.stock}
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          aria-label={`New stock quantity for ${p.name}`}
                          value={stockDraft[p.id] ?? String(p.stock)}
                          onChange={(event) => setStockDraft((draft) => ({ ...draft, [p.id]: event.target.value }))}
                          className="w-20 rounded border border-gray-300 px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          disabled={stockSavingId === p.id}
                          onClick={async () => {
                            setStockSavingId(p.id);
                            try {
                              const success = await setStockQuantity(p.id, Number(stockDraft[p.id] ?? p.stock));
                              if (success) {
                                setStockDraft((draft) => {
                                  const next = { ...draft };
                                  delete next[p.id];
                                  return next;
                                });
                              }
                            } finally {
                              setStockSavingId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline disabled:opacity-60"
                        >
                          {stockSavingId === p.id && <LoadingSpinner className="h-3 w-3" />}
                          {stockSavingId === p.id ? 'Saving' : 'Set'}
                        </button>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-gray-500 text-xs">{formatDate(p.createdAt)}</td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => { setEditingProduct(p); setView('edit'); }} className="text-blue-600 hover:text-blue-800" aria-label={`Edit ${p.name}`}><Pencil size={16} /></button>
                        {user.role !== 'stock_manager' && (
                          <button
                            disabled={archivingProductId === p.id}
                            onClick={async () => {
                              if (!confirm(`Archive "${p.name}"?`)) return;
                              setArchivingProductId(p.id);
                              try {
                                await deleteProduct(p.id);
                              } finally {
                                setArchivingProductId(null);
                              }
                            }}
                            className="text-red-600 hover:text-red-800 disabled:opacity-60"
                            aria-label={`Archive ${p.name}`}
                          >
                            {archivingProductId === p.id ? <LoadingSpinner /> : <X size={16} />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredProducts.length === 0 && (
                  <tr><td colSpan={7} className="py-6 text-center text-gray-400">No products found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add product */}
      {view === 'add' && (
        <ProductForm
          categoryOptions={categories}
          saveError={storeError}
          clearError={clearError}
          onSubmit={async (data) => {
            const success = await addProduct(data);
            if (success) setView('products');
            return success;
          }}
          uploadImages={api.products.uploadImages}
          onCancel={() => setView('products')}
        />
      )}

      {/* Edit product */}
      {view === 'edit' && editingProduct && (
        <ProductForm
          initial={editingProduct}
          categoryOptions={categories}
          saveError={storeError}
          clearError={clearError}
          onSubmit={async (data) => {
            const success = await updateProduct(editingProduct.id, data);
            if (success) {
              setEditingProduct(null);
              setView('products');
            }
            return success;
          }}
          uploadImages={api.products.uploadImages}
          onCancel={() => { setEditingProduct(null); setView('products'); }}
        />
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

function ProductForm({ initial, categoryOptions, saveError, clearError, uploadImages, onSubmit, onCancel }: {
  initial?: Product;
  categoryOptions: Category[];
  saveError: string | null;
  clearError: () => void;
  uploadImages: (files: File[]) => Promise<string[]>;
  onSubmit: (data: Omit<Product, 'id' | 'createdAt' | 'reviewCount' | 'rating'> & { rating?: number }) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [category, setCategory] = useState(initial?.category || categoryOptions[0]?.name || '');
  const [brand, setBrand] = useState(initial?.brand || '');
  const [price, setPrice] = useState(initial?.price.toString() || '');
  const [mrp, setMrp] = useState(initial?.mrp.toString() || '');
  const [stock, setStock] = useState(initial?.stock.toString() || '0');
  const [rating, setRating] = useState(0);
  const [imageUrls, setImageUrls] = useState<string[]>(initial?.images || []);
  const [selectedImages, setSelectedImages] = useState<SelectedProductImage[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [features, setFeatures] = useState<string[]>(initial?.features || ['']);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState<'idle' | 'uploading' | 'saving'>('idle');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const previewUrlsRef = useRef(new Set<string>());

  useEffect(() => () => {
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current.clear();
  }, []);

  const imageCount = imageUrls.filter((url) => url.trim()).length + selectedImages.length;

  const addImageFiles = (files: File[]) => {
    const result = validateProductImageFiles(files, imageCount);
    const previews = result.accepted.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      return { file, previewUrl };
    });
    if (previews.length > 0) setSelectedImages((current) => [...current, ...previews]);
    setImageError(result.errors.length ? result.errors.join(' ') : null);
  };

  const updateImageUrl = (index: number, value: string) => {
    const currentUrl = imageUrls[index] || '';
    const currentCount = imageUrls.filter((url) => url.trim()).length + selectedImages.length;
    if (!currentUrl.trim() && value.trim() && currentCount >= MAX_PRODUCT_IMAGES) {
      setImageError(`A product can have at most ${MAX_PRODUCT_IMAGES} images.`);
      return;
    }
    setImageUrls(imageUrls.map((url, urlIndex) => urlIndex === index ? value : url));
    setImageError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (imageCount > MAX_PRODUCT_IMAGES) {
      setImageError(`A product can have at most ${MAX_PRODUCT_IMAGES} images. Remove images before saving.`);
      return;
    }
    if (!initial && (!Number.isInteger(rating) || rating < 0 || rating > 5)) {
      setSubmitError('Initial rating must be between 0 and 5.');
      return;
    }
    submittingRef.current = true;
    clearError();
    setSubmitAttempted(true);
    setSubmitError(null);
    setSubmissionStatus(selectedImages.some((image) => !image.uploadedUrl) ? 'uploading' : 'saving');
    const product = {
      name,
      description,
      category,
      brand,
      price: Number(price),
      mrp: Number(mrp),
      stock: Number(stock),
      ...(!initial && rating > 0 ? { rating } : {}),
      images: imageUrls.filter((url) => url.trim()),
      features: features.filter((f) => f.trim()),
    };

    try {
      const result = await saveProductWithImages(
        product,
        selectedImages,
        uploadImages,
        onSubmit,
        (images) => {
          setSelectedImages(images);
          setSubmissionStatus('saving');
        },
      );
      if (!result.success) {
        setSubmitError('Unable to save the product. Please try again.');
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to upload or save the product.');
    } finally {
      submittingRef.current = false;
      setSubmissionStatus('idle');
    }
  };

  return (
    <div className="w-full min-w-0 max-w-2xl rounded-lg bg-white p-4 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-gray-900">{initial ? 'Edit Product' : 'Add New Product'}</h2>
        <button type="button" onClick={onCancel} disabled={submissionStatus !== 'idle'} aria-label="Close product form" className="text-gray-400 hover:text-gray-600 disabled:opacity-50"><X size={20} /></button>
      </div>

      <form onSubmit={handleSubmit} className="min-w-0 space-y-4">
        <div>
          <label className="text-sm font-medium text-gray-700 block mb-1">Product Name</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} required className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Category</label>
            <select required value={category} onChange={(e) => setCategory(e.target.value)} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]">
              {!category && <option value="">Select category</option>}
              {categoryOptions.map((categoryOption) => <option key={categoryOption.id || categoryOption.name} value={categoryOption.name}>{categoryOption.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Brand</label>
            <input type="text" value={brand} onChange={(e) => setBrand(e.target.value)} required className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]" />
          </div>
        </div>

        {!initial && (
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Initial rating (optional)</label>
            <div role="group" aria-label="Initial product rating" className="flex flex-wrap items-center gap-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  disabled={submissionStatus !== 'idle'}
                  aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                  aria-pressed={rating === value}
                  className="rounded p-1 text-[#ffa41c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f08804] disabled:opacity-60"
                >
                  <Star size={24} fill={value <= rating ? 'currentColor' : 'none'} />
                </button>
              ))}
              <span className="ml-2 text-sm text-gray-600">
                {rating ? `${rating} out of 5` : 'Select 1 to 5 stars'}
              </span>
              {rating > 0 && (
                <button
                  type="button"
                  onClick={() => setRating(0)}
                  disabled={submissionStatus !== 'idle'}
                  className="ml-2 text-xs text-gray-600 underline disabled:opacity-60"
                >
                  Clear
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-gray-500">Sets the initial displayed rating for this new product.</p>
          </div>
        )}

        <div>
          <label className="text-sm font-medium text-gray-700 block mb-1">Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} required rows={3} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Selling Price (₹)</label>
            <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} required min="0" className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">MRP (₹)</label>
            <input type="number" value={mrp} onChange={(e) => setMrp(e.target.value)} required min="0" className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Stock Units</label>
            <input type="number" value={stock} onChange={(e) => setStock(e.target.value)} required min="0" className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]" />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-sm font-medium text-gray-700">Product Images</label>
            <span className="text-xs text-gray-500">{imageCount} / {MAX_PRODUCT_IMAGES}</span>
          </div>
          <div
            onDragEnter={(event) => { event.preventDefault(); setIsDragging(true); }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setIsDragging(false);
              if (submissionStatus === 'idle') addImageFiles(Array.from(event.dataTransfer.files));
            }}
            className={`rounded-lg border-2 border-dashed p-5 text-center transition-colors ${isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-gray-50'}`}
          >
            <Upload size={22} className="mx-auto mb-2 text-gray-500" aria-hidden="true" />
            <p className="text-sm text-gray-700">Drag and drop images here</p>
            <p className="text-xs text-gray-500 mt-1">JPEG, PNG, WebP, AVIF, or GIF · up to 10 MB each</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.avif,.gif,image/jpeg,image/png,image/webp,image/avif,image/gif"
              multiple
              className="sr-only"
              aria-label="Choose product images"
              onChange={(event) => {
                addImageFiles(Array.from(event.currentTarget.files || []));
                event.currentTarget.value = '';
              }}
            />
            <button
              type="button"
              disabled={submissionStatus !== 'idle'}
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-[#9de8e1] disabled:opacity-50"
            >
              Choose images
            </button>
          </div>

          {imageError && <p role="alert" className="mt-2 text-sm text-red-700">{imageError}</p>}

          {selectedImages.length > 0 && (
            <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {selectedImages.map((image) => (
                <li key={image.previewUrl} className="relative rounded-md border border-gray-200 p-2">
                  <img src={image.previewUrl} alt={`Preview of ${image.file.name}`} className="h-24 w-full rounded object-contain bg-gray-50" />
                  <p className="mt-1 truncate text-xs text-gray-700" title={image.file.name}>{image.file.name}</p>
                  <p className="text-xs text-gray-500">{(image.file.size / (1024 * 1024)).toFixed(2)} MB</p>
                  <button
                    type="button"
                    disabled={submissionStatus !== 'idle'}
                    onClick={() => {
                      URL.revokeObjectURL(image.previewUrl);
                      previewUrlsRef.current.delete(image.previewUrl);
                      setSelectedImages((current) => current.filter((item) => item.previewUrl !== image.previewUrl));
                    }}
                    aria-label={`Remove ${image.file.name}`}
                    className="absolute right-1 top-1 rounded-full bg-white p-1 text-red-600 shadow hover:bg-red-50 disabled:opacity-50"
                  >
                    <X size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {imageUrls.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-sm font-medium text-gray-700">Image URLs</p>
              {imageUrls.map((url, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    type="url"
                    value={url}
                    onChange={(event) => updateImageUrl(i, event.target.value)}
                    placeholder="https://example.com/image.jpg"
                    aria-label={`Product image URL ${i + 1}`}
                    className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrls((current) => current.filter((_, index) => index !== i));
                      setImageError(null);
                    }}
                    aria-label={`Remove product image URL ${i + 1}`}
                    className="text-red-600 hover:text-red-800 px-2"
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <button
            type="button"
            disabled={imageCount >= MAX_PRODUCT_IMAGES}
            onClick={() => setImageUrls((current) => [...current, ''])}
            className="mt-2 text-sm text-blue-600 hover:underline flex items-center gap-1 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Upload size={14} /> Add an image URL
          </button>
          {imageCount >= MAX_PRODUCT_IMAGES && <p className="mt-1 text-xs text-gray-500">The 20-image limit has been reached.</p>}
        </div>

        {/* Features */}
        <div>
          <label className="text-sm font-medium text-gray-700 block mb-1">Features</label>
          <div className="space-y-2">
            {features.map((feat, i) => (
              <div key={i} className="flex gap-2">
                <input
                  type="text"
                  value={feat}
                  onChange={(e) => setFeatures(features.map((f, idx) => idx === i ? e.target.value : f))}
                  placeholder="Product feature"
                  className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
                />
                {features.length > 1 && (
                  <button type="button" onClick={() => setFeatures(features.filter((_, idx) => idx !== i))} className="text-red-600 hover:text-red-800 px-2">
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
            <button type="button" onClick={() => setFeatures([...features, ''])} className="text-sm text-blue-600 hover:underline">
              + Add feature
            </button>
          </div>
        </div>

        {price && mrp && Number(mrp) > 0 && Number(price) > 0 && (
          <p className="text-sm text-gray-500">
            Discount: {discountPercent(Number(mrp), Number(price))}% off
          </p>
        )}

        {submissionStatus !== 'idle' && (
          <p role="status" aria-live="polite" className="text-sm text-gray-600">
            {submissionStatus === 'uploading' ? 'Uploading images…' : 'Saving product…'}
          </p>
        )}
        {submitAttempted && (saveError || submitError) && (
          <p role="alert" className="text-sm text-red-700">{saveError || submitError}</p>
        )}

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={submissionStatus !== 'idle'} className="bg-[#9de8e1] hover:bg-[#75d8d0] disabled:opacity-60 text-gray-900 font-medium py-2.5 px-6 rounded-full border border-[#75d8d0]">
            {submissionStatus !== 'idle' && <LoadingSpinner />}
            {submissionStatus === 'uploading' ? 'Uploading…' : submissionStatus === 'saving' ? 'Saving…' : initial ? 'Save Changes' : 'Add Product'}
          </button>
          <button type="button" disabled={submissionStatus !== 'idle'} onClick={onCancel} className="text-gray-600 hover:text-gray-800 font-medium py-2.5 px-6 disabled:opacity-50">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

function readStockMetric(value: unknown, names: string[], depth = 0): number | undefined {
  if (!value || typeof value !== 'object' || depth > 3) return undefined;
  const record = value as Record<string, unknown>;
  for (const name of names) {
    const metric = record[name];
    if (typeof metric === 'number' && Number.isFinite(metric)) return metric;
    if (typeof metric === 'string' && metric.trim() && Number.isFinite(Number(metric))) return Number(metric);
  }
  for (const key of ['data', 'summary', 'counts', 'totals', 'inventory']) {
    const metric = readStockMetric(record[key], names, depth + 1);
    if (metric !== undefined) return metric;
  }
  return undefined;
}
