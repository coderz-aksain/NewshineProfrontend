import { Link } from '@/context/RouterContext';
import { useStore } from '@/context/StoreContext';

export function Footer() {
  const { categories } = useStore();

  return (
    <footer className="mt-12">
      {/* Back to top */}
      <button
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className="w-full bg-[#37475a] hover:bg-[#485769] text-white text-sm py-3 transition-colors"
      >
        Back to top
      </button>

      {/* Main footer */}
      <div className="bg-[#232f3e] text-white">
        <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <h3 className="font-bold text-base mb-3">Get to Know Us</h3>
            <ul className="space-y-2 text-sm text-gray-300">
              <li><a href="#/" className="hover:underline">About ShinePro</a></li>
              <li><a href="#/" className="hover:underline">Careers</a></li>
              <li><a href="#/" className="hover:underline">Press Releases</a></li>
              <li><a href="#/" className="hover:underline">ShinePro Science</a></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-base mb-3">Shop with Us</h3>
            <ul className="space-y-2 text-sm text-gray-300">
              {categories.map((c) => (
                <li key={c.id || c.name}>
                  <Link to={`/search?category=${encodeURIComponent(c.name)}`} className="hover:underline">{c.name}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-base mb-3">Customer Service</h3>
            <ul className="space-y-2 text-sm text-gray-300">
              <li><a href="#/" className="hover:underline">Your Account</a></li>
              <li><a href="#/" className="hover:underline">Your Orders</a></li>
              <li><a href="#/" className="hover:underline">Shipping Rates</a></li>
              <li><a href="#/" className="hover:underline">Returns & Replacements</a></li>
              <li><a href="#/" className="hover:underline">Help Center</a></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-base mb-3">Let Us Help You</h3>
            <ul className="space-y-2 text-sm text-gray-300">
              <li><a href="#/" className="hover:underline">ShinePro and COVID-19</a></li>
              <li><a href="#/" className="hover:underline">Your Orders</a></li>
              <li><a href="#/" className="hover:underline">Track Package</a></li>
              <li><a href="#/" className="hover:underline">Shipping Policies</a></li>
            </ul>
          </div>
        </div>
      </div>

      {/* Logo bar */}
      <div className="bg-[#131a22] text-white py-6 px-4 text-center border-t border-gray-700">
        <span className="text-2xl font-bold">
          <span className="text-white">Shine</span>
          <span className="text-[#febd69]">Pro</span>
        </span>
        <p className="text-xs text-gray-400 mt-2">
          Conditions of Use & Sale | Privacy Notice | Interest-Based Ads | © 2025, ShinePro.com
        </p>
      </div>
    </footer>
  );
}
