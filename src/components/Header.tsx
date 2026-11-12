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
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white text-gray-900 shadow-sm shadow-slate-900/5">
        <div className="flex h-16 items-center gap-1 px-1.5 sm:gap-2 sm:px-3 lg:px-5">
          {/* Logo */}
          <Link to="/" aria-label="New Shine Pro home" className="flex shrink-0 items-center rounded-lg px-1.5 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#247c75] sm:px-2">
            <BrandLogo className="h-14 w-14 sm:h-[3.75rem] sm:w-[3.75rem]" />
          </Link>

          {/* Deliver to */}
          <div className="hidden max-w-52 shrink-0 cursor-default items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-slate-50 lg:flex">
            <MapPin size={18} className="shrink-0 text-[#247c75]" />
            <div className="leading-tight">
              <p className="truncate text-xs text-black">{deliveryGreeting}</p>
              <p className="truncate text-sm font-bold" title={deliveryLocation}>{deliveryLocation}</p>
            </div>
          </div>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="hidden min-w-0 max-w-2xl flex-1 items-center sm:flex lg:max-w-4xl">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ShinePro products..."
              className="h-10 min-w-0 flex-1 rounded-l-lg border border-r-0 border-slate-200 bg-slate-50 px-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#247c75]"
            />
            <button
              type="submit"
              aria-label="Search products"
              className="h-10 rounded-r-lg border border-slate-200 bg-slate-100 px-4 text-slate-700 transition-colors hover:bg-[#eaf6f5] hover:text-[#195f5a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#247c75]"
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
                  className="flex items-center gap-1 rounded-lg px-1.5 py-1.5 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#247c75] sm:px-2"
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
                <Link to="/login" className="rounded-lg px-2 py-1.5 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#247c75]">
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
            <Link to="/cart" className="relative flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#247c75]">
              <div className="relative">
                <ShoppingCart size={26} />
                {totalItems > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#247c75] text-xs font-bold text-white">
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
              className="rounded-lg px-1.5 py-1.5 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#247c75] lg:hidden sm:px-2"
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
            className="h-10 min-w-0 flex-1 rounded-l-lg border border-r-0 border-slate-200 bg-slate-50 px-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#247c75]"
          />
          <button
            type="submit"
            aria-label="Search products"
            className="h-10 rounded-r-lg border border-slate-200 bg-slate-100 px-4 text-slate-700 transition-colors hover:bg-[#eaf6f5] hover:text-[#195f5a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#247c75]"
          >
            <Search size={20} />
          </button>
        </form>

        <div className="flex items-center gap-1.5 border-t border-slate-100 bg-white px-3 py-1.5 text-xs text-gray-600 lg:hidden">
          <MapPin size={14} className="shrink-0 text-[#247c75]" aria-hidden="true" />
          <span className="shrink-0">{deliveryGreeting}</span>
          <span className="truncate font-semibold text-gray-900" title={deliveryLocation}>{deliveryLocation}</span>
        </div>

        {/* Category bar */}
        <nav aria-label="Shop categories" className="hidden h-12 items-center gap-1.5 overflow-x-auto border-t border-slate-100 bg-white px-4 text-sm text-gray-700 lg:flex">
          <Link to="/" className="shrink-0 whitespace-nowrap rounded-md px-3 py-2 font-semibold transition-colors hover:bg-[#eaf6f5] hover:text-[#195f5a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#247c75]">Today's Deals</Link>
          <Link to="/search" className="shrink-0 whitespace-nowrap rounded-md px-3 py-2 font-semibold transition-colors hover:bg-[#eaf6f5] hover:text-[#195f5a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#247c75]">All Products</Link>
          {categories.map((cat) => (
            <Link
              key={cat.id || cat.name}
              to={`/search?category=${encodeURIComponent(cat.name)}`}
              className="shrink-0 whitespace-nowrap rounded-md px-3 py-2 transition-colors hover:bg-[#eaf6f5] hover:text-[#195f5a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#247c75]"
            >
              {cat.name}
            </Link>
          ))}
          {user && (
            <Link to={dashboardLink} className="ml-auto shrink-0 whitespace-nowrap rounded-md px-3 py-2 font-semibold text-[#247c75] transition-colors hover:bg-[#eaf6f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#247c75]">
              {roleLabel(user.role)} Dashboard
            </Link>
          )}
        </nav>

        {/* Mobile category bar */}
        {showMobileMenu && (
          <nav aria-label="Shop categories" className="max-h-[calc(100dvh-7rem)] space-y-1 overflow-y-auto border-t border-slate-200 bg-white px-3 py-3 text-sm text-gray-900 lg:hidden">
            <Link to="/" onClick={() => setShowMobileMenu(false)} className="block rounded-md px-3 py-2 font-semibold transition-colors hover:bg-[#eaf6f5]">Today's Deals</Link>
            <Link to="/search" onClick={() => setShowMobileMenu(false)} className="block rounded-md px-3 py-2 font-semibold transition-colors hover:bg-[#eaf6f5]">All Products</Link>
            {categories.map((cat) => (
              <Link
                key={cat.id || cat.name}
                to={`/search?category=${encodeURIComponent(cat.name)}`}
                onClick={() => setShowMobileMenu(false)}
                className="block rounded-md px-3 py-2 transition-colors hover:bg-[#eaf6f5]"
              >
                {cat.name}
              </Link>
            ))}
            {user && (
              <Link to={dashboardLink} onClick={() => setShowMobileMenu(false)} className="block rounded-md px-3 py-2 font-semibold text-[#247c75] transition-colors hover:bg-[#eaf6f5]">
                {roleLabel(user.role)} Dashboard
              </Link>
            )}
          </nav>
        )}
      </header>
    </>
  );
}
