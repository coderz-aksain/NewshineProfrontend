import { useEffect, useState } from 'react';
import { Link, useRouter } from '@/context/RouterContext';
import { useStore } from '@/context/StoreContext';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { StarRating } from '@/components/StarRating';
import { ProductCard } from '@/components/ProductCard';
import { formatINR, discountPercent } from '@/utils/format';
import { ChevronRight, Check, Truck, Shield, RefreshCw, MapPin } from 'lucide-react';
import { api } from '@/services/api';
import type { Product } from '@/types';

export function ProductDetailPage({ productId }: { productId: string }) {
  const { products } = useStore();
  const { addToCart } = useCart();
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'description' | 'reviews'>('description');
  const [fetchedProduct, setFetchedProduct] = useState<Product | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookedUpId, setLookedUpId] = useState('');

  useEffect(() => {
    const cached = products.find((item) => item.id === productId);
    if (cached) {
      setFetchedProduct(null);
      setLookupError(null);
      setLookupLoading(false);
      setLookedUpId(productId);
      return;
    }
    let active = true;
    setLookupLoading(true);
    setLookupError(null);
    setLookedUpId(productId);
    api.products.get(productId).then((result) => {
      if (active) setFetchedProduct(result);
    }).catch((error: unknown) => {
      if (active) {
        setFetchedProduct(null);
        setLookupError(error instanceof Error ? error.message : 'Unable to load this product.');
      }
    }).finally(() => {
      if (active) setLookupLoading(false);
    });
    return () => { active = false; };
  }, [productId, products]);

  const product = products.find((p) => p.id === productId) || (fetchedProduct?.id === productId ? fetchedProduct : undefined);
  if (!product) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#eaeded]">
        <div className="text-center">
          <p className="text-xl font-semibold text-gray-700">
            {lookupLoading || lookedUpId !== productId ? 'Loading product…' : lookupError || 'Product not found'}
          </p>
          <Link to="/" className="text-blue-600 hover:underline mt-2 inline-block">← Back to home</Link>
        </div>
      </div>
    );
  }

  const discount = discountPercent(product.mrp, product.price);
  const outOfStock = product.stock === 0;
  const relatedProducts = products.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 4);
  const canBuy = user?.role === 'customer' && !outOfStock;

  const handleAddToCart = () => {
    addToCart(product, quantity);
  };

  const handleBuyNow = () => {
    addToCart(product, quantity);
    navigate('/cart');
  };

  return (
    <div className="bg-[#eaeded] min-h-screen">
      {/* Breadcrumb */}
      <div className="bg-white border-b border-gray-200 px-4 py-2">
        <div className="max-w-7xl mx-auto flex items-center gap-1 text-xs text-gray-500">
          <Link to="/" className="hover:text-[#c45500] hover:underline">Home</Link>
          <ChevronRight size={12} />
          <Link to={`/search?category=${encodeURIComponent(product.category)}`} className="hover:text-[#c45500] hover:underline">{product.category}</Link>
          <ChevronRight size={12} />
          <span className="text-gray-700 truncate">{product.name}</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Images */}
          <div className="lg:col-span-5 bg-white rounded-lg p-4">
            <div className="flex gap-3">
              <div className="flex flex-col gap-2">
                {product.images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(i)}
                    className={`w-14 h-14 rounded border-2 overflow-hidden ${activeImage === i ? 'border-[#f08804]' : 'border-gray-200'}`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
              <div className="flex-1 aspect-square bg-gray-50 rounded overflow-hidden">
                <img src={product.images[activeImage]} alt={product.name} className="w-full h-full object-contain" />
              </div>
            </div>
          </div>

          {/* Details */}
          <div className="lg:col-span-4 bg-white rounded-lg p-4">
            <p className="text-sm text-blue-600 hover:text-[#c45500] hover:underline cursor-pointer">Visit the {product.brand} Store</p>
            <h1 className="text-xl font-medium text-gray-900 mt-1 leading-snug">{product.name}</h1>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-sm font-medium">{product.rating.toFixed(1)}</span>
              <StarRating rating={product.rating} size={16} />
              <span className="text-sm text-blue-600 hover:underline cursor-pointer">{product.reviewCount.toLocaleString('en-IN')} ratings</span>
            </div>
            <hr className="my-3 border-gray-200" />
            {discount > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-3xl font-medium text-gray-900">{formatINR(product.price)}</span>
                <span className="text-sm text-gray-500 line-through">{formatINR(product.mrp)}</span>
                <span className="text-sm text-[#ff6161] font-medium">Save {discount}%</span>
              </div>
            )}
            {discount === 0 && <span className="text-3xl font-medium text-gray-900">{formatINR(product.price)}</span>}
            <p className="text-xs text-gray-500 mt-1">Inclusive of all taxes</p>

            {outOfStock ? (
              <p className="text-[#ff6161] font-medium mt-3">Currently out of stock</p>
            ) : (
              <p className="text-green-600 font-medium mt-3 flex items-center gap-1">
                <Check size={16} /> In Stock — {product.stock} units available
              </p>
            )}

            {!user && (
              <p className="text-sm text-[#c45500] mt-2">
                <Link to="/login" className="text-blue-600 hover:underline">Sign in</Link> to add to cart
              </p>
            )}
            {user && user.role !== 'customer' && (
              <p className="text-sm text-gray-500 mt-2">Switch to a customer account to purchase</p>
            )}

            {/* Features */}
            <div className="mt-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-2">About this item</h3>
              <ul className="space-y-1.5">
                {product.features.map((f, i) => (
                  <li key={i} className="text-sm text-gray-700 flex items-start gap-2">
                    <Check size={14} className="text-green-600 mt-0.5 shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Buy box */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-lg p-4 border border-gray-200">
              <span className="text-2xl font-medium text-gray-900">{formatINR(product.price)}</span>
              {discount > 0 && (
                <span className="text-sm text-gray-500 line-through ml-2">{formatINR(product.mrp)}</span>
              )}
              <p className="text-sm text-gray-600 mt-2 flex items-center gap-1">
                <Truck size={16} /> FREE delivery by tomorrow
              </p>
              <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                <MapPin size={12} /> Deliver to Bengaluru 560038
              </p>
              {outOfStock ? (
                <p className="text-[#ff6161] font-medium mt-3">Out of Stock</p>
              ) : (
                <p className="text-green-600 font-medium mt-3">In Stock</p>
              )}

              {/* Quantity selector */}
              {!outOfStock && (
                <div className="mt-3">
                  <label className="text-sm text-gray-700 block mb-1">Quantity:</label>
                  <select
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#febd69]"
                  >
                    {Array.from({ length: Math.min(10, product.stock) }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
              )}

              <button
                onClick={handleAddToCart}
                disabled={!canBuy}
                className="w-full mt-3 bg-[#ffd814] hover:bg-[#f7ca00] disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-gray-900 text-sm font-medium py-2 rounded-full border border-[#fcd200] transition-colors"
              >
                Add to Cart
              </button>
              <button
                onClick={handleBuyNow}
                disabled={!canBuy}
                className="w-full mt-2 bg-[#ffa41c] hover:bg-[#fa8900] disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-gray-900 text-sm font-medium py-2 rounded-full border border-[#ff8f00] transition-colors"
              >
                Buy Now
              </button>

              <div className="mt-4 space-y-2 text-xs text-gray-600">
                <div className="flex items-center gap-2"><Shield size={14} /> Secure transaction</div>
                <div className="flex items-center gap-2"><RefreshCw size={14} /> 7-day replacement</div>
                <div className="flex items-center gap-2"><Truck size={14} /> Delivery fee calculated at checkout</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs: Description & Reviews */}
        <div className="bg-white rounded-lg p-4 mt-4">
          <div className="flex gap-4 border-b border-gray-200">
            <button
              onClick={() => setActiveTab('description')}
              className={`pb-2 text-sm font-medium ${activeTab === 'description' ? 'text-[#c45500] border-b-2 border-[#f08804]' : 'text-gray-600'}`}
            >
              Product Description
            </button>
            <button
              onClick={() => setActiveTab('reviews')}
              className={`pb-2 text-sm font-medium ${activeTab === 'reviews' ? 'text-[#c45500] border-b-2 border-[#f08804]' : 'text-gray-600'}`}
            >
              Customer Reviews ({product.reviewCount})
            </button>
          </div>

          {activeTab === 'description' && (
            <div className="mt-4">
              <p className="text-sm text-gray-700 leading-relaxed">{product.description}</p>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h3 className="text-sm font-semibold mb-2">Product Details</h3>
                  <table className="text-sm">
                    <tbody>
                      <tr><td className="text-gray-500 pr-4 py-1">Brand</td><td className="text-gray-900">{product.brand}</td></tr>
                      <tr><td className="text-gray-500 pr-4 py-1">Category</td><td className="text-gray-900">{product.category}</td></tr>
                      <tr><td className="text-gray-500 pr-4 py-1">MRP</td><td className="text-gray-900">{formatINR(product.mrp)}</td></tr>
                      <tr><td className="text-gray-500 pr-4 py-1">Selling Price</td><td className="text-gray-900">{formatINR(product.price)}</td></tr>
                      <tr><td className="text-gray-500 pr-4 py-1">Stock Available</td><td className="text-gray-900">{product.stock} units</td></tr>
                    </tbody>
                  </table>
                </div>
                <div>
                  <h3 className="text-sm font-semibold mb-2">Key Features</h3>
                  <ul className="space-y-1.5">
                    {product.features.map((f, i) => (
                      <li key={i} className="text-sm text-gray-700 flex items-start gap-2">
                        <Check size={14} className="text-green-600 mt-0.5 shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="mt-4">
              <p className="text-sm text-gray-500">Reviews are not provided by the current product API.</p>
            </div>
          )}
        </div>

        {/* Related products */}
        {relatedProducts.length > 0 && (
          <div className="bg-white rounded-lg p-4 mt-4">
            <h2 className="text-lg font-bold text-gray-900 mb-3">Related Products</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 justify-items-center">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
