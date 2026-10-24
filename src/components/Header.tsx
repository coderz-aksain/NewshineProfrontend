import { useState, useRef, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { Link, useRouter } from '@/context/RouterContext';
import { useCart } from '@/context/CartContext';
import { useAuth, roleLabel } from '@/context/AuthContext';
import { useStore } from '@/context/StoreContext';
import { NotificationBell } from '@/components/NotificationBell';
import { BrandLogo } from '@/components/BrandLogo';
import { Search, ShoppingCart, MapPin, Menu, ChevronDown, User, LogOut, Package, LayoutDashboard, Truck } from 'lucide-react';

export function Header() {
  const { route, navigate } = useRouter();
  const { totalItems } = useCart();
  const { user, logout } = useAuth();
  const { categories, orders } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const [dropdownStyle, setDropdownStyle] = useState<CSSProperties>({});

  const positionDropdown = () => {
    const accountButton = accountButtonRef.current;
    if (!accountButton) return;
    const rect = accountButton.getBoundingClientRect();
    const viewportWidth = window.visualViewport?.width ?? document.documentElement.clientWidth;
    const width = Math.min(224, viewportWidth - 16);
    const right = Math.max(8, Math.min(viewportWidth - rect.right, viewportWidth - width - 8));
    setDropdownStyle({
      position: 'fixed',
      top: rect.bottom + 4,
      right,
      width,
      maxHeight: `calc(100dvh - ${rect.bottom + 12}px)`,
    });
  };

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
    if (!showDropdown) return;
    positionDropdown();
    window.addEventListener('resize', positionDropdown);
    window.visualViewport?.addEventListener('resize', positionDropdown);
    return () => {
      window.removeEventListener('resize', positionDropdown);
      window.visualViewport?.removeEventListener('resize', positionDropdown);
    };
  }, [showDropdown]);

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
  const mostRecentOrder = user?.role === 'customer'
    ? orders.reduce<(typeof orders)[number] | null>((latest, order) => {
      if (!latest) return order;
      return new Date(order.placedAt).getTime() > new Date(latest.placedAt).getTime() ? order : latest;
    }, null)
    : null;
  const deliveryGreeting = user?.role === 'customer'
    ? `Deliver to ${user.name.split(' ')[0] || 'you'}`
    : 'Deliver to';
  const deliveryLocation = mostRecentOrder
    ? [mostRecentOrder.address.city, mostRecentOrder.address.pincode].filter(Boolean).join(' ')
      || mostRecentOrder.address.line1
    : user?.role === 'customer' ? 'Set at checkout' : user ? 'Customer delivery address' : 'Sign in for location';

  return (
    <>
      {/* Top nav bar */}
      <header className="sticky top-0 z-50 bg-[#c3d5da] text-black shadow-sm">
        <div className="flex h-[60px] items-center gap-1 px-1.5 sm:gap-2 sm:px-2 lg:px-4">
          {/* Logo */}
          <Link to="/" aria-label="New Shine Pro home" className="flex shrink-0 items-center gap-1 rounded px-1.5 hover:border border-gray-300 sm:px-2">
            <BrandLogo className="h-14 w-14 sm:w-[4.5rem]" />
          </Link>

          {/* Deliver to */}
          <div className="hidden max-w-52 shrink-0 cursor-default items-center gap-1 rounded px-2 hover:border border-gray-300 lg:flex">
            <MapPin size={18} className="shrink-0 text-black" />
            <div className="leading-tight">
              <p className="truncate text-xs text-black">{deliveryGreeting}</p>
              <p className="truncate text-sm font-bold" title={deliveryLocation}>{deliveryLocation}</p>
            </div>
          </div>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="hidden sm:flex min-w-0 flex-1 items-center max-w-2xl lg:max-w-4xl">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ShinePro products..."
              className="min-w-0 flex-1 h-10 px-3 text-sm text-gray-900 bg-white rounded-l-md border-0 focus:outline-none focus:ring-2 focus:ring-[#807362]"
            />
            <button
              type="submit"
              className="h-10 px-4 bg-[#837768] hover:bg-[#6f6355] rounded-r-md text-white transition-colors"
            >
              <Search size={20} />
            </button>
          </form>

          {/* Right side items */}
          <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-2">
            {/* Account */}
            <div className="relative" ref={dropdownRef}>
              {user ? (
                <button
                  ref={accountButtonRef}
                  onClick={() => {
                    if (!showDropdown) positionDropdown();
                    setShowDropdown(!showDropdown);
                  }}
                  aria-expanded={showDropdown}
                  aria-label="Account menu"
                  className="flex items-center gap-1 rounded px-1.5 py-1.5 hover:border border-gray-300 sm:px-2"
                >
                  <div className="leading-tight text-left hidden sm:block">
                    <p className="text-xs text-black">Hello, {user.name.split(' ')[0]}</p>
                    <p className="text-sm font-bold flex items-center gap-1">
                      {roleLabel(user.role)} <ChevronDown size={12} />
                    </p>
                  </div>
                  <User size={24} className="sm:hidden" />
                </button>
              ) : (
                <Link to="/login" className="rounded px-2 py-1.5 hover:border border-gray-300">
                  <div className="leading-tight text-left hidden sm:block">
                    <p className="text-xs text-gray-600">Hello, sign in</p>
                    <p className="text-sm font-bold">Account & Lists</p>
                  </div>
                  <User size={24} className="sm:hidden" />
                </Link>
              )}

              {showDropdown && user && (
                <div style={dropdownStyle} className="overflow-y-auto break-words rounded bg-white py-2 text-gray-900 shadow-xl z-[60]">
                  <div className="min-w-0 border-b border-gray-100 px-4 py-2">
                    <p className="break-words text-sm font-semibold">{user.name}</p>
                    <p className="break-all text-xs text-gray-500">{user.email}</p>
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

            <NotificationBell tone="light" />

            {/* Cart */}
            <Link to="/cart" className="relative flex items-center gap-1 rounded px-2 py-1.5 hover:border border-gray-300">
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
              type="button"
              aria-label={showMobileMenu ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={showMobileMenu}
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="rounded px-1.5 py-1.5 hover:border border-gray-300 lg:hidden sm:px-2"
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
            className="min-w-0 flex-1 h-10 px-3 text-sm text-gray-900 bg-white rounded-l-md border-0 focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
          />
          <button
            type="submit"
            aria-label="Search products"
            className="h-10 px-4 bg-[#837768] hover:bg-[#6f6355] rounded-r-md text-white transition-colors"
          >
            <Search size={20} />
          </button>
        </form>

        <div className="flex items-center gap-1 border-t border-slate-200 px-3 py-1 text-xs text-gray-600 lg:hidden">
          <MapPin size={14} className="shrink-0" aria-hidden="true" />
          <span className="shrink-0">{deliveryGreeting}</span>
          <span className="truncate font-semibold text-gray-900" title={deliveryLocation}>{deliveryLocation}</span>
        </div>

        {/* Category bar */}
        <div className="hidden h-[39px] items-center gap-1 overflow-x-auto bg-[#fefefe] px-4 text-sm text-gray-800 lg:flex">
          <button className="flex items-center gap-1 rounded px-2 py-1 font-medium hover:border border-gray-400">
            {/* <Menu size={16} /> All */}
          </button>
          <Link to="/" className="rounded px-2 py-1 hover:border border-gray-400">Today's Deals</Link>
          <Link to="/search" className="rounded px-2 py-1 hover:border border-gray-400">All Products</Link>
          {categories.map((cat) => (
            <Link
              key={cat.id || cat.name}
              to={`/search?category=${encodeURIComponent(cat.name)}`}
              className="shrink-0 whitespace-nowrap rounded px-2 py-1 hover:border border-gray-400"
            >
              {cat.name}
            </Link>
          ))}
          {user && (
            <Link to={dashboardLink} className="ml-auto rounded px-2 py-1 font-medium hover:border border-gray-400">
              {roleLabel(user.role)} Dashboard
            </Link>
          )}
        </div>

        {/* Mobile category bar */}
        {showMobileMenu && (
          <div className="lg:hidden max-h-[calc(100dvh-7rem)] overflow-y-auto bg-[#9de8e1] text-sm py-2 px-3 space-y-1 text-gray-900">
            <Link to="/" onClick={() => setShowMobileMenu(false)} className="block px-2 py-1.5 hover:bg-white/50 rounded">Home</Link>
            <Link to="/search" onClick={() => setShowMobileMenu(false)} className="block px-2 py-1.5 hover:bg-white/50 rounded">All Products</Link>
            {categories.map((cat) => (
              <Link
                key={cat.id || cat.name}
                to={`/search?category=${encodeURIComponent(cat.name)}`}
                onClick={() => setShowMobileMenu(false)}
                className="block px-2 py-1.5 hover:bg-white/50 rounded"
              >
                {cat.name}
              </Link>
            ))}
            {user && (
              <Link to={dashboardLink} onClick={() => setShowMobileMenu(false)} className="block px-2 py-1.5 hover:bg-white/50 rounded font-medium">
                {roleLabel(user.role)} Dashboard
              </Link>
            )}
          </div>
        )}
      </header>
    </>
  );
}
