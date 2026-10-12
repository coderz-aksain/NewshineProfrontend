import { Link, useRouter } from '@/context/RouterContext';
import { useCart } from '@/context/CartContext';
import { formatINR, discountPercent } from '@/utils/format';
import { Trash2, Minus, Plus, ShoppingCart } from 'lucide-react';

export function CartPage() {
  const { items, removeFromCart, updateQuantity, subtotal, totalItems } = useCart();
  const { navigate } = useRouter();

  const shipping = subtotal >= 999 || subtotal === 0 ? 0 : 99;
  const total = subtotal + shipping;

  if (items.length === 0) {
    return (
      <div className="bg-[#edf4f4] min-h-screen flex items-center justify-center">
        <div className="mx-4 max-w-md rounded-lg bg-white p-6 text-center sm:p-8">
          <ShoppingCart size={64} className="mx-auto text-gray-300" />
          <h1 className="text-xl font-bold text-gray-900 mt-4">Your ShinePro Cart is empty</h1>
          <p className="text-sm text-gray-500 mt-2">Check out our best deals and start shopping!</p>
          <Link to="/" className="inline-block mt-4 bg-[#9de8e1] hover:bg-[#75d8d0] text-gray-900 font-medium py-2 px-6 rounded-full border border-[#75d8d0] transition-colors">
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#edf4f4] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Cart items */}
          <div className="lg:col-span-9 bg-white rounded-lg p-4">
            <h1 className="text-2xl font-medium text-gray-900 mb-1">Shopping Cart</h1>
            <p className="text-sm text-gray-500 mb-4">Price</p>
            <hr className="border-gray-200 mb-2" />

            {items.map((item) => {
              const discount = discountPercent(item.product.mrp, item.product.price);
              return (
                <div key={item.product.id} className="flex flex-wrap gap-3 border-b border-gray-100 py-4 last:border-0 sm:flex-nowrap sm:gap-4">
                  <Link to={`/product/${item.product.id}`} className="shrink-0">
                    <div className="h-20 w-20 overflow-hidden rounded bg-gray-50 sm:h-32 sm:w-32">
                      <img src={item.product.images[0]} alt={item.product.name} className="w-full h-full object-contain p-1" />
                    </div>
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link to={`/product/${item.product.id}`}>
                      <h3 className="text-sm font-medium text-gray-900 hover:text-[#c45500] line-clamp-2">{item.product.name}</h3>
                    </Link>
                    <p className="text-xs text-gray-500 mt-0.5">{item.product.brand}</p>
                    <p className={`text-xs mt-1 ${item.product.stock === 0 ? 'text-[#ff6161]' : 'text-green-600'}`}>
                      {item.product.stock === 0 ? 'Out of Stock' : 'In Stock'}
                    </p>
                    {discount > 0 && <p className="text-xs text-[#ff6161] mt-0.5">{discount}% off</p>}

                    {/* Quantity controls */}
                    <div className="flex items-center gap-3 mt-3">
                      <div className="flex items-center border border-gray-300 rounded-full">
                        <button
                          onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                          className="px-2 py-1 hover:bg-gray-50 rounded-l-full"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="px-3 text-sm font-medium min-w-[2rem] text-center">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                          disabled={item.quantity >= item.product.stock}
                          className="px-2 py-1 hover:bg-gray-50 rounded-r-full disabled:opacity-40"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <span className="text-gray-300">|</span>
                      <button
                        onClick={() => removeFromCart(item.product.id)}
                        className="text-sm text-[#c45500] hover:text-[#ff6161] hover:underline flex items-center gap-1"
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    </div>
                  </div>
                  <div className="ml-auto shrink-0 text-right sm:ml-0">
                    <p className="break-words text-base font-bold text-gray-900 sm:text-lg">{formatINR(item.product.price * item.quantity)}</p>
                    {discount > 0 && (
                      <p className="text-xs text-gray-500 line-through">{formatINR(item.product.mrp * item.quantity)}</p>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="text-right mt-4">
              <p className="break-words text-base sm:text-lg">
                Subtotal ({totalItems} item{totalItems !== 1 ? 's' : ''}): <span className="font-bold text-gray-900">{formatINR(subtotal)}</span>
              </p>
            </div>
          </div>

          {/* Summary */}
          <div className="lg:col-span-3">
            <div className="sticky top-2 rounded-lg bg-white p-4 lg:top-[110px]">
              {subtotal >= 999 && (
                <p className="text-sm text-green-700 mb-2 flex items-center gap-1">
                  <span className="text-lg">✓</span> Your order qualifies for FREE Delivery.
                </p>
              )}
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-gray-700">
                  <span>Subtotal ({totalItems} items)</span>
                  <span>{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-gray-700">
                  <span>Estimated shipping</span>
                  <span>{shipping === 0 ? 'FREE' : formatINR(shipping)}</span>
                </div>
                <hr className="border-gray-200" />
                <div className="flex justify-between font-bold text-lg text-gray-900">
                  <span>Estimated total</span>
                  <span>{formatINR(total)}</span>
                </div>
                <p className="mt-2 text-xs text-gray-500">Final shipping and total are calculated by the API when you place the order.</p>
              </div>
              <button
                onClick={() => navigate('/checkout')}
                className="w-full mt-4 bg-[#9de8e1] hover:bg-[#75d8d0] text-gray-900 font-medium py-2.5 rounded-full border border-[#75d8d0] transition-colors"
              >
                Proceed to Checkout
              </button>
              <Link to="/" className="block text-center text-sm text-blue-600 hover:text-[#c45500] hover:underline mt-3">
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
