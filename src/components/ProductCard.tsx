import { Link, useRouter } from '@/context/RouterContext';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { StarRating } from '@/components/StarRating';
import { formatINR, discountPercent } from '@/utils/format';
import type { Product } from '@/types';
import { ShoppingCart } from 'lucide-react';

export function ProductCard({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const { user } = useAuth();
  const { navigate } = useRouter();
  const outOfStock = product.stock === 0;
  const discount = discountPercent(product.mrp, product.price);

  const handleAddToCart = () => {
    if (!user) {
      navigate('/login');
      return;
    }
    addToCart(product);
  };

  return (
    <div className="group flex w-full min-w-0 max-w-[240px] flex-col overflow-hidden rounded-lg border border-gray-200 bg-white transition-shadow duration-200 hover:shadow-lg">
      <Link to={`/product/${product.id}`} className="block">
        <div className="relative aspect-square bg-gray-50 overflow-hidden">
          <img
            src={product.images[0]}
            alt={product.name}
            className={`w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-300 ${outOfStock ? 'opacity-60' : ''}`}
          />
          {discount > 0 && (
            <span className="absolute top-2 left-2 bg-[#ff6161] text-white text-xs font-bold px-2 py-0.5 rounded">
              {discount}% off
            </span>
          )}
          {outOfStock && (
            <span className="absolute top-2 right-2 bg-gray-700 text-white text-xs font-semibold px-2 py-0.5 rounded">
              Out of Stock
            </span>
          )}
        </div>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-3">
        <Link to={`/product/${product.id}`} className="block">
          <h3 className="text-sm text-gray-900 line-clamp-2 hover:text-[#c45500] leading-snug min-h-[2.5rem]">
            {product.name}
          </h3>
        </Link>
        <div className="flex items-center gap-1 mt-1">
          <StarRating rating={product.rating} size={14} />
          <span aria-label={`${product.reviewCount.toLocaleString('en-IN')} reviews`} className="text-xs text-blue-600 hover:text-[#c45500] hover:underline cursor-pointer">
            {product.reviewCount.toLocaleString('en-IN')}
          </span>
        </div>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-base font-semibold text-gray-900 sm:text-lg">{formatINR(product.price)}</span>
          {discount > 0 && (
            <span className="text-xs text-gray-500 line-through">{formatINR(product.mrp)}</span>
          )}
        </div>
        <div className="mt-auto pt-3">
          <button
            onClick={handleAddToCart}
            disabled={outOfStock || (user !== null && user.role !== 'customer')}
            className="w-full bg-[#9de8e1] hover:bg-[#75d8d0] disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-gray-900 text-xs font-medium py-2 rounded-full border border-[#75d8d0] transition-colors flex items-center justify-center gap-1.5"
          >
            <ShoppingCart size={14} />
            {outOfStock ? 'Unavailable' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </div>
  );
}
