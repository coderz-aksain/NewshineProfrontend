import { useState, useRef, useEffect } from 'react';
import { Link, useRouter } from '@/context/RouterContext';
import { useCart } from '@/context/CartContext';
import { useAuth, roleLabel } from '@/context/AuthContext';
import { useStore } from '@/context/StoreContext';
import { NotificationBell } from '@/components/NotificationBell';
import { Search, ShoppingCart, MapPin, Menu, ChevronDown, User, LogOut, Package, LayoutDashboard, Truck } from 'lucide-react';

export function Header() {
  const { route, navigate } = useRouter();
  const { totalItems } = useCart();
  const { user, logout } = useAuth();
  const { categories } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (route.params.q) {
      setSearchQuery(route.params.q);
    }
  }, [route.params.q]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const dashboardLink = !user
    ? '/login'
    : user.role === 'customer'
      ? '/orders'
      : user.role === 'super_admin'
        ? '/admin'
        : `/${user.role}`;

  return (
    <>
      {/* Top nav bar */}
      <header className="sticky top-0 z-50 bg-[#131921] text-white">
        <div className="flex items-center gap-2 px-2 lg:px-4 h-[60px]">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-1 shrink-0 px-2 hover:border border-white/50 rounded">
            <span className="text-lg sm:text-xl lg:text-2xl font-bold tracking-tight">
              <span className="text-white">Shine</span>
              <span className="text-[#febd69]">Pro</span>
            </span>
          </Link>

          {/* Deliver to */}
          <div className="hidden lg:flex items-center gap-1 px-2 hover:border border-white/50 rounded cursor-default shrink-0">
            <MapPin size={18} className="text-gray-300" />
            <div className="leading-tight">
              <p className="text-xs text-gray-300">Deliver to Rajesh</p>
              <p className="text-sm font-bold">Bengaluru 560038</p>
            </div>
          </div>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="hidden sm:flex min-w-0 flex-1 items-center max-w-2xl lg:max-w-4xl">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ShinePro products..."
              className="min-w-0 flex-1 h-10 px-3 text-sm text-gray-900 bg-white rounded-l-md border-0 focus:outline-none focus:ring-2 focus:ring-[#febd69]"
            />
            <button
              type="submit"
              className="h-10 px-4 bg-[#febd69] hover:bg-[#f3a847] rounded-r-md text-gray-900 transition-colors"
            >
              <Search size={20} />
            </button>
          </form>

          {/* Right side items */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {/* Account */}
            <div className="relative" ref={dropdownRef}>
              {user ? (
                <button
                  onClick={() => setShowDropdown(!showDropdown)}
                  className="flex items-center gap-1 px-2 hover:border border-white/50 rounded py-1.5"
                >
                  <div className="leading-tight text-left hidden sm:block">
                    <p className="text-xs text-gray-300">Hello, {user.name.split(' ')[0]}</p>
                    <p className="text-sm font-bold flex items-center gap-1">
                      {roleLabel(user.role)} <ChevronDown size={12} />
                    </p>
                  </div>
                  <User size={24} className="sm:hidden" />
                </button>
              ) : (
                <Link to="/login" className="px-2 hover:border border-white/50 rounded py-1.5">
                  <div className="leading-tight text-left hidden sm:block">
                    <p className="text-xs text-gray-300">Hello, sign in</p>
                    <p className="text-sm font-bold">Account & Lists</p>
                  </div>
                  <User size={24} className="sm:hidden" />
                </Link>
              )}

              {showDropdown && user && (
                <div className="absolute right-0 top-full mt-1 w-56 bg-white text-gray-900 rounded shadow-xl py-2 z-50">
                  <div className="px-4 py-2 border-b border-gray-100">
                    <p className="text-sm font-semibold">{user.name}</p>
                    <p className="text-xs text-gray-500">{user.email}</p>
                  </div>
                  <Link to="/account" onClick={() => setShowDropdown(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50">
                    <User size={16} /> Your Profile
                  </Link>
                  <Link to={dashboardLink} onClick={() => setShowDropdown(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50">
                    <LayoutDashboard size={16} /> Dashboard
                  </Link>
                  {user.role === 'customer' && (
                    <Link to="/orders" onClick={() => setShowDropdown(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50">
                      <Package size={16} /> My Orders
                    </Link>
                  )}
                  {user.role === 'delivery_partner' && (
                    <Link to="/delivery_partner" onClick={() => setShowDropdown(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50">
                      <Truck size={16} /> Deliveries
                    </Link>
                  )}
                  <button
                    onClick={() => { logout(); setShowDropdown(false); navigate('/'); }}
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50 text-red-600"
                  >
                    <LogOut size={16} /> Sign Out
                  </button>
                </div>
              )}
            </div>

            <NotificationBell />

            {/* Cart */}
            <Link to="/cart" className="flex items-center gap-1 px-2 hover:border border-white/50 rounded py-1.5 relative">
              <div className="relative">
                <ShoppingCart size={26} />
                {totalItems > 0 && (
                  <span className="absolute -top-1 -right-1 bg-[#f08804] text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                    {totalItems}
                  </span>
                )}
              </div>
              <span className="text-sm font-bold hidden sm:block">Cart</span>
            </Link>

            {/* Mobile menu toggle */}
            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="lg:hidden px-2 py-1.5 hover:border border-white/50 rounded"
            >
              <Menu size={24} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSearch} className="flex items-center px-2 pb-2 sm:hidden">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ShinePro products..."
            className="min-w-0 flex-1 h-10 px-3 text-sm text-gray-900 bg-white rounded-l-md border-0 focus:outline-none focus:ring-2 focus:ring-[#febd69]"
          />
          <button
            type="submit"
            aria-label="Search products"
            className="h-10 px-4 bg-[#febd69] hover:bg-[#f3a847] rounded-r-md text-gray-900 transition-colors"
          >
            <Search size={20} />
          </button>
        </form>

        {/* Category bar */}
        <div className="hidden lg:flex items-center gap-1 overflow-x-auto px-4 h-[39px] bg-[#232f3e] text-sm">
          <button className="flex items-center gap-1 px-2 py-1 hover:border border-white/50 rounded font-medium">
            <Menu size={16} /> All
          </button>
          <Link to="/" className="px-2 py-1 hover:border border-white/50 rounded">Today's Deals</Link>
          <Link to="/search" className="px-2 py-1 hover:border border-white/50 rounded">All Products</Link>
          {categories.map((cat) => (
            <Link
              key={cat.id || cat.name}
              to={`/search?category=${encodeURIComponent(cat.name)}`}
              className="shrink-0 px-2 py-1 hover:border border-white/50 rounded whitespace-nowrap"
            >
              {cat.name}
            </Link>
          ))}
          {user && (
            <Link to={dashboardLink} className="ml-auto px-2 py-1 hover:border border-white/50 rounded font-medium">
              {roleLabel(user.role)} Dashboard
            </Link>
          )}
        </div>

        {/* Mobile category bar */}
        {showMobileMenu && (
          <div className="lg:hidden bg-[#232f3e] text-sm py-2 px-3 space-y-1">
            <Link to="/" onClick={() => setShowMobileMenu(false)} className="block px-2 py-1.5 hover:bg-white/10 rounded">Home</Link>
            <Link to="/search" onClick={() => setShowMobileMenu(false)} className="block px-2 py-1.5 hover:bg-white/10 rounded">All Products</Link>
            {categories.map((cat) => (
              <Link
                key={cat.id || cat.name}
                to={`/search?category=${encodeURIComponent(cat.name)}`}
                onClick={() => setShowMobileMenu(false)}
                className="block px-2 py-1.5 hover:bg-white/10 rounded"
              >
                {cat.name}
              </Link>
            ))}
            {user && (
              <Link to={dashboardLink} onClick={() => setShowMobileMenu(false)} className="block px-2 py-1.5 hover:bg-white/10 rounded font-medium">
                {roleLabel(user.role)} Dashboard
              </Link>
            )}
          </div>
        )}
      </header>
    </>
  );
}
